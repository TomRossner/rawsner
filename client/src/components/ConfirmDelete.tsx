import { useEffect, useRef } from 'react';
import { closeOnBackdrop } from '../lib/backdrop';
import { useAppSelector } from '../store/hooks';
import type { FileItem } from '../store/slices/filesSlice';

interface ConfirmDeleteProps {
  files: FileItem[];
  onConfirm: () => void;
  /** Called however the dialog closes, including after confirming. */
  onClose: () => void;
}

/** Asks before taking photos off the list. Render it only while asking. */
export default function ConfirmDelete({ files, onConfirm, onClose }: ConfirmDeleteProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const edited = useAppSelector((state) => files.some((file) => state.files.edits[file.id]?.past.length));
  const close = () => dialogRef.current?.close();

  useEffect(() => {
    // No close() on cleanup: StrictMode runs effects twice, and its close event would dismiss the prompt at once
    dialogRef.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      role="alertdialog"
      aria-labelledby="delete-title"
      aria-describedby="delete-text"
      className="m-auto w-96 max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-chrome text-ink backdrop:bg-black/50"
      onClose={onClose}
      // Keep Esc and other keys from also acting on the photos behind
      onKeyDown={(event) => event.stopPropagation()}
      {...closeOnBackdrop}
    >
      <div className="px-6 pt-5">
        <h2 id="delete-title" className="text-base font-semibold wrap-anywhere">
          {files.length === 1 ? `Delete ${files[0].name}?` : `Delete ${files.length} photos?`}
        </h2>
        <p id="delete-text" className="mt-2 text-muted">
          {files.length === 1 ? 'It is' : 'They are'} only removed from this list. The original
          {files.length === 1 ? ' file stays' : ' files stay'} on your computer.
          {edited && ' Edits made here will be lost.'}
        </p>
      </div>
      <div className="flex justify-end gap-2 p-4 pt-6">
        {/* First, so it has the focus and Enter does not delete by accident */}
        <button type="button" className="btn" onClick={close}>Cancel</button>
        <button type="button" className="btn btn-danger" onClick={() => { onConfirm(); close(); }}>Delete</button>
      </div>
    </dialog>
  );
}
