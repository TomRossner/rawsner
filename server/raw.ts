import { Worker } from 'node:worker_threads';

export const RAW_FORMATS = new Set(['cr2', 'nef', 'arw', 'dng', 'orf', 'rw2', 'raf', 'raw']);

export type RawJob =
  | { task: 'size'; path: string }
  /** minSide: the longest side needed. Leave it out for full size. */
  | { task: 'decode'; path: string; bits: 8 | 16; minSide?: number | undefined };

export interface RawSize {
  width: number;
  height: number;
}

/** Upright sRGB pixels, interleaved. With 16 bits, each value is two bytes in native order. */
export interface RawImage extends RawSize {
  data: Uint8Array;
  channels: 1 | 3 | 4;
}

function run<Result>(job: RawJob): Promise<Result> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./rawWorker.js', import.meta.url), { workerData: job });
    worker.once('message', (result: Result) => {
      resolve(result);
      void worker.terminate(); // Gives back the hundreds of megabytes a decode takes
    });
    worker.once('error', reject);
    worker.once('exit', () => reject(new Error('The raw decoder stopped unexpectedly.')));
  });
}

/** Size of a camera raw file as displayed, without decoding it. */
export const readRawSize = (path: string) => run<RawSize>({ task: 'size', path });

/** Decode a camera raw file with LibRaw, which ships with the app. */
export const decodeRaw = (path: string, bits: 8 | 16, minSide?: number) =>
  run<RawImage>({ task: 'decode', path, bits, minSide });
