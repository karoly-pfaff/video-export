import { expect, it } from 'vitest';
import { readFile, writeFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodeVideo } from '../../../sources/index.ts';
import {
  nativeFixture,
  assertCallerFiles,
  outputExists,
} from '../fixtures/nativeFixture.test-support.ts';
import { trackedFrames } from '../fixtures/trackedFrames.test-support.ts';

it.each([
  { name: 'out-of-order', order: [0, 2] },
  { name: 'missing', order: [0] },
  { name: 'extra', order: Array.from({ length: 13 }, (_, index) => index) },
])('rejects $name producers without publication or replay', async ({ order }) => {
  const fixture = await nativeFixture(),
    producer = trackedFrames(order);
  try {
    await expect(
      encodeVideo(
        { ...fixture.request, input: { kind: 'rgba-stream', frames: producer.frames } },
        new AbortController().signal,
      ),
    ).rejects.toMatchObject({ code: 'invalid-frame' });
    expect(producer.state.opened).toBe(1);
    expect(producer.state.returns).toBe(1);
    expect(await outputExists(fixture.request.outputPath)).toBe(false);
    await assertCallerFiles(fixture.directory);
  } finally {
    await fixture.dispose();
  }
});
it('cancels an active producer, closes it and removes owned staging', async () => {
  const fixture = await nativeFixture(),
    controller = new AbortController(),
    producer = trackedFrames(undefined, (index) => {
      if (index === 1) controller.abort('integration-stop');
    });
  try {
    await expect(
      encodeVideo(
        { ...fixture.request, input: { kind: 'rgba-stream', frames: producer.frames } },
        controller.signal,
      ),
    ).rejects.toMatchObject({ code: 'cancelled' });
    expect(producer.state).toEqual({ opened: 1, pulls: 2, returns: 1 });
    expect(await outputExists(fixture.request.outputPath)).toBe(false);
    await assertCallerFiles(fixture.directory);
  } finally {
    await fixture.dispose();
  }
});
it('observes producer failure without consuming it again or publishing', async () => {
  const fixture = await nativeFixture(),
    producer = trackedFrames(undefined, (index) => {
      if (index === 1) throw Error('producer failure');
    });
  try {
    await expect(
      encodeVideo(
        { ...fixture.request, input: { kind: 'rgba-stream', frames: producer.frames } },
        new AbortController().signal,
      ),
    ).rejects.toMatchObject({ code: 'export-failed' });
    expect(producer.state.opened).toBe(1);
    expect(producer.state.returns).toBe(1);
    expect(await outputExists(fixture.request.outputPath)).toBe(false);
    await assertCallerFiles(fixture.directory);
  } finally {
    await fixture.dispose();
  }
});
it('preserves an existing destination before opening the producer', async () => {
  const fixture = await nativeFixture(),
    producer = trackedFrames();
  try {
    await writeFile(fixture.request.outputPath, 'existing output');
    await expect(
      encodeVideo(
        { ...fixture.request, input: { kind: 'rgba-stream', frames: producer.frames } },
        new AbortController().signal,
      ),
    ).rejects.toMatchObject({ code: 'output-exists' });
    expect(producer.state.opened).toBe(0);
    expect(await readFile(fixture.request.outputPath, 'utf8')).toBe('existing output');
    await assertCallerFiles(fixture.directory);
  } finally {
    await fixture.dispose();
  }
});
it('preserves the winner of a publication race after real encoding', async () => {
  const fixture = await nativeFixture();
  try {
    await expect(
      encodeVideo(
        {
          ...fixture.request,
          onProgress: (progress) => {
            if (progress.stage === 'publishing')
              writeFileSync(fixture.request.outputPath, 'race winner', { flag: 'wx' });
          },
        },
        new AbortController().signal,
      ),
    ).rejects.toMatchObject({ code: 'output-exists' });
    expect(await readFile(fixture.request.outputPath, 'utf8')).toBe('race winner');
    await assertCallerFiles(fixture.directory);
  } finally {
    await fixture.dispose();
  }
});
it('rejects a missing host tool without opening a producer', async () => {
  const fixture = await nativeFixture(),
    producer = trackedFrames();
  try {
    await expect(
      encodeVideo(
        {
          ...fixture.request,
          tools: { ...fixture.tools, ffmpeg: join(fixture.directory, 'missing-ffmpeg') },
          input: { kind: 'rgba-stream', frames: producer.frames },
        },
        new AbortController().signal,
      ),
    ).rejects.toMatchObject({ code: 'tool-unavailable' });
    expect(producer.state.opened).toBe(0);
    expect(await outputExists(fixture.request.outputPath)).toBe(false);
    await assertCallerFiles(fixture.directory);
  } finally {
    await fixture.dispose();
  }
});
