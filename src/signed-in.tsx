import React, { useEffect, useState, useRef, type FormEvent } from "react";
import {
  Routes,
  Route,
  Link,
  useLocation,
  useNavigate,
  useNavigationType,
} from "react-router-dom";
import { signOut, type User } from "firebase/auth";
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  getFirestore,
} from "firebase/firestore";
import { auth, app, api, connect, ApiError } from "./firebase";
import {
  defaultSettings,
  initialDraft,
  updateDraft,
  shortcutLink,
  requestsAutoLog,
  eventPayload,
  OFFSET_LIMIT,
  localInput,
  resolveCalendar,
  LOCATION_LIMIT,
  NOTES_LIMIT,
  type Settings,
  type Shortcut,
  type Draft,
  type Calendar,
} from "./domain";
import { armShortcutIntent, shouldArmAuto, autoLogDecision } from "./auto-intent";
import { Icon } from "./icons";
import SelectField from "./select-field";
import DailyReview from "./review";
import { keepNotesVisible } from "./notes-focus";
import { notesForAppend } from "./capture";
import CaptureTools from "./capture-tools";
import ConfirmDialog from "./confirm-dialog";
import MinutesInput from "./minutes-input";
const db = app ? getFirestore(app) : null;
const message = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong. Try again.";
const draftKey = (uid: string) => "cl:draft:" + uid;
const removeSaved = (uid: string) => {
  try {
    sessionStorage.removeItem(draftKey(uid));
  } catch {
    /* storage may be blocked */
  }
};
function usePreferences(uid: string) {
  const [settings, setSettings] = useState<Settings>(defaultSettings),
    [shortcuts, setShortcuts] = useState<Shortcut[]>([]),
    [ready, setReady] = useState([false, false]),
    [error, setError] = useState("");
  useEffect(() => {
    const off = onSnapshot(
      doc(db!, "users", uid),
      { includeMetadataChanges: true },
      (snap) => {
        const data = snap.data();
        setSettings(
          data
            ? {
                defaultCalendarId: data.defaultCalendarId ?? null,
                autoCaptureLocation: data.autoCaptureLocation !== false,
              }
            : defaultSettings,
        );
        setReady((r) => [r[0] || !snap.metadata.fromCache, r[1]]);
      },
      (e) => setError(message(e)),
    );
    const off2 = onSnapshot(
      query(collection(db!, "users", uid, "shortcuts"), orderBy("order")),
      { includeMetadataChanges: true },
      (snap) => {
        setShortcuts(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Shortcut),
        );
        setReady((r) => [r[0], r[1] || !snap.metadata.fromCache]);
      },
      (e) => setError(message(e)),
    );
    return () => {
      off();
      off2();
    };
  }, [uid]);
  return { settings, shortcuts, ready: ready.every(Boolean), error };
}
function useCalendars() {
  const [calendars, setCalendars] = useState<Calendar[]>([]),
    [busy, setBusy] = useState(true),
    [error, setError] = useState(""),
    [needsConnect, setNeedsConnect] = useState(false);
  const load = () => {
    setBusy(true);
    setError("");
    setNeedsConnect(false);
    api<Calendar[]>("calendars")
      .then(setCalendars)
      .catch((e) => {
        setCalendars([]);
        setNeedsConnect(e instanceof ApiError && e.status === 428);
        setError(message(e));
      })
      .finally(() => setBusy(false));
  };
  useEffect(load, []);
  return { calendars, busy, error, needsConnect, load };
}
function CalendarOptions({ items }: { items: Calendar[] }) {
  return (
    <>
      {items.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </>
  );
}
function Home({ user, shortcuts }: { user: User; shortcuts: Shortcut[] }) {
  const navigate = useNavigate();
  const [editing, setEditing] = useState<Shortcut | null | undefined>(
      undefined,
    ),
    [copied, setCopied] = useState<string | null>(null),
    [removing, setRemoving] = useState<string | null>(null),
    [error, setError] = useState("");
  const shortcutToRemove = shortcuts.find((s) => s.id === removing);
  const editorTrigger = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 3000);
    return () => window.clearTimeout(timer);
  }, [copied]);
  async function remove(s: Shortcut) {
    try {
      await deleteDoc(doc(db!, "users", user.uid, "shortcuts", s.id));
    } catch (e) {
      setError(message(e));
    }
  }
  return (
    <main className="dashboard">
      <section className="section-top">
        <h1>Your logbook</h1>
        <Link to="/log" className="primary wide">
          <Icon name="plus" /> Log event
        </Link>
      </section>
      <div className="section-heading">
        <h2>Shortcuts</h2>
        <button className="secondary" onClick={e => { editorTrigger.current = e.currentTarget; setEditing(null); }}>
          <Icon name="plus" /> Add shortcut
        </button>
      </div>
      {!shortcuts.length ? (
        <div className="empty">
          <span className="empty-icon"><Icon name="bolt" /></span>
          <strong>No shortcuts yet</strong>
          <p>Create shortcuts for the moments you log often.</p>
        </div>
      ) : (
        <div className="shortcut-list">
          {shortcuts.map((s) => (
            <article className="shortcut" key={s.id}>
              <Link to={shortcutLink(s)} className="shortcut-title" onClick={e => {
                if (!s.autoLog || !e.nativeEvent.isTrusted || e.defaultPrevented ||
                    e.button !== 0 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ||
                    window.top !== window.self || document.visibilityState !== "visible") return;
                e.preventDefault();
                const token = armShortcutIntent(user.uid, s);
                navigate(shortcutLink(s), { state: { autoIntent: token } });
              }}>
                <span className="shortcut-main"><strong>{s.title}</strong>
                <small>{s.defaultDurationMinutes || 0} min{s.defaultOffsetMinutes ? " · " + (s.defaultOffsetMinutes > 0 ? "+" : "") + s.defaultOffsetMinutes + " min offset" : ""} · {s.autoLog ? "Auto-log" : "Tap to log"}</small></span>
                <Icon name={s.autoLog ? "bolt" : "arrow"} className="icon shortcut-arrow" />
              </Link>
              <div className="actions">
                <button
                  aria-label={copied === s.id ? "Copied link for " + s.title : "Copy link for " + s.title}
                  onClick={async () => {
                    setCopied(null);
                    setError("");
                    try {
                      await navigator.clipboard.writeText(
                        window.location.origin + shortcutLink(s),
                      );
                      setCopied(s.id);
                    } catch {
                      setError("Could not copy the link.");
                    }
                  }}
                >
                  <Icon name={copied === s.id ? "check" : "copy"} /> {copied === s.id ? "Copied" : "Copy link"}
                </button>
                <CaptureTools shortcut={s} />
                <button aria-label={"Edit " + s.title} onClick={e => { editorTrigger.current = e.currentTarget; setEditing(s); }}><Icon name="edit" /> Edit</button>
                <button className="danger-quiet" aria-label={"Delete " + s.title} onClick={() => setRemoving(s.id)}><Icon name="trash" /> Delete</button>
              </div>
            </article>
          ))}
        </div>
      )}
      <p className="sr-only" role="status">{copied ? "Link copied." : ""}</p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {shortcutToRemove && (
        <ConfirmDialog
          title="Delete this shortcut?"
          message={"“" + shortcutToRemove.title + "” will be deleted. Existing bookmarks will still prefill the title."}
          confirmLabel="Delete shortcut"
          onCancel={() => setRemoving(null)}
          onConfirm={() => { setRemoving(null); void remove(shortcutToRemove); }}
        />
      )}
      {editing !== undefined && (
        <ShortcutForm
          user={user}
          key={editing?.id ?? "new"}
          editing={editing}
          order={Math.max(-1, ...shortcuts.map((s) => s.order)) + 1}
          close={() => {
            setEditing(undefined);
            requestAnimationFrame(() => editorTrigger.current?.focus());
          }}
        />
      )}
    </main>
  );
}
function ShortcutForm({
  user,
  editing,
  order,
  close,
}: {
  user: User;
  editing: Shortcut | null;
  order: number;
  close: () => void;
}) {
  const c = useCalendars(),
    [title, setTitle] = useState(editing?.title ?? ""),
    [duration, setDuration] = useState(editing?.defaultDurationMinutes ?? 0),
    [offset, setOffset] = useState(editing?.defaultOffsetMinutes ?? 0),
    [calendarId, setCalendarId] = useState(editing?.calendarId ?? ""),
    [autoLog, setAutoLog] = useState(editing?.autoLog === true),
    [error, setError] = useState(""),
    [saving, setSaving] = useState(false);
  async function save(e: FormEvent) {
    e.preventDefault();
    if (
      !title.trim() ||
      !Number.isSafeInteger(duration) ||
      duration < 0 ||
      duration > 10080 ||
      !Number.isSafeInteger(offset) || Math.abs(offset) > OFFSET_LIMIT
    )
      return;
    setSaving(true);
    setError("");
    try {
      const fields = {
        title: title.trim(),
        defaultDurationMinutes: duration,
        defaultOffsetMinutes: offset,
        calendarId: calendarId || null,
        autoLog,
        order: editing?.order ?? order,
      };
      if (editing)
        await updateDoc(
          doc(db!, "users", user.uid, "shortcuts", editing.id),
          fields,
        );
      else
        await addDoc(collection(db!, "users", user.uid, "shortcuts"), {
          ...fields,
          createdAt: serverTimestamp(),
        });
      close();
    } catch (e) {
      setError(message(e));
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className="panel shortcut-editor" aria-label="Shortcut editor">
      <h2>{editing ? "Edit shortcut" : "New shortcut"}</h2>
      <form onSubmit={save}>
        <label>
          Title
          <input
            autoFocus
            required
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <div className="shortcut-time">
        <label>
          Default duration (minutes)
          <MinutesInput
            min={0}
            max={10080}
            value={duration}
            onChange={setDuration}
          />
        </label>
        <label>
          Time offset (minutes)
          <MinutesInput
            min={-OFFSET_LIMIT}
            max={OFFSET_LIMIT}
            value={offset}
            onChange={setOffset}
          />
          <span className="muted small">Negative = earlier, positive = later, 0 = automatic.</span>
        </label>
        </div>
        <label>
          Calendar override
          <SelectField
            value={calendarId}
            onChange={(e) => setCalendarId(e.target.value)}
          >
            <option value="">Use default calendar</option>
            {calendarId && !c.calendars.some((x) => x.id === calendarId) && (
              <option value={calendarId}>Saved calendar</option>
            )}
            <CalendarOptions items={c.calendars} />
          </SelectField>
        </label>
        <label className="toggle">
          <input type="checkbox" checked={autoLog} onChange={e => setAutoLog(e.target.checked)} />
          Auto-log without confirmation
        </label>
        <p className="muted small toggle-help">Selecting this shortcut or opening its confirmed bookmark or installed shortcut can log immediately when Calendar is connected. Use confirmed links only from sources you trust. Reconnect restores a draft for review.</p>
        {c.error && (
          <p className="muted small">
            Calendar list unavailable. You can save without an override.
          </p>
        )}
        {error && <p role="alert" className="error">{error}</p>}
        <div className="button-row">
          <button className="secondary" onClick={close} type="button">
            Cancel
          </button>
          <button className="primary" disabled={saving}>
            {saving ? "Saving…" : "Save shortcut"}
          </button>
        </div>
      </form>
    </section>
  );
}
function Log({
  user,
  settings,
  shortcuts,
}: {
  user: User;
  settings: Settings;
  shortcuts: Shortcut[];
}) {
  const route = useLocation(),
    navigate = useNavigate(),
    c = useCalendars();
  const navigationType = useNavigationType();
  const params = new URLSearchParams(route.search);
  const returned = params.has("oauth");
  type Receipt = { htmlLink?: string; summary: string; calendar: string; dateTime: string };
  type Resume = { draft: Draft; id: string; manifestSearch?: string };
  type LogState = { autoIntent?: string; uid: string; logKey: string; pending?: Resume; shared?: Pick<Draft, "title" | "notes">; manifestSearch?: string };
  const history = route.state as LogState | null;
  const ownedHistory = history?.uid === user.uid ? history : null;
  const [restored] = useState<Resume | null>(() => {
    if (ownedHistory?.pending) return ownedHistory.pending;
    if (returned) {
      try { return JSON.parse(sessionStorage.getItem(draftKey(user.uid)) || "null"); }
      catch { /* storage may be blocked */ }
    }
    return null;
  });
  const [draft, setDraft] = useState<Draft>(() => {
    if (restored) return restored.draft;
    const initial = { ...initialDraft(route.search, settings, shortcuts), ...ownedHistory?.shared };
    if (initial.title && !requestsAutoLog(route.search)) initial.notes = notesForAppend(initial.notes);
    return initial;
  });
  const [eventId, setEventId] = useState(() => restored?.id ?? crypto.randomUUID().replaceAll("-", ""));
  const [locState, setLocState] = useState(""),
    [error, setError] = useState(""),
    [saving, setSaving] = useState(false),
    [success, setSuccess] = useState<Receipt | null>(null),
    [connecting, setConnecting] = useState(false);
  const externalReferrer = document.referrer && new URL(document.referrer).origin !== window.location.origin;
  const [armed, setArmed] = useState(() => shouldArmAuto({
    search: route.search, uid: user.uid, token: history?.autoIntent, consumed: !!ownedHistory || !!restored,
    topLevel: window.top === window.self, navigationType, shortcuts,
    trustedSource: !externalReferrer || navigationType === "PUSH" || route.state?.emailContinuation === true,
  }));
  const [gpsReady, setGpsReady] = useState(!settings.autoCaptureLocation || params.has("location") || !!restored || !!success);
  const [visible, setVisible] = useState(document.visibilityState === "visible");
  const titleRef = useRef<HTMLInputElement>(null),
    notesRef = useRef<HTMLTextAreaElement>(null),
    receiptRef = useRef<HTMLHeadingElement>(null),
    locationGeneration = useRef(0),
    inflight = useRef(false),
    attempt = useRef(!!ownedHistory?.pending),
    autoStarted = useRef(false),
    mounted = useRef(true);
  const selectedCalendar = resolveCalendar(draft.calendarId, c.calendars, draft.calendarNameLookup === true);
  const logKey = ownedHistory?.logKey ?? route.key;
  const manifestParams = new URLSearchParams();
  if (params.has("entry") && !["duration", "offset", "location", "notes", "calendar"].some(k => params.has(k))) {
    for (const k of ["entry", "shortcut"]) if (params.has(k)) manifestParams.set(k, params.get(k)!);
    if (requestsAutoLog(route.search)) manifestParams.set("confirm", "true");
  }
  const manifestSearch = restored?.manifestSearch ?? ownedHistory?.manifestSearch ??
    (manifestParams.size ? "?" + manifestParams : undefined);
  function saveHistory(next: Partial<LogState>) {
    navigate("/log", { replace: true, state: { uid: user.uid, logKey, manifestSearch, ...next } });
  }
  function reviewInstead(nextDraft = draft) {
    setArmed(false);
    saveHistory({ pending: { draft: nextDraft, id: eventId, manifestSearch } });
    removeSaved(user.uid);
  }
  const update = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    const next = updateDraft(draft, key, value);
    if (armed) reviewInstead(next);
    if (attempt.current) {
      attempt.current = false;
      setEventId(crypto.randomUUID().replaceAll("-", ""));
    }
    setDraft((d) => updateDraft(d, key, value));
  };
  function gps() {
    const generation = ++locationGeneration.current;
    if (!navigator.geolocation) {
      setLocState("GPS unavailable");
      setGpsReady(true);
      return;
    }
    setLocState("Finding location…");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        if (generation !== locationGeneration.current) return;
        setDraft(d => ({ ...d, location: p.coords.latitude.toFixed(5) + ", " + p.coords.longitude.toFixed(5) }));
        setGpsReady(true);
        setLocState("Location captured");
      },
      () => {
        if (generation === locationGeneration.current) {
          setLocState("Location unavailable — enter manually if desired");
          setGpsReady(true);
        }
      },
      { timeout: 8000, maximumAge: 30000 },
    );
  }
  useEffect(() => {
    mounted.current = true;
    if (success) return () => { mounted.current = false; };
    const stopNotesScroll = notesRef.current ? keepNotesVisible(notesRef.current) : () => {};
    if (ownedHistory?.shared) saveHistory({});
    if (!armed && draft.title && notesRef.current) {
      const notes = notesRef.current;
      notes.focus();
      notes.setSelectionRange(notes.value.length, notes.value.length);
      notes.scrollTop = notes.scrollHeight;
      notes.closest("label")?.scrollIntoView({ block: "start", behavior: "instant" });
    } else if (!armed) titleRef.current?.focus();
    if (settings.autoCaptureLocation && !restored && !params.has("location")) gps();
    // Auto-logging may use a quick GPS fix, but never wait indefinitely.
    const timer = window.setTimeout(() => setGpsReady(true), 1500);
    const onVisibility = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      mounted.current = false;
      stopNotesScroll();
      locationGeneration.current++;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
  async function reconnect() {
    setConnecting(true);
    setError("");
    try {
      sessionStorage.setItem(draftKey(user.uid), JSON.stringify({
        draft, id: eventId, manifestSearch,
      }));
      // Consume the original link before leaving; Back must not auto-log it.
      saveHistory({ pending: { draft, id: eventId, manifestSearch } });
      setArmed(false);
      // Do not send free-form query contents through OAuth state or callback URLs.
      await connect("/log");
    } catch (e) {
      setError(message(e));
      setConnecting(false);
    }
  }
  async function submit() {
    if (inflight.current || !selectedCalendar || c.busy || c.error || success) return;
    inflight.current = true;
    setArmed(false);
    setSaving(true);
    setError("");
    locationGeneration.current++;
    setLocState("");
    attempt.current = true;
    const current = { ...draft, calendarId: selectedCalendar, calendarNameLookup: false };
    setDraft(current);
    // Replace this history entry before the write; a reload can recover the
    // exact draft and event ID, but must never automatically send it again.
    try {
      saveHistory({ pending: { draft: current, id: eventId, manifestSearch } });
      const event = eventPayload(current, eventId),
        result = await api<{ htmlLink?: string; summary: string }>(
          "events", "POST", { calendarId: current.calendarId, event },
        );
      removeSaved(user.uid);
      if (!mounted.current) return;
      const receipt = {
        ...result,
        calendar: c.calendars.find(x => x.id === current.calendarId)?.name || current.calendarId,
        dateTime: current.dateTime,
      };
      setSuccess(receipt);
      // Keep success local. A fresh /log load has no pending write.
      saveHistory({});
    } catch (e) {
      if (mounted.current) {
        setError(message(e));
        if (e instanceof ApiError && e.status === 428) c.load();
      }
    } finally {
      if (mounted.current) setSaving(false);
      inflight.current = false;
    }
  }
  useEffect(() => {
    const decision = autoLogDecision({
      armed, started: autoStarted.current, success: !!success, busy: c.busy, visible,
      error: !!c.error, needsConnect: c.needsConnect, selectedCalendar: !!selectedCalendar,
      validShortcut: !params.has("shortcut") || shortcuts.some(s => s.id === params.get("shortcut") && (history?.autoIntent === undefined || s.autoLog === true)),
      gpsReady,
    });
    if (decision === "wait") return;
    if (decision === "submit") {
      autoStarted.current = true;
      void submit();
      return;
    }
    reviewInstead();
    if (decision === "calendar") setError("Choose a writable calendar before logging.");
    if (decision === "shortcut") setError("This shortcut is unavailable. Review the entry before logging.");
  }, [armed, c.busy, c.error, c.needsConnect, selectedCalendar, gpsReady, visible, success, shortcuts]);
  useEffect(() => { if (success) receiptRef.current?.focus(); }, [success]);
  if (success)
    return (
      <main className="receipt-page">
        <section className="panel confirmation">
          <div className="check"><Icon name="check" /></div>
          <h1 ref={receiptRef} tabIndex={-1}>Logged.</h1>
          <p className="receipt-details">
            <strong>{success.summary}</strong>
            <span><Icon name="calendar" />{success.calendar}</span>
            <time dateTime={success.dateTime}>
            {new Date(success.dateTime).toLocaleString([], {
              ...(success.dateTime.slice(0, 10) !== localInput().slice(0, 10) ? {month: "short", day: "numeric", year: "numeric"} : {}),
              hour: "numeric",
              minute: "2-digit",
            })}
            </time>
          </p>
          {success.htmlLink && (
            <a
              className="secondary wide"
              href={success.htmlLink}
              target="_blank"
              rel="noreferrer"
            >
              Open in Google Calendar <Icon name="external" />
            </a>
          )}
          <button
            className="primary wide"
            onClick={() => {
              removeSaved(user.uid);
              navigate("/log", { replace: true, state: null });
            }}
          >
            <Icon name="plus" /> Log another
          </button>
          <Link to="/" className="quiet">
            Home
          </Link>
        </section>
      </main>
    );
  return (
    <main className="log-page">
      <Link className="quiet back-link" to="/">
        <Icon name="back" /> Home
      </Link>
      <h1>Log event</h1>
      {armed && <div role="status" className="info auto-notice"><span className="spinner" aria-hidden="true" /> <span>Preparing to log automatically.</span> <button type="button" className="quiet" onClick={() => reviewInstead()}>Review instead</button></div>}
      <form className="panel log-panel" aria-busy={saving} onSubmit={e => { e.preventDefault(); void submit(); }}>
        <fieldset disabled={saving} className="log-fields">
        <label className="entry-title">
          Log entry
          <input
            ref={titleRef}
            required
            maxLength={200}
            placeholder="What happened?"
            value={draft.title}
            onChange={(e) => update("title", e.target.value)}
          />
        </label>
        <label>
          Calendar
          <SelectField
            value={selectedCalendar ?? ""}
            onChange={(e) => update("calendarId", e.target.value)}
            disabled={c.busy || !!c.error}
          >
            {!selectedCalendar && <option value="">Choose a writable calendar</option>}
            <CalendarOptions items={c.calendars} />
          </SelectField>
        </label>
        {c.busy && <p className="muted small inline-status" role="status"><span className="spinner" aria-hidden="true" /> Loading calendars…</p>}
        {c.error && (
          <div className="notice calendar-notice" role="alert">
            {c.error}{" "}
            {c.needsConnect ? (
              <button
                type="button"
                className="secondary"
                disabled={connecting}
                onClick={reconnect}
              >
                {connecting ? "Connecting…" : "Connect Calendar"}
              </button>
            ) : (
              <button className="secondary" type="button" onClick={c.load}>
                Retry
              </button>
            )}
          </div>
        )}
        <div className="log-time">
        <label>
          Date &amp; time
          <input
            required
            type="datetime-local"
            value={draft.dateTime}
            onChange={(e) => update("dateTime", e.target.value)}
          />
        </label>
        <label>
          Duration (minutes)
          <MinutesInput
            min={0}
            max={10080}
            value={draft.duration}
            onChange={(value) => update("duration", value)}
          />
        </label>
        </div>
        <div className="pills" role="group" aria-label="Duration presets">
          {[0, 15, 30, 60].map((n) => (
            <button
              type="button"
              key={n}
              aria-pressed={draft.duration === n}
              onClick={() => update("duration", n)}
            >
              {n === 0 ? "0 min" : n + " min"}
            </button>
          ))}
        </div>
        <label>
          Location <span className="optional">optional</span>
          <input
            value={draft.location}
            maxLength={LOCATION_LIMIT}
            placeholder="Coordinates or place"
            onChange={(e) => {
              locationGeneration.current++;
              setLocState("");
              update("location", e.target.value);
            }}
          />
        </label>
        <div className="button-row location-actions">
          <button type="button" className="quiet" onClick={() => { update("location", draft.location); gps(); }}>
            <Icon name="pin" /> Refresh GPS
          </button>
          <button
            type="button"
            className="quiet"
            onClick={() => {
              locationGeneration.current++;
              setLocState("");
              update("location", "");
            }}
          >
            Clear
          </button>
        </div>
        {locState && (
          <p className="small muted" role="status">
            {locState}
          </p>
        )}
        <label className="log-notes">
          Notes <span className="optional">optional</span>
          <textarea
            ref={notesRef}
            rows={6}
            maxLength={NOTES_LIMIT}
            value={draft.notes}
            placeholder="Anything else?"
            onChange={(e) => update("notes", e.target.value)}
          />
        </label>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button
          className="primary wide submit-log"
          disabled={
            saving ||
            c.busy ||
            !!c.error ||
            !selectedCalendar
          }
        >
          {saving ? <><span className="spinner" aria-hidden="true" /> Logging…</> : <><Icon name="check" /> Log event</>}
        </button>
        </fieldset>
      </form>
    </main>
  );
}
function Preferences({ user, settings }: { user: User; settings: Settings }) {
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState(false), [deletionError, setDeletionError] = useState("");
  const [question, setQuestion] = useState<"account" | "calendar" | null>(null);
  // A question asked about one account must never act on another.
  useEffect(() => setQuestion(null), [user.uid]);
  const c = useCalendars(),
    [error, setError] = useState(""),
    [status, setStatus] = useState(""),
    [saving, setSaving] = useState(false);
  async function save(next: Settings) {
    setSaving(true);
    setError("");
    try {
      await setDoc(doc(db!, "users", user.uid), {
        ...next,
        updatedAt: serverTimestamp(),
      });
      setStatus("Preferences saved.");
    } catch (e) {
      setError(message(e));
    } finally {
      setSaving(false);
    }
  }
  async function removeAccount() {
    setDeleting(true);
    setDeletionError("");
    try {
      await api("account", "DELETE");
      removeSaved(user.uid);
      await signOut(auth!);
      navigate("/", { replace: true });
    } catch (e) {
      setDeletionError(message(e));
      setDeleting(false);
    }
  }
  async function disconnect() {
    try {
      await api("connection", "DELETE");
      c.load();
    } catch (e) {
      setError(message(e));
    }
  }
  return (
    <main className="settings-page">
      <Link className="quiet back-link" to="/">
        <Icon name="back" /> Home
      </Link>
      <h1>Settings</h1>
      <section className="panel">
        <div className="profile">
          {user.photoURL ? (
            <img
              className="profile-photo"
              src={user.photoURL}
              alt=""
              referrerPolicy="no-referrer"
            />
          ) : <span className="profile-fallback"><Icon name="user" /></span>}
          <div>
            <strong>{user.displayName || "Your account"}</strong>
            <p className="muted small">{user.email}</p>
          </div>
        </div>
        <button
          className="secondary wide"
          onClick={async () => {
            removeSaved(user.uid);
            await signOut(auth!);
          }}
        >
          <Icon name="logout" /> Sign out
        </button>
      </section>
      <section className="panel">
        <h2>Logging preferences</h2>
        <label>
          Default calendar
          <SelectField
            value={settings.defaultCalendarId || "primary"}
            disabled={saving || c.busy || !!c.error}
            onChange={(e) =>
              void save({ ...settings, defaultCalendarId: e.target.value })
            }
          >
            {!c.calendars.some(
              (x) => x.id === (settings.defaultCalendarId || "primary"),
            ) && (
              <option value={settings.defaultCalendarId || "primary"}>
                {settings.defaultCalendarId
                  ? "Saved calendar (unavailable)"
                  : "Primary calendar"}
              </option>
            )}
            <CalendarOptions items={c.calendars} />
          </SelectField>
        </label>
        <label className="toggle">
          <input
            type="checkbox"
            checked={settings.autoCaptureLocation}
            disabled={saving}
            onChange={(e) =>
              void save({ ...settings, autoCaptureLocation: e.target.checked })
            }
          />{" "}
          Auto-fill current GPS coordinates
        </label>
        {c.busy && <p className="muted small inline-status" role="status"><span className="spinner" aria-hidden="true" /> Loading calendars…</p>}
        {c.error && <p className="error" role="alert">{c.error}</p>}
        {c.needsConnect ? (
          <button
            className="primary wide"
            onClick={() =>
              void connect("/settings").catch((e) => setError(message(e)))
            }
          >
            Connect Google Calendar
          </button>
        ) : !c.busy && !c.error ? (
          <button className="secondary wide" onClick={() => setQuestion("calendar")}>
            Disconnect Google Calendar
          </button>
        ) : null}
        {status && (
          <p role="status" className="success">
            {status}
          </p>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
      </section>
      <section className="panel danger-zone">
        <h2>Account deletion</h2>
        <p className="muted small">Permanently remove your account, shortcuts, preferences and Calendar authorization. Google Calendar events you already logged stay on your calendar. A recent sign-in is required.</p>
        <button className="danger-button wide" disabled={deleting} onClick={() => setQuestion("account")}>
          {deleting ? <><span className="spinner" aria-hidden="true" /> Deleting account…</> : <><Icon name="trash" /> Delete account</>}
        </button>
        {deletionError && <p className="error" role="alert">{deletionError}</p>}
      </section>
      {question === "calendar" && (
        <ConfirmDialog
          title="Disconnect Google Calendar?"
          message="Captain’s Log will lose its Calendar authorization. Your existing events will remain."
          confirmLabel="Disconnect"
          onCancel={() => setQuestion(null)}
          onConfirm={() => { setQuestion(null); void disconnect(); }}
        />
      )}
      {question === "account" && (
        <ConfirmDialog
          title="Permanently delete your account?"
          message="Your Captain’s Log account, preferences and shortcuts will be deleted. Existing Google Calendar events will remain."
          confirmLabel="Delete account"
          onCancel={() => setQuestion(null)}
          onConfirm={() => { setQuestion(null); void removeAccount(); }}
        />
      )}
      <a href="/privacy/" className="quiet">
        Privacy
      </a>
    </main>
  );
}
export default function SignedIn({ user }: { user: User }) {
  const p = usePreferences(user.uid);
  const loc = useLocation();
  if (p.error)
    return (
      <main>
        <p className="error" role="alert">Could not load your account. {p.error}</p>
        <button className="secondary" onClick={() => location.reload()}>
          Retry
        </button>
      </main>
    );
  if (!p.ready)
    return (
      <main className="loading-screen">
        <p role="status"><span className="spinner" aria-hidden="true" /> Loading your logbook…</p>
      </main>
    );
  return (
    <Routes>
      <Route path="/" element={<Home user={user} shortcuts={p.shortcuts} />} />
      <Route
        path="/log"
        element={
          <Log
            key={loc.state?.uid === user.uid ? loc.state.logKey ?? loc.key : loc.key}
            user={user}
            settings={p.settings}
            shortcuts={p.shortcuts}
          />
        }
      />
      <Route path="/review" element={<DailyReview settings={p.settings} />} />
      <Route
        path="/settings"
        element={<Preferences user={user} settings={p.settings} />}
      />
      <Route
        path="*"
        element={
          <main><section className="panel confirmation"><h1>Page not found</h1><Link className="primary wide" to="/">Return home</Link></section></main>
        }
      />
    </Routes>
  );
}
