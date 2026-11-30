import { access, readFile, readdir, writeFile } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import type { EncodeVideoRequest, MediaTools } from '../../../sources/index.ts';
import { temporaryDirectory } from '../../fixtures/temporaryDirectory.test-support.ts';
import { rgbaFrames } from './syntheticFrames.test-support.ts';

export interface NativeFixture {
  readonly directory: string;
  readonly tools: MediaTools;
  readonly request: EncodeVideoRequest;
  readonly dispose: () => Promise<void>;
}

function integrationTools(): MediaTools {
  const ffmpeg = process.env.FFMPEG_PATH,
    ffprobe = process.env.FFPROBE_PATH;
  if (!ffmpeg || !ffprobe || !isAbsolute(ffmpeg) || !isAbsolute(ffprobe))
    throw Error('Set absolute FFMPEG_PATH and FFPROBE_PATH for native integration tests.');
  return { ffmpeg, ffprobe };
}

export async function nativeFixture(): Promise<NativeFixture> {
  const tools = integrationTools();
  await access(tools.ffmpeg);
  await access(tools.ffprobe);
  const owned = await temporaryDirectory();
  try {
    await writeFile(join(owned.directory, 'caller-owned.txt'), 'keep this file');
    return {
      ...owned,
      tools,
      request: {
        tools,
        width: 64,
        height: 48,
        frameRate: { numerator: 24, denominator: 1 },
        frameCount: 12,
        input: { kind: 'rgba-stream', frames: rgbaFrames() },
        outputPath: join(owned.directory, 'result.mp4'),
        encoding: { version: 'h264-aac-v1', mode: 'software', quality: 'high', speed: 'balanced' },
        threads: 2,
      },
    };
  } catch (failure) {
    await owned.dispose();
    throw failure;
  }
}

export async function assertCallerFiles(directory: string): Promise<void> {
  const entries = await readdir(directory);
  if (entries.some((name) => name.startsWith('.video-export-')))
    throw Error('Owned export staging was not cleaned.');
  if ((await readFile(join(directory, 'caller-owned.txt'), 'utf8')) !== 'keep this file')
    throw Error('Caller-owned file changed.');
}

export async function outputExists(file: string): Promise<boolean> {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}
