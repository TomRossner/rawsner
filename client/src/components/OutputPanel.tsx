import { useState } from 'react';
import { tip } from '../lib/tip';
import { useAppSelector } from '../store/hooks';
import type { FileItem } from '../store/slices/filesSlice';
import type { Edits, Resize, Size } from '../lib/imageEdits';
import { outputSize } from '../lib/imageEdits';
import { FORMATS } from '../lib/exportImage';
import ExportStatus from './ExportStatus';
import IconButton from './IconButton';
import { FormatPicker, QualitySlider } from './OutputControls';
import PhotoDetails from './PhotoDetails';
import Icon from './icons';

const MAX_SIDE = 16383; // The largest WebP allows

/** Keeps what is typed to itself until Enter or leaving the field. */
function SizeField({ label, value, onCommit }: { label: string; value: number; onCommit: (value: number) => void }) {
  return (
    <label className="min-w-0 flex-1">
      <span className="mb-1 block text-muted">{label}</span>
      <input
        key={value}
        type="number"
        className="field"
        min={1}
        max={MAX_SIDE}
        defaultValue={value}
        onFocus={(event) => event.currentTarget.select()}
        onKeyDown={(event) => {
          if (event.key === 'Escape') event.currentTarget.value = String(value);
          if (event.key === 'Enter' || event.key === 'Escape') event.currentTarget.blur();
        }}
        onBlur={(event) => {
          const typed = Math.min(MAX_SIDE, Math.round(Number(event.currentTarget.value)));
          event.currentTarget.value = String(typed > 0 ? typed : value);
          if (typed > 0 && typed !== value) onCommit(typed);
        }}
      />
    </label>
  );
}

interface OutputPanelProps {
  file: FileItem;
  edits: Edits;
  nativeSize: Size | null;
  onResize: (resize: Resize | null) => void;
  onExport: () => void;
}

export default function OutputPanel({ file, edits, nativeSize, onResize, onExport }: OutputPanelProps) {
  const { format, quality } = useAppSelector((state) => state.files.output);
  const exporting = useAppSelector((state) => state.files.exportJob?.status === 'working');
  const stretched = !!edits.resize && 'width' in edits.resize;
  const [unlocked, setUnlocked] = useState(false);
  const locked = !unlocked && !stretched;

  const fullSize = nativeSize && outputSize({ ...edits, resize: null }, nativeSize);
  const size = nativeSize && outputSize(edits, nativeSize);

  const changeSide = (side: 'width' | 'height', value: number) => {
    if (!fullSize || !size) return;
    if (!locked) onResize({ ...size, [side]: value });
    else onResize(value === fullSize[side] ? null : { scale: value / fullSize[side] });
  };

  return (
    <aside className="flex max-h-[46vh] shrink-0 flex-col border-line max-md:border-t md:max-h-none md:w-72 md:border-l">
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4 [scrollbar-gutter:stable]">
        <section>
          <h2 className="mb-2 font-semibold">Format</h2>
          <FormatPicker />
        </section>

        <section>
          <div className="mb-1 flex justify-between">
            <h2 className="font-semibold" id="quality">Quality</h2>
            <span className="text-muted tabular-nums">{format === 'png' ? 'Lossless' : `${quality}%`}</span>
          </div>
          {format === 'png' ? (
            <p className="text-muted">PNG keeps every detail, so files are much larger.</p>
          ) : (
            <QualitySlider labelledBy="quality" />
          )}
        </section>

        {size && (
          <section>
            <div className="mb-1 flex h-8 items-center justify-between">
              <h2 className="font-semibold">Size in pixels</h2>
              {edits.resize && (
                <button
                  type="button"
                  className="btn -mr-2.5"
                  onClick={() => { setUnlocked(false); onResize(null); }}
                >
                  Full size
                </button>
              )}
            </div>
            <div className="flex items-end gap-1">
              <SizeField label="Width" value={size.width} onCommit={(value) => changeSide('width', value)} />
              <IconButton
                icon={locked ? 'lock' : 'unlock'}
                label={locked ? 'Proportions locked. Unlock to stretch the photo' : 'Lock proportions'}
                onClick={() => {
                  setUnlocked(locked);
                  // Locking again drops the stretch but keeps the width
                  if (stretched && fullSize) onResize({ scale: size.width / fullSize.width });
                }}
              />
              <SizeField label="Height" value={size.height} onCommit={(value) => changeSide('height', value)} />
            </div>
          </section>
        )}

        <PhotoDetails file={file} />
      </div>

      <div className="space-y-2 border-t border-line p-4">
        <ExportStatus />
        <button
          type="button"
          className="btn btn-primary h-9 w-full"
          disabled={exporting}
          onClick={onExport}
          {...tip('Export', 'Ctrl+E')}
        >
          <Icon name="export" />
          Export {FORMATS[format].label}
        </button>
      </div>
    </aside>
  );
}
