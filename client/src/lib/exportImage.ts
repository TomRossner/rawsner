import type { AppDispatch, RootState } from '../store/store';
import type { FileItem, OutputFormat } from '../store/slices/filesSlice';
import { setDownloadDirectory, setExportJob } from '../store/slices/filesSlice';
import type { Size } from './imageEdits';
import { NO_EDITS, outputSize, renderImage } from './imageEdits';

export const FORMATS: Record<OutputFormat, { label: string; extension: string }> = {
  jpeg: { label: 'JPEG', extension: 'jpg' },
  png: { label: 'PNG', extension: 'png' },
  webp: { label: 'WebP', extension: 'webp' },
};

/** PNG is lossless; the server turns this into a balanced compression level. */
const PNG_QUALITY = 33;

let controller: AbortController | null = null;

export function cancelExport() {
  controller?.abort();
}

function renderExport(file: FileItem, nativeSize: Size | null, state: RootState, signal: AbortSignal) {
  const { output: { format, quality }, edits: allEdits } = state.files;
  const edits = allEdits[file.id]?.present ?? NO_EDITS;
  const size = edits.resize && nativeSize ? outputSize(edits, nativeSize) : null;
  return renderImage(
    'convert',
    file,
    { format, quality: format === 'png' ? PNG_QUALITY : quality, rotation: edits.rotation, ...size },
    edits.crop,
    { signal }
  );
}

function exportName(file: FileItem, state: RootState) {
  return `${file.name.replace(/\.[^.]+$/, '')}.${FORMATS[state.files.output.format].extension}`;
}

/** Without Electron, hand the file to the browser. */
function downloadBlob(blob: Blob, fileName: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

/** Ask where to save, then render the original with its edits and write it there. */
export const exportImage =
  (file: FileItem, nativeSize: Size | null) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    if (controller) return;
    const current = (controller = new AbortController());
    const state = getState();
    const { downloadDirectory } = state.files;
    const fileName = exportName(file, state);
    let name = fileName;

    try {
      const api = window.electronAPI;
      let path: string | undefined;
      if (api) {
        const directory = downloadDirectory || (await api.getDownloadsPath());
        const separator = directory.includes('\\') ? '\\' : '/';
        const chosen = await api.saveFileDialog(`${directory}${separator}${fileName}`);
        if (!chosen) return;
        path = chosen;
        const nameStart = Math.max(chosen.lastIndexOf('\\'), chosen.lastIndexOf('/')) + 1;
        name = chosen.slice(nameStart);
        dispatch(setDownloadDirectory(chosen.slice(0, nameStart - 1)));
      }

      dispatch(setExportJob({ status: 'working', name }));
      const blob = await renderExport(file, nativeSize, state, current.signal);

      if (api && path) {
        const buffer = await blob.arrayBuffer();
        current.signal.throwIfAborted();
        await api.saveFile(path, buffer);
      } else {
        downloadBlob(blob, fileName);
      }
      dispatch(setExportJob({ status: 'done', name, size: blob.size, path }));
    } catch (error) {
      if (current.signal.aborted) {
        dispatch(setExportJob(null));
        return;
      }
      console.error('Export failed:', error);
      dispatch(setExportJob({
        status: 'failed',
        name,
        message: error instanceof Error ? error.message : 'Unknown error',
      }));
    } finally {
      controller = null;
    }
  };

/** Raw files are heavy to decode, so only a few photos are rendered at once. */
const MAX_PARALLEL = 2;

/** Ask for one folder, then export every photo there with its own edits. One failure does not stop the rest. */
export const exportPhotos = (files: FileItem[]) => async (dispatch: AppDispatch, getState: () => RootState) => {
  if (controller || files.length === 0) return;
  const current = (controller = new AbortController());
  // Format, quality and edits as they are now; later changes belong to the next export
  const state = getState();
  const total = files.length;
  const label = (count: number) => `${count === total ? '' : `${count} of `}${total} ${total === 1 ? 'photo' : 'photos'}`;
  const failures: Array<{ name: string; message: string }> = [];
  let exported = 0;
  let size = 0;
  let firstPath: string | undefined;

  try {
    const api = window.electronAPI;
    let directory: string | null = null;
    if (api) {
      directory = await api.openFolderDialog(state.files.downloadDirectory || (await api.getDownloadsPath()));
      if (!directory) return;
      dispatch(setDownloadDirectory(directory));
    }

    const report = () =>
      dispatch(setExportJob({ status: 'working', name: label(total), progress: { done: exported + failures.length, total } }));
    report();

    const exportOne = async (file: FileItem) => {
      try {
        let nativeSize: Size | null = null;
        const resize = state.files.edits[file.id]?.present.resize;
        if (resize) {
          const { width, height } = file.metadata ?? (await api?.getFileMetadata(file.path)) ?? {};
          if (width && height) nativeSize = { width, height };
          else if ('width' in resize) nativeSize = resize;
          else throw new Error('Could not read its size.');
        }
        const blob = await renderExport(file, nativeSize, state, current.signal);
        if (api && directory) {
          const buffer = await blob.arrayBuffer();
          current.signal.throwIfAborted();
          const path = await api.saveNewFile(directory, exportName(file, state), buffer);
          firstPath ??= path;
        } else {
          downloadBlob(blob, exportName(file, state));
        }
        exported++;
        size += blob.size;
      } catch (error) {
        if (current.signal.aborted) return;
        console.error(`Export of ${file.name} failed:`, error);
        failures.push({ name: file.name, message: error instanceof Error ? error.message : 'Unknown error' });
      }
      if (!current.signal.aborted) report();
    };

    const queue = [...files];
    const work = async () => {
      while (queue.length > 0 && !current.signal.aborted) await exportOne(queue.shift()!);
    };
    await Promise.all(Array.from({ length: MAX_PARALLEL }, work));

    if (exported > 0 || failures.length > 0) {
      dispatch(setExportJob({
        status: 'done',
        name: label(exported),
        size,
        path: firstPath,
        failures: failures.length > 0 ? failures : undefined,
      }));
    } else {
      dispatch(setExportJob(null)); // Cancelled before anything was saved
    }
  } catch (error) {
    console.error('Export failed:', error);
    dispatch(setExportJob({
      status: 'failed',
      name: label(total),
      message: error instanceof Error ? error.message : 'Unknown error',
    }));
  } finally {
    controller = null;
  }
};
