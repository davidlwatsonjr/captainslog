import { useEffect, useRef, useState } from "react";
import { ReleaseHistory } from './ReleaseHistory';
import { sameRelease, shortBuild, validRelease, type Release } from "./release-domain";

declare const __APP_RELEASE__: Release;
const current = __APP_RELEASE__;

export function ReleaseVersion() {
  return <span className="release-version" data-release={current.version} data-build={current.build}
    title={"Build " + current.build}>v{current.version} · {shortBuild(current.build)} · <ReleaseHistory release={current} /></span>;
}

export function UpdateNotice() {
  const [latest, setLatest] = useState<Release>();
  const [dismissed, setDismissed] = useState("");
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [error, setError] = useState(false);
  const busy = useRef(false);
  useEffect(() => {
    if (!import.meta.env.PROD || !/^https?:$/.test(location.protocol)) return;
    let alive = true, checking = false;
    const check = async () => {
      if (checking || !navigator.onLine || document.hidden) return;
      checking = true;
      try {
        const url = new URL(import.meta.env.BASE_URL + "version.json", document.baseURI);
        url.searchParams.set("check", String(Date.now()));
        const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
        if (!response.ok) return;
        const release: unknown = await response.json();
        if (alive && validRelease(release)) setLatest(sameRelease(current, release) ? undefined : release);
      } catch { /* Offline or transient propagation: retry when visible/online. */ }
      finally { checking = false; }
    };
    void check();
    const timer = window.setInterval(check, 60_000);
    window.addEventListener("focus", check);
    window.addEventListener("pageshow", check);
    window.addEventListener("online", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", check);
      window.removeEventListener("pageshow", check);
      window.removeEventListener("online", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);

  function update() {
    if (!latest || busy.current) return;
    if (!navigator.onLine) { setError(true); return; }
    // No app-shell worker/cache: the /share/ worker handles share POSTs only.
    // Reload only by explicit choice; never auto-reload a draft or active log.
    busy.current = true;
    setCheckingUpdate(true);
    setError(false);
    window.location.reload();
  }

  if (!latest || dismissed === latest.build) return null;
  return <aside className="release-notice panel" aria-label="App update">
    <div role="status"><strong>Update available</strong><span>v{latest.version} · {shortBuild(latest.build)}</span>
      <p>{error ? "Reconnect to update, then try again." : checkingUpdate ? "Updating…" : "Refresh when you’re ready. Unsaved changes may be lost."}</p></div>
    <div className="release-actions">
      <ReleaseHistory release={latest} pending disabled={checkingUpdate} />
      <button type="button" className="primary" disabled={checkingUpdate} onClick={update}>{checkingUpdate ? "Updating…" : "Update now"}</button>
      <button type="button" className="secondary" disabled={checkingUpdate} onClick={() => setDismissed(latest.build)}>Later</button>
    </div>
  </aside>;
}
