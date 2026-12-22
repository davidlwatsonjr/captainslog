import React, { useEffect, useState, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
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
import { cleanAuthPath } from "./auth-link";
import "./style.css";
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
          <nav>
            <Link to="/log" aria-label="Log event">
              Log
            </Link>
            <Link to="/settings" aria-label="Settings">
              {user.photoURL ? (
                <img
                  className="avatar"
                  src={user.photoURL}
                  alt=""
                  referrerPolicy="no-referrer"
                />
              ) : (
                "Settings"
              )}
            </Link>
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
      <img src="/icon-192.png" alt="" className="hero-icon" />
      <h1>
        A moment worth
        <br /> logging.
      </h1>
      <p className="lede">
        Keep a timestamped record of everyday life, right in your Google
        Calendar.
      </p>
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
          {working ? "Signing in…" : "Sign in with Google"}
        </button>
      )}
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
              navigate(target, { replace: true });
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
            : "Or sign in with email"}
        </label>
        <input
          id="signin-email"
          aria-label="Email address"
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
      <p className="muted small">
        Your event details go to your selected Google Calendar. Your preferences
        and shortcuts are saved to your account.
      </p>
      <Link to="/privacy" className="quiet">
        Privacy
      </Link>
    </main>
  );
}
function Privacy() {
  return (
    <main>
      <Link to="/" className="quiet">
        ‹ Home
      </Link>
      <h1>Privacy</h1>
      <section className="panel">
        <p>
          Captain’s Log uses Google or email-link sign-in to identify your
          account, Firestore to store your logging preferences and shortcut
          presets, and Google Calendar to list writable calendars and create
          events you submit. Calendar access is authorized separately; refresh
          credentials stay encrypted on the server and are used to obtain
          short-lived access tokens. We do not copy calendar event history into
          Firestore.
        </p>
        <p>
          GPS is optional. Coordinates are sent to your selected calendar only
          when you submit an event. You can disable automatic GPS in Settings.
          Disconnect Calendar or revoke app access in your Google account to
          stop Calendar access. Signing out ends the app session.
        </p>
        <p>
          We use Google user data only to provide the logging features you
          request. We do not sell it, use it for advertising, or transfer it
          for unrelated purposes. Our use and transfer of information received
          from Google APIs adheres to the Google API Services User Data Policy,
          including its Limited Use requirements.
        </p>
        <p>
          Firebase and Google Cloud process account information and application
          data to operate the service. Preferences and shortcuts are retained
          while your account is active. Disconnecting Calendar removes the
          stored refresh credential after revocation. Events already written
          remain in your Google Calendar until you delete them there.
          Temporary authorization records expire after ten minutes.
        </p>
        <p>
          To request account and stored data deletion, or ask a privacy
          question, contact{" "}
          <a href="mailto:support@davidlwatsonjr.com">
            support@davidlwatsonjr.com
          </a>.
          See the{" "}
          <a href="https://developers.google.com/terms/api-services-user-data-policy">
            Google API Services User Data Policy
          </a>.
        </p>
      </section>
    </main>
  );
}
function App() {
  const { user, loading } = useAccount(),
    loc = useLocation();
  const navigate = useNavigate();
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
        navigate(url.pathname + url.search, { replace: true });
      })
      .catch(() => {
        if (!active) return;
        const url = new URL(window.location.href);
        url.searchParams.delete("ticket");
        url.searchParams.set("oauth", "failed");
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
    if (loc.pathname === "/log" && apiBase) {
      const p = new URLSearchParams(loc.search),
        q = new URLSearchParams();
      for (const k of ["entry", "shortcut"]) if (p.has(k)) q.set(k, p.get(k)!);
      link.crossOrigin = "anonymous";
      link.href = apiBase + "/api/manifest?" + q;
    } else link.href = "/manifest.json";
  }, [loc.pathname, loc.search]);
  return (
    <>
      <Header user={user} />
      {loading ? (
        <main>
          <p role="status">Opening your logbook…</p>
        </main>
      ) : emailLink ? (
        <Landing completing />
      ) : user && ticket ? (
        <main>
          <p role="status">Connecting your calendar…</p>
        </main>
      ) : loc.pathname === "/privacy" ? (
        <Privacy />
      ) : user ? (
        <Suspense
          fallback={
            <main>
              <p role="status">Opening your logbook…</p>
            </main>
          }
        >
          <SignedIn key={user.uid} user={user} />
        </Suspense>
      ) : (
        <Landing />
      )}
      <footer>Captain’s Log</footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
