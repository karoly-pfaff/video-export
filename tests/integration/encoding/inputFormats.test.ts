import { expect, it } from 'vitest';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { FrameInput } from '../../../sources/index.ts';
import { encodeVideo } from '../../../sources/index.ts';
import { nativeFixture, assertCallerFiles } from '../fixtures/nativeFixture.test-support.ts';
import type { NativeFixture } from '../fixtures/nativeFixture.test-support.ts';
import {
  rgbaFrames,
  pngFrames,
  pngFrame,
  frameColor,
} from '../fixtures/syntheticFrames.test-support.ts';
import {
  decodeFirstPixel,
  inspectNativeVideo,
} from '../fixtures/inspectNativeVideo.test-support.ts';

async function frameInput(kind: FrameInput['kind'], fixture: NativeFixture): Promise<FrameInput> {
  if (kind === 'rgba-stream') return { kind, frames: rgbaFrames() };
  if (kind === 'png-stream') return { kind, frames: pngFrames() };
  const files: string[] = [];
  for (let index = 0; index < 12; index++) {
    const file = join(fixture.directory, 'frame-' + String(90 - index) + '.png');
    await writeFile(file, pngFrame(index));
    files.push(file);
  }
  return { kind, files };
}

it.each(['rgba-stream', 'png-stream', 'png-sequence'] as const)(
  'encodes %s through real tools and preserves caller ordering',
  async (kind) => {
    const fixture = await nativeFixture();
    try {
      const stages: string[] = [],
        input = await frameInput(kind, fixture);
      const result = await encodeVideo(
        {
          ...fixture.request,
          input,
          onProgress: (progress) => {
            stages.push(progress.stage);
          },
        },
        new AbortController().signal,
      );
      expect(result).toMatchObject({
        frameCount: 12,
        width: 64,
        height: 48,
        cleanupComplete: true,
        sampleRate: null,
      });
      expect(result.frameRate).toEqual({ numerator: 24, denominator: 1 });
      expect(stages[0]).toBe('preflight');
      expect(stages.at(-1)).toBe('publishing');
      expect([...new Set(stages)]).toEqual(['preflight', 'encoding', 'verifying', 'publishing']);
      const probe = await inspectNativeVideo(fixture.tools, result.outputPath);
      expect(probe.streams).toHaveLength(1);
      expect(probe.streams[0]).toMatchObject({
        codec_name: 'h264',
        width: 64,
        height: 48,
        r_frame_rate: '24/1',
      });
      const pixel = await decodeFirstPixel(fixture.tools, result.outputPath);
      for (let channel = 0; channel < 3; channel++)
        expect(
          Math.abs(Number(pixel[channel]) - Number(frameColor(0)[channel])),
        ).toBeLessThanOrEqual(3);
      if (input.kind === 'png-sequence')
        expect(await readFile(input.files[0] ?? '')).toEqual(pngFrame(0));
      await assertCallerFiles(fixture.directory);
    } finally {
      await fixture.dispose();
    }
  },
);

it('honors opaque RGBA alpha and exact fractional fps through real encoding', async () => {
  const fixture = await nativeFixture();
  try {
    const result = await encodeVideo(
      {
        ...fixture.request,
        frameRate: { numerator: 30000, denominator: 1001 },
        input: { kind: 'rgba-stream', alphaMode: 'opaque', frames: rgbaFrames(undefined, 0) },
      },
      new AbortController().signal,
    );
    expect(result.frameRate).toEqual({ numerator: 30000, denominator: 1001 });
    expect(result.durationSeconds).toBeCloseTo((12 * 1001) / 30000, 5);
    const pixel = await decodeFirstPixel(fixture.tools, result.outputPath);
    for (let channel = 0; channel < 3; channel++)
      expect(Math.abs(Number(pixel[channel]) - Number(frameColor(0)[channel]))).toBeLessThanOrEqual(
        3,
      );
    await assertCallerFiles(fixture.directory);
  } finally {
    await fixture.dispose();
  }
});

it('composites straight alpha onto the requested background in the encoded video', async () => {
  const fixture = await nativeFixture();
  try {
    await encodeVideo(
      {
        ...fixture.request,
        background: [20, 40, 60],
        input: { kind: 'rgba-stream', frames: rgbaFrames(undefined, 128) },
      },
      new AbortController().signal,
    );
    const pixel = await decodeFirstPixel(fixture.tools, fixture.request.outputPath),
      expected = [30, 70, 120];
    for (let channel = 0; channel < 3; channel++)
      expect(Math.abs(Number(pixel[channel]) - Number(expected[channel]))).toBeLessThanOrEqual(3);
    await assertCallerFiles(fixture.directory);
  } finally {
    await fixture.dispose();
  }
});
