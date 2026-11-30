import { validatePngEnvelope } from './validatePngEnvelope.ts';
import { PNG } from 'pngjs';
import { z } from 'zod';
import type { ValidatedRequest } from '../validation/readEncodeRequest.ts';
import { MAXIMUM_PNG_BYTES } from '../validation/readEncodeRequest.ts';
import { VideoExportError } from '../VideoExportError.ts';
import { compositeRgba } from './compositeRgba.ts';

const FRAME = z.strictObject({
  index: z.number().int().nonnegative(),
  bytes: z.instanceof(Uint8Array),
});

export function prepareFrame(input: unknown, request: ValidatedRequest, index: number): Buffer {
  const parsed = FRAME.safeParse(input);
  if (!parsed.success || parsed.data.index !== index) throw new VideoExportError('invalid-frame');
  const pixels =
    request.input.kind === 'rgba-stream'
      ? readRgba(parsed.data.bytes, request)
      : readPng(parsed.data.bytes, request);
  return request.input.kind === 'rgba-stream' && request.input.alphaMode === 'opaque'
    ? pixels
    : compositeRgba(pixels, request.background);
}

function readRgba(bytes: Uint8Array, request: ValidatedRequest): Buffer {
  if (bytes.byteLength !== request.width * request.height * 4)
    throw new VideoExportError('invalid-frame');
  return Buffer.from(bytes);
}

function readPng(bytes: Uint8Array, request: ValidatedRequest): Buffer {
  try {
    validatePngHeader(bytes, request);
    validatePngEnvelope(bytes);
    const decoded = PNG.sync.read(Buffer.from(bytes), { checkCRC: true });
    if (decoded.data.byteLength !== request.width * request.height * 4)
      throw new VideoExportError('invalid-frame');
    return decoded.data;
  } catch (cause) {
    throw new VideoExportError('invalid-frame', { cause });
  }
}

function validatePngHeader(bytes: Uint8Array, request: ValidatedRequest): void {
  if (bytes.byteLength < 33 || bytes.byteLength > MAXIMUM_PNG_BYTES)
    throw new VideoExportError('invalid-frame');
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (header.getUint32(16) !== request.width || header.getUint32(20) !== request.height)
    throw new VideoExportError('invalid-frame');
}
