import React, { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { api, ApiError, connect } from "./firebase";
import type { Calendar, Settings } from "./domain";
import { createReviewCache, dayBounds, eventDetails, safeCalendarLink, shiftDay, todayKey, type ReviewEvent } from "./review-domain";
import { Icon } from "./icons";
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

function EntryDetail({ event, close }: { event: ReviewEvent; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const details = eventDetails(event);
  const link = safeCalendarLink(event.htmlLink);
  const notes = useMemo(() => formattedNotes(event.description || ""), [event.description]);
  useEffect(() => {
    const element = dialog.current!;
    const previous = document.activeElement as HTMLElement | null;
    element.showModal();
    return () => { if (element.open) element.close(); previous?.focus(); };
  }, []);
  return (
    <dialog className="panel review-dialog" ref={dialog} aria-labelledby="entry-detail-title" onClose={close}>
      <div className="section-heading review-detail-heading">
        <h2 id="entry-detail-title">{title(event)}</h2>
        <button className="quiet" autoFocus onClick={() => dialog.current?.close()} aria-label="Close entry"><Icon name="close" /></button>
      </div>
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
    </dialog>
  );
}

type DayResult = { key: string; events?: ReviewEvent[]; error?: unknown };
export default function DailyReview({ settings, service = client }: { settings: Settings; service?: ReviewClient }) {
  const [params, setParams] = useSearchParams();
  const requested = params.get("day") ?? "";
  const day = dayBounds(requested) ? requested : todayKey();
  const bounds = dayBounds(day)!;
  const [calendars, setCalendars] = useState<Calendar[] | null>(null);
  const [calendarError, setCalendarError] = useState<unknown>(null);
  const [selected, setSelected] = useState("");
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<DayResult | null>(null);
  const [detail, setDetail] = useState<ReviewEvent | null>(null);
  const [connecting, setConnecting] = useState(false);
  const cache = useMemo(() => createReviewCache<ReviewEvent[]>(), []);
  const calendarId = calendars?.find(c => c.id === selected)?.id ??
    calendars?.find(c => c.id === settings.defaultCalendarId)?.id ??
    calendars?.find(c => c.id === "primary")?.id ?? calendars?.[0]?.id ?? "";
  const key = JSON.stringify([calendarId, bounds.timeMin, bounds.timeMax]);
  const cached = cache.read(key);
  const current = result?.key === key ? result : cached !== undefined ? { key, events: cached } : null;

  useEffect(() => {
    let active = true;
    service.calendars().then(items => {
      if (active) setCalendars(items);
    }).catch(error => { if (active) setCalendarError(error); });
    return () => { active = false; };
  }, [service, revision]);

  useEffect(() => {
    if (!calendarId) return;
    let active = true;
    cache.load(key, () => service.events(calendarId, bounds)).then(events => {
      if (active) setResult({ key, events });
    }).catch(error => {
      if (!active) return;
      if (needsConnect(error) || (error instanceof ApiError && error.status === 401)) {
        cache.clear();
        setResult(null);
        setDetail(null);
        setCalendars(null);
        setCalendarError(error);
      } else setResult({ key, error });
    });
    return () => { active = false; };
  }, [calendarId, key, revision, service, cache]);

  function chooseDay(value: string) {
    if (value === day || !dayBounds(value)) return;
    setDetail(null);
    setResult(null);
    setParams({ day: value }, { replace: true });
  }
  function refresh() {
    cache.clear();
    setDetail(null);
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
          <SelectField value={calendarId} disabled={!calendars?.length} onChange={event => { setSelected(event.target.value); setResult(null); setDetail(null); }}>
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
        <button className="quiet" onClick={refresh} disabled={loadingCalendars || connecting} title="Refresh calendars and entries"><Icon name="refresh" /> Refresh</button>
      </div>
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
              <button className="shortcut-title review-entry" onClick={() => setDetail(event)}>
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
      {detail && <EntryDetail event={detail} close={() => setDetail(null)} />}
    </main>
  );
}
