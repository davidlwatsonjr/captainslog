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
import { requestsAutoLog } from "./domain";
import { cleanAuthPath } from "./auth-link";
import { calendarConnectionError } from "./oauth-result";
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
      <a href="/privacy/" className="quiet">
        Privacy
      </a>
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
    if (loc.pathname === "/log" && apiBase) {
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
        <main><p role="alert" className="error">{calendarConnectionError(loc.search)}</p></main>
      )}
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
