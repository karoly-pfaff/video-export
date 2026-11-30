import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { z } from 'zod';
import type { MediaTools } from '../../../sources/index.ts';

const execute = promisify(execFile),
  probeSchema = z.object({
    streams: z.array(
      z.object({
        codec_type: z.string(),
        codec_name: z.string(),
        width: z.number().optional(),
        height: z.number().optional(),
        r_frame_rate: z.string().optional(),
        sample_rate: z.string().optional(),
        channels: z.number().optional(),
      }),
    ),
  });

export async function inspectNativeVideo(
  tools: MediaTools,
  file: string,
): Promise<z.infer<typeof probeSchema>> {
  const result = await execute(
    tools.ffprobe,
    ['-v', 'error', '-show_streams', '-of', 'json', file],
    { encoding: 'utf8', windowsHide: true, timeout: 10000 },
  );
  return probeSchema.parse(JSON.parse(result.stdout) as unknown);
}

export async function decodeFirstPixel(
  tools: MediaTools,
  file: string,
): Promise<readonly number[]> {
  const result = await execute(
    tools.ffmpeg,
    [
      '-v',
      'error',
      '-nostdin',
      '-threads:v',
      '2',
      '-i',
      file,
      '-map',
      '0:v:0',
      '-frames:v',
      '1',
      '-pix_fmt',
      'rgb24',
      '-f',
      'rawvideo',
      'pipe:1',
    ],
    { encoding: 'buffer', windowsHide: true, timeout: 10000 },
  );
  return [...result.stdout.subarray(0, 3)];
}
