import { app, BrowserWindow, dialog, ipcMain, nativeTheme, net, protocol, shell } from 'electron';
import { randomUUID } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { basename, dirname, extname, join } from 'node:path';
import { startServer } from '../server/dist/server.js';
import { RAW_FORMATS, readRawSize } from '../server/dist/raw.js';
import fs from 'fs/promises';
import sharp from 'sharp';
import './updates.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// "npm start" sets NODE_ENV to production, to run the built files without packaging them
const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production';
const clientDir = join(__dirname, '../client/dist');

// The built page is served from app://rawsner, as its routes and saved photo list need a real origin
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

function serveClient() {
  protocol.handle('app', async (request) => {
    // The URL is already normalized, so it cannot climb out of the folder. Routes such as /image/1 get the page.
    const { pathname } = new URL(request.url);
    const file = join(clientDir, extname(pathname) ? decodeURIComponent(pathname) : 'index.html');
    if (!file.startsWith(clientDir)) return new Response(null, { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
}

// Matches --chrome and --ink in client/src/index.css
function windowColors() {
  return nativeTheme.shouldUseDarkColors
    ? { background: '#262626', symbols: '#efefef' }
    : { background: '#f5f5f5', symbols: '#1b1b1b' };
}

// The page draws its own title bar; the system draws only the window buttons on top of it
function titleBarOverlay() {
  const { background, symbols } = windowColors();
  return { color: background, symbolColor: symbols, height: 47 };
}

function createWindow(apiUrl: string): void {
  // Create the browser window
  // Electron preload scripts work better as .js files even with ES modules
  // The package.json "type": "module" makes .js files ES modules
  const preloadPath = join(__dirname, 'preload.js');
  
  const mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 480,
    minHeight: 480,
    icon: join(__dirname, isDev ? '../client/public/icon.png' : '../client/dist/icon.png'),
    show: false,
    backgroundColor: windowColors().background,
    titleBarStyle: 'hidden',
    titleBarOverlay: titleBarOverlay(),
    webPreferences: {
      preload: preloadPath,
      additionalArguments: [`--api-url=${apiUrl}`],
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  // Show the window once there is something to see, instead of flashing an empty one
  mainWindow.once('ready-to-show', () => mainWindow.show());

  const followTheme = () => {
    mainWindow.setBackgroundColor(windowColors().background);
    if (process.platform !== 'darwin') mainWindow.setTitleBarOverlay(titleBarOverlay());
  };
  nativeTheme.on('updated', followTheme);
  mainWindow.on('closed', () => nativeTheme.off('updated', followTheme));

  // Load the app
  if (isDev) {
    // In development, load from Vite dev server
    mainWindow.loadURL('http://localhost:5173');
    // Open DevTools in development
    // mainWindow.webContents.openDevTools({
    //     mode: 'detach',
    //     title: 'Developer Tools',
    // });
  } else {
    // In production, load from the built client
    mainWindow.loadURL('app://rawsner/');
  }
}

// Handle IPC calls
ipcMain.handle('dialog:openFile', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'Images', extensions: ['raw', 'cr2', 'nef', 'arw', 'dng', 'orf', 'rw2', 'raf', 'jpg', 'jpeg', 'png', 'webp'] },
      { name: 'RAW Files', extensions: ['raw', 'cr2', 'nef', 'arw', 'dng', 'orf', 'rw2', 'raf'] },
      { name: 'JPEG', extensions: ['jpg', 'jpeg'] },
      { name: 'PNG', extensions: ['png'] },
      { name: 'WebP', extensions: ['webp'] },
      { name: 'All Files', extensions: ['*'] },
    ],
  });

  if (result.canceled) {
    return null;
  }

  return result.filePaths;
});

ipcMain.handle('dialog:saveFile', async (event, defaultPath: string) => {
  // Offer only the format the image was actually converted to, so the extension always matches the content
  const extension = extname(defaultPath).slice(1).toLowerCase();
  const formats = [
    { name: 'JPEG', extensions: ['jpg', 'jpeg'] },
    { name: 'PNG', extensions: ['png'] },
    { name: 'WebP', extensions: ['webp'] },
  ].filter((format) => format.extensions.includes(extension));

  const result = await dialog.showSaveDialog({
    defaultPath,
    filters: [...formats, { name: 'All Files', extensions: ['*'] }],
  });

  if (result.canceled) {
    return null;
  }

  return result.filePath;
});

