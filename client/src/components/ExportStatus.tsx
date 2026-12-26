import { useAppDispatch, useAppSelector } from '../store/hooks';
import { setExportJob } from '../store/slices/filesSlice';
import { cancelExport } from '../lib/exportImage';
import { tip } from '../lib/tip';
import { formatFileSize } from '../lib/format';
import IconButton from './IconButton';
import Icon from './icons';

/** Progress and result of the current export. Follows the user from the editor to the library. */
export default function ExportStatus({ className = '' }: { className?: string }) {
  const dispatch = useAppDispatch();
  const job = useAppSelector((state) => state.files.exportJob);
  if (!job) return null;
  const path = job.status === 'done' ? job.path : undefined;

  return (
    <div className={`@container ${className}`} role={job.status === 'failed' ? 'alert' : 'status'}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1 py-1.5">
          <p className="truncate font-semibold" title={job.name}>{job.name}</p>
          {job.status === 'working' && (
            <p className="text-muted tabular-nums">
              {job.progress ? `Exported ${job.progress.done} of ${job.progress.total}` : 'Exporting'}
            </p>
          )}
          {job.status === 'done' && <p className="text-muted">Exported, {formatFileSize(job.size)}</p>}
          {job.status === 'done' && job.failures && (
            <ul className="max-h-24 overflow-y-auto text-danger select-text">
              {job.failures.map((failure, index) => <li key={index}>{failure.name}: {failure.message}</li>)}
            </ul>
          )}
          {job.status === 'failed' && <p className="text-danger select-text">Export failed. {job.message}</p>}
        </div>
        {job.status === 'working' ? (
          <button type="button" className="btn" onClick={cancelExport}>Cancel</button>
        ) : (
          <>
            {path && (
              <button type="button" className="btn" aria-label="Show in folder" {...tip('Show in folder')} onClick={() => window.electronAPI?.showItemInFolder(path)}>
                <Icon name="folder" />
                {/* The editor's side panel only has room for the icon */}
                <span className="@max-xs:hidden">Show in folder</span>
              </button>
            )}
            <IconButton icon="close" label="Dismiss" onClick={() => dispatch(setExportJob(null))} />
          </>
        )}
      </div>
      {job.status === 'working' && <div className="busy-bar mt-1" />}
    </div>
  );
}
