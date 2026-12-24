// Keep Notes available when Android opens its keyboard after the initial focus.
// Never refocus, force an OS keyboard, or reposition a different active field.
export function keepNotesVisible(notes: HTMLTextAreaElement) {
  const viewport = window.visualViewport;
  const height = () => viewport?.height ?? window.innerHeight;
  let previousHeight = height();
  let frame = 0;
  const scroll = () => {
    if (document.activeElement !== notes || (viewport?.scale ?? 1) !== 1) return;
    notes.closest("label")?.scrollIntoView({ block: "start", behavior: "instant" });
  };
  const onResize = () => {
    const next = height();
    if (next < previousHeight && document.activeElement === notes) {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(scroll);
    }
    previousHeight = next;
  };
  const onFocus = () => {
    previousHeight = height();
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(scroll);
  };
  notes.addEventListener("focus", onFocus);
  viewport?.addEventListener("resize", onResize);
  window.addEventListener("resize", onResize);
  return () => {
    cancelAnimationFrame(frame);
    notes.removeEventListener("focus", onFocus);
    viewport?.removeEventListener("resize", onResize);
    window.removeEventListener("resize", onResize);
  };
}
