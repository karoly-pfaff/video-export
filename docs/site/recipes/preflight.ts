import {
  createEncoderPreflightCache,
  qualifyVideoEncoder,
  encodeVideo,
} from '@karoly-pfaff/video-export';
import type {
  EncodeVideoRequest,
  VideoExportResult,
  EncoderPreflightCache,
} from '@karoly-pfaff/video-export';

/** Reuse the returned handle for a sequential batch with the same actual tool/runtime revision. */
export function createBatchCache(environmentIdentity: string): EncoderPreflightCache {
  return createEncoderPreflightCache({ environmentIdentity });
}

export async function qualifyThenExport(
  request: EncodeVideoRequest,
  signal: AbortSignal,
): Promise<VideoExportResult> {
  // Both calls must receive the same cache handle, geometry and encoding preferences.
  const { tools, width, height, frameRate, encoding, threads, preflightCache } = request;
  await qualifyVideoEncoder(
    {
      tools,
      width,
      height,
      frameRate,
      ...(encoding === undefined ? {} : { encoding }),
      ...(threads === undefined ? {} : { threads }),
      ...(preflightCache === undefined ? {} : { preflightCache }),
    },
    signal,
  );
  return await encodeVideo(request, signal);
}
