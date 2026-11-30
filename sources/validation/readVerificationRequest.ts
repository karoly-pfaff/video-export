import { z } from 'zod';
import { requestSchema } from './requestSchema.ts';
import { reduceFrameRate } from '../contracts/frameRate.ts';
import { VideoExportError } from '../VideoExportError.ts';
import { MAXIMUM_RGBA_BYTES } from './readEncodeRequest.ts';

const VERIFICATION = requestSchema
  .pick({ tools: true, width: true, height: true, frameRate: true })
  .extend({
    path: requestSchema.shape.outputPath,
    frameCount: z.number().int().positive().max(108000),
    fingerprints: z.instanceof(Uint8Array),
    audio: z.strictObject({
      path: requestSchema.shape.audio.unwrap().shape.path,
      format: z.enum(['mp3', 'wav']).optional(),
      durationSeconds: z.number().positive().max(1800),
      offsetSeconds: z.literal(0).default(0),
    }),
  });

export type ValidatedVerificationRequest = z.infer<typeof VERIFICATION>;

export function readVerificationRequest(input: unknown): ValidatedVerificationRequest {
  const parsed = VERIFICATION.safeParse(input);
  if (!parsed.success) throw new VideoExportError('invalid-request', { cause: parsed.error });
  const value = parsed.data;
  if (
    value.width * value.height * 4 > MAXIMUM_RGBA_BYTES ||
    value.fingerprints.length !== value.frameCount * 432
  )
    throw new VideoExportError('invalid-request');
  return Object.freeze({
    ...value,
    frameRate: reduceFrameRate(value.frameRate),
    fingerprints: Buffer.from(value.fingerprints),
  });
}
