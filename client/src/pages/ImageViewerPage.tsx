import { useEffect, useEffectEvent, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { isMac } from '../lib/keys';
import { tip } from '../lib/tip';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { commitEdits, redo, setFileMetadata, undo } from '../store/slices/filesSlice';
import type { FileItem } from '../store/slices/filesSlice';
import type { CropFraction, Edits, Size } from '../lib/imageEdits';
import { FULL_IMAGE, NO_EDITS, fitCropToRatio, isRawFile, isSideways, outputSize, rotateCrop, swapSides } from '../lib/imageEdits';
import { exportImage } from '../lib/exportImage';
import { loadPreview } from '../lib/photos';
import Canvas from '../components/Canvas';
import CropBar from '../components/CropBar';
import type { CustomRatio, RatioChoice } from '../components/CropBar';
import CropFrame from '../components/CropFrame';
import Icon from '../components/icons';
import IconButton from '../components/IconButton';
import OutputPanel from '../components/OutputPanel';

/** Skip loading photos that are only passed by while browsing with the arrow keys. */
const PREVIEW_DELAY = 120;

function BackLink() {
  return (
    <Link to="/" className="btn -ml-1 pl-1.5" {...tip('All photos', 'Esc')}>
      <Icon name="back" />
      Photos
    </Link>
  );
}

export default function ImageViewerPage() {
  const { fileId } = useParams<{ fileId: string }>();
  const files = useAppSelector((state) => state.files.files);
  const index = files.findIndex((file) => file.id === fileId);

  if (index === -1) {
    return (
      <div className="flex h-full flex-col">
        <header className="titlebar flex h-12 shrink-0 items-center"><BackLink /></header>
        <p className="m-auto pb-20 text-muted">This photo is no longer in the list.</p>
      </div>
    );
  }
  // The key gives each photo a fresh editor; its edits live in the store
  return <Editor key={fileId} file={files[index]} files={files} index={index} />;
}

function Editor({ file, files, index }: { file: FileItem; files: FileItem[]; index: number }) {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const history = useAppSelector((state) => state.files.edits[file.id]);
  const edits = history?.present ?? NO_EDITS;

  const [preview, setPreview] = useState<{ url?: string; error?: string }>({});
  const [imageSize, setImageSize] = useState<Size | null>(null);

  /** The crop being drawn, as fractions of the upright photo. Null when not cropping. */
  const [draft, setDraft] = useState<CropFraction | null>(null);
  const [ratioChoice, setRatioChoice] = useState<RatioChoice>('Free');
  const [customRatio, setCustomRatio] = useState<CustomRatio>({ width: '5', height: '4' });
  const [ratioFlipped, setRatioFlipped] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const cropping = draft !== null;

  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      loadPreview(file).then(
        (url) => { if (current) setPreview({ url }); },
        (error: Error) => { if (current) setPreview({ error: error.message }); }
      );
    }, PREVIEW_DELAY);
    return () => {
      current = false;
      clearTimeout(timer);
    };
    // Only the photo itself matters here, not changes to its metadata or thumbnail
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.id]);

  const hasMetadata = !!file.metadata;
  useEffect(() => {
    if (hasMetadata || !window.electronAPI) return;
    window.electronAPI.getFileMetadata(file.path).then((metadata) => {
      if (!metadata) return;
      const { width, height, format, size, created, modified, location, space, channels, density } = metadata;
      dispatch(setFileMetadata({
        id: file.id,
        metadata: { width, height, format, size, created, modified, location, space, channels, density },
      }));
    }, console.error);
  }, [hasMetadata, file.id, file.path, dispatch]);

  const { width, height } = file.metadata ?? {};
  let nativeSize: Size | null = null;
  if (width && height) nativeSize = { width, height };
  // Without metadata, a standard photo's preview is the original itself
  else if (preview.url && !isRawFile(file.name)) nativeSize = imageSize;

  const src = preview.url ?? file.preview;
  const { rotation } = edits;
  const sideways = isSideways(rotation);

  const commit = (change: Partial<Edits>) => dispatch(commitEdits({ id: file.id, edits: { ...edits, ...change } }));

  const rotate = (degrees: number) => {
    const { resize } = edits;
    commit({
      rotation: (rotation + degrees + 360) % 360,
      resize: resize && 'width' in resize ? swapSides(resize) : resize,
    });
  };

  /** Width/height as displayed, or null for free. */
  const ratioOf = (choice: RatioChoice, custom: CustomRatio, flipped = ratioFlipped): number | null => {
    if (choice === 'Free' || !imageSize) return null;
    if (choice === 'Original') {
      const shown = sideways ? swapSides(imageSize) : imageSize;
      return flipped ? shown.height / shown.width : shown.width / shown.height;
    }
    if (choice === 'Custom') {
      const [w, h] = [Number(custom.width), Number(custom.height)];
      return w > 0 && h > 0 ? w / h : null;
    }
    const [w, h] = choice.split(':').map(Number);
    return flipped ? h / w : w / h;
  };
  const ratio = ratioOf(ratioChoice, customRatio);

  const isFull = (crop: CropFraction) => crop.width > 0.999 && crop.height > 0.999;

  const chooseRatio = (choice: RatioChoice, custom: CustomRatio) => {
    setRatioChoice(choice);
    setCustomRatio(custom);
    const next = ratioOf(choice, custom);
    if (next && draft && imageSize) {
      setDraft(fitCropToRatio(isFull(draft) ? null : draft, imageSize, sideways ? 1 / next : next));
    }
  };

  const canFlip = ratio !== null && Math.abs(ratio - 1) > 0.001;

  /** Turn the frame from landscape to portrait or back; the photo itself stays put. */
  const flipRatio = () => {
    if (!canFlip || !draft || !imageSize) return;
    if (ratioChoice === 'Custom') setCustomRatio({ width: customRatio.height, height: customRatio.width });
    else setRatioFlipped(!ratioFlipped);

    const next = sideways ? ratio : 1 / ratio;
    let crop = fitCropToRatio(draft, imageSize, next);
    if (draft.width > 0.999 || draft.height > 0.999) {
      // The frame was as large as it could be: keep it so, or it would shrink with every flip
      const { width, height } = fitCropToRatio(null, imageSize, next);
      const x = draft.x + (draft.width - width) / 2;
      const y = draft.y + (draft.height - height) / 2;
      crop = { x: Math.max(0, Math.min(1 - width, x)), y: Math.max(0, Math.min(1 - height, y)), width, height };
    }
    setDraft(crop);
  };

  const startCrop = () => {
    if (!imageSize) return;
    setRatioChoice('Free');
    setRatioFlipped(false);
    setDraft(edits.crop ?? FULL_IMAGE);
  };

  const applyCrop = () => {
    if (!draft) return;
    const { resize } = edits;
    const crop = isFull(draft) ? null : draft;
    if (JSON.stringify(crop) !== JSON.stringify(edits.crop)) {
      // A stretched size was chosen for the old shape
      commit({ crop, resize: resize && 'width' in resize ? null : resize });
    }
    setDraft(null);
  };

  const runExport = () => {
    // Take a half-typed size or an open crop along
    if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
    applyCrop();
    dispatch(exportImage(file, nativeSize));
  };

  const goTo = (step: number) => {
    const next = files[index + step];
    if (next) navigate(`/image/${next.id}`, { replace: true });
  };

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented) return;
    const key = event.key.toLowerCase();
    const command = event.ctrlKey || event.metaKey;
    let action: (() => void) | undefined;

    if (command && key === 'e') action = runExport;
    else if (event.target instanceof HTMLInputElement) return;
    else if (command) {
      if (cropping) return;
      if (key === 'y' || (key === 'z' && event.shiftKey)) action = () => dispatch(redo(file.id));
      else if (key === 'z') action = () => dispatch(undo(file.id));
    } else if (cropping) {
      if (key === 'escape') action = () => setDraft(null);
      else if (key === 'x') action = flipRatio;
      else if (key === 'enter' && !(event.target instanceof HTMLButtonElement)) action = applyCrop;
    } else if (key === 'escape') action = () => navigate('/');
    else if (key === 'c') action = startCrop;
    else if (key === 'r') action = () => rotate(event.shiftKey ? -90 : 90);
    else if (key === 'arrowleft') action = () => goTo(-1);
    else if (key === 'arrowright') action = () => goTo(1);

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

  // While cropping, show the whole photo unstretched
  const shownEdits: Edits = cropping ? { crop: null, rotation, resize: null } : edits;
  // The size fields follow the crop as it is drawn. A stretched size does not survive a new crop.
  const pendingEdits: Edits = cropping
    ? { ...edits, crop: isFull(draft) ? null : draft, resize: edits.resize && 'width' in edits.resize ? null : edits.resize }
    : edits;
  const shownSize = nativeSize && outputSize(edits, nativeSize);
  const shownShape = imageSize && (sideways ? swapSides(imageSize) : imageSize);

  return (
    <div className="flex h-full flex-col">
      <header className="titlebar flex h-12 shrink-0 items-center gap-2 border-b border-line">
        <BackLink />
        <h1 className="min-w-0 flex-1 truncate font-semibold">{file.name}</h1>
        {files.length > 1 && (
          <nav className="flex items-center" aria-label="Browse photos">
            <span className="mr-1 text-muted tabular-nums max-sm:hidden">{index + 1} of {files.length}</span>
            <IconButton icon="back" label="Previous photo" shortcut="←" disabled={index === 0} onClick={() => goTo(-1)} />
            <IconButton icon="forward" label="Next photo" shortcut="→" disabled={index === files.length - 1} onClick={() => goTo(1)} />
          </nav>
        )}
      </header>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <main className="flex min-h-0 min-w-0 flex-1 flex-col bg-canvas">
          {src ? (
            <Canvas
              src={src}
              alt={file.name}
              edits={shownEdits}
              imageSize={imageSize}
              nativeSize={nativeSize}
              onImageSize={setImageSize}
            >
              {draft && shownShape && (
                <CropFrame
                  crop={rotateCrop(draft, rotation)}
                  onChange={(crop) => setDraft(rotateCrop(crop, 360 - rotation))}
                  ratio={ratio && (ratio * shownShape.height) / shownShape.width}
                  showGrid={showGrid}
                />
              )}
            </Canvas>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 text-muted">
              {!preview.error && <><p>Opening photo</p><div className="busy-bar w-24" /></>}
            </div>
          )}

          {preview.error && (
            <p className="mx-auto max-w-lg px-6 pb-4 text-center text-danger select-text" role="alert">{preview.error}</p>
          )}

          <div className="flex min-h-12 shrink-0 items-center border-t border-line bg-chrome px-3 py-2">
            {cropping ? (
              <CropBar
                choice={ratioChoice}
                custom={customRatio}
                flipped={ratioFlipped}
                onFlip={canFlip ? flipRatio : undefined}
                onChoose={chooseRatio}
                showGrid={showGrid}
                onToggleGrid={() => setShowGrid(!showGrid)}
                onReset={() => { setRatioChoice('Free'); setRatioFlipped(false); setDraft(FULL_IMAGE); }}
                onCancel={() => setDraft(null)}
                onDone={applyCrop}
              />
            ) : (
              <>
                <button type="button" className="btn" {...tip('Crop', 'C')} disabled={!imageSize} onClick={startCrop}>
                  <Icon name="crop" />
                  Crop
                </button>
                <IconButton icon="rotateLeft" label="Rotate left" shortcut="Shift+R" onClick={() => rotate(-90)} />
                <IconButton icon="rotateRight" label="Rotate right" shortcut="R" onClick={() => rotate(90)} />
                <span className="mx-1.5 h-4 w-px bg-line" />
                <IconButton icon="undo" label="Undo" shortcut="Ctrl+Z" disabled={!history?.past.length} onClick={() => dispatch(undo(file.id))} />
                <IconButton icon="redo" label="Redo" shortcut={isMac ? 'Shift+Ctrl+Z' : 'Ctrl+Y'} disabled={!history?.future.length} onClick={() => dispatch(redo(file.id))} />
                <span className="ml-auto truncate pl-3 text-muted tabular-nums">
                  {src && !preview.url && !preview.error ? 'Loading full preview' : shownSize && `${shownSize.width} × ${shownSize.height}`}
                </span>
              </>
            )}
          </div>
        </main>

        <OutputPanel
          file={file}
          edits={pendingEdits}
          nativeSize={nativeSize}
          onResize={(resize) => commit({ resize })}
          onExport={runExport}
        />
      </div>
    </div>
  );
}
