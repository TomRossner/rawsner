import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import type { Edits } from '../../lib/imageEdits';
import { NO_EDITS } from '../../lib/imageEdits';

export interface FileMetadata {
  width?: number;
  height?: number;
  format?: string;
  size?: number;
  created?: string;
  modified?: string;
  location?: string;
  space?: string;
  channels?: number;
  density?: number;
}

export interface FileItem {
  id: string;
  name: string;
  path: string;
  type: string;
  /** Small thumbnail as a data URL. */
  preview?: string;
  /** True while the thumbnail is being made. */
  loading?: boolean;
  metadata?: FileMetadata;
  uploadedAt: number;
}

export type OutputFormat = 'jpeg' | 'png' | 'webp';

export type ExportJob =
  | { status: 'working'; name: string; progress?: { done: number; total: number } }
  /** `failures` lists the photos of a batch that could not be exported. */
  | { status: 'done'; name: string; size: number; path?: string; failures?: Array<{ name: string; message: string }> }
  | { status: 'failed'; name: string; message: string };

interface EditHistory {
  past: Edits[];
  present: Edits;
  future: Edits[];
}

interface FilesState {
  /** Newest first. */
  files: FileItem[];
  /** Per photo, kept for the session so moving between photos never loses work. */
  edits: Record<string, EditHistory>;
  output: { format: OutputFormat; quality: number };
  exportJob: ExportJob | null;
  notice: string | null;
  downloadDirectory: string;
}

const STORAGE_KEY = 'recentFiles';
const MAX_STORED = 20;

function loadStoredFiles(): FileItem[] {
  try {
    const stored: FileItem[] = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return stored.map(({ id, name, path, type, preview, uploadedAt }) => ({
      id, name, path, type, uploadedAt,
      // Earlier versions stored an SVG placeholder when a raw preview failed
      preview: preview?.startsWith('data:image/svg') ? undefined : preview,
    }));
  } catch (error) {
    console.error('Failed to load recent files:', error);
    return [];
  }
}

export function storeFiles(files: FileItem[]) {
  try {
    // Metadata is re-read from the file, which may change between sessions
    const stored = files.slice(0, MAX_STORED).map((file) => ({ ...file, metadata: undefined, loading: undefined }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  } catch (error) {
    console.error('Failed to save recent files:', error);
  }
}

const initialState: FilesState = {
  files: loadStoredFiles(),
  edits: {},
  output: { format: 'jpeg', quality: 95 },
  exportJob: null,
  notice: null,
  downloadDirectory: '',
};

const filesSlice = createSlice({
  name: 'files',
  initialState,
  reducers: {
    addFiles: (state, action: PayloadAction<FileItem[]>) => {
      // Adding a photo again moves it to the front. Without Electron the path is only a name, so it proves nothing.
      const paths = new Set(action.payload.filter((f) => f.path !== f.name).map((f) => f.path));
      state.files = [...action.payload, ...state.files.filter((f) => !paths.has(f.path))];
    },
    /** Takes photos off the list. The files on disk are not touched. */
    removeFiles: (state, action: PayloadAction<string[]>) => {
      const ids = new Set(action.payload);
      state.files = state.files.filter((f) => !ids.has(f.id));
      for (const id of ids) delete state.edits[id];
    },
    /** Finishes loading; no preview means it could not be made. */
    setFilePreview: (state, action: PayloadAction<{ id: string; preview?: string }>) => {
      const file = state.files.find((f) => f.id === action.payload.id);
      if (file) {
        file.preview = action.payload.preview;
        file.loading = false;
      }
    },
    setFileMetadata: (state, action: PayloadAction<{ id: string; metadata: FileMetadata }>) => {
      const file = state.files.find((f) => f.id === action.payload.id);
      if (file) file.metadata = action.payload.metadata;
    },
    commitEdits: (state, action: PayloadAction<{ id: string; edits: Edits }>) => {
      const { id, edits } = action.payload;
      const history = state.edits[id];
      state.edits[id] = {
        past: [...(history?.past ?? []), history?.present ?? NO_EDITS],
        present: edits,
        future: [],
      };
    },
    undo: (state, action: PayloadAction<string>) => {
      const history = state.edits[action.payload];
      const previous = history?.past.pop();
      if (!previous) return;
      history.future.unshift(history.present);
      history.present = previous;
    },
    redo: (state, action: PayloadAction<string>) => {
      const history = state.edits[action.payload];
      const next = history?.future.shift();
      if (!next) return;
      history.past.push(history.present);
      history.present = next;
    },
    setOutput: (state, action: PayloadAction<Partial<FilesState['output']>>) => {
      Object.assign(state.output, action.payload);
    },
    setExportJob: (state, action: PayloadAction<ExportJob | null>) => {
      state.exportJob = action.payload;
    },
    setNotice: (state, action: PayloadAction<string | null>) => {
      state.notice = action.payload;
    },
    setDownloadDirectory: (state, action: PayloadAction<string>) => {
      state.downloadDirectory = action.payload;
    },
  },
});

export const {
  addFiles,
  removeFiles,
  setFilePreview,
  setFileMetadata,
  commitEdits,
  undo,
  redo,
  setOutput,
  setExportJob,
  setNotice,
  setDownloadDirectory,
} = filesSlice.actions;

export default filesSlice.reducer;
