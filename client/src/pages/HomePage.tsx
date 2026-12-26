import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { isMac, keyName } from '../lib/keys';
import { tip } from '../lib/tip';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { removeFiles } from '../store/slices/filesSlice';
import type { FileItem } from '../store/slices/filesSlice';
import { exportPhotos } from '../lib/exportImage';
import { pickPhotos } from '../lib/photos';
import Branch from '../components/Branch';
import ConfirmDelete from '../components/ConfirmDelete';
import CropMarks from '../components/CropMarks';
import ExportStatus from '../components/ExportStatus';
import Footer from '../components/Footer';
import IconButton from '../components/IconButton';
import Logo from '../components/Logo';
import Raven from '../components/Raven';
import SelectionBar from '../components/SelectionBar';
import Icon from '../components/icons';

interface PhotoTileProps {
  file: FileItem;
  selected: boolean;
  /** While any photo is selected, clicking a tile selects it instead of opening it. */
  selecting: boolean;
  onSelect: (range: boolean) => void;
  onDelete: () => void;
}

function PhotoTile({ file, selected, selecting, onSelect, onDelete }: PhotoTileProps) {
  return (
    <li className="group relative">
      <Link to={`/image/${file.id}`} className="block rounded-md" draggable={false}
        title={file.name}
        onClick={(event) => {
          if (!selecting && !event.ctrlKey && !event.metaKey && !event.shiftKey) return;
          event.preventDefault();
          onSelect(event.shiftKey);
        }}
      >
        <div className={`flex aspect-square items-center justify-center rounded-md p-2.5 transition-colors duration-100 ${selected ? 'bg-raised' : 'group-hover:bg-canvas'}`}>
          {file.preview ? (
            <img src={file.preview} alt="" className="max-h-full max-w-full" draggable={false} />
          ) : (
            <div className="flex aspect-3/2 w-full flex-col items-center justify-center gap-2 bg-well text-muted">
              <span className="font-semibold uppercase">{file.type}</span>
              {file.loading ? <div className="busy-bar w-12" /> : <span>No preview</span>}
            </div>
          )}
        </div>
        <p className="truncate px-2.5 pt-1 text-center">{file.name}</p>
      </Link>
      <label className={`absolute top-1 left-1 flex size-8 items-center justify-center rounded-md bg-chrome group-hover:opacity-100 focus-within:opacity-100 ${selecting ? '' : 'opacity-0'}`}>
        <input
          type="checkbox"
          className="size-4 accent-ink"
          aria-label={`Select ${file.name}`}
          checked={selected}
          onChange={(event) => onSelect((event.nativeEvent as MouseEvent).shiftKey)}
        />
      </label>
      <IconButton
        icon="close"
        label={`Remove ${file.name} from the list`}
        className="absolute top-1 right-1 bg-chrome opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
        onClick={onDelete}
      />
    </li>
  );
}

export default function HomePage() {
  const dispatch = useAppDispatch();
  const files = useAppSelector((state) => state.files.files);
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set());
  /** Where a Shift+click range starts. */
  const anchorRef = useRef<string | null>(null);
  const selected = files.filter((file) => selectedIds.has(file.id));

  const select = (id: string, range: boolean) => {
    const next = new Set(selectedIds);
    const from = files.findIndex((file) => file.id === anchorRef.current);
    if (range && from !== -1) {
      const to = files.findIndex((file) => file.id === id);
      for (const file of files.slice(Math.min(from, to), Math.max(from, to) + 1)) next.add(file.id);
    } else {
      if (!next.delete(id)) next.add(id);
      anchorRef.current = id;
    }
    setSelectedIds(next);
  };
  const selectAll = () => setSelectedIds(new Set(files.map((file) => file.id)));
  const clearSelection = () => {
    setSelectedIds(new Set());
    anchorRef.current = null;
  };
  /** Photos waiting for the user to confirm their deletion. */
  const [deleting, setDeleting] = useState<FileItem[] | null>(null);
  const exportSelected = () => dispatch(exportPhotos(selected));

  const addButton = (
    <button type="button" className="btn btn-primary" {...tip('Add photos', 'Ctrl+O')} onClick={() => dispatch(pickPhotos())}>
      <Icon name="add" />
      Add photos
    </button>
  );

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (deleting) return;
    const key = event.key.toLowerCase();
    const command = event.ctrlKey || event.metaKey;
    let action: (() => void) | undefined;
    if (command && key === 'o') action = () => dispatch(pickPhotos());
    else if (command && key === 'a') action = selectAll;
    else if (command && key === 'e' && selected.length > 0) action = exportSelected;
    // The main delete key on a Mac is Backspace
    else if ((key === 'delete' || (isMac && key === 'backspace')) && selected.length > 0) action = () => setDeleting(selected);
    else if (key === 'escape' && selected.length > 0) action = clearSelection;

    if (action) {
      event.preventDefault();
      action();
    }
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => handleKeyDown(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  return (
    <div className="flex h-full flex-col">
      <header className="titlebar flex h-12 shrink-0 items-center justify-between gap-4">
        <h1 className="flex items-center gap-2 px-2 font-semibold"><Logo className="h-4" />Rawsner</h1>
        {files.length > 0 && (
          <div className="flex items-center gap-1">
            {selected.length === 0 && <p className="mr-2 text-muted max-sm:hidden"><kbd>{keyName('Ctrl')}</kbd> + click to select multiple photos</p>}
            <button type="button" className="btn" {...tip('Select all', 'Ctrl+A')} disabled={selected.length === files.length} onClick={selectAll}>
              Select all
            </button>
            {addButton}
          </div>
        )}
      </header>

      {files.length === 0 ? (
        <main className="flex min-h-0 flex-1 items-center justify-center overflow-hidden p-8 pb-20">
          <div className="relative w-full max-w-md px-10 py-16 text-center">
            <CropMarks className="text-muted" />
            <div className="relative mx-auto mb-5 size-28 [@media(max-height:600px)]:hidden">
              {/* Placed at the raven's feet */}
              <Branch className="absolute top-[106px] left-[59px]" />
              <Raven className="size-full" />
            </div>
            {/* Positioned, to stay in front of the branch */}
            <p className="relative text-xl font-semibold">Drop photos here</p>
            <p className="relative mx-auto mt-2 mb-6 max-w-64 text-muted">
              Camera raw, JPEG, PNG and WebP. Crop, resize and export them from here.
            </p>
            <div className="relative">{addButton}</div>
          </div>
        </main>
      ) : (
        <main className="min-h-0 flex-1 overflow-y-auto px-4 pt-2 pb-8">
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-x-2 gap-y-4">
            {files.map((file) => (
              <PhotoTile
                key={file.id}
                file={file}
                selected={selectedIds.has(file.id)}
                selecting={selected.length > 0}
                onSelect={(range) => select(file.id, range)}
                onDelete={() => setDeleting([file])}
              />
            ))}
          </ul>
        </main>
      )}

      {selected.length > 0 && (
        <SelectionBar count={selected.length} onClear={clearSelection} onDelete={() => setDeleting(selected)} onExport={exportSelected} />
      )}
      <ExportStatus className="shrink-0 border-t border-line px-5 py-2" />
      <Footer />
      {deleting && (
        <ConfirmDelete
          files={deleting}
          onConfirm={() => dispatch(removeFiles(deleting.map((file) => file.id)))}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}
