import { useEffect, useRef, useState } from 'react';
import { keyName } from '../lib/keys';

/** How long the cursor rests on a button before its tooltip shows, in ms. */
const DELAY = 500;
/** Moving on to another button within this time shows the next tooltip at once. */
const WARM = 300;

/** The one tooltip of the app. It serves every element that has the props from lib/tip.ts. */
export default function Tooltip() {
  const ref = useRef<HTMLDivElement>(null);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  useEffect(() => {
    let timer = 0;
    let hovered: HTMLElement | null = null;
    let shown: HTMLElement | null = null;
    let hiddenAt = -Infinity;

    const show = (element: HTMLElement) => {
      clearTimeout(timer);
      // Nothing to add when the button already says it
      if (!element.isConnected || (!element.dataset.tipKeys && element.innerText.trim() === element.dataset.tip)) return;
      shown = element;
      setAnchor(element);
    };
    const hide = () => {
      clearTimeout(timer);
      if (shown) hiddenAt = performance.now();
      shown = null;
      setAnchor(null);
    };
    const find = (target: EventTarget | null) =>
      target instanceof Element ? target.closest<HTMLElement>('[data-tip]') : null;

    const handleOver = (event: PointerEvent) => {
      const element = event.pointerType === 'touch' ? null : find(event.target);
      if (element === hovered) return;
      hovered = element;
      hide();
      if (!element) return;
      if (performance.now() - hiddenAt < WARM) show(element);
      else timer = window.setTimeout(() => show(element), DELAY);
    };
    const handleLeave = () => { hovered = null; hide(); };
    const handleFocus = (event: FocusEvent) => {
      const element = find(event.target);
      if (element?.matches(':focus-visible')) show(element);
    };
    // These two leave a tooltip that is still waiting for its delay alone
    const handleBlur = (event: FocusEvent) => { if (shown && shown === find(event.target)) hide(); };
    const handleScroll = () => { if (shown) dismiss(); };
    // Using the button, or any key, puts it away until the cursor comes back
    const dismiss = () => { hide(); hiddenAt = -Infinity; };

    const root = document.documentElement;
    document.addEventListener('pointerover', handleOver);
    root.addEventListener('pointerleave', handleLeave);
    document.addEventListener('focusin', handleFocus);
    document.addEventListener('focusout', handleBlur);
    // Capturing, as dialogs keep their key events to themselves
    window.addEventListener('pointerdown', dismiss, true);
    window.addEventListener('keydown', dismiss, true);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('blur', dismiss);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('pointerover', handleOver);
      root.removeEventListener('pointerleave', handleLeave);
      document.removeEventListener('focusin', handleFocus);
      document.removeEventListener('focusout', handleBlur);
      window.removeEventListener('pointerdown', dismiss, true);
      window.removeEventListener('keydown', dismiss, true);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('blur', dismiss);
    };
  }, []);

  useEffect(() => {
    const tooltip = ref.current;
    if (!anchor || !tooltip) return;
    // As a popover it sits above everything, dialogs included. The source is what the CSS positions it against.
    tooltip.showPopover({ source: anchor });
    anchor.setAttribute('aria-describedby', tooltip.id);
    return () => {
      tooltip.hidePopover();
      anchor.removeAttribute('aria-describedby');
    };
  }, [anchor]);

  return (
    <div ref={ref} id="tooltip" role="tooltip" popover="manual" className="tooltip">
      {anchor?.dataset.tip}
      {anchor?.dataset.tipKeys && (
        <span className="ml-2 whitespace-nowrap">
          {anchor.dataset.tipKeys.split('+').map((key) => <kbd key={key}>{keyName(key)}</kbd>)}
        </span>
      )}
    </div>
  );
}
