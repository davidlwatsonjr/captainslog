import { showBackDialog } from "./modal-history.js";
import { useId, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useBackdropDismiss } from "./dialog-dismiss";
import { Icon } from "./icons";

export default function ConfirmDialog({ title, message, confirmLabel, onConfirm, onCancel }: {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const heading = useId();
  const detail = useId();
  const backdrop = useBackdropDismiss(onCancel);
  // Close before React removes the element, or the browser cannot restore focus.
  useLayoutEffect(() => {
    const element = dialog.current!;
    showBackDialog(element);
    cancel.current?.focus({ preventScroll: true });
    return () => element.close();
  }, []);
  return createPortal(
    <dialog ref={dialog} className="panel review-dialog confirm-dialog" aria-labelledby={heading} aria-describedby={detail}
      onCancel={event => { event.preventDefault(); event.stopPropagation(); onCancel(); }} {...backdrop}>
      <div className="section-heading review-detail-heading">
        <h2 id={heading}>{title}</h2>
        <button type="button" className="quiet" aria-label="Close confirmation" onClick={onCancel}><Icon name="close" /></button>
      </div>
      <p id={detail} className="dialog-content">{message}</p>
      <div className="dialog-actions">
        <button type="button" className="secondary" ref={cancel} onClick={onCancel}>Cancel</button>
        <button type="button" className="danger-button" onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </dialog>, document.body);
}
