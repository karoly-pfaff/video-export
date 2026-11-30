import { rm } from 'node:fs/promises';
import { z } from 'zod';
import type { ValidatedEncoderProbe } from './encoderProbeRequest.ts';
import type { EncoderCandidate } from '../policy/encoderCandidate.ts';
import { minimumEncoderSsim } from '../policy/encoderCandidate.ts';
import { encoderVideoArguments } from '../policy/encoderVideoArguments.ts';
import { formatFrameRate } from '../../contracts/frameRate.ts';
import { createEncoderDiagnostics, verifyQsvDiagnostics } from '../policy/encoderDiagnostics.ts';
import { runToolCommand, readMediaProbe } from '../../tools/runToolCommand.ts';
import { verifyOutputProbe } from '../../verification/verifyOutputProbe.ts';
import { VideoExportError } from '../../VideoExportError.ts';

interface ProbeContext {
  readonly request: ValidatedEncoderProbe;
  readonly candidate: EncoderCandidate;
  readonly path: string;
}

export async function preflightEncoder(
  context: ProbeContext,
  signal: AbortSignal,
): Promise<number> {
  await rm(context.path, { force: true });
  await encodeProbe(context, signal);
  verifyOutputProbe(await readMediaProbe(context.request.tools, context.path, signal), {
    ...context.request,
    frameCount: 6,
    audio: undefined,
  });
  const ssim = await compareProbe(context, signal);
  if (ssim < minimumEncoderSsim(context.request.encoding))
    throw new VideoExportError('encoder-unavailable');
  return ssim;
}

function probePattern(request: ValidatedEncoderProbe): string {
  return (
    'testsrc2=size=' +
    String(request.width) +
    'x' +
    String(request.height) +
    ':rate=' +
    formatFrameRate(request.frameRate)
  );
}

async function encodeProbe(context: ProbeContext, signal: AbortSignal): Promise<void> {
  const diagnostics = createEncoderDiagnostics();
  await runToolCommand(
    {
      executable: context.request.tools.ffmpeg,
      args: [
        '-hide_banner',
        '-loglevel',
        'error',
        '-nostdin',
        '-n',
        '-f',
        'lavfi',
        '-i',
        probePattern(context.request),
        '-frames:v',
        '6',
        ...encoderVideoArguments(context.candidate),
        '-video_track_timescale',
        String(context.request.frameRate.numerator),
        '-an',
        context.path,
      ],
      onDiagnostic: diagnostics.accept,
    },
    signal,
  );
  if (context.candidate.encoder === 'h264_qsv')
    verifyQsvDiagnostics(diagnostics.read(), {
      quantizer: context.candidate.quantizer,
      preset: context.candidate.preset,
    });
}

async function compareProbe(context: ProbeContext, signal: AbortSignal): Promise<number> {
  const diagnostics = createEncoderDiagnostics();
  await runToolCommand(
    {
      executable: context.request.tools.ffmpeg,
      args: [
        '-hide_banner',
        '-loglevel',
        'info',
        '-nostats',
        '-nostdin',
        '-f',
        'lavfi',
        '-i',
        probePattern(context.request),
        '-i',
        context.path,
        '-filter_complex',
        '[0:v][1:v]ssim',
        '-frames:v',
        '6',
        '-an',
        '-f',
        'null',
        '-',
      ],
      onDiagnostic: diagnostics.accept,
    },
    signal,
  );
  const match = /SSIM[^\r\n]*All:(\d+(?:\.\d+)?)/.exec(diagnostics.read());
  if (!match) throw new VideoExportError('encoder-unavailable');
  return z.number().min(0).max(1).parse(Number(match[1]));
}
