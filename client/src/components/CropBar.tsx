import { tip } from '../lib/tip';
import IconButton from './IconButton';

export type RatioChoice = 'Free' | 'Original' | '3:2' | '4:3' | '16:9' | '1:1' | 'Custom';
const CHOICES: RatioChoice[] = ['Free', 'Original', '3:2', '4:3', '16:9', '1:1', 'Custom'];

export interface CustomRatio {
  width: string;
  height: string;
}

interface CropBarProps {
  choice: RatioChoice;
  custom: CustomRatio;
  /** Shows the fixed ratios the other way round, such as 9:16. */
  flipped: boolean;
  /** Undefined when flipping would change nothing. */
  onFlip?: () => void;
  onChoose: (choice: RatioChoice, custom: CustomRatio) => void;
  showGrid: boolean;
  onToggleGrid: () => void;
  onReset: () => void;
  onCancel: () => void;
  onDone: () => void;
}

export default function CropBar({
  choice, custom, flipped, onFlip, onChoose, showGrid, onToggleGrid, onReset, onCancel, onDone,
}: CropBarProps) {
  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <div className="flex flex-wrap items-center gap-0.5" role="group" aria-label="Crop proportions">
        {CHOICES.map((option) => (
          <button
            key={option}
            type="button"
            className="btn px-2 tabular-nums"
            aria-pressed={choice === option}
            onClick={() => onChoose(option, custom)}
          >
            {flipped ? option.split(':').reverse().join(':') : option}
          </button>
        ))}
        {choice === 'Custom' && (
          <div className="ml-1 flex items-center gap-1">
            {(['width', 'height'] as const).map((side) => (
              <input
                key={side}
                type="number"
                min={0.1}
                step={0.1}
                className="field w-14 text-center"
                aria-label={`Proportion ${side}`}
                value={custom[side]}
                onFocus={(event) => event.currentTarget.select()}
                onChange={(event) => onChoose('Custom', { ...custom, [side]: event.target.value })}
              />
            ))}
          </div>
        )}
        <IconButton icon="flip" label="Flip proportions" shortcut="X" disabled={!onFlip} onClick={onFlip} />
      </div>
      <div className="ml-auto flex items-center gap-0.5">
        <IconButton icon="grid" label="Rule of thirds" aria-pressed={showGrid} onClick={onToggleGrid} />
        <button type="button" className="btn" onClick={onReset}>Reset</button>
        <button type="button" className="btn" {...tip('Cancel', 'Esc')} onClick={onCancel}>Cancel</button>
        <button type="button" className="btn btn-primary ml-1" {...tip('Apply crop', 'Enter')} onClick={onDone}>Apply crop</button>
      </div>
    </div>
  );
}
