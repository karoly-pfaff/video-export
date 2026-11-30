import { PNG } from 'pngjs';
import type { VideoFrame } from '../../../sources/index.ts';

const FRAME_ORDER = Object.freeze(Array.from({ length: 12 }, (_, index) => index));

export function frameColor(index: number): readonly [number, number, number] {
  return [40 + ((index * 10) % 160), 100 + ((index * 2) % 100), 180 - ((index * 6) % 120)];
}

export function frameBytes(index: number, alpha = 255): Buffer {
  const bytes = Buffer.alloc(64 * 48 * 4),
    color = frameColor(index);
  for (let offset = 0; offset < bytes.length; offset += 4) {
    bytes[offset] = color[0];
    bytes[offset + 1] = color[1];
    bytes[offset + 2] = color[2];
    bytes[offset + 3] = alpha;
  }
  return bytes;
}

export function rgbaFrames(
  order: readonly number[] = FRAME_ORDER,
  alpha = 255,
): AsyncIterable<VideoFrame> {
  return frameSource(order, (index) => frameBytes(index, alpha));
}

export function pngFrame(index: number): Buffer {
  const image = Object.assign(new PNG({ width: 64, height: 48 }), { ['data']: frameBytes(index) });
  return PNG.sync.write(image);
}

export function pngFrames(): AsyncIterable<VideoFrame> {
  return frameSource(FRAME_ORDER, pngFrame);
}

function frameSource(
  order: readonly number[],
  encodeFrame: (index: number) => Uint8Array,
): AsyncIterable<VideoFrame> {
  return {
    [Symbol.asyncIterator]: () => {
      const entries = order[Symbol.iterator]();
      return {
        next: () => {
          const entry = entries.next();
          return Promise.resolve(
            entry.done
              ? { done: true, value: undefined }
              : { done: false, value: { index: entry.value, bytes: encodeFrame(entry.value) } },
          );
        },
      };
    },
  };
}

export function frameFingerprints(count = 12): Uint8Array {
  const bytes = new Uint8Array(count * 432);
  for (let index = 0; index < count; index++)
    for (let pixel = 0; pixel < 144; pixel++) bytes.set(frameColor(index), index * 432 + pixel * 3);
  return bytes;
}
