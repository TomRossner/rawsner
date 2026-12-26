import { useEffect, useState } from 'react';
import { isMac } from '../lib/keys';
import type { UpdateStatus } from '../types/electron';

/** Checks for a new version, shows its download, then offers to install it. */
export default function UpdateCheck() {
  const [status, setStatus] = useState<UpdateStatus>({ state: 'idle' });
  const api = window.electronAPI;

  useEffect(() => {
    if (!api) return;
    // A download goes on while this is not on screen, so pick up where it is
    api.getUpdateStatus().then(setStatus);
    return api.onUpdateStatus(setStatus);
  }, [api]);

  if (!api) return null;

  const busy = status.state === 'checking' || status.state === 'downloading';
  const percent = status.state === 'downloading' ? Math.floor(status.percent) : 0;

  return (
    <div className="mt-5 flex w-full flex-col items-center gap-2">
      {status.state === 'downloading' ? (
        <div
          role="progressbar"
          aria-label="Downloading update"
          aria-valuenow={percent}
          className="my-3 h-1.5 w-full overflow-hidden rounded-full bg-line"
        >
          <div className="h-full rounded-full bg-ink transition-[width]" style={{ width: `${percent}%` }} />
        </div>
      ) : status.state === 'ready' ? (
        <button type="button" className="btn btn-primary" onClick={() => api.installUpdate()}>
          {isMac ? 'Quit and open installer' : 'Install and restart'}
        </button>
      ) : (
        <button type="button" className="btn" disabled={busy} onClick={() => api.checkForUpdates()}>
          {status.state === 'checking' ? 'Checking…' : 'Check for updates'}
        </button>
      )}
      {/* Always there, so the panel keeps its height and screen readers announce changes */}
      <p role="status" className="min-h-10 text-muted tabular-nums">
        {status.state === 'latest' && 'You have the latest version.'}
        {status.state === 'downloading' && `Downloading version ${status.version}… ${percent}%`}
        {status.state === 'ready' &&
          (isMac
            ? `Version ${status.version} is ready. Drag it to Applications to replace this one.`
            : `Version ${status.version} is ready to install.`)}
        {status.state === 'error' && status.message}
      </p>
    </div>
  );
}
