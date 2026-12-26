import { iris, socket } from './eye';

/** An R in three pieces: the stem, the bowl as the raven's head, and the leg as a beak. */
const letter = 'M14 10H24V54H14ZM27 10H37a14 14 0 0 1 0 28H27ZM30 41H44C50.5 44 54 48.5 55 55.5Z';

/** The plain logo, for small sizes. */
export default function Logo({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="14 10 41 45.5" fill="currentColor" aria-hidden>
      <path d={letter} />
    </svg>
  );
}

/** The full logo, with the raven's eye in the bowl. White on a dark tile in both themes, like the app icon; use Logo below about 32px. */
export function LogoWithEye({ className = '' }: { className?: string }) {
  const eye = 'translate(38.5 24.3) scale(0.74) translate(-70 -32)';
  return (
    <svg className={className} viewBox="14 10 41 45.5" fill="currentColor" aria-hidden>
      <mask id="logo-letter" maskUnits="userSpaceOnUse" x="14" y="10" width="41" height="46">
        <rect x="14" y="10" width="41" height="46" fill="#fff" />
        <path transform={eye} d={socket} fill="#000" />
      </mask>
      <path mask="url(#logo-letter)" d={letter} />
      <g transform={eye}>
        <path d={iris} fill="#ffb020" />
        <circle cx="72.5" cy="32" r="2" />
      </g>
    </svg>
  );
}
