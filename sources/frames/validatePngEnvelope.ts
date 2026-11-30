import { VideoExportError } from '../VideoExportError.ts';

const IHDR = 0x49484452,
  IEND = 0x49454e44;

interface PngChunk {
  readonly offset: number;
  readonly length: number;
  readonly kind: number;
}

export function validatePngEnvelope(bytes: Uint8Array): void {
  const traversal = {
    header: new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength),
    offset: 8,
  };
  while (traversal.offset + 12 <= bytes.byteLength) {
    const chunk = readPngChunk(traversal.header, traversal.offset);
    traversal.offset += chunk.length + 12;
    if (chunk.kind === IEND) {
      validateTerminalOffset(traversal.offset, bytes.byteLength);
      return;
    }
  }
  throw new VideoExportError('invalid-frame');
}

function readPngChunk(header: DataView, offset: number): PngChunk {
  const chunk = { offset, length: header.getUint32(offset), kind: header.getUint32(offset + 4) };
  validateChunk(chunk, header.byteLength);
  return chunk;
}

function validateTerminalOffset(offset: number, total: number): void {
  if (offset !== total) throw new VideoExportError('invalid-frame');
}

function validateChunk(chunk: PngChunk, total: number): void {
  if (chunk.length > total - chunk.offset - 12) throw new VideoExportError('invalid-frame');
  validateHeaderChunk(chunk);
  if ([0x6163544c, 0x6663544c, 0x66644154].includes(chunk.kind))
    throw new VideoExportError('invalid-frame');
  if (chunk.kind === IEND && chunk.length !== 0) throw new VideoExportError('invalid-frame');
}

function validateHeaderChunk(chunk: PngChunk): void {
  if (chunk.kind !== IHDR) {
    if (chunk.offset === 8) throw new VideoExportError('invalid-frame');
    return;
  }
  if (chunk.offset !== 8 || chunk.length !== 13) throw new VideoExportError('invalid-frame');
}
