import { showBackDialog } from './modal-history.js';
import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import { shortcutLink, type Shortcut } from "./domain";
import { nfcErrorMessage } from "./nfc";
import { Icon } from "./icons";
import { useBackdropDismiss } from "./dialog-dismiss";

type Writer = new () => {
  write(message: { records: { recordType: "url"; data: string }[] },
    options: { overwrite: false; signal: AbortSignal }): Promise<void>;
};

export default function CaptureTools({ shortcut }: { shortcut: Shortcut }) {
  const [open, setOpen] = useState(false);
  return <>
    <button aria-haspopup="dialog" aria-label={"QR code and NFC for " + shortcut.title}
      onClick={() => setOpen(true)}><Icon name="qr" /> QR / NFC</button>
    {open && createPortal(<CodeDialog shortcut={shortcut} close={() => setOpen(false)} />, document.body)}
  </>;
}

function CodeDialog({ shortcut, close }: { shortcut: Shortcut; close: () => void }) {
  const modal = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pending = useRef<AbortController | null>(null);
  const [instant, setInstant] = useState(false);
  const [qr, setQr] = useState<typeof import("qrcode.react")>();
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [writing, setWriting] = useState(false);
  const [tone, setTone] = useState<"info" | "success">("info");
  const dismiss = () => { if (!pending.current) modal.current?.close(); };
  const backdrop = useBackdropDismiss(dismiss);
  const Writer = (window as Window & { NDEFReader?: Writer }).NDEFReader;
  const url = location.origin + shortcutLink({ ...shortcut, autoLog: instant && !!shortcut.autoLog });
  useEffect(() => {
    const dialog = modal.current!;
    showBackDialog(dialog);
    // Start at the title, not the browser default of the close button.
    heading.current?.focus({ preventScroll: true });
    import("qrcode.react").then(setQr).catch(() => setFailed(true));
    return () => { pending.current?.abort(); dialog.close(); };
  }, []);

  async function writeTag() {
    if (!Writer || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setError("");
    setWriting(true);
    setTone("info");
    setStatus("Allow NFC if prompted, then hold a blank sticker against the back of your phone. Keep it there until writing finishes.");
    let timedOut = false;
    const timeout = window.setTimeout(() => { timedOut = true; controller.abort(); }, 60000);
    try {
      await new Writer().write({ records: [{ recordType: "url", data: url }] },
        { overwrite: false, signal: controller.signal });
      setTone("success");
      setStatus("Sticker written. Tap it to test the shortcut.");
    } catch (e) {
      if (controller.signal.aborted || (e instanceof Error && e.name === "AbortError")) {
        setStatus(timedOut ? "No write completed in 60 seconds. Try again when you have a blank sticker ready." : "NFC write cancelled.");
      } else {
        setStatus("");
        setError(nfcErrorMessage(e));
      }
    } finally {
      window.clearTimeout(timeout);
      pending.current = null;
      setWriting(false);
    }
  }
  function download() {
    if (!canvas.current) return;
    const link = document.createElement("a");
    link.href = canvas.current.toDataURL();
    link.download = instant ? "captains-log-auto.png" : "captains-log-draft.png";
    link.click();
  }
  return <dialog ref={modal} className="panel review-dialog code-dialog" aria-labelledby="code-heading" onClose={close} {...backdrop}
    onCancel={event => { if (pending.current) event.preventDefault(); }}>
    <div className="section-heading review-detail-heading">
      <h2 id="code-heading" ref={heading} tabIndex={-1}>QR code &amp; NFC</h2>
      <button type="button" className="quiet" aria-label="Close QR and NFC" disabled={writing} onClick={dismiss}><Icon name="close" /></button>
    </div>
    <div className="dialog-content" role="region" aria-label="QR and NFC options" tabIndex={0}>
    <p className="code-title">{shortcut.title}</p>
    {failed ? <p className="error" role="alert">QR unavailable. Reopen to retry.</p> :
      qr ? <qr.QRCodeCanvas key={url} value={url} size={768} style={{ width: "100%", height: "auto" }} marginSize={4} level="M" ref={canvas}
        role="img" aria-label={"QR code for " + shortcut.title} /> : <p role="status">Creating code…</p>}
    {shortcut.autoLog && <label className="toggle"><input type="checkbox" checked={instant} disabled={writing}
      onChange={e => { setInstant(e.target.checked); setStatus(""); setError(""); }} />Auto-log on scan or tap</label>}
    <p className={instant ? "notice" : "muted small"}>{instant
      ? "Use privately. A scan or tap can create an event immediately. Anyone can read the title."
      : "Opens a draft for review. Anyone with the code or sticker can read the title."}</p>
    <button className="primary wide" disabled={!qr || writing} onClick={download}>Save QR code</button>
    {Writer ? <button className="secondary wide" onClick={writing ? () => pending.current?.abort() : writeTag}>
      {writing ? "Cancel write" : "Write blank NFC sticker"}</button> : null}
    {!writing && <button className="quiet wide" onClick={async () => {
        setError("");
        setTone("info");
        try { await navigator.clipboard.writeText(url); setStatus("Paste the link as a URL in your NFC writer."); }
        catch { setError("Couldn’t copy. Allow clipboard access and retry."); }
      }}><Icon name="copy" />Copy link for NFC writer</button>}
    {status && <p role="status" className={tone}>{status}</p>}
    {error && <p role="alert" className="error">{error}</p>}
    </div>
    <div className="dialog-actions"><button type="button" className="primary" disabled={writing} onClick={dismiss}>Done</button></div>
  </dialog>;
}
