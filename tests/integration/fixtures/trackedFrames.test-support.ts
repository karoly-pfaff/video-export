import type { VideoFrame } from '../../../sources/index.ts';
import { frameBytes } from './syntheticFrames.test-support.ts';

export function trackedFrames(
  order = Array.from({ length: 12 }, (_, index) => index),
  beforeNext?: (index: number) => void,
): {
  readonly frames: AsyncIterable<VideoFrame>;
  readonly state: { opened: number; pulls: number; returns: number };
} {
  const state = { opened: 0, pulls: 0, returns: 0 };
  return {
    state,
    frames: {
      [Symbol.asyncIterator]: () => {
        state.opened++;
        const entries = order[Symbol.iterator]();
        return {
          next: () => {
            const next = state.pulls++;
            beforeNext?.(next);
            const entry = entries.next();
            return Promise.resolve(
              entry.done
                ? { done: true, value: undefined }
                : { done: false, value: { index: entry.value, bytes: frameBytes(entry.value) } },
            );
          },
          return: () => {
            state.returns++;
            return Promise.resolve({ done: true, value: undefined });
          },
        };
      },
    },
  };
}
