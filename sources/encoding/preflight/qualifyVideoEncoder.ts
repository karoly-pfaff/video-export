import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readEncoderProbeRequest } from './encoderProbeRequest.ts';
import type { EncoderProbeRequest, ValidatedEncoderProbe } from './encoderProbeRequest.ts';
import { selectEncoder } from './selectEncoder.ts';
import type { SelectedEncoder } from './selectEncoder.ts';
import { inspectEncoders } from '../../tools/inspectEncoders.ts';
import { normalizeExportFailure } from '../../errors/normalizeExportFailure.ts';

/** Qualifies a profile before opening a producer, using the same positive cache as encodeVideo. */
export async function qualifyVideoEncoder(
  input: EncoderProbeRequest,
  signal: AbortSignal,
): Promise<SelectedEncoder> {
  try {
    signal.throwIfAborted();
    return await qualifyProfile(readEncoderProbeRequest(input), signal);
  } catch (cause) {
    throw normalizeExportFailure(cause, signal);
  }
}

async function qualifyProfile(request: ValidatedEncoderProbe, signal: AbortSignal) {
  const capabilities = await inspectEncoders(request.tools, signal, request.preflightCache);
  const directory = await mkdtemp(join(tmpdir(), 'video-export-probe-'));
  try {
    return await selectEncoder(
      { request, capabilities, probePath: join(directory, 'probe.mp4') },
      signal,
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
