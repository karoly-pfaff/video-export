import type { EncodeVideoRequest } from '../../contracts/videoTypes.ts';
import type { z } from 'zod';
import { requestSchema } from '../../validation/requestSchema.ts';
import { reduceFrameRate } from '../../contracts/frameRate.ts';
import { MAXIMUM_RGBA_BYTES } from '../../validation/readEncodeRequest.ts';
import { VideoExportError } from '../../VideoExportError.ts';

export type EncoderProbeRequest = Pick<
  EncodeVideoRequest,
  'tools' | 'width' | 'height' | 'frameRate' | 'encoding' | 'threads' | 'preflightCache'
>;

const PROBE_SCHEMA = requestSchema.pick({
  tools: true,
  width: true,
  height: true,
  frameRate: true,
  encoding: true,
  threads: true,
  preflightCache: true,
});

export type ValidatedEncoderProbe = z.infer<typeof PROBE_SCHEMA>;

export function readEncoderProbeRequest(input: unknown): ValidatedEncoderProbe {
  const parsed = PROBE_SCHEMA.safeParse(input);
  if (!parsed.success) throw new VideoExportError('invalid-request', { cause: parsed.error });
  if (parsed.data.width * parsed.data.height * 4 > MAXIMUM_RGBA_BYTES)
    throw new VideoExportError('invalid-request');
  const request = { ...parsed.data, frameRate: reduceFrameRate(parsed.data.frameRate) };
  Object.freeze(request.tools);
  Object.freeze(request.encoding);
  return Object.freeze(request);
}
