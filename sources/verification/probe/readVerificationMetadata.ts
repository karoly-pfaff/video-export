import type { ValidatedVerificationRequest } from '../../validation/readVerificationRequest.ts';
import type { VerificationMetadata } from './createVerificationMetadataCollector.ts';
import { runToolCommand } from '../../tools/runToolCommand.ts';
import { createVerificationMetadataCollector } from './createVerificationMetadataCollector.ts';
import { verifyDecodedTiming } from './verifyDecodedTiming.ts';

export async function readVerificationMetadata(
  request: ValidatedVerificationRequest,
  signal: AbortSignal,
): Promise<VerificationMetadata> {
  const collector = createVerificationMetadataCollector();
  await runToolCommand(
    {
      executable: request.tools.ffprobe,
      args: [
        '-v',
        'error',
        '-protocol_whitelist',
        'file',
        '-show_streams',
        '-show_format',
        '-show_entries',
        'stream=codec_type,codec_name,width,height,pix_fmt,r_frame_rate,avg_frame_rate,start_time,duration,sample_rate,channels:stream_tags=:stream_disposition=:format=duration:format_tags=',
        '-of',
        'compact=p=1:nk=0',
        request.path,
      ],
      onOutput: collector.acceptChunk,
    },
    signal,
  );
  const metadata = collector.finish();
  // Reject invalid metadata before the expensive decode; actual decoded count is checked afterwards.
  verifyDecodedTiming(metadata, request, request.frameCount);
  return metadata;
}
