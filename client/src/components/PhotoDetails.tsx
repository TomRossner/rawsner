import type { FileItem } from '../store/slices/filesSlice';
import { formatFileSize } from '../lib/format';
import Icon from './icons';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export default function PhotoDetails({ file }: { file: FileItem }) {
  const { metadata } = file;
  if (!metadata) return null;

  const { width, height, size, format, space, channels, density, created, modified, location } = metadata;
  const rows: Array<[string, string | false | undefined]> = [
    ['Type', (format ?? file.type).toUpperCase()],
    ['Dimensions', !!width && !!height && `${width} × ${height}`],
    ['Aspect ratio', !!width && !!height && (width / height).toFixed(2)],
    ['File size', !!size && formatFileSize(size)],
    ['Color space', space === 'srgb' ? 'sRGB' : space],
    ['Channels', channels?.toString()],
    ['Resolution', !!density && `${density} DPI`],
    ['Created', !!created && dateFormat.format(new Date(created))],
    ['Modified', !!modified && dateFormat.format(new Date(modified))],
  ];

  return (
    <details open className="group">
      <summary className="flex items-center justify-between font-semibold">
        Original
        <span className="text-muted transition-transform duration-100 group-open:rotate-90"><Icon name="forward" /></span>
      </summary>
      <dl className="mt-2 space-y-1.5">
        {rows.map(([label, value]) => value && (
          <div key={label} className="flex justify-between gap-4">
            <dt className="shrink-0 text-muted">{label}</dt>
            <dd className="truncate tabular-nums select-text">{value}</dd>
          </div>
        ))}
      </dl>
      {location && (
        <>
          <p className="mt-3 break-all text-muted select-text">{location}</p>
          <button
            type="button"
            className="btn mt-1 -ml-2.5"
            onClick={() => window.electronAPI?.showItemInFolder(location)}
          >
            <Icon name="folder" />
            Show in folder
          </button>
        </>
      )}
    </details>
  );
}
