import { stat } from 'node:fs/promises';
import type { ExportContext } from './exportContext.ts';
import type { SelectedEncoder } from '../encoding/preflight/selectEncoder.ts';
import type { VideoExportResult } from '../contracts/videoResult.ts';
import { readMediaProbe } from '../tools/runToolCommand.ts';
import { verifyOutputProbe } from '../verification/verifyOutputProbe.ts';
import { VideoExportError } from '../VideoExportError.ts';

export async function verifyStagedOutput(
  context: ExportContext,
  encoder: SelectedEncoder,
  signal: AbortSignal,
): Promise<Omit<VideoExportResult, 'cleanupComplete'>> {
  try {
    return await readStagedOutput(context, encoder, signal);
  } catch (cause) {
    if (cause instanceof VideoExportError) throw cause;
    throw new VideoExportError('verification-failed', { cause });
  }
}

async function readStagedOutput(
  context: ExportContext,
  encoder: SelectedEncoder,
  signal: AbortSignal,
): Promise<Omit<VideoExportResult, 'cleanupComplete'>> {
  const timing = verifyOutputProbe(
    await readMediaProbe(context.request.tools, context.staging.videoPath, signal),
    context.request,
  );
  const file = await stat(context.staging.videoPath);
  if (!file.isFile() || file.size === 0) throw new VideoExportError('verification-failed');
  return Object.freeze({
    ...timing,
    outputPath: context.request.outputPath,
    byteLength: file.size,
    width: context.request.width,
    height: context.request.height,
    frameRate: context.request.frameRate,
    encoder,
    tools: context.capabilities,
  });
}
