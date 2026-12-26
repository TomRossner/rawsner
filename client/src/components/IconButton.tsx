import type { ButtonHTMLAttributes } from 'react';
import { tip } from '../lib/tip';
import Icon from './icons';
import type { IconName } from './icons';

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  /** Accessible name, also shown as the tooltip. */
  label: string;
  /** Written for Windows, such as Ctrl+Z. */
  shortcut?: string;
}

export default function IconButton({ icon, label, shortcut, className = '', ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      className={`btn btn-icon ${className}`}
      aria-label={label}
      {...tip(label, shortcut)}
      {...props}
    >
      <Icon name={icon} />
    </button>
  );
}
