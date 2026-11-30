import type { ValidatedVerificationRequest } from '../../validation/readVerificationRequest.ts';
import { runToolCommand } from '../../tools/runToolCommand.ts';
import { createImageFingerprintVerifier } from './verifyVideoFrames.ts';
import { createDecodedTimestampCollector } from './createDecodedTimestampCollector.ts';

export async function verifyVideoContent(
  request: ValidatedVerificationRequest,
  signal: AbortSignal,
): Promise<{
  verifiedFrames: number;
  maximumImageError: number;
  maximumTimestampErrorSeconds: number;
}> {
  const images = createImageFingerprintVerifier(request.fingerprints);
  const timestamps = createDecodedTimestampCollector(
    request.frameCount,
    request.frameRate.numerator / request.frameRate.denominator,
  );
  await runToolCommand(
    {
      executable: request.tools.ffmpeg,
      args: createVideoDecodeArguments(request.path),
      onOutput: images.acceptChunk,
      onDiagnostic: timestamps.acceptChunk,
    },
    signal,
  );
  return { ...images.finish(), maximumTimestampErrorSeconds: timestamps.finish() };
}

function createVideoDecodeArguments(path: string): readonly string[] {
  return [
    '-hide_banner',
    '-nostdin',
    '-nostats',
    '-loglevel',
    'info',
    '-protocol_whitelist',
    'file,pipe',
    '-copyts',
    '-threads:v',
    '2',
    '-i',
    path,
    '-map',
    '0:v:0',
    '-an',
    '-vf',
    'showinfo@verification=checksum=0,scale=16:9:flags=area',
    '-fps_mode',
    'passthrough',
    '-pix_fmt',
    'rgb24',
    '-f',
    'rawvideo',
    'pipe:1',
  ];
}
