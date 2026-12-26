import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Edits, Size } from '../lib/imageEdits';
import { FULL_IMAGE, isSideways, rotateCrop, swapSides } from '../lib/imageEdits';

interface CanvasProps {
  src: string;
  alt: string;
  edits: Edits;
  /** Size of the image in `src`. */
  imageSize: Size | null;
  /** Size of the original, when known. Small photos are not enlarged beyond it. */
  nativeSize: Size | null;
  onImageSize: (size: Size) => void;
  /** Drawn over the photo, in the same box. */
  children?: ReactNode;
}

/** Shows a photo with its edits. Everything is done with CSS, so edits appear at once. */
export default function Canvas({ src, alt, edits, imageSize, nativeSize, onImageSize, children }: CanvasProps) {
  const areaRef = useRef<HTMLDivElement>(null);
  const [area, setArea] = useState<Size | null>(null);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      setArea({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(areaRef.current!);
    return () => observer.disconnect();
  }, []);

  const { crop, rotation, resize } = edits;
  let box: Size | null = null;
  let image = {};

  if (area && imageSize) {
    const sideways = isSideways(rotation);
    const visible = rotateCrop(crop ?? FULL_IMAGE, rotation);
    const cropPixels = (size: Size) => {
      const upright = sideways ? swapSides(size) : size;
      return { width: upright.width * visible.width, height: upright.height * visible.height };
    };
    const shape = resize && 'width' in resize ? resize : cropPixels(imageSize);
    const fit = Math.min(area.width / shape.width, area.height / shape.height);
    const limit = nativeSize ? cropPixels(nativeSize).width / shape.width : Infinity;
    const scale = Math.max(0, Math.min(fit, Math.max(limit, 0)));
    box = { width: shape.width * scale, height: shape.height * scale };

    // The whole rotated photo, placed so that only the cropped part falls inside the box
    const whole = { width: box.width / visible.width, height: box.height / visible.height };
    const { width, height } = sideways ? swapSides(whole) : whole;
    image = {
      width,
      height,
      left: -visible.x * whole.width + (whole.width - width) / 2,
      top: -visible.y * whole.height + (whole.height - height) / 2,
      transform: `rotate(${rotation}deg)`,
    };
  }

  return (
    <div className="relative min-h-0 flex-1">
      <div ref={areaRef} className="absolute inset-6 flex items-center justify-center">
        <div className="relative shrink-0" style={box ?? { visibility: 'hidden' }}>
          <div className="absolute inset-0 overflow-hidden">
            <img
              src={src}
              alt={alt}
              className="absolute max-w-none"
              style={image}
              onLoad={(event) => {
                const { naturalWidth: width, naturalHeight: height } = event.currentTarget;
                onImageSize({ width, height });
              }}
            />
          </div>
          {box && children}
        </div>
      </div>
    </div>
  );
}
