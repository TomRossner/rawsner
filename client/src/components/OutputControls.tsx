import type { CSSProperties } from 'react';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { setOutput } from '../store/slices/filesSlice';
import type { OutputFormat } from '../store/slices/filesSlice';
import { FORMATS } from '../lib/exportImage';

/** The export format, shared by the editor and the library. */
export function FormatPicker() {
  const dispatch = useAppDispatch();
  const format = useAppSelector((state) => state.files.output.format);
  return (
    <div className="flex rounded-lg bg-well p-0.5" role="group" aria-label="Format">
      {(Object.keys(FORMATS) as OutputFormat[]).map((key) => (
        <button
          key={key}
          type="button"
          aria-pressed={format === key}
          onClick={() => dispatch(setOutput({ format: key }))}
          className="h-7 flex-1 rounded-md px-3 text-muted transition-colors duration-100 hover:text-ink aria-pressed:bg-raised aria-pressed:font-semibold aria-pressed:text-ink aria-pressed:shadow-xs"
        >
          {FORMATS[key].label}
        </button>
      ))}
    </div>
  );
}

/** Not meant for PNG, which is always lossless. */
export function QualitySlider({ labelledBy }: { labelledBy: string }) {
  const dispatch = useAppDispatch();
  const quality = useAppSelector((state) => state.files.output.quality);
  return (
    <input
      type="range"
      className="slider"
      aria-labelledby={labelledBy}
      min={50}
      max={100}
      step={5}
      value={quality}
      style={{ '--fill': `${(quality - 50) * 2}%` } as CSSProperties}
      onChange={(event) => dispatch(setOutput({ quality: Number(event.target.value) }))}
    />
  );
}