ipcMain.handle('file:save', async (event, filePath: string, buffer: ArrayBuffer) => {
  await fs.writeFile(filePath, Buffer.from(buffer));
});

ipcMain.handle('dialog:openFolder', async (_event, defaultPath: string) => {
  const result = await dialog.showOpenDialog({
    title: 'Choose a folder for the exported photos',
    buttonLabel: 'Export here',
    defaultPath,
    properties: ['openDirectory', 'createDirectory'],
  });
  return result.canceled ? null : result.filePaths[0] ?? null;
});

// Save without ever replacing a file: "photo.jpg" becomes "photo (2).jpg" when taken. Returns the path used.
ipcMain.handle('file:saveNew', async (_event, directory: string, fileName: string, buffer: ArrayBuffer) => {
  const extension = extname(fileName);
  const name = basename(fileName, extension);
  for (let n = 1; ; n++) {
    const filePath = join(directory, n === 1 ? `${name}${extension}` : `${name} (${n})${extension}`);
    try {
      await fs.writeFile(filePath, Buffer.from(buffer), { flag: 'wx' });
      return filePath;
    } catch (error: any) {
      if (error?.code !== 'EEXIST') throw error;
    }
  }
});

ipcMain.handle('file:read', async (event, filePath: string) => {
  const buffer = await fs.readFile(filePath);
  return buffer.buffer;
});

ipcMain.handle('app:getDownloadsPath', async () => {
  return app.getPath('downloads');
});

ipcMain.handle('file:showInFolder', async (_event, filePath: string) => {
  if (!filePath || filePath.startsWith('blob:') || filePath.startsWith('data:')) return;
  shell.showItemInFolder(filePath);
});

ipcMain.handle('file:getMetadata', async (event, filePath: string) => {
  try {
    const stats = await fs.stat(filePath);
    let metadata: any = {
      size: stats.size,
      created: stats.birthtime.toISOString(),
      modified: stats.mtime.toISOString(),
      location: filePath,
    };

    const fileExt = filePath.split('.').pop()?.toLowerCase() || '';

    // Raw files are often TIFF containers whose first image is only a thumbnail, so Sharp comes second
    if (RAW_FORMATS.has(fileExt)) {
      try {
        const size = await readRawSize(filePath);
        return { ...metadata, ...size, format: fileExt };
      } catch {
        // Not a raw file after all, or not one LibRaw can read
      }
    }

    try {
      const imageMetadata = await sharp(filePath).metadata();
      metadata.width = imageMetadata.autoOrient.width;
      metadata.height = imageMetadata.autoOrient.height;
      metadata.format = imageMetadata.format;
      metadata.space = imageMetadata.space;
      metadata.channels = imageMetadata.channels;
      metadata.density = imageMetadata.density;
      if (imageMetadata.exif) {
        metadata.exif = imageMetadata.exif;
      }
    } catch {
      // Unsupported format - metadata will only have file stats
    }

    return metadata;
  } catch (error) {
    console.error('Error getting file metadata:', error);
    return null;
  }
});

async function start() {
  await app.whenReady();
  if (!isDev) serveClient();
  // A fixed port in development, so the page also works in a normal browser
  const apiUrl = await startServer(isDev ? { port: 3000 } : { port: 0, secret: randomUUID() });

  createWindow(apiUrl);

  app.on('activate', () => {
    // On macOS, re-create a window when the dock icon is clicked
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow(apiUrl);
    }
  });
}

// Opening the installed app again brings its window forward instead
if (app.isPackaged && !app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const [window] = BrowserWindow.getAllWindows();
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });
  start().catch((error) => {
    dialog.showErrorBox('Rawsner could not start', String(error?.message ?? error));
    app.quit();
  });
}

// Quit when all windows are closed, except on macOS
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
