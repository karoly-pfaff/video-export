import { open } from 'node:fs/promises';
import type { FileHandle } from 'node:fs/promises';
import type { ValidatedRequest } from '../validation/readEncodeRequest.ts';
import { MAXIMUM_PNG_BYTES } from '../validation/readEncodeRequest.ts';
import type { VideoFrame } from '../contracts/videoTypes.ts';
import { VideoExportError } from '../VideoExportError.ts';

export function openFrameIterator(
  request: ValidatedRequest,
  signal: AbortSignal,
): AsyncIterator<VideoFrame> {
  return request.input.kind === 'png-sequence'
    ? readSequence(request.input.files, signal)[Symbol.asyncIterator]()
    : request.input.frames[Symbol.asyncIterator]();
}

async function* readSequence(
  files: readonly string[],
  signal: AbortSignal,
): AsyncGenerator<VideoFrame> {
  for (const [index, file] of files.entries())
    yield { index, bytes: await readSequenceFile(file, signal) };
}

async function readSequenceFile(filePath: string, signal: AbortSignal): Promise<Buffer> {
  const file = await open(filePath, 'r');
  try {
    const entry = await file.stat();
    if (!entry.isFile() || entry.size > MAXIMUM_PNG_BYTES)
      throw new VideoExportError('invalid-frame');
    return await readBoundedPng(file, signal);
  } finally {
    await file.close();
  }
}

async function readBoundedPng(file: FileHandle, signal: AbortSignal): Promise<Buffer> {
  const state = { chunks: [] as Buffer[], length: 0 };
  for await (const chunk of file.createReadStream({ autoClose: false, signal }))
    appendSequenceChunk(state, chunk);
  return Buffer.concat(state.chunks, state.length);
}

function appendSequenceChunk(target: { chunks: Buffer[]; length: number }, chunk: unknown): void {
  const state = target;
  if (!Buffer.isBuffer(chunk)) throw new VideoExportError('invalid-frame');
  state.length += chunk.byteLength;
  if (state.length > MAXIMUM_PNG_BYTES) throw new VideoExportError('invalid-frame');
  state.chunks.push(chunk);
}
