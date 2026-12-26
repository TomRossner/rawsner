import axios from 'axios';
import type { AxiosProgressEvent } from 'axios';
import type { FileItem } from '../store/slices/filesSlice';

const API_URL = window.electronAPI?.apiUrl ?? 'http://localhost:3000/api';
export const RAW_EXTENSIONS = ['raw', 'cr2', 'nef', 'arw', 'dng', 'orf', 'rw2', 'raf'];

/**
 * Crop as fractions (0-1) of the upright, unrotated image.
 * Fractions stay valid whatever size the preview happens to be.
 */
export interface CropFraction {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Size {
  width: number;
  height: number;
}

/** A scale keeps the photo's proportions; an explicit size may stretch it. */
export type Resize = { scale: number } | Size;

export interface Edits {
  crop: CropFraction | null;
  /** Clockwise: 0, 90, 180 or 270. Applied after the crop. */
  rotation: number;
  resize: Resize | null;
}

export const NO_EDITS: Edits = { crop: null, rotation: 0, resize: null };

export const FULL_IMAGE: CropFraction = { x: 0, y: 0, width: 1, height: 1 };

export function isRawFile(fileName: string): boolean {
  return RAW_EXTENSIONS.includes(fileName.split('.').pop()?.toLowerCase() ?? '');
}

export function isSideways(rotation: number): boolean {
  return rotation % 180 !== 0;
}

export function swapSides({ width, height }: Size): Size {
  return { width: height, height: width };
}

/** Where a crop ends up when its image is turned clockwise. Turn by `360 - rotation` to go back. */
export function rotateCrop({ x, y, width, height }: CropFraction, rotation: number): CropFraction {
  switch (rotation % 360) {
    case 90:
      return { x: 1 - y - height, y: x, width: height, height: width };
    case 180:
      return { x: 1 - x - width, y: 1 - y - height, width, height };
    case 270:
      return { x: y, y: 1 - x - width, width: height, height: width };
    default:
      return { x, y, width, height };
  }
}

/** Pixel size of the exported image. */
export function outputSize({ crop, rotation, resize }: Edits, image: Size): Size {
  if (resize && 'width' in resize) return resize;
  const cropped = cropPixelSize(crop, image);
  const { width, height } = isSideways(rotation) ? swapSides(cropped) : cropped;
  const scale = resize?.scale ?? 1;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Express `inner`, a crop of the already-cropped image, as a crop of the original. */
export function composeCrops(outer: CropFraction | null, inner: CropFraction | null): CropFraction | null {
  if (!outer || !inner) return outer ?? inner;
  return {
    x: outer.x + inner.x * outer.width,
    y: outer.y + inner.y * outer.height,
    width: inner.width * outer.width,
    height: inner.height * outer.height,
  };
}

/** Pixel size of a crop. Rounds the same way as the server. */
export function cropPixelSize(crop: CropFraction | null, image: Size): Size {
  const { x, y, width, height } = crop ?? FULL_IMAGE;
  const left = Math.round(x * image.width);
  const top = Math.round(y * image.height);
  return {
    width: Math.max(1, Math.min(image.width - left, Math.round(width * image.width))),
    height: Math.max(1, Math.min(image.height - top, Math.round(height * image.height))),
  };
}

/**
 * Fit a crop to an aspect ratio (width/height in pixels), keeping its center and area where possible.
 * With no crop yet, returns the largest centered one.
 */
export function fitCropToRatio(crop: CropFraction | null, image: Size, ratio: number): CropFraction {
  const { x, y, width, height } = crop ?? FULL_IMAGE;
  const area = crop ? width * image.width * height * image.height : Infinity;
  const w = Math.min(Math.sqrt(area * ratio), image.width, image.height * ratio);
  const fractionW = w / image.width;
  const fractionH = w / ratio / image.height;
  return {
    x: Math.max(0, Math.min(1 - fractionW, x + (width - fractionW) / 2)),
    y: Math.max(0, Math.min(1 - fractionH, y + (height - fractionH) / 2)),
    width: fractionW,
    height: fractionH,
  };
}

/** Files picked in this session, for when there is no Electron to read them by path. */
export const pickedFiles = new Map<string, File>();

/** The original file's bytes. Never falls back to the thumbnail, which would lose quality silently. */
export async function loadOriginal(file: FileItem): Promise<Blob> {
  if (window.electronAPI) {
    try {
      return new Blob([await window.electronAPI.readFile(file.path)]);
    } catch (error) {
      console.error('Could not read original file:', error);
    }
  }
  const picked = pickedFiles.get(file.id);
  if (picked) {
    try {
      return new Blob([await picked.arrayBuffer()]); // Read now: a file that is gone would only fail during upload
    } catch (error) {
      console.error('Could not read picked file:', error);
    }
  }
  throw new Error(`Could not read "${file.name}". It may have been moved or deleted. Add it again to continue.`);
}

/** Send the original file and its edits to the server and return the rendered image. */
export async function renderImage(
  endpoint: 'convert' | 'preview-transform',
  file: FileItem,
  params: Record<string, string | number>,
  crop: CropFraction | null,
  options: { signal?: AbortSignal; onDownloadProgress?: (event: AxiosProgressEvent) => void } = {}
): Promise<Blob> {
  const original = await loadOriginal(file);
  options.signal?.throwIfAborted();

  const formData = new FormData();
  formData.append('image', original, file.name);
  for (const [key, value] of Object.entries(params)) {
    formData.append(key, String(value));
  }
  if (crop) {
    formData.append('cropX', String(crop.x));
    formData.append('cropY', String(crop.y));
    formData.append('cropWidth', String(crop.width));
    formData.append('cropHeight', String(crop.height));
  }

  try {
    const response = await axios.post<Blob>(`${API_URL}/${endpoint}`, formData, { responseType: 'blob', ...options });
    return response.data;
  } catch (error) {
    // Error bodies arrive as blobs too, so unpack the server's message
    if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
      const body = await error.response.data.text().then(JSON.parse).catch(() => null);
      if (body?.error) throw new Error([body.error, body.suggestion ?? body.details].filter(Boolean).join(' '));
    }
    throw error;
  }
}
