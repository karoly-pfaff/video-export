import { readPreflightCache } from '../cache/createEncoderPreflightCache.ts';
import type { EncoderPreflightCache } from '../cache/createEncoderPreflightCache.ts';
import { readToolCacheIdentity } from '../cache/readToolCacheIdentity.ts';
import { reusePreflightProbe } from '../cache/reusePreflightProbe.ts';
import type { PreflightReuse } from '../cache/reusePreflightProbe.ts';
import type {
  MediaTools,
  EncoderCapabilities,
  EncoderAvailability,
} from '../contracts/videoTypes.ts';
import { readMediaTools } from '../validation/readEncodeRequest.ts';
import { createEncodingPreferences } from '../contracts/encodingPreferences.ts';
import { createEncoderCandidate } from '../encoding/policy/encoderCandidate.ts';
import { encoderVideoArguments } from '../encoding/policy/encoderVideoArguments.ts';
import {
  createEncoderDiagnostics,
  verifyQsvDiagnostics,
} from '../encoding/policy/encoderDiagnostics.ts';
import { runToolCommand } from './runToolCommand.ts';
import { readToolIdentity } from './toolIdentity.ts';
import { normalizeExportFailure } from '../errors/normalizeExportFailure.ts';

export async function inspectEncoders(
  input: MediaTools,
  signal: AbortSignal,
  cache?: EncoderPreflightCache,
): Promise<EncoderCapabilities> {
  try {
    signal.throwIfAborted();
    readPreflightCache(cache);
    return await inspectTools(
      { tools: readMediaTools(input), cache },
      AbortSignal.any([signal, AbortSignal.timeout(30000)]),
    );
  } catch (cause) {
    throw normalizeExportFailure(cause, signal);
  }
}

async function inspectTools(
  input: { tools: MediaTools; cache: EncoderPreflightCache | undefined },
  signal: AbortSignal,
): Promise<EncoderCapabilities> {
  const tools = input.tools;
  const ffmpeg = readToolIdentity(
    await runToolCommand({ executable: tools.ffmpeg, args: ['-version'] }, signal),
  );
  const ffprobe = readToolIdentity(
    await runToolCommand({ executable: tools.ffprobe, args: ['-version'] }, signal),
  );
  const key = input.cache ? await readToolCacheIdentity(tools, { ffmpeg, ffprobe }) : undefined;
  const listing = await runToolCommand(
    { executable: tools.ffmpeg, args: ['-hide_banner', '-encoders'] },
    signal,
  );
  const software = await qualifyListedEncoder(
    tools,
    {
      hardware: false,
      listing: listing.toString('utf8'),
      reuse: { cache: input.cache, key: cacheKey(key, 'libx264'), hardware: false },
    },
    signal,
  );
  const intelQsv = await qualifyListedEncoder(
    tools,
    {
      hardware: true,
      listing: listing.toString('utf8'),
      reuse: { cache: input.cache, key: cacheKey(key, 'h264_qsv'), hardware: true },
    },
    signal,
  );
  return Object.freeze({ ffmpeg, ffprobe, software, intelQsv });
}

async function qualifyListedEncoder(
  tools: MediaTools,
  context: { hardware: boolean; listing: string; reuse: PreflightReuse },
  signal: AbortSignal,
): Promise<EncoderAvailability> {
  const encoder = context.hardware ? 'h264_qsv' : 'libx264';
  if (!context.listing.split(/\r?\n/).some((line) => line.trim().split(/\s+/)[1] === encoder))
    return Object.freeze({ available: false, reason: 'not-listed' });
  try {
    await reusePreflightProbe(
      context.reuse,
      async () => {
        await qualifyEncoder(tools, context.hardware, signal);
        return 1;
      },
      signal,
    );
    return Object.freeze({ available: true, reason: 'qualified' });
  } catch {
    signal.throwIfAborted();
    return Object.freeze({ available: false, reason: 'probe-failed' });
  }
}

async function qualifyEncoder(
  tools: MediaTools,
  hardware: boolean,
  signal: AbortSignal,
): Promise<void> {
  const candidate = createEncoderCandidate(createEncodingPreferences(), hardware, 1),
    diagnostics = createEncoderDiagnostics();
  await runToolCommand(
    {
      executable: tools.ffmpeg,
      args: [
        '-hide_banner',
        '-loglevel',
        'error',
        '-nostdin',
        '-f',
        'lavfi',
        '-i',
        'testsrc2=size=64x48:rate=30',
        '-frames:v',
        '2',
        ...encoderVideoArguments(candidate),
        '-an',
        '-f',
        'null',
        '-',
      ],
      onDiagnostic: diagnostics.accept,
    },
    signal,
  );
  if (hardware)
    verifyQsvDiagnostics(diagnostics.read(), { quantizer: candidate.quantizer, preset: 'medium' });
}

function cacheKey(identity: string | undefined, encoder: string): string | undefined {
  return identity === undefined ? undefined : 'capability:' + identity + ':' + encoder;
}
