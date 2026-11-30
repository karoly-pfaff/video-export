import type { z } from 'zod';
import { requestSchema, mediaToolsSchema } from './requestSchema.ts';
import { reduceFrameRate, frameDurationSeconds } from '../contracts/frameRate.ts';
import { VideoExportError } from '../VideoExportError.ts';
import type { MediaTools } from '../contracts/videoTypes.ts';

export type ValidatedRequest = z.infer<typeof requestSchema>;

export const MAXIMUM_RGBA_BYTES = 134217728;
export const MAXIMUM_PNG_BYTES = 67108864;

export function readEncodeRequest(input: unknown): ValidatedRequest {
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) throw new VideoExportError('invalid-request', { cause: parsed.error });
  const request = { ...parsed.data, frameRate: reduceFrameRate(parsed.data.frameRate) };
  validateInputBounds(request);
  return ownEncodeRequest(request);
}

function validateInputBounds(request: ValidatedRequest): void {
  if (request.width * request.height * 4 > MAXIMUM_RGBA_BYTES)
    throw new VideoExportError('invalid-request');
  const estimate = frameDurationSeconds(request) * 3000000 + 134217728;
  if (!Number.isSafeInteger(Math.ceil(estimate))) throw new VideoExportError('invalid-request');
  if (request.input.kind === 'png-sequence' && request.input.files.length !== request.frameCount)
    throw new VideoExportError('invalid-request');
}

function ownEncodeRequest(request: ValidatedRequest): ValidatedRequest {
  const input =
    request.input.kind === 'png-sequence'
      ? { ...request.input, files: [...request.input.files] }
      : {
          ...request.input,
          frames: {
            [Symbol.asyncIterator]: request.input.frames[Symbol.asyncIterator].bind(
              request.input.frames,
            ),
          },
        };
  Object.freeze(input);
  freezeOwnedMetadata({ ...request, input });
  return Object.freeze({ ...request, input });
}

export function readMediaTools(input: unknown): MediaTools {
  const parsed = mediaToolsSchema.safeParse(input);
  if (!parsed.success) throw new VideoExportError('invalid-request', { cause: parsed.error });
  return Object.freeze(parsed.data);
}

function freezeOwnedMetadata(request: ValidatedRequest): void {
  Object.freeze(request.tools);
  Object.freeze(request.background);
  if (typeof request.encoding === 'object') Object.freeze(request.encoding);
  if (request.audio) Object.freeze(request.audio);
  if (request.input.kind === 'png-sequence') Object.freeze(request.input.files);
}
