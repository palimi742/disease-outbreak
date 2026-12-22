import { useEffect, useRef } from "react";

export default function LearnMoreDialog({
  open,
  loadState,
  onClose,
  controls,
  content,
  supplement,
}) {
  const ref = useRef(null);
  useEffect(() => {
    if (open && !ref.current.open) ref.current.showModal();
    else if (!open && ref.current.open) ref.current.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="learn-more-dialog"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      aria-labelledby="learn-more-title"
    >
      <header className="learn-more-header">
        <h2 id="learn-more-title">About this data</h2>
        <button type="button" onClick={onClose} aria-label="Close data details">
          Close
        </button>
      </header>
      <div className="learn-more-body">
        {controls}
        {loadState?.error ? (
          <section role="alert">
            <p>
              Could not load the selected data. Check your connection and try
              again.
            </p>
            <button type="button" onClick={loadState.retry}>
              Retry loading data
            </button>
          </section>
        ) : loadState?.loading ? (
          <p role="status">Loading source details…</p>
        ) : (
          content
        )}
        {supplement}
      </div>
    </dialog>
  );
}
