import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { lens, socket } from './eye';

/** Ruffled head feathers, only out while mad. */
const crest = 'M51 30L40 21L53 20L46 7L60 13L60 -1L70 12L77 1L80 18Z';
const wing = 'M75 50C77 78 56 100 8 108C16 82 38 54 75 50Z';

const feather = 'M0 -9C4 -5 4.5 1 1 6L0.5 10H-0.5L-1 6C-4.5 1 -4 -5 0 -9Z';

/** Clicks in a row that turn annoyed into mad. */
const PATIENCE = 4;
/** How long each mood lasts, in ms. Matches the animations in index.css. */
const MOOD_LASTS = { annoyed: 1200, mad: 5400 };

/** How far the pupil can travel, in viewBox units. */
const REACH = 2.4;

/** Points the pupil at the cursor, and lets it rest when the cursor leaves the window. */
function useFollowCursor() {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const look = (x: number, y: number) => {
      ref.current?.style.setProperty('--look-x', `${x}px`);
      ref.current?.style.setProperty('--look-y', `${y}px`);
    };
    const follow = (event: PointerEvent) => {
      const box = ref.current?.getBoundingClientRect();
      if (!box?.width || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return look(0, 0);
      const x = event.clientX - (box.left + box.width * (70 / 120));
      const y = event.clientY - (box.top + box.height * (32 / 120));
      // Full reach from 120px away, less when closer, so passing over the eye does not make it jump
      const scale = REACH / Math.max(Math.hypot(x, y), 120);
      look(x * scale, y * scale);
    };
    const rest = () => look(0, 0);
    window.addEventListener('pointermove', follow);
    document.documentElement.addEventListener('pointerleave', rest);
    return () => {
      window.removeEventListener('pointermove', follow);
      document.documentElement.removeEventListener('pointerleave', rest);
    };
  }, []);
  return ref;
}

interface Feather {
  id: number;
  style: CSSProperties;
}

const between = (min: number, max: number) => min + Math.random() * (max - min);

/** Feathers, each with its own path. Distances are in viewBox units. */
function shedFeathers(count: number): Feather[] {
  return Array.from({ length: count }, (_, i) => ({
    id: Math.random(),
    style: {
      // Spread evenly from left to right, so they do not bunch up
      '--drift': `${-85 + (170 * (i + between(0.2, 0.8))) / count}px`,
      '--rise': `${between(-75, -40)}px`,
      '--fall': `${between(30, 60)}px`,
      '--turn': `${between(-160, 160)}deg`,
      '--size': between(0.9, 1.4),
      animationDuration: `${between(1500, 2200)}ms`,
    } as CSSProperties,
  }));
}

/** Clicking annoys it, and clicking again before it calms down ends up making it mad. Once mad, it ignores clicks. */
function useMood() {
  const [clicks, setClicks] = useState(0);
  const [feathers, setFeathers] = useState<Feather[]>([]);
  const mood = clicks === 0 ? 'calm' : clicks < PATIENCE ? 'annoyed' : 'mad';

  useEffect(() => {
    if (mood === 'calm') return;
    const timer = setTimeout(() => setClicks(0), MOOD_LASTS[mood]);
    return () => clearTimeout(timer);
  }, [clicks, mood]);

  const poke = () => {
    if (mood === 'mad') return;
    setClicks(clicks + 1);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const count = clicks + 1 < PATIENCE ? Math.round(between(4, 6)) : 14;
    setFeathers((current) => [...current, ...shedFeathers(count)]);
  };
  const dropFeather = (id: number) => setFeathers((current) => current.filter((item) => item.id !== id));
  return { clicks, mood, feathers, poke, dropFeather };
}

/**
 * The mascot. It takes the text colour, so it follows the light and dark themes.
 * It blinks, flutters its wing now and then, and watches the cursor.
 * Clicking it annoys it; keep going and it gets mad and flies off for a while. The motion is in index.css.
 */
export default function Raven({ className = '' }: { className?: string }) {
  const ref = useFollowCursor();
  const { clicks, mood, feathers, poke, dropFeather } = useMood();
  return (
    <svg
      ref={ref}
      className={`raven raven-${mood} ${className}`}
      viewBox="0 0 120 120"
      fill="currentColor"
      aria-hidden
      onClick={poke}
    >
      {/* Behind the bird: in front they would blend into it, as they are the same colour */}
      {feathers.map(({ id, style }) => (
        <g key={id} className="raven-feather" style={style} onAnimationEnd={() => dropFeather(id)}>
          <path d={feather} />
          <path d="M0 -5V6" stroke="var(--chrome)" strokeWidth="0.8" />
        </g>
      ))}

      {/* A new key on each click restarts the reaction. The masks are inside, to keep the wing's gap in step with the wing. */}
      <g key={clicks}>
        {/* Cuts the gap around the wing and the eye socket out of the body */}
        <mask id="raven-body" maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120">
          <rect width="120" height="120" fill="#fff" />
          <path className="raven-wing" d={wing} fill="#000" stroke="#000" strokeWidth="7" />
          <path d={socket} fill="#000" />
        </mask>
        <mask id="raven-iris" maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120">
          <path d={lens} fill="#fff" />
          <circle className="raven-look" cx="70" cy="32" r="6.33" fill="#000" />
        </mask>
        <clipPath id="raven-lens"><path d={lens} /></clipPath>

        <g className="raven-bird">
          <path className="raven-crest" d={crest} />
          {/* Backs the eye and the gap around the wing, so feathers do not show through them */}
          <path d={socket} fill="var(--chrome)" />
          <path className="raven-wing" d={wing} fill="var(--chrome)" stroke="var(--chrome)" strokeWidth="7" />
          <path mask="url(#raven-body)" d="M50 33A19.5 19.5 0 0 1 89 33V58A40 40 0 0 1 49 98H26L50 60Z" />
          <path className="raven-wing" d={wing} />
          <path className="raven-jaw" d="M92.5 34L109 38C104 41.5 98 41.5 92.5 39.5Z" />
          <path className="raven-beak" d="M92.5 24.5C102 25 109 29 115 37.5L92.5 36.5Z" />
          <g className="raven-legs">
            {/* The legs stand clear of the belly: their tops follow its curve, with the same gap as around the wing */}
            <path d="M52 101.4A43.5 43.5 0 0 0 61.5 99.67L58.8 114.5H55.2ZM65 98.45A43.5 43.5 0 0 0 75 92.87L70.8 114.5H67.2Z" />
            {/* Toes, curled over the branch */}
            <path d="M57 113L52.5 117M57 113V119.5M57 113L61.5 116.5M69 113L64.5 116.5M69 113V119M69 113L73.5 116" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          </g>
          {/* The eye is a lens under a slanted lid: an amber iris, the background as pupil, and a glint */}
          <path mask="url(#raven-iris)" d={lens} style={{ fill: 'light-dark(#c46a00, #ffb020)' }} />
          <g clipPath="url(#raven-lens)"><circle className="raven-look" cx="72.5" cy="32" r="2" /></g>
          <path className="raven-lid" d={socket} stroke="currentColor" strokeWidth="2.5" />
        </g>
      </g>
    </svg>
  );
}
