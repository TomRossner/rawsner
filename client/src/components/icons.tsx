const paths = {
  back: 'M10 3.5 5.5 8l4.5 4.5',
  forward: 'M6 3.5 10.5 8 6 12.5',
  close: 'm4 4 8 8M12 4l-8 8',
  add: 'M8 3v10M3 8h10',
  export: 'M8 10V2M4.8 5 8 1.8 11.2 5M2.5 9.5v4h11v-4',
  trash: 'M2.5 4.5h11M6 4.5v-2h4v2M4 4.5l.6 9h6.8l.6-9M6.7 7v4M9.3 7v4',
  folder: 'M2 13V3h4.2l1.5 2H14v8z',
  crop: 'M4.5 1.5v10h10M1.5 4.5h10v10',
  grid: 'M2.5 2.5h11v11h-11zM6.2 2.5v11M9.8 2.5v11M2.5 6.2h11M2.5 9.8h11',
  undo: 'M5.5 3 2.5 6l3 3M2.5 6h7a4 4 0 0 1 0 8H6',
  redo: 'm10.5 3 3 3-3 3M13.5 6h-7a4 4 0 0 0 0 8H10',
  rotateLeft: 'M3 2.5V6h3.5M3.3 6A5.5 5.5 0 1 1 2.5 9',
  rotateRight: 'M13 2.5V6H9.5M12.7 6A5.5 5.5 0 1 0 13.5 9',
  flip: 'M2.5 8.5v-6h4v6zM8.5 9.5h5v4h-9v-2M9.5 3h3v3.5M11 5l1.5 1.5L14 5',
  lock: 'M3.5 7.5h9v6h-9zM5.5 7.5V5a2.5 2.5 0 0 1 5 0v2.5',
  unlock: 'M3.5 7.5h9v6h-9zM5.5 7.5V4.5a2.5 2.5 0 0 1 4.9-.7',
};

export type IconName = keyof typeof paths;

export default function Icon({ name }: { name: IconName }) {
  return (
    <svg
      className="size-4 shrink-0"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={paths[name]} />
    </svg>
  );
}
