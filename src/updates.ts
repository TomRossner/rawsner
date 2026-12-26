import { app, BrowserWindow, ipcMain, net, shell } from 'electron';
import electronUpdater from 'electron-updater';
import { createHash } from 'node:crypto';
import { open } from 'node:fs/promises';
import { join } from 'node:path';

const LATEST_RELEASE = 'https://api.github.com/repos/TomRossner/rawsner/releases/latest';

/** Keep in step with client/src/types/electron.d.ts */
export type UpdateStatus =
  | { state: 'idle' | 'checking' | 'latest' }
  | { state: 'downloading'; version: string; percent: number }
  | { state: 'ready'; version: string }
  | { state: 'error'; message: string };

let status: UpdateStatus = { state: 'idle' };
let install = () => {};

function setStatus(next: UpdateStatus) {
  status = next;
  for (const window of BrowserWindow.getAllWindows()) window.webContents.send('update:status', next);
}

/** Windows: electron-updater downloads and verifies the installer, then runs it and restarts the app. */
async function updateOnWindows() {
  const { autoUpdater } = electronUpdater;
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;

  const result = await autoUpdater.checkForUpdates();
  if (!result?.isUpdateAvailable) return setStatus({ state: 'latest' });

  const { version } = result.updateInfo;
  const showProgress = ({ percent }: { percent: number }) => setStatus({ state: 'downloading', version, percent });
  showProgress({ percent: 0 });
  autoUpdater.on('download-progress', showProgress);
  try {
    await autoUpdater.downloadUpdate();
  } finally {
    autoUpdater.off('download-progress', showProgress);
  }
  install = () => autoUpdater.quitAndInstall(true, true);
  setStatus({ state: 'ready', version });
}

interface Release {
  tag_name: string;
  assets: { name: string; size: number; digest: string | null; browser_download_url: string }[];
}

function isNewer(version: string, current: string) {
  return version.localeCompare(current, 'en', { numeric: true }) > 0;
}

/** macOS only lets signed apps replace themselves, so this downloads the disk image for the user to open. */
async function updateOnMac() {
  const response = await net.fetch(LATEST_RELEASE, { headers: { Accept: 'application/vnd.github+json' } });
  if (response.status === 404) return setStatus({ state: 'latest' }); // nothing released yet
  if (!response.ok) throw new Error(`GitHub answered ${response.status}`);

  const release = (await response.json()) as Release;
  const version = release.tag_name.replace(/^v/, '');
  if (!isNewer(version, app.getVersion())) return setStatus({ state: 'latest' });

  const asset = release.assets.find(({ name }) => name.endsWith(`-mac-${process.arch}.dmg`));
  if (!asset?.digest) throw new Error('The release has no disk image for this Mac');
  setStatus({ state: 'downloading', version, percent: 0 });

  const download = await net.fetch(asset.browser_download_url);
  if (!download.ok || !download.body) throw new Error(`The download answered ${download.status}`);
  const path = join(app.getPath('temp'), `Rawsner-${version}.dmg`);
  const file = await open(path, 'w');
  const hash = createHash('sha256');
  let received = 0;
  let shown = 0;
  try {
    for await (const chunk of download.body as unknown as AsyncIterable<Uint8Array>) {
      await file.writeFile(chunk);
      hash.update(chunk);
      received += chunk.length;
      const percent = Math.floor((received / asset.size) * 100);
      if (percent > shown) setStatus({ state: 'downloading', version, percent: (shown = percent) });
    }
  } finally {
    await file.close();
  }
  if (`sha256:${hash.digest('hex')}` !== asset.digest) throw new Error('The download is damaged');

  install = async () => {
    const problem = await shell.openPath(path);
    if (problem) setStatus({ state: 'error', message: 'The update could not be opened. Please check again.' });
    else app.quit(); // a running app cannot be replaced
  };
  setStatus({ state: 'ready', version });
}

async function checkForUpdates() {
  if (status.state === 'checking' || status.state === 'downloading' || status.state === 'ready') return;
  if (!app.isPackaged) {
    return setStatus({ state: 'error', message: 'Updates only work in the installed app.' });
  }
  setStatus({ state: 'checking' });
  try {
    await (process.platform === 'darwin' ? updateOnMac() : updateOnWindows());
  } catch (error) {
    if ((error as { code?: string }).code === 'ERR_UPDATER_NO_PUBLISHED_VERSIONS') return setStatus({ state: 'latest' });
    console.error('Update failed:', error);
    const action = (status as UpdateStatus).state === 'downloading' ? 'download the update' : 'check for updates';
    setStatus({ state: 'error', message: `Couldn’t ${action}. Check your connection and try again.` });
  }
}

ipcMain.handle('update:get', () => status);
ipcMain.handle('update:check', checkForUpdates);
ipcMain.handle('update:install', () => {
  if (status.state === 'ready') install();
});
