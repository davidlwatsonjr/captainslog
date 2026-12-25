import React, { useEffect, useState, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
  NavLink,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  auth,
  configured,
  login,
  api,
  apiBase,
  sendEmailLink,
  finishEmailLink,
  savedEmail,
  isEmailLink,
} from "./firebase";
import { sharedDraft } from "./capture";
import { requestsAutoLog } from "./domain";
import { cleanAuthPath } from "./auth-link";
import { calendarConnectionError } from "./oauth-result";
import "./style.css";
import { Icon } from "./icons";
import { ReleaseVersion, UpdateNotice } from "./Release";
// Discard any unrelated query parameters on a share launch, including confirm.
let share = location.pathname === "/log" && location.hash.startsWith("#share=")
  ? sharedDraft(new URLSearchParams(location.hash.slice(7))) : null;
if (share) history.replaceState(null, "", "/log");
if ("serviceWorker" in navigator) {
  void navigator.serviceWorker.register("/share/worker.js").catch(() => {
    // Ordinary capture remains available when the browser blocks workers.
  });
}
const SignedIn = lazy(() => import("./signed-in"));
const message = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong. Try again.";
function useAccount() {
  const [user, setUser] = useState<User | null>(null),
    [loading, setLoading] = useState(configured);
  useEffect(
    () =>
      auth
        ? onAuthStateChanged(auth, (u) => {
            setUser(u);
            setLoading(false);
          })
        : undefined,
    [],
  );
  return { user, loading };
}
function Header({ user }: { user: User | null }) {
  return (
    <header>
      <div className="header-inner">
        <Link to="/" className="brand">
          <img src="/icon-192.png" alt="" /> <span>Captain’s Log</span>
        </Link>
        {user && (
          <nav aria-label="Main navigation">
            <NavLink to="/log" aria-label="Log event" className="nav-action">
              <Icon name="plus" /> <span>Log</span>
            </NavLink>
            <NavLink to="/review" aria-label="Review daily log" className="nav-action">
              <Icon name="calendar" /> <span>Review</span>
            </NavLink>
            <NavLink to="/settings" aria-label="Settings" className="nav-action">
              {user.photoURL ? (
                <img
                  className="avatar"
                  src={user.photoURL}
                  alt=""
                  referrerPolicy="no-referrer"
                />
              ) : (
                <Icon name="user" />
              )}
              <span className="nav-settings-label">Settings</span>
            </NavLink>
          </nav>
        )}
      </div>
    </header>
  );
}
function Landing({ completing = false }: { completing?: boolean }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState(completing ? savedEmail() : ""),
    [sent, setSent] = useState(false);
  const [working, setWorking] = useState(false),
    [error, setError] = useState("");
  return (
    <main className="landing">
      <section className="landing-intro">
      <img src="/icon-192.png" alt="" className="hero-icon" />
      <h1>
        A moment worth logging.
      </h1>
      <p className="lede">
        Keep a timestamped record of everyday life and review your calendar by day, right in your Google Calendar.
      </p>
      </section>
      <section className="panel sign-in-panel" aria-labelledby="sign-in-heading">
      <h2 id="sign-in-heading">{completing ? "Complete sign-in" : "Sign in"}</h2>
      {!completing && (
        <button
          className="primary wide"
          disabled={working || !configured}
          onClick={async () => {
            setWorking(true);
            setError("");
            try {
              await login();
            } catch (e) {
              setError(message(e));
            } finally {
              setWorking(false);
            }
          }}
        >
          {working ? <><span className="spinner" aria-hidden="true" /> Signing in…</> : "Sign in with Google"}
        </button>
      )}
      {!completing && <div className="auth-divider"><span>or</span></div>}
      <form
        className="email-signin"
        onSubmit={async (event) => {
          event.preventDefault();
          setWorking(true);
          setError("");
          try {
            if (completing) {
              const target = cleanAuthPath(window.location.href);
              await finishEmailLink(email.trim());
              navigate(target, { replace: true, state: { emailContinuation: true } });
            } else {
              await sendEmailLink(email.trim());
              setSent(true);
            }
          } catch (e) {
            setError(message(e));
          } finally {
            setWorking(false);
          }
        }}
      >
        <label htmlFor="signin-email">
          {completing
            ? "Confirm the email address used to sign in"
            : "Email address"}
        </label>
        <input
          id="signin-email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setSent(false);
          }}
          placeholder="Email address"
        />
        <button
          className="secondary wide"
          disabled={working || !configured}
          type="submit"
        >
          {completing
            ? "Complete sign-in"
            : sent
              ? "Send another link"
              : "Email me a sign-in link"}
        </button>
        {sent && (
          <p className="success" role="status">
            Check your inbox for a sign-in link.
          </p>
        )}
      </form>
      {!configured && (
        <p className="notice">Firebase setup is required before signing in.</p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p className="muted small privacy-note">
        Your event details go to your selected Google Calendar. Your preferences
        and shortcuts are saved to your account.
      </p>
      <a href="/privacy/" className="quiet">
        Privacy policy
      </a>
      </section>
    </main>
  );
}
function App() {
  const [incoming, setIncoming] = useState(share);
  const { user, loading } = useAccount(),
    loc = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (incoming && user) {
      share = null;
      setIncoming(null);
      if (loc.pathname === "/log") navigate("/log", { replace: true, state: { shared: incoming, uid: user.uid, logKey: loc.key } });
    }
  }, [incoming, user, loc, navigate]);
  const query = new URLSearchParams(loc.search);
  const ticket = query.get("oauth") === "complete" ? query.get("ticket") : null;
  const emailLink = isEmailLink();
  useEffect(() => {
    if (!user || !ticket || emailLink) return;
    let active = true;
    api("oauth/complete", "POST", { ticket })
      .then(() => {
        if (!active) return;
        const url = new URL(window.location.href);
        url.searchParams.delete("ticket");
        url.searchParams.set("oauth", "connected");
        url.searchParams.delete("oauthReason");
        navigate(url.pathname + url.search, { replace: true });
      })
      .catch(() => {
        if (!active) return;
        const url = new URL(window.location.href);
        url.searchParams.delete("ticket");
        url.searchParams.set("oauth", "failed");
        url.searchParams.set("oauthReason", "ticket_completion_failed");
        navigate(url.pathname + url.search, { replace: true });
      });
    return () => {
      active = false;
    };
  }, [user?.uid, ticket, emailLink, navigate]);
  useEffect(() => {
    const link = document.getElementById(
      "app-manifest",
    ) as HTMLLinkElement | null;
    if (!link) return;
    if (loc.pathname === "/log" && apiBase && (loc.search || loc.state?.manifestSearch)) {
      const p = new URLSearchParams(loc.search || (loc.state?.uid === user?.uid ? loc.state?.manifestSearch : "") || ""),
        q = new URLSearchParams();
      // Custom free-form query values belong in private bookmarks, not a public manifest request.
      if (["duration", "offset", "location", "notes", "calendar"].some(k => p.has(k))) {
        link.href = "/manifest.json";
        return;
      }
      for (const k of ["entry", "shortcut"]) if (p.has(k)) q.set(k, p.get(k)!);
      if (requestsAutoLog("?" + p)) q.set("confirm", "true");
      link.crossOrigin = "anonymous";
      link.href = apiBase + "/api/manifest?" + q;
    } else link.href = "/manifest.json";
  }, [loc.pathname, loc.search, loc.state?.manifestSearch, user?.uid]);
  return (
    <>
      <Header user={user} />
      {user && calendarConnectionError(loc.search) && (
        <div className="global-alert"><p role="alert" className="error">{calendarConnectionError(loc.search)}</p></div>
      )}
      {loading || (incoming && user) ? (
        <main className="loading-screen">
          <p role="status"><span className="spinner" aria-hidden="true" /> Opening your logbook…</p>
        </main>
      ) : emailLink ? (
        <Landing completing />
      ) : user && ticket ? (
        <main className="loading-screen">
          <p role="status"><span className="spinner" aria-hidden="true" /> Connecting your calendar…</p>
        </main>
      ) : user ? (
        <Suspense
          fallback={
            <main className="loading-screen">
              <p role="status"><span className="spinner" aria-hidden="true" /> Opening your logbook…</p>
            </main>
          }
        >
          <SignedIn key={user.uid} user={user} />
        </Suspense>
      ) : (
        <>
          {incoming && <p className="notice global-alert">Sign in with Google here to review your share. If using email, share again after sign-in.</p>}
          <Landing />
        </>
      )}
      <footer className="app-footer portfolio-footer">
        <span className="footer-identity">Captain’s Log · <ReleaseVersion /></span>
        <a href="/privacy/">Privacy Policy</a>
        <a href="https://davidlwatsonjr.com/" rel="noopener noreferrer" referrerPolicy="no-referrer">David Watson</a>
      </footer>
      <UpdateNotice />
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
