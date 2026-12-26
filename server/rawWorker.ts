// Runs in a worker thread, because decoding blocks for seconds and would freeze the window otherwise.
import fs from 'node:fs/promises';
import { parentPort, workerData } from 'node:worker_threads';
import { LibRaw } from '@colorhythm/libraw-wasm';
import type { RawJob, RawSize } from './raw.js';

const job = workerData as RawJob;

const raw = new LibRaw();
await raw.waitUntilReady();
raw.open(Uint8Array.from(await fs.readFile(job.path)).buffer);

const width = raw.getIWidth();
const height = raw.getIHeight();

if (job.task === 'size') {
  const sideways = [5, 6].includes(raw.getFlip()); // Stored a quarter turn from upright
  const size: RawSize = sideways ? { width: height, height: width } : { width, height };
  parentPort!.postMessage(size);
} else {
  raw.setUseCameraWb(1);
  raw.setOutputColor(1); // sRGB
  raw.setOutputBps(job.bits);
  // Half size skips most of the work, and is all a preview needs
  if (job.minSide && Math.max(width, height) / 2 >= job.minSide) raw.setHalfSize(1);
  raw.unpack();
  raw.dcrawProcess(); // Also turns it upright
  const image = raw.dcrawMakeMemImage();
  const data = Uint8Array.from(image.data);
  parentPort!.postMessage(
    { data, width: image.width, height: image.height, channels: image.colors },
    [data.buffer]
  );
}
