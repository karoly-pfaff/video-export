import type { MediaCommand } from '../processes/mediaProcess.ts';
import type { MediaTools } from '../contracts/videoTypes.ts';
import { VideoExportError } from '../VideoExportError.ts';
import { runMediaCommand } from '../processes/mediaProcess.ts';
import { MediaProcessError } from '../processes/MediaProcessError.ts';

export async function runToolCommand(command: MediaCommand, signal: AbortSignal): Promise<Buffer> {
  try {
    return await runMediaCommand(command, signal);
  } catch (cause) {
    if (signal.aborted) throw new VideoExportError('cancelled', { cause: signal.reason });
    if (cause instanceof MediaProcessError && cause.code === 'tool-unavailable')
      throw new VideoExportError('tool-unavailable', { cause });
    throw cause;
  }
}

export async function readMediaProbe(
  tools: MediaTools,
  path: string,
  signal: AbortSignal,
): Promise<unknown> {
  return readProbe({ tools, path, countFrames: true }, signal);
}

export function readAudioMetadata(
  tools: MediaTools,
  path: string,
  signal: AbortSignal,
): Promise<unknown> {
  return readProbe({ tools, path, countFrames: false }, signal);
}

async function readProbe(
  input: { tools: MediaTools; path: string; countFrames: boolean },
  signal: AbortSignal,
): Promise<unknown> {
  const bytes = await runToolCommand(
    {
      executable: input.tools.ffprobe,
      args: [
        '-v',
        'error',
        '-protocol_whitelist',
        'file',
        ...(input.countFrames ? ['-count_frames'] : []),
        '-show_streams',
        '-show_format',
        '-of',
        'json',
        input.path,
      ],
    },
    signal,
  );
  try {
    const parsed: unknown = JSON.parse(bytes.toString('utf8'));
    return parsed;
  } catch (cause) {
    throw new VideoExportError('verification-failed', { cause });
  }
}
