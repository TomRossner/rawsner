import type { AppDispatch } from '../store/store';
import type { FileItem } from '../store/slices/filesSlice';
import { addFiles, setFilePreview, setNotice } from '../store/slices/filesSlice';
import { RAW_EXTENSIONS, isRawFile, loadOriginal, pickedFiles, renderImage } from './imageEdits';

export const ACCEPTED_EXTENSIONS = [...RAW_EXTENSIONS, 'jpg', 'jpeg', 'png', 'webp'];

const PREVIEW_SIZE = 2400;
const THUMBNAIL_SIZE = 480;
const MAX_CACHED_PREVIEWS = 12;
/** Decoding raw files is heavy, so only a few run at once. */
const MAX_PARALLEL = 3;

const previews = new Map<string, Promise<string>>();

/** Object URL of a screen-size preview. Cached, so reopening a photo is instant. */
export function loadPreview(file: FileItem): Promise<string> {
  let preview = previews.get(file.id);
  if (preview) {
    previews.delete(file.id); // Re-inserted below as the most recently used
  } else {
    preview = createPreview(file);
    preview.catch(() => previews.delete(file.id));
  }
  previews.set(file.id, preview);

  for (const [id, old] of previews) {
    if (previews.size <= MAX_CACHED_PREVIEWS) break;
    previews.delete(id);
    old.then(URL.revokeObjectURL, () => {});
  }
  return preview;
}

async function createPreview(file: FileItem): Promise<string> {
  const blob = isRawFile(file.name)
    ? await renderImage('preview-transform', file, { maxSize: PREVIEW_SIZE }, null)
    : await loadOriginal(file);
  const url = URL.createObjectURL(blob);
  // Decode before showing, so the thumbnail is replaced without a flash
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error(`"${file.name}" could not be opened. The file may be damaged.`);
  }
  return url;
}

async function createThumbnail(file: FileItem): Promise<string> {
  // A raw file is decoded only once: its preview is kept for when the photo is opened
  const source = isRawFile(file.name)
    ? await fetch(await loadPreview(file)).then((response) => response.blob())
    : await loadOriginal(file);
  const bitmap = await createImageBitmap(source);
  const scale = Math.min(1, THUMBNAIL_SIZE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/webp', 0.82);
}

const waiting: Array<() => Promise<void>> = [];
let running = 0;

function runNext() {
  while (running < MAX_PARALLEL && waiting.length > 0) {
    running++;
    waiting.shift()!().finally(() => {
      running--;
      runNext();
    });
  }
}

/** Add dropped or picked files (File objects) or files chosen in the native dialog (paths). */
export const addPhotos = (sources: Array<File | string>) => (dispatch: AppDispatch) => {
  const items: FileItem[] = [];
  let skipped = 0;
  for (const source of sources) {
    const name = typeof source === 'string' ? source.split(/[/\\]/).pop()! : source.name;
    const extension = name.split('.').pop()?.toLowerCase() ?? '';
    if (!ACCEPTED_EXTENSIONS.includes(extension)) {
      skipped++;
      continue;
    }
    const item: FileItem = {
      id: crypto.randomUUID(),
      name,
      path: typeof source === 'string' ? source : window.electronAPI?.getPathForFile(source) || name,
      type: extension,
      loading: true,
      uploadedAt: Date.now(),
    };
    if (typeof source !== 'string') pickedFiles.set(item.id, source);
    items.push(item);
  }

  dispatch(setNotice(skipped > 0
    ? `Skipped ${skipped} ${skipped === 1 ? 'file' : 'files'}. Supported formats: ${ACCEPTED_EXTENSIONS.join(', ').toUpperCase()}.`
    : null));
  if (items.length === 0) return;
  dispatch(addFiles(items));

  for (const item of items) {
    waiting.push(async () => {
      try {
        dispatch(setFilePreview({ id: item.id, preview: await createThumbnail(item) }));
      } catch (error) {
        console.error(`No thumbnail for ${item.name}:`, error);
        dispatch(setFilePreview({ id: item.id }));
      }
    });
  }
  runNext();
};

/** Let the user pick photos, with the native dialog when there is one. */
export const pickPhotos = () => async (dispatch: AppDispatch) => {
  if (window.electronAPI) {
    const paths = await window.electronAPI.openFileDialog();
    if (paths) dispatch(addPhotos(paths));
    return;
  }
  const input = document.createElement('input');
  input.type = 'file';
  input.multiple = true;
  input.accept = ACCEPTED_EXTENSIONS.map((extension) => `.${extension}`).join(',');
  input.onchange = () => dispatch(addPhotos(Array.from(input.files ?? [])));
  input.click();
};
