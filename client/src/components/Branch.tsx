const leaf = 'M0 0C10 -8 10 -21 0 -31C-10 -21 -10 -8 0 0Z';

/** x, y, angle and size. Kept clear of the text. */
const leaves = [
  // Along the limb, right of the raven
  [428, -128, 58, 1.1], [372, -96, 2, 0.95], [336, -80, 128, 0.9], [252, -94, 34, 1], [238, -80, -38, 0.85],
  // Left of the raven
  [-302, 18, -12, 1.1], [-296, 40, -78, 0.9], [-286, 50, 48, 0.85], [-570, 158, -30, 1.15], [-556, 184, -96, 0.95], [-553, 191, 38, 0.95],
  // On the lower bough
  [338, 31, 66, 1.05], [292, 48, 10, 0.9], [262, 122, 142, 1], [246, 104, 62, 0.8],
];

/**
 * The branch the raven perches on, growing in from the bottom left. Drawn in pixels around the perch,
 * and long enough to leave the window at any size. Faint, because it passes behind the text.
 */
export default function Branch({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`pointer-events-none overflow-visible ${className}`}
      width="1"
      height="1"
      style={{ fill: 'color-mix(in srgb, var(--ink) 10%, var(--chrome))' }}
      aria-hidden
    >
      <path d="M-2700 1600C-1800 1060 -900 520 -480 262C-300 151 -130 22 0 0C110 -18 240 -20 430 -130C250 -8 118 -6 2 14C-120 36 -285 178 -462 296C-880 570 -1780 1120 -2660 1690Z" />
      {/* The lower bough, behind the text */}
      <path d="M-440 248C-300 130 -220 104 -110 88C40 66 170 92 340 30C180 100 40 76 -106 99C-210 118 -300 172 -440 268Z" />
      {/* Twigs */}
      <path d="M170 -25C210 -34 236 -60 253 -96C243 -56 228 -38 206 -29Z" />
      <path d="M-240 110C-276 86 -292 58 -303 16C-286 56 -262 78 -212 92Z" />
      <path d="M-500 276C-532 240 -552 206 -571 156C-544 202 -516 230 -466 256Z" />
      <path d="M140 72C200 76 240 96 263 124C234 102 205 86 175 68Z" />
      {leaves.map(([x, y, angle, size]) => (
        <path key={`${x} ${y}`} d={leaf} transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`} />
      ))}
    </svg>
  );
}
