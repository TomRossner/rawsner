import type { MouseEvent } from 'react';

type DialogMouseEvent = MouseEvent<HTMLDialogElement>;

const onBackdrop = (event: DialogMouseEvent) => event.target === event.currentTarget;

/**
 * Props that close a modal <dialog> on a click outside it. The content must fill the
 * dialog, so that a click on the dialog element itself can only be on the backdrop.
 */
export const closeOnBackdrop = {
  // Otherwise a double-click out there selects the nearest text in the dialog
  onMouseDown: (event: DialogMouseEvent) => { if (onBackdrop(event)) event.preventDefault(); },
  // detail > 1 is the rest of a double-click, usually the one that opened the dialog
  onClick: (event: DialogMouseEvent) => { if (onBackdrop(event) && event.detail <= 1) event.currentTarget.close(); },
};
