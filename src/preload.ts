import { contextBridge, ipcRenderer, webUtils } from 'electron';

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  apiUrl: process.argv.find((argument) => argument.startsWith('--api-url='))?.slice('--api-url='.length),
  openFileDialog: () => ipcRenderer.invoke('dialog:openFile'),
  saveFileDialog: (defaultPath: string) => ipcRenderer.invoke('dialog:saveFile', defaultPath),
  saveFile: (filePath: string, buffer: ArrayBuffer) => ipcRenderer.invoke('file:save', filePath, buffer),
  openFolderDialog: (defaultPath: string) => ipcRenderer.invoke('dialog:openFolder', defaultPath),
  saveNewFile: (directory: string, fileName: string, buffer: ArrayBuffer) =>
    ipcRenderer.invoke('file:saveNew', directory, fileName, buffer),
  readFile: (filePath: string) => ipcRenderer.invoke('file:read', filePath),
  getDownloadsPath: () => ipcRenderer.invoke('app:getDownloadsPath'),
  getFileMetadata: (filePath: string) => ipcRenderer.invoke('file:getMetadata', filePath),
  // Dropped File objects no longer carry their path; Electron resolves it here
  getPathForFile: (file: File) => webUtils.getPathForFile(file),
  showItemInFolder: (filePath: string) => ipcRenderer.invoke('file:showInFolder', filePath),
  getUpdateStatus: () => ipcRenderer.invoke('update:get'),
  checkForUpdates: () => ipcRenderer.invoke('update:check'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  onUpdateStatus: (listener: (status: unknown) => void) => {
    const handler = (_event: unknown, status: unknown) => listener(status);
    ipcRenderer.on('update:status', handler);
    return () => {
      ipcRenderer.off('update:status', handler);
    };
  },
});
