import { useEffect, useRef } from "react";

// A modal built on the native <dialog> element: focus trap, Esc to close, inert background and
// focus restore all come from the browser. Children are only rendered while open, so the
// full-size image isn't downloaded until someone asks for it.
export default function ImagePreview({ open, onClose, title, children }) {
  const ref = useRef(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="admin-modal"
      aria-label={title}
      onClose={onClose}                                              // fires on Esc as well
      onClick={(e) => { if (e.target === ref.current) onClose(); }}  // click on the backdrop
    >
      {open && (
        <div className="admin-modal-body">
          <div className="admin-modal-head">
            <strong>{title}</strong>
            <button type="button" onClick={onClose} aria-label="Close preview">×</button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
