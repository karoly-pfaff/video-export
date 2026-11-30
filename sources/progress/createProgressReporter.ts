import type {
  ProgressCallback,
  VideoProgress,
  VideoProgressStage,
} from '../contracts/videoTypes.ts';
import { VideoExportError } from '../VideoExportError.ts';

export interface ProgressReporter {
  readonly acceptFrame: () => void;
  readonly acceptOutput: (bytes: Buffer) => void;
  readonly reportProgress: (stage: VideoProgressStage) => void;
  readonly readEncodedFrames: () => number;
}

export function createProgressReporter(
  total: number,
  callback?: ProgressCallback,
): ProgressReporter {
  const state = { accepted: 0, encoded: 0, pending: '' };
  return {
    acceptFrame: () => {
      state.accepted++;
    },
    readEncodedFrames: () => state.encoded,
    reportProgress: (stage) => {
      notifyProgress(callback, {
        stage,
        acceptedFrames: state.accepted,
        encodedFrames: state.encoded,
        totalFrames: total,
      });
    },
    acceptOutput: (bytes) => {
      acceptOutput(state, { total, callback }, bytes);
    },
  };
}

function acceptOutput(
  target: { accepted: number; encoded: number; pending: string },
  context: { total: number; callback: ProgressCallback | undefined },
  bytes: Buffer,
): void {
  const state = target;
  state.pending += bytes.toString('utf8');
  const lines = state.pending.split('\n');
  state.pending = lines.splice(-1).join('');
  if (state.pending.length > 65536) throw new VideoExportError('export-failed');
  for (const line of lines) acceptFrameProgress(state, context, line);
}

function acceptFrameProgress(
  target: { accepted: number; encoded: number },
  context: { total: number; callback: ProgressCallback | undefined },
  line: string,
): void {
  const state = target;
  const match = /^frame=(\d+)\r?$/.exec(line);
  if (!match) return;
  const frames = Number(match[1]);
  validateProgressCounter(frames, state, context.total);
  state.encoded = frames;
  notifyProgress(context.callback, {
    stage: 'encoding',
    acceptedFrames: state.accepted,
    encodedFrames: frames,
    totalFrames: context.total,
  });
}

function notifyProgress(callback: ProgressCallback | undefined, progress: VideoProgress): void {
  try {
    const returned: unknown = callback?.(Object.freeze(progress));
    rejectAsyncCallback(returned);
  } catch (cause) {
    if (cause instanceof VideoExportError) throw cause;
    throw new VideoExportError('export-failed', { cause });
  }
}

function rejectAsyncCallback(value: unknown): void {
  if (typeof value !== 'object' || value === null || !('then' in value)) return;
  if (typeof value.then !== 'function') return;
  void Promise.resolve(value).catch(() => undefined);
  throw new VideoExportError('invalid-request');
}

function validateProgressCounter(
  frames: number,
  state: { encoded: number; accepted: number },
  total: number,
): void {
  if (
    !Number.isSafeInteger(frames) ||
    frames < state.encoded ||
    frames > total ||
    frames > state.accepted
  )
    throw new VideoExportError('verification-failed');
}
