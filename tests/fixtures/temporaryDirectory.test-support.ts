import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname, basename } from 'node:path';

export async function temporaryDirectory(): Promise<{
  directory: string;
  dispose: () => Promise<void>;
}> {
  const directory = await mkdtemp(join(tmpdir(), 'video-export-test-'));
  return { directory, dispose: () => removeTemporaryDirectory(directory) };
}

async function removeTemporaryDirectory(directory: string): Promise<void> {
  const actual = await realpath(directory),
    parent = await realpath(tmpdir());
  if (dirname(actual) !== parent || !basename(actual).startsWith('video-export-test-'))
    throw Error('Test cleanup escaped its owned temporary directory');
  await rm(actual, { recursive: true, force: true });
}
