import type { ValidatedRequest } from '../validation/readEncodeRequest.ts';
import type { VideoFrame } from '../contracts/videoTypes.ts';
import { prepareFrame } from './prepareFrame.ts';
import { openFrameIterator } from './openFrameIterator.ts';
import { awaitAbortable } from '../cancellation/awaitAbortable.ts';
import { VideoExportError } from '../VideoExportError.ts';

export async function consumeFrames(
  request: ValidatedRequest,
  write: (bytes: Buffer) => Promise<void>,
  signal: AbortSignal,
): Promise<void> {
  const iterator = openFrameIterator(request, signal);
  try {
    await consumeIterator(iterator, { request, write, signal });
  } finally {
    closeFrameIterator(iterator);
  }
}

async function consumeIterator(
  iterator: AsyncIterator<VideoFrame>,
  context: {
    request: ValidatedRequest;
    write: (bytes: Buffer) => Promise<void>;
    signal: AbortSignal;
  },
): Promise<void> {
  for (let index = 0; index < context.request.frameCount; index++) {
    const next = await nextFrame(iterator, context.signal);
    if (next.done) throw new VideoExportError('invalid-frame');
    const pixels = prepareFrame(next.value, context.request, index);
    await context.write(pixels);
  }
  const extra = await nextFrame(iterator, context.signal);
  if (!extra.done) throw new VideoExportError('invalid-frame');
}

function nextFrame(
  iterator: AsyncIterator<VideoFrame>,
  signal: AbortSignal,
): Promise<IteratorResult<VideoFrame>> {
  signal.throwIfAborted();
  return awaitAbortable(
    Promise.resolve(iterator.next()),
    signal,
    () => new VideoExportError('cancelled'),
  );
}

function closeFrameIterator(iterator: AsyncIterator<VideoFrame>): void {
  void Promise.resolve()
    .then(() => iterator.return?.())
    .catch(() => undefined);
}
