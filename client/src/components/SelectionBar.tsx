import { tip } from '../lib/tip';
import { useAppSelector } from '../store/hooks';
import { FormatPicker, QualitySlider } from './OutputControls';
import Icon from './icons';

interface SelectionBarProps {
  count: number;
  onClear: () => void;
  onDelete: () => void;
  onExport: () => void;
}

/** Export settings for the photos selected in the library. */
export default function SelectionBar({ count, onClear, onDelete, onExport }: SelectionBarProps) {
  const { format, quality } = useAppSelector((state) => state.files.output);
  const exporting = useAppSelector((state) => state.files.exportJob?.status === 'working');

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-2 border-t border-line px-4 py-2.5" role="region" aria-label="Export selected photos">
      <div className="flex items-center gap-1">
        <p className="font-semibold tabular-nums" role="status">{count} selected</p>
        <button type="button" className="btn text-muted" {...tip('Clear selection', 'Esc')} onClick={onClear}>Clear</button>
        <button
          type="button"
          className="btn text-danger"
          {...tip('Remove from this list. The files stay on your computer.', 'Delete')}
          onClick={onDelete}
        >
          <Icon name="trash" />
          Delete selected
        </button>
      </div>
      <div className="ml-auto flex flex-wrap items-center gap-x-5 gap-y-2">
        <FormatPicker />
        {format !== 'png' && (
          <div className="flex w-52 items-center gap-2">
            <span id="batch-quality" className="text-muted">Quality</span>
            <QualitySlider labelledBy="batch-quality" />
            <span className="w-9 shrink-0 text-right text-muted tabular-nums">{quality}%</span>
          </div>
        )}
        <button type="button" className="btn btn-primary" {...tip('Export', 'Ctrl+E')} disabled={exporting} onClick={onExport}>
          <Icon name="export" />
          Export {count} {count === 1 ? 'photo' : 'photos'}
        </button>
      </div>
    </div>
  );
}
