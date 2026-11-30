import type {
  selectEncoder,
  SelectedEncoder,
} from '../../sources/encoding/preflight/selectEncoder.ts';
import { createVideoRequest } from './createVideoRequest.test-support.ts';
import { readEncodeRequest } from '../../sources/validation/readEncodeRequest.ts';
import { createEncoderCandidate } from '../../sources/encoding/policy/encoderCandidate.ts';
import { createEncodingPreferences } from '../../sources/contracts/encodingPreferences.ts';
import type { EncoderCapabilities } from '../../sources/contracts/videoTypes.ts';

export function createCapabilities(hardware = true): EncoderCapabilities {
  const identity = { version: 'fixture', configuration: 'fixture', sha256: 'a'.repeat(64) };
  return {
    ffmpeg: identity,
    ffprobe: identity,
    software: { available: true, reason: 'qualified' },
    intelQsv: { available: hardware, reason: hardware ? 'qualified' : 'probe-failed' },
  };
}

export function createSelection(hardware = false): SelectedEncoder {
  return {
    candidate: createEncoderCandidate(createEncodingPreferences(), hardware, 1),
    preflightSsim: 1,
    automaticSoftwareFallback: false,
  };
}

export function createSelectionContext(): Parameters<typeof selectEncoder>[0] & {
  readonly request: ReturnType<typeof readEncodeRequest>;
} {
  return {
    request: readEncodeRequest(createVideoRequest()),
    capabilities: createCapabilities(),
    probePath: 'probe.mp4',
  };
}
