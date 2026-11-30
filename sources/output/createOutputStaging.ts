import { link, mkdir, mkdtemp, rm, rmdir, statfs, lstat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { hasSystemCode } from '../errors/normalizeExportFailure.ts';
import { VideoExportError } from '../VideoExportError.ts';

export interface OutputStaging {
  readonly videoPath: string;
  readonly probePath: string;
  readonly publish: () => Promise<void>;
  readonly dispose: () => Promise<boolean>;
}

export async function createOutputStaging(
  outputPath: string,
  reserveBytes: number,
): Promise<OutputStaging> {
  await rejectExistingOutput(outputPath);
  const parent = dirname(outputPath);
  await mkdir(parent, { recursive: true });
  const space = await statfs(parent);
  if (space.bavail * space.bsize < reserveBytes) throw new VideoExportError('insufficient-space');
  const directory = await mkdtemp(join(parent, '.video-export-'));
  return ownOutputStaging(directory, outputPath);
}

async function rejectExistingOutput(outputPath: string): Promise<void> {
  try {
    await lstat(outputPath);
  } catch (cause) {
    if (hasSystemCode(cause, 'ENOENT')) return;
    throw cause;
  }
  throw new VideoExportError('output-exists');
}

function ownOutputStaging(directory: string, outputPath: string): OutputStaging {
  const videoPath = join(directory, 'video.mp4'),
    probePath = join(directory, 'probe.mp4');
  return {
    videoPath,
    probePath,
    publish: async () => {
      await link(videoPath, outputPath);
    },
    dispose: () => disposeStaging({ directory, videoPath, probePath }),
  };
}

async function disposeStaging(paths: {
  directory: string;
  videoPath: string;
  probePath: string;
}): Promise<boolean> {
  try {
    await rm(paths.videoPath, { force: true });
    await rm(paths.probePath, { force: true });
    await rmdir(paths.directory);
    return true;
  } catch {
    return false;
  }
}
