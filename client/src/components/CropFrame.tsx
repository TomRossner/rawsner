import { useRef } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { CropFraction } from '../lib/imageEdits';
import CropMarks from './CropMarks';

const MIN = 0.02;
const NUDGE = 0.005;

/** Direction of each handle from the frame's center: -1, 0 or 1 on each axis. */
const HANDLES = [
  [-1, -1], [1, -1], [1, 1], [-1, 1],
  [0, -1], [1, 0], [0, 1], [-1, 0],
] as const;

type Drag =
  | { kind: 'move'; grabX: number; grabY: number; start: CropFraction }
  | { kind: 'resize'; dx: number; dy: number; grabX: number; grabY: number; start: CropFraction }
  | { kind: 'draw'; anchorX: number; anchorY: number };

interface CropFrameProps {
  /** Fractions of the image as displayed. */
  crop: CropFraction;
  onChange: (crop: CropFraction) => void;
  /** Width/height in the same fraction units as `crop`, or null for free. */
  ratio: number | null;
  showGrid: boolean;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** Grow a frame from a fixed corner towards a point, staying inside the image. */
function fromCorner(anchorX: number, anchorY: number, dx: number, dy: number, x: number, y: number, ratio: number | null) {
  const maxW = dx > 0 ? 1 - anchorX : anchorX;
  const maxH = dy > 0 ? 1 - anchorY : anchorY;
  let width = clamp((x - anchorX) * dx, Math.min(MIN, maxW), maxW);
  let height = clamp((y - anchorY) * dy, Math.min(MIN, maxH), maxH);
  if (ratio) {
    width = Math.min(Math.max(width, height * ratio), maxW, maxH * ratio);
    height = width / ratio;
  }
  return { x: dx > 0 ? anchorX : anchorX - width, y: dy > 0 ? anchorY : anchorY - height, width, height };
}

/** Move one edge. With a ratio, the other axis grows evenly around its center. */
function fromEdge(start: CropFraction, dx: number, dy: number, x: number, y: number, ratio: number | null) {
  const horizontal = dx !== 0;
  const right = start.x + start.width;
  const bottom = start.y + start.height;
  let width = dx > 0 ? clamp(x - start.x, MIN, 1 - start.x) : dx < 0 ? clamp(right - x, MIN, right) : start.width;
  let height = dy > 0 ? clamp(y - start.y, MIN, 1 - start.y) : dy < 0 ? clamp(bottom - y, MIN, bottom) : start.height;
  const centerX = start.x + start.width / 2;
  const centerY = start.y + start.height / 2;
  if (ratio && horizontal) {
    height = Math.min(width / ratio, 2 * Math.min(centerY, 1 - centerY));
    width = height * ratio;
  } else if (ratio) {
    width = Math.min(height * ratio, 2 * Math.min(centerX, 1 - centerX));
    height = width / ratio;
  }
  return {
    x: horizontal ? (dx > 0 ? start.x : right - width) : centerX - width / 2,
    y: horizontal ? centerY - height / 2 : dy > 0 ? start.y : bottom - height,
    width,
    height,
  };
}

export default function CropFrame({ crop, onChange, ratio, showGrid }: CropFrameProps) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<Drag | null>(null);

  const pointAt = (event: PointerEvent) => {
    const rect = surfaceRef.current!.getBoundingClientRect();
    return { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height };
  };

