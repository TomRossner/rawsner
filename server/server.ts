import express from 'express';
import multer from 'multer';
import sharp from 'sharp';
import cors from 'cors';
import { mkdtempSync, rmSync } from 'node:fs';
import fs from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { RAW_FORMATS, decodeRaw } from './raw.js';

const execFileAsync = promisify(execFile);

// Not in the app's own folder, which is read-only once installed
const uploadsDir = mkdtempSync(join(tmpdir(), 'rawsner-'));
process.on('exit', () => {
  try {
    rmSync(uploadsDir, { recursive: true, force: true });
  } catch {
    // Still in use. The system clears its temporary folder in time.
  }
});

const upload = multer({
  dest: uploadsDir,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB limit
  },
});

const api = express.Router();

const OUTPUT_FORMATS = new Set(['jpeg', 'png', 'webp']);

/** Crop as fractions (0-1) of the upright original, so it is independent of any preview size. */
interface CropFraction {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface RenderOptions {
  format: string;
  quality: number;
  crop?: CropFraction | null;
  /** Clockwise, applied after the crop. */
  rotation?: number;
  /** Exact output size, after rotation. */
  width?: number | undefined;
  height?: number | undefined;
  /** For previews: fit inside this box without enlarging. Overrides width/height. */
  maxSize?: number;
}

/**
 * Open an image as upright pixels. Raw files are decoded by LibRaw, or by ImageMagick where that is
 * installed and LibRaw fails, as it can on some DNG compressions.
 */
async function openUpright(inputPath: string, fileExt: string, decodedPath: string, bits: 8 | 16, minSide?: number) {
  const fromFile = async (path: string) => {
    const { autoOrient } = await sharp(path).metadata();
    return { image: sharp(path).autoOrient(), width: autoOrient.width, height: autoOrient.height };
  };

  if (!RAW_FORMATS.has(fileExt)) return { ...(await fromFile(inputPath)), decodedRaw: false };
  const sniffed = await sharp(inputPath).metadata().catch(() => null);
  if (['jpeg', 'png', 'webp'].includes(sniffed?.format ?? '')) return { ...(await fromFile(inputPath)), decodedRaw: false };

  try {
    const { data, width, height, channels } = await decodeRaw(inputPath, bits, minSide);
    const pixels = bits === 16 ? new Uint16Array(data.buffer as ArrayBuffer) : data;
    return { image: sharp(pixels, { raw: { width, height, channels } }), width, height, decodedRaw: true };
  } catch (error) {
    try {
      await execFileAsync('magick', [
        `${fileExt.toUpperCase()}:${inputPath}`, // The prefix forces the raw delegate
        '-auto-orient',
        '-colorspace', 'sRGB',
        '-strip',
        '-depth', String(bits),
        '-compress', 'none',
        `tiff:${decodedPath}`,
      ], { timeout: 120000 });
    } catch {
      throw error;
    }
    return { ...(await fromFile(decodedPath)), decodedRaw: true };
  }
}

/**
 * The single edit pipeline behind previews and conversion.
 * Order: orient upright -> crop -> resize -> rotate -> encode.
 */
async function renderImage(inputPath: string, fileExt: string, options: RenderOptions): Promise<Buffer> {
  const { format, quality, crop, rotation = 0, maxSize } = options;
  const decodedPath = `${inputPath}.decoded.tiff`;

  try {
    // A preview of a crop needs that many more pixels in the whole image
    const minSide = maxSize && maxSize / (crop ? Math.min(crop.width, crop.height) : 1);
    const upright = await openUpright(inputPath, fileExt, decodedPath, format === 'png' ? 16 : 8, minSide);
    const { decodedRaw } = upright;
    let { image } = upright;
    const keep16Bit = decodedRaw && format === 'png';

    if (crop) {
      const left = Math.min(upright.width - 1, Math.max(0, Math.round(crop.x * upright.width)));
      const top = Math.min(upright.height - 1, Math.max(0, Math.round(crop.y * upright.height)));
      image = image.extract({
        left,
        top,
        width: Math.max(1, Math.min(upright.width - left, Math.round(crop.width * upright.width))),
        height: Math.max(1, Math.min(upright.height - top, Math.round(crop.height * upright.height))),
      });
    }

    if (maxSize) {
      image = image.resize(maxSize, maxSize, { fit: 'inside', withoutEnlargement: true });
    } else if (options.width || options.height) {
      // Requested size is for the rotated output; resizing happens before rotation.
      const sideways = rotation % 180 !== 0;
      image = image.resize(
        (sideways ? options.height : options.width) ?? null,
        (sideways ? options.width : options.height) ?? null,
        { fit: 'fill' }
      );
    }

    if (keep16Bit) image = image.toColourspace('rgb16');

    if (rotation !== 0) {
      // A separate pass, because Sharp does not run chained operations in call order.
      image = sharp(await image.tiff({ compression: 'none' }).toBuffer()).rotate(rotation);
      if (keep16Bit) image = image.toColourspace('rgb16');
    }

    switch (format) {
      case 'png':
        // PNG is lossless: map quality 100 -> compression 0, quality 1 -> 9.
        return await image.png({ compressionLevel: Math.round((100 - quality) / 100 * 9) }).toBuffer();
      case 'webp':
        return await image.webp({ quality }).toBuffer();
      default:
        return await image.jpeg({
          quality,
          chromaSubsampling: decodedRaw && quality >= 90 ? '4:4:4' : '4:2:0',
        }).toBuffer();
    }
  } finally {
    await fs.unlink(decodedPath).catch(() => {});
  }
}

function parsePositiveInt(value: unknown): number | undefined {
  const n = parseInt(String(value ?? ''), 10);
  return n > 0 ? n : undefined;
}

function parseCrop(body: Record<string, unknown>): CropFraction | null {
  const [x, y, width, height] = [body.cropX, body.cropY, body.cropWidth, body.cropHeight]
    .map((v) => parseFloat(String(v ?? ''))) as [number, number, number, number];
  return [x, y, width, height].every(Number.isFinite) && width > 0 && height > 0
    ? { x, y, width, height }
    : null;
}

/** Normalize to 0, 90, 180 or 270. */
function parseRotation(value: unknown): number {
  const n = parseInt(String(value ?? ''), 10) || 0;
  return ((Math.round(n / 90) * 90) % 360 + 360) % 360;
}

/** Render the uploaded file with the given options and send it, always removing the upload. */
async function sendRendered(req: express.Request, res: express.Response, failure: string, options: RenderOptions) {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }
  const inputPath = req.file.path;
  const fileExt = req.file.originalname.split('.').pop()?.toLowerCase() ?? '';

