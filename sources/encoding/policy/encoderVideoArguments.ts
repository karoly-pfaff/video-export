import type { EncoderCandidate } from './encoderCandidate.ts';

/** Shared by the real requested-profile probe and the actual export encoder. */
export function encoderVideoArguments(candidate: EncoderCandidate): readonly string[] {
  return [
    ...legacyVideoLimits(candidate),
    '-c:v',
    candidate.encoder,
    '-preset',
    candidate.preset,
    ...encoderRateArguments(candidate),
    '-pix_fmt',
    candidate.encoder === 'h264_qsv' ? 'nv12' : 'yuv420p',
    '-fps_mode',
    'passthrough',
  ];
}

function encoderRateArguments(candidate: EncoderCandidate): readonly string[] {
  if (candidate.encoder === 'libx264')
    return ['-crf', String(candidate.quantizer), '-threads:v', String(candidate.threads)];
  return [
    '-q:v',
    String(candidate.quantizer),
    '-i_qfactor',
    '1',
    '-i_qoffset',
    '0',
    '-b_qfactor',
    '1',
    '-b_qoffset',
    '0',
    '-look_ahead',
    '0',
    '-async_depth',
    String(candidate.asyncDepth),
    '-loglevel',
    'verbose',
    '-nostats',
  ];
}

function legacyVideoLimits(candidate: EncoderCandidate): readonly string[] {
  return candidate.legacy ? ['-maxrate', '20M', '-bufsize', '40M'] : [];
}
