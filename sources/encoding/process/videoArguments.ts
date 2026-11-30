import type { ValidatedRequest } from '../../validation/readEncodeRequest.ts';
import type { EncoderCandidate } from '../policy/encoderCandidate.ts';
import { encoderVideoArguments } from '../policy/encoderVideoArguments.ts';
import { formatFrameRate, frameDurationSeconds } from '../../contracts/frameRate.ts';

export function videoArguments(
  request: ValidatedRequest,
  candidate: EncoderCandidate,
  path: string,
): readonly string[] {
  return [
    '-hide_banner',
    '-loglevel',
    'error',
    '-nostdin',
    '-n',
    '-f',
    'rawvideo',
    '-pixel_format',
    'rgba',
    '-video_size',
    String(request.width) + 'x' + String(request.height),
    '-framerate',
    formatFrameRate(request.frameRate),
    '-i',
    'pipe:0',
    ...audioInputArguments(request),
    '-map',
    '0:v:0',
    ...audioOutputArguments(request, candidate),
    ...encoderVideoArguments(candidate),
    '-frames:v',
    String(request.frameCount),
    '-video_track_timescale',
    String(request.frameRate.numerator),
    '-map_metadata',
    '-1',
    '-movflags',
    '+faststart',
    '-progress',
    'pipe:1',
    path,
  ];
}

function audioInputArguments(request: ValidatedRequest): readonly string[] {
  return request.audio
    ? [
        '-protocol_whitelist',
        'file',
        '-ss',
        String(request.audio.offsetSeconds),
        '-i',
        request.audio.path,
      ]
    : [];
}

function audioOutputArguments(
  request: ValidatedRequest,
  candidate: EncoderCandidate,
): readonly string[] {
  return request.audio
    ? [
        '-map',
        '1:a:0',
        '-c:a',
        'aac',
        '-b:a',
        String(candidate.audioBitrateKbps) + 'k',
        '-ar',
        '48000',
        '-af',
        'atrim=duration=' + String(frameDurationSeconds(request)) + ',asetpts=PTS-STARTPTS',
      ]
    : ['-an'];
}
