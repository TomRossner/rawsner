import { useId, useRef, type ReactNode } from 'react';
import { closeOnBackdrop } from '../lib/backdrop';

interface FooterDialogProps {
  /** Text of the link that opens the panel. */
  label: string;
  className: string;
  /** Gets the id to put on the panel's heading. */
  children: (titleId: string) => ReactNode;
}

/** A footer link and the panel it opens. */
export default function FooterDialog({ label, className, children }: FooterDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  const open = () => {
    dialogRef.current?.showModal();
    closeRef.current?.focus(); // Otherwise the first thing in the panel gets the focus ring
  };

  return (
    <>
      <button
        type="button"
        className="rounded-sm underline-offset-2 hover:text-ink hover:underline"
        aria-haspopup="dialog"
        onClick={open}
      >
        {label}
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className={`m-auto max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-chrome text-[13px] text-ink backdrop:bg-black/50 ${className}`}
        // Keep Esc and other keys from also acting on the photos behind
        onKeyDown={(event) => event.stopPropagation()}
        {...closeOnBackdrop}
      >
        {children(titleId)}
        <div className="flex justify-end p-4 pt-2">
          <button ref={closeRef} type="button" className="btn btn-primary" onClick={() => dialogRef.current?.close()}>Close</button>
        </div>
      </dialog>
    </>
  );
}
