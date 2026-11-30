import { expect, it, vi } from 'vitest';
import { consumeFrames } from './consumeFrames.ts';
import { readEncodeRequest } from '../validation/readEncodeRequest.ts';
import {
  createVideoRequest,
  createByteSource,
} from '../../tests/fixtures/createVideoRequest.test-support.ts';
import type { VideoFrame } from '../contracts/videoTypes.ts';

function controlledSource() {
  const next = vi.fn<() => Promise<IteratorResult<VideoFrame>>>(),
    close = vi.fn(() => Promise.resolve({ done: true as const, value: undefined }));
  return { next, close, frames: { [Symbol.asyncIterator]: () => ({ next, return: close }) } };
}

it('never requests a second frame until the accepted write settles and closes the iterator', async () => {
  const source = controlledSource();
  let release: () => void = () => undefined;
  source.next
    .mockResolvedValueOnce({ done: false, value: { index: 0, bytes: Buffer.alloc(16, 255) } })
    .mockResolvedValueOnce({ done: false, value: { index: 1, bytes: Buffer.alloc(16, 255) } })
    .mockResolvedValueOnce({ done: true, value: undefined });
  const first = new Promise<void>((resolve) => {
    release = resolve;
  });
  const write = vi
    .fn<() => Promise<void>>()
    .mockReturnValueOnce(first)
    .mockResolvedValue(undefined);
  const task = consumeFrames(
    readEncodeRequest(
      createVideoRequest({ frameCount: 2, input: { kind: 'rgba-stream', frames: source.frames } }),
    ),
    write,
    new AbortController().signal,
  );
  try {
    await vi.waitFor(() => {
      expect(write).toHaveBeenCalledTimes(1);
    });
    expect(source.next).toHaveBeenCalledTimes(1);
  } finally {
    release();
  }
  await task;
  expect(write).toHaveBeenCalledTimes(2);
  expect(source.close).toHaveBeenCalledOnce();
});
it.each(
  [
    [],
    [
      { index: 0, bytes: Buffer.alloc(16) },
      { index: 1, bytes: Buffer.alloc(16) },
    ],
    [{ index: 3, bytes: Buffer.alloc(16) }],
  ].map((frames) => ({ frames })),
)('rejects missing/extra/out-of-order frames %j', async ({ frames }) => {
  await expect(
    consumeFrames(
      readEncodeRequest(
        createVideoRequest({ input: { kind: 'rgba-stream', frames: createByteSource(frames) } }),
      ),
      () => Promise.resolve(),
      new AbortController().signal,
    ),
  ).rejects.toThrow('invalid-frame');
});
it('cancels a stalled producer without waiting for an uncooperative return and observes late failures', async () => {
  const source = controlledSource(),
    controller = new AbortController();
  let rejectNext: (error: Error) => void = (_error: Error) => undefined;
  source.next.mockReturnValue(
    new Promise((_resolve, reject) => {
      rejectNext = reject;
    }),
  );
  source.close.mockReturnValue(new Promise(() => undefined));
  const task = consumeFrames(
    readEncodeRequest(
      createVideoRequest({ input: { kind: 'rgba-stream', frames: source.frames } }),
    ),
    () => Promise.resolve(),
    controller.signal,
  );
  controller.abort();
  await expect(task).rejects.toThrow('cancelled');
  expect(source.close).toHaveBeenCalledOnce();
  rejectNext(Error('late producer'));
  await Promise.resolve();
  await Promise.resolve();
});
it('contains throwing/rejected producer cleanup and checks cancellation before pulling', async () => {
  for (const mode of ['throw', 'reject']) {
    const source = controlledSource();
    source.next.mockResolvedValue({ done: true, value: undefined });
    if (mode === 'throw')
      source.close.mockImplementation(() => {
        throw Error('return');
      });
    else {
      source.close.mockRejectedValue(Error('return'));
    }
    await expect(
      consumeFrames(
        readEncodeRequest(
          createVideoRequest({ input: { kind: 'rgba-stream', frames: source.frames } }),
        ),
        () => Promise.resolve(),
        new AbortController().signal,
      ),
    ).rejects.toThrow('invalid-frame');
  }
  const source = controlledSource(),
    controller = new AbortController();
  controller.abort();
  await expect(
    consumeFrames(
      readEncodeRequest(
        createVideoRequest({ input: { kind: 'rgba-stream', frames: source.frames } }),
      ),
      () => Promise.resolve(),
      controller.signal,
    ),
  ).rejects.toThrow();
  expect(source.next).not.toHaveBeenCalled();
});
