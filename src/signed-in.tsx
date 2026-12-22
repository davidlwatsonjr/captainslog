import React, { useEffect, useState, useRef, type FormEvent } from "react";
import {
  Routes,
  Route,
  Link,
  useLocation,
  useNavigate,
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
  shortcutLink,
  eventPayload,
  type Settings,
  type Shortcut,
  type Draft,
  type Calendar,
} from "./domain";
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
        setReady((r) => [true, r[1]]);
      },
      (e) => setError(message(e)),
    );
    const off2 = onSnapshot(
      query(collection(db!, "users", uid, "shortcuts"), orderBy("order")),
      (snap) => {
        setShortcuts(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Shortcut),
        );
        setReady((r) => [r[0], true]);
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
  const [editing, setEditing] = useState<Shortcut | null | undefined>(
      undefined,
    ),
    [toast, setToast] = useState(""),
    [error, setError] = useState("");
  async function remove(s: Shortcut) {
    if (
      !window.confirm(
        "Delete “" +
          s.title +
          "”? Existing bookmarks will still prefill the title.",
      )
    )
      return;
    try {
      await deleteDoc(doc(db!, "users", user.uid, "shortcuts", s.id));
    } catch (e) {
      setError(message(e));
    }
  }
  return (
    <main>
      <section className="section-top">
        <p className="eyebrow">Your logbook</p>
        <h1>Ready when you are.</h1>
        <Link to="/log" className="primary wide">
          ＋ Log event
        </Link>
      </section>
      <div className="section-heading">
        <h2>Shortcuts</h2>
        <button className="secondary" onClick={() => setEditing(null)}>
          ＋ Add
        </button>
      </div>
      {!shortcuts.length ? (
        <div className="empty">
          Create shortcuts for the moments you log often.
        </div>
      ) : (
        <div className="shortcut-list">
          {shortcuts.map((s) => (
            <article className="shortcut" key={s.id}>
              <Link to={shortcutLink(s)} className="shortcut-title">
                <strong>{s.title}</strong>
                <small>{s.defaultDurationMinutes || 0} min · Tap to log</small>
              </Link>
              <div className="actions">
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        window.location.origin + shortcutLink(s),
                      );
                      setToast("Link copied.");
                    } catch {
                      setError("Could not copy the link.");
                    }
                  }}
                >
                  Copy link
                </button>
                <button onClick={() => setEditing(s)}>Edit</button>
                <button onClick={() => void remove(s)}>Delete</button>
              </div>
            </article>
          ))}
        </div>
      )}
      {toast && (
        <p className="success" role="status">
          {toast}
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {editing !== undefined && (
        <ShortcutForm
          user={user}
          editing={editing}
          order={Math.max(-1, ...shortcuts.map((s) => s.order)) + 1}
          close={() => setEditing(undefined)}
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
    [calendarId, setCalendarId] = useState(editing?.calendarId ?? ""),
    [error, setError] = useState(""),
    [saving, setSaving] = useState(false);
  async function save(e: FormEvent) {
    e.preventDefault();
    if (
      !title.trim() ||
      !Number.isSafeInteger(duration) ||
      duration < 0 ||
      duration > 10080
    )
      return;
    setSaving(true);
    setError("");
    try {
      const fields = {
        title: title.trim(),
        defaultDurationMinutes: duration,
        calendarId: calendarId || null,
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
    <section className="panel" aria-label="Shortcut editor">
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
        <label>
          Default duration (minutes)
          <input
            type="number"
            min={0}
            max={10080}
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value))}
          />
        </label>
        <label>
          Calendar override
          <select
            value={calendarId}
            onChange={(e) => setCalendarId(e.target.value)}
          >
            <option value="">Use default calendar</option>
            {calendarId && !c.calendars.some((x) => x.id === calendarId) && (
              <option value={calendarId}>Saved calendar</option>
            )}
            <CalendarOptions items={c.calendars} />
          </select>
        </label>
        {c.error && (
          <p className="muted small">
            Calendar list unavailable. You can save without an override.
          </p>
        )}
        {error && <p className="error">{error}</p>}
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
  const returned = new URLSearchParams(route.search).has("oauth");
  const restored = useRef<{ draft: Draft; id: string } | null>(null);
  if (returned && !restored.current) {
    try {
      restored.current = JSON.parse(
        sessionStorage.getItem(draftKey(user.uid)) || "null",
      );
    } catch {
      /* not available */
    }
  }
  const [draft, setDraft] = useState<Draft>(
    () =>
      restored.current?.draft ??
      initialDraft(route.search, settings, shortcuts),
  );
  const [eventId, setEventId] = useState(
    () => restored.current?.id ?? crypto.randomUUID().replaceAll("-", ""),
  );
  const [locState, setLocState] = useState(""),
    [error, setError] = useState(
      new URLSearchParams(route.search).get("oauth") === "failed"
        ? "Calendar connection was not completed. Reconnect to continue."
        : "",
    ),
    [saving, setSaving] = useState(false),
    [success, setSuccess] = useState<{
      htmlLink?: string;
      summary: string;
      calendar: string;
      dateTime: string;
    } | null>(null),
    [connecting, setConnecting] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null),
    notesRef = useRef<HTMLTextAreaElement>(null),
    locationGeneration = useRef(0),
    inflight = useRef(false),
    attempt = useRef(false);
  const update = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    if (attempt.current) {
      attempt.current = false;
      setEventId(crypto.randomUUID().replaceAll("-", ""));
    }
    setDraft((d) => ({ ...d, [key]: value }));
  };
  function gps() {
    const generation = ++locationGeneration.current;
    if (!navigator.geolocation) {
      setLocState("GPS unavailable");
      return;
    }
    setLocState("Finding location…");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        if (generation !== locationGeneration.current) return;
        update(
          "location",
          p.coords.latitude.toFixed(5) + ", " + p.coords.longitude.toFixed(5),
        );
        setLocState("Location captured");
      },
      () => {
        if (generation === locationGeneration.current)
          setLocState("Location unavailable — enter manually if desired");
      },
      { timeout: 8000, maximumAge: 30000 },
    );
  }
  useEffect(() => {
    if (returned) removeSaved(user.uid);
    (draft.title ? notesRef : titleRef).current?.focus();
    if (settings.autoCaptureLocation && !restored.current) gps();
    return () => {
      locationGeneration.current++;
    };
  }, []);
  async function reconnect() {
    setConnecting(true);
    setError("");
    try {
      sessionStorage.setItem(
        draftKey(user.uid),
        JSON.stringify({ draft, id: eventId }),
      );
      await connect(route.pathname + route.search);
    } catch (e) {
      setError(message(e));
      setConnecting(false);
    }
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (inflight.current) return;
    inflight.current = true;
    setSaving(true);
    setError("");
    locationGeneration.current++;
    setLocState("");
    attempt.current = true;
    try {
      const event = eventPayload(draft, eventId),
        result = await api<{ htmlLink?: string; summary: string }>(
          "events",
          "POST",
          { calendarId: draft.calendarId, event },
        );
      removeSaved(user.uid);
      setSuccess({
        ...result,
        calendar:
          c.calendars.find((x) => x.id === draft.calendarId)?.name ||
          draft.calendarId,
        dateTime: draft.dateTime,
      });
    } catch (e) {
      setError(message(e));
      if (e instanceof ApiError && e.status === 428) c.load();
    } finally {
      setSaving(false);
      inflight.current = false;
    }
  }
  if (success)
    return (
      <main>
        <section className="panel confirmation">
          <div className="check">✓</div>
          <h1>Logged.</h1>
          <p>
            <strong>{success.summary}</strong> to {success.calendar} at{" "}
            {new Date(success.dateTime).toLocaleTimeString([], {
              hour: "numeric",
              minute: "2-digit",
            })}
            .
          </p>
          {success.htmlLink && (
            <a
              className="secondary wide"
              href={success.htmlLink}
              target="_blank"
              rel="noreferrer"
            >
              Open in Google Calendar ↗
            </a>
          )}
          <button
            className="primary wide"
            onClick={() => {
              navigate("/log", { replace: true });
              setDraft(initialDraft("", settings, shortcuts));
              setSuccess(null);
              setEventId(crypto.randomUUID().replaceAll("-", ""));
              attempt.current = false;
              setTimeout(() => titleRef.current?.focus(), 0);
              if (settings.autoCaptureLocation) gps();
            }}
          >
            Log another
          </button>
          <Link to="/" className="quiet">
            Home
          </Link>
        </section>
      </main>
    );
  return (
    <main>
      <Link className="quiet" to="/">
        ‹ Home
      </Link>
      <h1>Log event</h1>
      <form className="panel" onSubmit={submit}>
        <label>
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
          <select
            value={draft.calendarId}
            onChange={(e) => update("calendarId", e.target.value)}
            disabled={c.busy || !!c.error}
          >
            {!c.calendars.some((x) => x.id === draft.calendarId) && (
              <option value={draft.calendarId}>
                {draft.calendarId === "primary"
                  ? "Primary calendar"
                  : "Saved calendar (unavailable)"}
              </option>
            )}
            <CalendarOptions items={c.calendars} />
          </select>
        </label>
        {c.busy && <p className="muted small">Loading calendars…</p>}
        {c.error && (
          <div className="notice">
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
          <input
            required
            type="number"
            inputMode="numeric"
            min={0}
            max={10080}
            value={draft.duration}
            onChange={(e) => update("duration", e.target.valueAsNumber || 0)}
          />
        </label>
        <div className="pills" aria-label="Duration presets">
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
            placeholder="Coordinates or place"
            onChange={(e) => {
              locationGeneration.current++;
              setLocState("");
              update("location", e.target.value);
            }}
          />
        </label>
        <div className="button-row location-actions">
          <button type="button" className="quiet" onClick={gps}>
            Refresh GPS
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
        <label>
          Notes <span className="optional">optional</span>
          <textarea
            ref={notesRef}
            rows={3}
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
          className="primary wide"
          disabled={
            saving ||
            c.busy ||
            !!c.error ||
            !c.calendars.some((x) => x.id === draft.calendarId)
          }
        >
          {saving ? "Logging…" : "Log event"}
        </button>
      </form>
    </main>
  );
}
function Preferences({ user, settings }: { user: User; settings: Settings }) {
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState(false), [deletionError, setDeletionError] = useState("");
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
    if (!confirm("Permanently delete your Captain’s Log account, preferences and shortcuts? Existing Google Calendar events will remain.")) return;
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
    if (
      !confirm(
        "Disconnect Calendar authorization? Your existing events will remain.",
      )
    )
      return;
    try {
      await api("connection", "DELETE");
      c.load();
    } catch (e) {
      setError(message(e));
    }
  }
  return (
    <main>
      <Link className="quiet" to="/">
        ‹ Home
      </Link>
      <h1>Settings</h1>
      <section className="panel">
        <div className="profile">
          {user.photoURL && (
            <img
              className="profile-photo"
              src={user.photoURL}
              alt=""
              referrerPolicy="no-referrer"
            />
          )}
          <div>
            <strong>{user.displayName || "Google account"}</strong>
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
          Sign out
        </button>
      </section>
      <section className="panel">
        <h2>Logging preferences</h2>
        <label>
          Default calendar
          <select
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
          </select>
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
        {c.error && <p className="notice">{c.error}</p>}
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
          <button className="secondary wide" onClick={() => void disconnect()}>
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
      <section className="panel">
        <h2>Account deletion</h2>
        <p className="muted small">Permanently remove your account, shortcuts, preferences and Calendar authorization. Google Calendar events you already logged stay on your calendar. A recent sign-in is required.</p>
        <button className="secondary wide" disabled={deleting} onClick={() => void removeAccount()}>
          {deleting ? "Deleting account…" : "Delete account"}
        </button>
        {deletionError && <p className="error" role="alert">{deletionError}</p>}
      </section>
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
        <p className="error">Could not load your account. {p.error}</p>
        <button className="secondary" onClick={() => location.reload()}>
          Retry
        </button>
      </main>
    );
  if (!p.ready)
    return (
      <main>
        <p role="status">Loading your logbook…</p>
      </main>
    );
  return (
    <Routes>
      <Route path="/" element={<Home user={user} shortcuts={p.shortcuts} />} />
      <Route
        path="/log"
        element={
          <Log
            key={loc.key}
            user={user}
            settings={p.settings}
            shortcuts={p.shortcuts}
          />
        }
      />
      <Route
        path="/settings"
        element={<Preferences user={user} settings={p.settings} />}
      />
      <Route
        path="*"
        element={
          <main>
            Page not found. <Link to="/">Home</Link>
          </main>
        }
      />
    </Routes>
  );
}
