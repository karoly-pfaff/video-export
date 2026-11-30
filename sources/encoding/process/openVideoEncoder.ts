import type { ValidatedRequest } from '../../validation/readEncodeRequest.ts';
import type { SelectedEncoder } from '../preflight/selectEncoder.ts';
import type { ProgressReporter } from '../../progress/createProgressReporter.ts';
import { videoArguments } from './videoArguments.ts';
import { startMediaProcess } from '../../processes/mediaProcess.ts';
import type { MediaProcess } from '../../processes/mediaProcess.ts';
import { MediaProcessError } from '../../processes/MediaProcessError.ts';
import { createEncoderDiagnostics, verifyQsvDiagnostics } from '../policy/encoderDiagnostics.ts';
import type { EncoderDiagnostics } from '../policy/encoderDiagnostics.ts';
import { VideoExportError } from '../../VideoExportError.ts';

interface EncodingContext {
  readonly request: ValidatedRequest;
  readonly selected: SelectedEncoder;
  readonly path: string;
  readonly progress: ProgressReporter;
}

interface DiagnosticState {
  readonly diagnostics: EncoderDiagnostics;
  recent: string;
  diskFull: boolean;
}

export interface VideoEncoder {
  readonly failureSignal: AbortSignal;
  readonly write: (bytes: Buffer) => Promise<void>;
  readonly finish: () => Promise<void>;
  readonly dispose: () => Promise<void>;
}

export async function openVideoEncoder(
  context: EncodingContext,
  signal: AbortSignal,
): Promise<VideoEncoder> {
  const state = { diagnostics: createEncoderDiagnostics(), recent: '', diskFull: false };
  const encoder = await openEncoderProcess(
    {
      executable: context.request.tools.ffmpeg,
      args: videoArguments(context.request, context.selected.candidate, context.path),
      onOutput: context.progress.acceptOutput,
      onDiagnostic: (chunk) => {
        acceptDiagnostic(state, chunk);
      },
    },
    signal,
  );
  const failure = new AbortController();
  void encoder.completed.catch((cause: unknown) => {
    failure.abort(classifyEncoderFailure(cause, { context, state, signal }));
  });
  return {
    failureSignal: failure.signal,
    write: (bytes) =>
      observeEncoderFailure(() => encoder.writeInput(bytes), { context, state, signal }),
    finish: () => finishEncoder(encoder, { context, state, signal }),
    dispose: encoder.dispose,
  };
}

function acceptDiagnostic(target: DiagnosticState, chunk: Buffer): void {
  const state = target;
  state.diagnostics.accept(chunk);
  const recent = state.recent + chunk.toString('utf8');
  state.diskFull ||= /(?:No space left|not enough space|disk is full)/i.test(recent);
  state.recent = recent.slice(-256);
}

interface EncoderOperation {
  readonly context: EncodingContext;
  readonly state: DiagnosticState;
  readonly signal: AbortSignal;
}

async function finishEncoder(encoder: MediaProcess, operation: EncoderOperation): Promise<void> {
  await observeEncoderFailure(() => encoder.finish(), operation);
  const candidate = operation.context.selected.candidate;
  if (candidate.encoder !== 'h264_qsv') return;
  try {
    verifyQsvDiagnostics(operation.state.diagnostics.read(), {
      quantizer: candidate.quantizer,
      preset: candidate.preset,
    });
  } catch (cause) {
    throw new VideoExportError('hardware-encode-failed', { cause });
  }
}

async function observeEncoderFailure<Result>(
  operation: () => Promise<Result>,
  context: EncoderOperation,
): Promise<Result> {
  try {
    return await operation();
  } catch (cause) {
    throw classifyEncoderFailure(cause, context);
  }
}

function classifyEncoderFailure(cause: unknown, operation: EncoderOperation): VideoExportError {
  if (operation.signal.aborted)
    return new VideoExportError('cancelled', { cause: operation.signal.reason });
  if (cause instanceof VideoExportError) return cause;
  return classifyProcessFailure(cause, operation);
}

function classifyProcessFailure(cause: unknown, operation: EncoderOperation): VideoExportError {
  if (operation.state.diskFull) return new VideoExportError('insufficient-space', { cause });
  if (cause instanceof MediaProcessError && cause.code === 'tool-unavailable')
    return new VideoExportError('tool-unavailable', { cause });
  return new VideoExportError(
    operation.context.selected.candidate.encoder === 'h264_qsv'
      ? 'hardware-encode-failed'
      : 'export-failed',
    { cause },
  );
}

async function openEncoderProcess(
  command: Parameters<typeof startMediaProcess>[0],
  signal: AbortSignal,
): Promise<MediaProcess> {
  try {
    return await startMediaProcess(command, signal);
  } catch (cause) {
    if (signal.aborted) {
      throw new VideoExportError('cancelled', { cause: signal.reason });
    }
    throw new VideoExportError('tool-unavailable', { cause });
  }
}
