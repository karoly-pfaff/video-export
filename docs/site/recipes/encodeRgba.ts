import { encodeVideo, createEncodingPreferences } from '@karoly-pfaff/video-export';
import type { MediaTools, VideoFrame, VideoExportResult } from '@karoly-pfaff/video-export';

/** Generates one second of already composed synthetic RGBA; supply your renderer instead. */
async function* createFrames(): AsyncGenerator<VideoFrame> {
  for (let index = 0; index < 30; index++) {
    const bytes = Buffer.alloc(320 * 180 * 4, 255);
    for (let offset = 0; offset < bytes.length; offset += 4) {
      bytes[offset] = index * 8;
      bytes[offset + 1] = 110;
      bytes[offset + 2] = 190;
    }
    yield await Promise.resolve({ index, bytes });
  }
}

export async function exportRgba(
  outputPath: string,
  tools: MediaTools,
  signal: AbortSignal,
): Promise<VideoExportResult> {
  return await encodeVideo(
    {
      tools,
      outputPath,
      width: 320,
      height: 180,
      frameRate: { numerator: 30, denominator: 1 },
      frameCount: 30,
      input: { kind: 'rgba-stream', alphaMode: 'opaque', frames: createFrames() },
      encoding: createEncodingPreferences({ mode: 'software' }),
      threads: 2,
    },
    signal,
  );
}
