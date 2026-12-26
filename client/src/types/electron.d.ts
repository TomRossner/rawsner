import type { FileMetadata } from '../store/slices/filesSlice';

/** Keep in step with src/updates.ts */
export type UpdateStatus =
  | { state: 'idle' | 'checking' | 'latest' }
  | { state: 'downloading'; version: string; percent: number }
  | { state: 'ready'; version: string }
  | { state: 'error'; message: string };

export interface ElectronAPI {
  /** Where the image server listens. */
  apiUrl: string;
  openFileDialog: () => Promise<string[] | null>;
  saveFileDialog: (defaultPath: string) => Promise<string | null>;
  saveFile: (filePath: string, buffer: ArrayBuffer) => Promise<void>;
  openFolderDialog: (defaultPath: string) => Promise<string | null>;
  /** Never replaces a file; returns the path actually used. */
  saveNewFile: (directory: string, fileName: string, buffer: ArrayBuffer) => Promise<string>;
  readFile: (filePath: string) => Promise<ArrayBuffer>;
  getDownloadsPath: () => Promise<string>;
  getFileMetadata: (filePath: string) => Promise<FileMetadata | null>;
  getPathForFile: (file: File) => string;
  showItemInFolder: (filePath: string) => Promise<void>;
  getUpdateStatus: () => Promise<UpdateStatus>;
  /** Also downloads the new version, if there is one. */
  checkForUpdates: () => Promise<void>;
  installUpdate: () => Promise<void>;
  /** Returns a function that stops listening. */
  onUpdateStatus: (listener: (status: UpdateStatus) => void) => () => void;
}

declare global {
  interface Window {
    /** Missing when the page is opened in a normal browser. */
    electronAPI?: ElectronAPI;
  }
}
