import { mkdir, mkdtemp, writeFile, rm, rmdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { FrameInput } from '@karoly-pfaff/video-export';
import { createGradientFrames } from './createGradientFrames.ts';
import type { ExampleShape } from './createGradientFrames.ts';

export interface PreparedExampleInput {
  readonly input: FrameInput;
  readonly dispose: () => Promise<void>;
}

export async function prepareExampleInput(
  kind: FrameInput['kind'],
  shape: ExampleShape,
  outputPath: string,
): Promise<PreparedExampleInput> {
  if (kind !== 'png-sequence')
    return {
      input: { kind, frames: createGradientFrames(shape, kind === 'png-stream') },
      dispose: () => Promise.resolve(),
    };
  const directory = await createSequenceDirectory(outputPath);
  const files: string[] = [];
  try {
    return await writeSequence(directory, shape, files);
  } catch (cause) {
    await removeSequence(directory, files);
    throw cause;
  }
}

async function writeSequence(
  directory: string,
  shape: ExampleShape,
  files: string[],
): Promise<PreparedExampleInput> {
  for await (const frame of createGradientFrames(shape, true)) {
    const file = join(directory, String(frame.index) + '.png');
    files.push(file);
    await writeFile(file, frame.bytes, { flag: 'wx' });
  }
  return {
    input: { kind: 'png-sequence', files },
    dispose: () => removeSequence(directory, files),
  };
}

async function removeSequence(directory: string, files: readonly string[]): Promise<void> {
  for (const file of files) await rm(file, { force: true });
  await rmdir(directory);
}

async function createSequenceDirectory(outputPath: string): Promise<string> {
  await mkdir(dirname(outputPath), { recursive: true });
  return mkdtemp(join(dirname(outputPath), '.video-example-'));
}
