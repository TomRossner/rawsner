export default function CropMarks({ className = '' }: { className?: string }) {
  return (
    <div className={`marks ${className}`} aria-hidden>
      <i /><i /><i /><i />
    </div>
  );
}
