import { VideoExportError } from '../VideoExportError.ts';
import type { EncodeVideoRequest } from '../contracts/videoTypes.ts';
import type { VideoExportResult } from '../contracts/videoResult.ts';
import type { ValidatedRequest } from '../validation/readEncodeRequest.ts';
import { readEncodeRequest } from '../validation/readEncodeRequest.ts';
import { normalizeExportFailure } from '../errors/normalizeExportFailure.ts';
import { createProgressReporter } from '../progress/createProgressReporter.ts';
import { inspectEncoders } from '../tools/inspectEncoders.ts';
import { frameDurationSeconds } from '../contracts/frameRate.ts';
import { createOutputStaging } from '../output/createOutputStaging.ts';
import { selectEncoder } from '../encoding/preflight/selectEncoder.ts';
import { openVideoEncoder } from '../encoding/process/openVideoEncoder.ts';
import type { SelectedEncoder } from '../encoding/preflight/selectEncoder.ts';
import { validateAudioSource } from '../verification/validateAudioSource.ts';
import { consumeFrames } from '../frames/consumeFrames.ts';
import { verifyStagedOutput } from './verifyStagedOutput.ts';
import type { ExportContext } from './exportContext.ts';

const INVALIDATES_PREFLIGHT_CACHE = new Set([
  'hardware-encode-failed',
  'tool-unavailable',
  'encoder-unavailable',
  'verification-failed',
  'export-failed',
]);

export async function encodeVideo(
  input: EncodeVideoRequest,
  signal: AbortSignal,
): Promise<VideoExportResult> {
  try {
    signal.throwIfAborted();
    return await encodeValidatedRequest(readEncodeRequest(input), signal);
  } catch (cause) {
    throw normalizeExportFailure(cause, signal);
  }
}

async function encodeValidatedRequest(
  request: ValidatedRequest,
  signal: AbortSignal,
): Promise<VideoExportResult> {
  const progress = createProgressReporter(request.frameCount, request.onProgress);
  progress.reportProgress('preflight');
  const capabilities = await inspectEncoders(request.tools, signal, request.preflightCache);
  const staging = await createOutputStaging(
    request.outputPath,
    Math.ceil(frameDurationSeconds(request) * 3000000 + 134217728),
  );
  return ownStagedExport({ request, progress, capabilities, staging }, signal);
}

async function ownStagedExport(
  context: ExportContext,
  signal: AbortSignal,
): Promise<VideoExportResult> {
  try {
    const result = await encodeAndPublish(context, signal);
    const cleanupComplete = await context.staging.dispose();
    return Object.freeze({ ...result, cleanupComplete });
  } catch (cause) {
    await context.staging.dispose();
    if (cause instanceof VideoExportError && INVALIDATES_PREFLIGHT_CACHE.has(cause.code))
      context.request.preflightCache?.clear();
    throw cause;
  }
}

async function encodeAndPublish(
  context: ExportContext,
  signal: AbortSignal,
): Promise<Omit<VideoExportResult, 'cleanupComplete'>> {
  const selected = await selectEncoder(
    {
      request: context.request,
      capabilities: context.capabilities,
      probePath: context.staging.probePath,
    },
    signal,
  );
  await validateAudioSource(context.request, signal);
  await encodeFrames(context, selected, signal);
  context.progress.reportProgress('verifying');
  const result = await verifyStagedOutput(context, selected, signal);
  await publishVerifiedOutput(context, signal);
  return result;
}

async function encodeFrames(
  context: ExportContext,
  selected: SelectedEncoder,
  signal: AbortSignal,
): Promise<void> {
  const encoder = await openVideoEncoder(
    {
      request: context.request,
      selected,
      path: context.staging.videoPath,
      progress: context.progress,
    },
    signal,
  );
  try {
    await consumeFrames(
      context.request,
      async (bytes) => {
        context.progress.acceptFrame();
        await encoder.write(bytes);
        context.progress.reportProgress('encoding');
      },
      AbortSignal.any([signal, encoder.failureSignal]),
    );
    await encoder.finish();
  } catch (cause) {
    if (encoder.failureSignal.aborted) throw encoder.failureSignal.reason;
    throw cause;
  } finally {
    await encoder.dispose();
  }
}

async function publishVerifiedOutput(context: ExportContext, signal: AbortSignal): Promise<void> {
  context.progress.reportProgress('publishing');
  signal.throwIfAborted();
  await context.staging.publish();
}