  try {
    if (!OUTPUT_FORMATS.has(options.format)) {
      return res.status(400).json({ error: 'Invalid format. Supported: jpeg, png, webp' });
    }
    const output = await renderImage(inputPath, fileExt, options);
    res.setHeader('Content-Type', `image/${options.format}`);
    res.setHeader('Cache-Control', 'no-cache');
    res.send(output);
  } catch (error: any) {
    console.error(`${failure}:`, error);
    res.status(500).json({
      error: failure,
      details: RAW_FORMATS.has(fileExt) ? 'This raw file could not be read. It may be damaged, or from a camera that is not supported yet.' : error?.message,
    });
  } finally {
    await fs.unlink(inputPath).catch(() => {});
  }
}

// Convert the original file with all edits applied
api.post('/convert', upload.single('image'), async (req, res) => {
  const body = req.body ?? {};
  const format = String(body.format || 'jpeg').toLowerCase();
  await sendRendered(req, res, 'Failed to convert image', {
    format: format === 'jpg' ? 'jpeg' : format,
    quality: Math.min(100, parsePositiveInt(body.quality) ?? 90),
    crop: parseCrop(body),
    rotation: parseRotation(body.rotation),
    width: parsePositiveInt(body.width),
    height: parsePositiveInt(body.height),
  });
});

// Thumbnail for the home page
api.post('/preview', upload.single('image'), async (req, res) => {
  await sendRendered(req, res, 'Failed to generate preview', { format: 'jpeg', quality: 80, maxSize: 800 });
});

// Larger preview for the viewer, optionally cropped
api.post('/preview-transform', upload.single('image'), async (req, res) => {
  const body = req.body ?? {};
  await sendRendered(req, res, 'Failed to generate preview', {
    format: 'jpeg',
    quality: 95,
    crop: parseCrop(body),
    maxSize: parsePositiveInt(body.maxSize) ?? 1200,
  });
});

// Health check endpoint
api.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

/**
 * Start the server for this computer only, and return the address of its API.
 * Port 0 picks a free one. The secret keeps other programs and websites from using it.
 */
export function startServer({ port, secret }: { port: number; secret?: string }): Promise<string> {
  const path = secret ? `/${secret}/api` : '/api';
  const app = express();
  app.use(path, cors(), api);
  return new Promise((resolve, reject) => {
    const server = app.listen(port, '127.0.0.1', (error?: Error) => {
      if (error) return reject(error);
      resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`);
    });
  });
}