  const startDrag = (event: PointerEvent, makeDrag: (x: number, y: number) => Drag) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    // Keep receiving moves when the pointer leaves the image or the window
    surfaceRef.current!.setPointerCapture(event.pointerId);
    const { x, y } = pointAt(event);
    dragRef.current = makeDrag(x, y);
  };

  const handleMove = (event: PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const { x, y } = pointAt(event);
    if (drag.kind === 'move') {
      const { width, height } = drag.start;
      onChange({ x: clamp(x - drag.grabX, 0, 1 - width), y: clamp(y - drag.grabY, 0, 1 - height), width, height });
    } else if (drag.kind === 'draw') {
      const { anchorX, anchorY } = drag;
      if (Math.max(Math.abs(x - anchorX), Math.abs(y - anchorY)) < MIN) return; // A click, not a drag
      onChange(fromCorner(anchorX, anchorY, x >= anchorX ? 1 : -1, y >= anchorY ? 1 : -1, x, y, ratio));
    } else {
      const { start, dx, dy, grabX, grabY } = drag;
      onChange(
        dx !== 0 && dy !== 0
          ? fromCorner(
              dx > 0 ? start.x : start.x + start.width,
              dy > 0 ? start.y : start.y + start.height,
              dx, dy, x - grabX, y - grabY, ratio
            )
          : fromEdge(start, dx, dy, x - grabX, y - grabY, ratio)
      );
    }
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    const dx = { ArrowLeft: -1, ArrowRight: 1 }[event.key] ?? 0;
    const dy = { ArrowUp: -1, ArrowDown: 1 }[event.key] ?? 0;
    if (!dx && !dy) return;
    event.preventDefault();
    if (event.shiftKey) {
      // Resize from the bottom right corner
      const x = crop.x + crop.width + dx * NUDGE;
      const y = crop.y + crop.height + dy * NUDGE;
      onChange(fromEdge(crop, Math.abs(dx), Math.abs(dy), x, y, ratio));
    } else {
      onChange({
        ...crop,
        x: clamp(crop.x + dx * NUDGE, 0, 1 - crop.width),
        y: clamp(crop.y + dy * NUDGE, 0, 1 - crop.height),
      });
    }
  };

  const percent = (value: number) => `${value * 100}%`;

  return (
    <div
      ref={surfaceRef}
      className="absolute inset-0 cursor-crosshair touch-none"
      onPointerDown={(event) => startDrag(event, (x, y) => ({
        kind: 'draw', anchorX: clamp(x, 0, 1), anchorY: clamp(y, 0, 1),
      }))}
      onPointerMove={handleMove}
      onPointerUp={() => { dragRef.current = null; }}
      onPointerCancel={() => { dragRef.current = null; }}
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute"
          style={{
            left: percent(crop.x), top: percent(crop.y), width: percent(crop.width), height: percent(crop.height),
            boxShadow: '0 0 0 9999px rgb(0 0 0 / 0.6)',
          }}
        />
      </div>
      <div
        role="group"
        aria-label="Crop frame. Arrow keys move it, Shift and arrow keys resize it."
        tabIndex={0}
        className="absolute cursor-move text-white outline-1 outline-white/70 focus-visible:outline-2 focus-visible:outline-white"
        style={{
          left: percent(crop.x), top: percent(crop.y), width: percent(crop.width), height: percent(crop.height),
          outlineStyle: 'solid', outlineOffset: 0,
        }}
        onKeyDown={handleKeyDown}
        onPointerDown={(event) => startDrag(event, (x, y) => ({
          kind: 'move', grabX: x - crop.x, grabY: y - crop.y, start: crop,
        }))}
      >
        {showGrid && (
          <div className="pointer-events-none absolute inset-0" aria-hidden>
            <div className="absolute inset-y-0 left-1/3 right-1/3 border-x border-white/40" />
            <div className="absolute inset-x-0 top-1/3 bottom-1/3 border-y border-white/40" />
          </div>
        )}
        <CropMarks className="-m-[3px] drop-shadow-[0_0_1px_rgb(0_0_0/0.8)]" />
        {HANDLES.map(([dx, dy]) => (
          <div
            key={`${dx},${dy}`}
            className="absolute size-6 -translate-1/2"
            style={{
              left: percent((dx + 1) / 2),
              top: percent((dy + 1) / 2),
              // Edge handles span the whole side
              ...(dx === 0 && { width: 'calc(100% - 24px)', height: 14 }),
              ...(dy === 0 && { height: 'calc(100% - 24px)', width: 14 }),
              cursor: dx === 0 ? 'ns-resize' : dy === 0 ? 'ew-resize' : dx === dy ? 'nwse-resize' : 'nesw-resize',
            }}
            onPointerDown={(event) => startDrag(event, (x, y) => ({
              kind: 'resize', dx, dy, start: crop,
              grabX: x - (crop.x + (crop.width * (dx + 1)) / 2),
              grabY: y - (crop.y + (crop.height * (dy + 1)) / 2),
            }))}
          />
        ))}
      </div>
    </div>
  );
}
