import { showBackDialog } from './modal-history.js';
import React, { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { api, ApiError, connect } from "./firebase";
import type { Calendar, Settings } from "./domain";
import { createReviewCache, dayBounds, eventDetails, safeCalendarLink, shiftDay, todayKey, type ReviewEvent } from "./review-domain";
import { Icon } from "./icons";
import { useBackdropDismiss } from "./dialog-dismiss";
import SelectField from "./select-field";

const message = (error: unknown) => error instanceof Error ? error.message : "Could not load your log. Try again.";
const needsConnect = (error: unknown) => error instanceof ApiError && error.status === 428;
const title = (event: ReviewEvent) => event.summary?.trim() || "Untitled event";

type ReviewClient = {
  calendars: () => Promise<Calendar[]>;
  events: (calendarId: string, bounds: { timeMin: string; timeMax: string }) => Promise<ReviewEvent[]>;
  connect: (returnTo: string) => Promise<void>;
};
const client: ReviewClient = {
  calendars: () => api("review/calendars"),
  events: (calendarId, bounds) => api("review/events", "POST", { calendarId, ...bounds }),
  connect,
};

// Parse Calendar's optional HTML in an inert template and render only safe
// formatting elements as React nodes. No source attributes, links, images,
// scripts or raw HTML are ever inserted into the live document.
const formatting = new Set(["b", "strong", "em", "i", "u", "s", "p", "div", "br", "ul", "ol", "li", "blockquote", "pre", "code"]);
const discarded = new Set(["script", "style", "template", "iframe", "object", "embed", "svg", "math", "img", "link"]);
function formattedNotes(value: string): ReactNode {
  const template = document.createElement("template");
  template.innerHTML = value;
  function render(node: Node, key: number): ReactNode {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent;
    if (node.nodeType !== Node.ELEMENT_NODE) return null;
    const tag = (node as Element).localName;
    if (discarded.has(tag)) return null;
    const children = Array.from(node.childNodes).map(render);
    if (formatting.has(tag)) return React.createElement(tag, { key }, tag === "br" ? undefined : children);
    return <React.Fragment key={key}>{children}</React.Fragment>;
  }
  return Array.from(template.content.childNodes).map(render);
}

function EntryDetail({ event, close, restoreFocus, refreshFailed }: { event: ReviewEvent; close: () => void; restoreFocus: () => void; refreshFailed: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const backdrop = useBackdropDismiss(() => dialog.current?.close());
  const details = eventDetails(event);
  const link = safeCalendarLink(event.htmlLink);
  const notes = useMemo(() => formattedNotes(event.description || ""), [event.description]);
  useEffect(() => {
    const element = dialog.current!;
    const previous = document.activeElement as HTMLElement | null;
    showBackDialog(element);
    return () => { if (element.open) element.close(); if (previous?.isConnected) previous.focus({ preventScroll: true }); else restoreFocus(); };
  }, []);
  return (
    <dialog className="panel review-dialog" ref={dialog} aria-labelledby="entry-detail-title" onClose={close} {...backdrop}>
      <div className="section-heading review-detail-heading">
        <h2 id="entry-detail-title">{title(event)}</h2>
        <button className="quiet" autoFocus onClick={() => dialog.current?.close()} aria-label="Close entry"><Icon name="close" /></button>
      </div>
      <div className="dialog-content" role="region" aria-label="Entry details" tabIndex={0}>
      {refreshFailed && <p className="muted" role="status">Could not refresh this entry. Close details and use Refresh to retry.</p>}
      <dl className="review-detail-meta">
        <div><dt>Date</dt><dd>{details.date}</dd></div>
        <div><dt>Time</dt><dd>{details.time}</dd></div>
        <div><dt>Duration</dt><dd>{details.duration}</dd></div>
        {event.location && <div><dt>Location</dt><dd>{event.location}</dd></div>}
      </dl>
      <div className="review-notes">
        <h3>Notes</h3>
        {event.description ? <div className="review-note-text">{notes}</div> : <p className="muted">No notes.</p>}
      </div>
      {link && <a className="quiet" href={link} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Open in Google Calendar <Icon name="external" /></a>}
      </div>
      <div className="dialog-actions"><button type="button" className="primary" onClick={() => dialog.current?.close()}>Close</button></div>
    </dialog>
  );
}

type DayResult = { key: string; events?: ReviewEvent[]; error?: unknown; refreshFailed?: boolean };
export default function DailyReview({ settings, service = client }: { settings: Settings; service?: ReviewClient }) {
  const [params, setParams] = useSearchParams();
  const requested = params.get("day") ?? "";
  const day = dayBounds(requested) ? requested : todayKey();
  const bounds = dayBounds(day)!;
  const [calendars, setCalendars] = useState<Calendar[] | null>(null);
  const [calendarError, setCalendarError] = useState<unknown>(null);
  const [selected, setSelected] = useState("");
  const [revision, setRevision] = useState(0);
  const [returnRevision, setReturnRevision] = useState(0);
  const refreshButton = useRef<HTMLButtonElement>(null);
  const [result, setResult] = useState<DayResult | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const cache = useMemo(() => createReviewCache<ReviewEvent[]>(), []);
  const calendarId = calendars?.find(c => c.id === selected)?.id ??
    calendars?.find(c => c.id === settings.defaultCalendarId)?.id ??
    calendars?.find(c => c.id === "primary")?.id ?? calendars?.[0]?.id ?? "";
  const key = JSON.stringify([calendarId, bounds.timeMin, bounds.timeMax]);
  const cached = cache.read(key);
  const current = result?.key === key ? result : cached !== undefined ? { key, events: cached } : null;
  const detail = current?.events?.find(event => event.id === detailId);

  useEffect(() => {
    let active = true;
    service.calendars().then(items => {
      if (active) setCalendars(items);
    }).catch(error => { if (active) setCalendarError(error); });
    return () => { active = false; };
  }, [service, revision]);

  // Refresh the selected day on every foreground return, regardless of which
  // Calendar action was taken (or whether the user opened a Calendar link).
  // Coalesce a burst, but never discard a later signal because of a cooldown.
  useEffect(() => {
    let immediate: number | undefined, followup: number | undefined;
    const visible = () => document.visibilityState === "visible" && navigator.onLine;
    const refreshDay = () => {
      if (!visible()) return;
      cache.clear();
      setReturnRevision(value => value + 1);
    };
    const cancel = () => {
      window.clearTimeout(immediate);
      window.clearTimeout(followup);
      immediate = followup = undefined;
    };
    const foreground = () => {
      if (!visible()) { cancel(); return; }
      window.clearTimeout(immediate);
      immediate = window.setTimeout(refreshDay, 80);
      // The first Calendar read can still contain a just-deleted event.
      // Recheck after the mutation has had a brief chance to propagate.
      window.clearTimeout(followup);
      followup = window.setTimeout(refreshDay, 2_000);
    };
    window.addEventListener("focus", foreground);
    window.addEventListener("pagehide", cancel);
    window.addEventListener("pageshow", foreground);
    window.addEventListener("online", foreground);
    document.addEventListener("visibilitychange", foreground);
    document.addEventListener("resume", foreground);
    // Some Android transitions emit no return signal at all. Keep a bounded,
    // visible-only refresh as the safety net (not background polling).
    const timer = window.setInterval(refreshDay, 15_000);
    return () => {
      cancel();
      window.clearInterval(timer);
      window.removeEventListener("focus", foreground);
      window.removeEventListener("pagehide", cancel);
      window.removeEventListener("pageshow", foreground);
      window.removeEventListener("online", foreground);
      document.removeEventListener("visibilitychange", foreground);
      document.removeEventListener("resume", foreground);
    };
  }, [cache]);

  useEffect(() => {
    if (!calendarId) return;
    let active = true;
    cache.load(key, () => service.events(calendarId, bounds)).then(events => {
      if (active) {
        setResult({ key, events });
        setDetailId(previous => previous && events.some(event => event.id === previous) ? previous : null);
      }
    }).catch(error => {
      if (!active) return;
      if (needsConnect(error) || (error instanceof ApiError && error.status === 401)) {
        cache.clear();
        setResult(null);
        setDetailId(null);
        setCalendars(null);
        setCalendarError(error);
      } else setResult(previous => previous?.key === key && previous.events
        ? { key, events: previous.events, refreshFailed: true } : { key, error });
    });
    return () => { active = false; };
  }, [calendarId, key, revision, returnRevision, service, cache]);

  function chooseDay(value: string) {
    if (value === day || !dayBounds(value)) return;
    setDetailId(null);
    setResult(null);
    setParams({ day: value }, { replace: true });
  }
  function refresh() {
    cache.clear();
    setDetailId(null);
    setResult(null);
    setCalendarError(null);
    setCalendars(null);
    setRevision(value => value + 1);
  }
  async function reconnect() {
    setConnecting(true);
    try { await service.connect("/review?day=" + day); }
    catch (error) { setCalendarError(error); setConnecting(false); }
  }
  const loadingCalendars = calendars === null && !calendarError;
  const loadingEvents = !!calendarId && !current;
  return (
    <main className="review-page">
      <h1>Daily log</h1>
      <section className="panel review-controls" aria-label="Choose calendar and day">
        <label>Calendar
          <SelectField value={calendarId} disabled={!calendars?.length} onChange={event => { setSelected(event.target.value); setResult(null); setDetailId(null); }}>
            {!calendars?.length && <option value="">{loadingCalendars ? "Loading calendars…" : "No calendars available"}</option>}
            {calendars?.map(calendar => <option key={calendar.id} value={calendar.id}>{calendar.name}</option>)}
          </SelectField>
        </label>
        <div className="review-day-row">
          <button className="secondary" aria-label="Previous day" onClick={() => chooseDay(shiftDay(day, -1))}><Icon name="back" /></button>
          <label className="review-date"><span className="sr-only">Date</span><input type="date" value={day} onChange={event => chooseDay(event.target.value)} /></label>
          <button className="secondary" aria-label="Next day" onClick={() => chooseDay(shiftDay(day, 1))}><Icon name="arrow" /></button>
          <button className="secondary review-today" onClick={() => chooseDay(todayKey())}>Today</button>
        </div>
      </section>
      <div className="section-heading review-list-heading">
        <h2>Entries</h2>
        <button ref={refreshButton} className="quiet" onClick={refresh} disabled={loadingCalendars || connecting} title="Refresh calendars and entries"><Icon name="refresh" /> Refresh</button>
      </div>
      {current?.refreshFailed && !detail && <p className="muted" role="status">Could not refresh entries. Showing the last loaded entries. Use Refresh to retry.</p>}
      {loadingCalendars || loadingEvents ? (
        <div className="loading-screen review-state"><p role="status"><span className="spinner" aria-hidden="true" /> {loadingCalendars ? "Loading calendars…" : "Loading entries…"}</p></div>
      ) : calendarError || current?.error ? (
        <div className="panel calendar-notice">
          <p className="error" role="alert">{message(calendarError || current?.error)}</p>
          {needsConnect(calendarError) ? <button className="primary wide" onClick={() => void reconnect()} disabled={connecting}>{connecting ? "Connecting…" : "Connect Google Calendar"}</button>
            : <button className="secondary wide" onClick={refresh}>Retry</button>}
        </div>
      ) : !calendars?.length ? (
        <div className="empty"><strong>No readable calendars</strong><p>Choose or share a calendar in Google Calendar, then refresh.</p></div>
      ) : !current?.events?.length ? (
        <div className="empty"><span className="empty-icon"><Icon name="calendar" /></span><strong>No entries for this day</strong><p>Choose another day or calendar.</p></div>
      ) : (
        <ul className="review-list" aria-label="Daily entries">
          {current.events.map(event => {
            const details = eventDetails(event);
            return <li className="shortcut" key={event.id}>
              <button className="shortcut-title review-entry" onClick={() => setDetailId(event.id)}>
                <span className="shortcut-main">
                  <strong>{title(event)}</strong>
                  <small>{details.date}</small>
                  <small>{details.time} · {details.duration}</small>
                  {event.location && <small className="review-location"><Icon name="pin" /> {event.location}</small>}
                </span>
                <Icon name="arrow" className="icon shortcut-arrow" />
              </button>
            </li>;
          })}
        </ul>
      )}
      {detail && <EntryDetail event={detail} refreshFailed={!!current?.refreshFailed} close={() => setDetailId(null)} restoreFocus={() => refreshButton.current?.focus({ preventScroll: true })} />}
    </main>
  );
}
