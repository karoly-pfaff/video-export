import { resolve } from 'node:path';
import type { EncodeVideoRequest, VideoFrame } from '../../sources/contracts/videoTypes.ts';
import { createEncodingPreferences } from '../../sources/contracts/encodingPreferences.ts';

export function createByteSource(frames: readonly VideoFrame[]): AsyncIterable<VideoFrame> {
  return {
    [Symbol.asyncIterator]: () => {
      const iterator = frames[Symbol.iterator]();
      return { next: () => Promise.resolve(iterator.next()) };
    },
  };
}

export function createVideoRequest(
  overrides: Partial<EncodeVideoRequest> = {},
): EncodeVideoRequest {
  return {
    tools: { ffmpeg: resolve('.local/ffmpeg.exe'), ffprobe: resolve('.local/ffprobe.exe') },
    width: 2,
    height: 2,
    frameRate: { numerator: 30, denominator: 1 },
    frameCount: 1,
    input: {
      kind: 'rgba-stream',
      frames: createByteSource([{ index: 0, bytes: Buffer.alloc(16, 255) }]),
    },
    outputPath: resolve('.local/result.mp4'),
    encoding: createEncodingPreferences({ mode: 'software' }),
    threads: 1,
    ...overrides,
  };
}
