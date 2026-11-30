import { readToolCacheIdentity } from '../../cache/readToolCacheIdentity.ts';
import { reusePreflightProbe } from '../../cache/reusePreflightProbe.ts';
import type { EncoderCapabilities } from '../../contracts/videoTypes.ts';
import type { ValidatedEncoderProbe } from './encoderProbeRequest.ts';
import { VideoExportError } from '../../VideoExportError.ts';
import { createEncoderCandidate } from '../policy/encoderCandidate.ts';
import type { EncoderCandidate } from '../policy/encoderCandidate.ts';
import { preflightEncoder } from './preflightEncoder.ts';

export interface SelectedEncoder {
  readonly candidate: EncoderCandidate;
  readonly preflightSsim: number;
  readonly automaticSoftwareFallback: boolean;
}

interface SelectionContext {
  readonly request: ValidatedEncoderProbe;
  readonly capabilities: EncoderCapabilities;
  readonly probePath: string;
}

export async function selectEncoder(
  context: SelectionContext,
  signal: AbortSignal,
): Promise<SelectedEncoder> {
  const hardware = isHardwareSelected(context);
  try {
    return await qualifySelection(context, { hardware, fallback: false }, signal);
  } catch (cause) {
    signal.throwIfAborted();
    if (!canFallback(context.request, hardware))
      throw new VideoExportError('encoder-unavailable', { cause });
    return qualifySelection(context, { hardware: false, fallback: true }, signal);
  }
}

function isHardwareSelected(context: SelectionContext): boolean {
  const encoding = context.request.encoding;
  if (encoding === 'legacy-libx264-v1' || encoding.mode === 'software') return false;
  if (encoding.mode === 'intel-qsv' && !context.capabilities.intelQsv.available)
    throw new VideoExportError('encoder-unavailable');
  return context.capabilities.intelQsv.available;
}

function canFallback(request: ValidatedEncoderProbe, hardware: boolean): boolean {
  return (
    hardware && request.encoding !== 'legacy-libx264-v1' && request.encoding.mode === 'automatic'
  );
}

async function qualifySelection(
  context: SelectionContext,
  state: { hardware: boolean; fallback: boolean },
  signal: AbortSignal,
): Promise<SelectedEncoder> {
  if (!state.hardware && !context.capabilities.software.available)
    throw new VideoExportError('encoder-unavailable');
  const candidate = createEncoderCandidate(
    context.request.encoding,
    state.hardware,
    context.request.threads,
  );
  try {
    const preflightSsim = await qualifyCachedSelection(context, candidate, signal);
    return Object.freeze({ candidate, preflightSsim, automaticSoftwareFallback: state.fallback });
  } catch (cause) {
    signal.throwIfAborted();
    throw new VideoExportError('encoder-unavailable', { cause });
  }
}

async function qualifyCachedSelection(
  context: SelectionContext,
  candidate: EncoderCandidate,
  signal: AbortSignal,
): Promise<number> {
  const cache = context.request.preflightCache;
  const identity = cache
    ? await readToolCacheIdentity(context.request.tools, context.capabilities)
    : undefined;
  const key =
    identity === undefined
      ? undefined
      : JSON.stringify([
          'profile-v1',
          identity,
          context.request.width,
          context.request.height,
          context.request.frameRate,
          context.request.encoding,
          candidate,
        ]);
  return reusePreflightProbe(
    { cache, key, hardware: candidate.encoder === 'h264_qsv' },
    () =>
      preflightEncoder(
        { request: context.request, candidate, path: context.probePath },
        AbortSignal.any([signal, AbortSignal.timeout(30000)]),
      ),
    signal,
  );
}
