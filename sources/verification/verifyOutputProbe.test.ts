import { expect, it } from 'vitest';
import { resolve } from 'node:path';
import { verifyOutputProbe } from './verifyOutputProbe.ts';
import { readEncodeRequest } from '../validation/readEncodeRequest.ts';
import { createVideoRequest } from '../../tests/fixtures/createVideoRequest.test-support.ts';
import {
  createProbe,
  createVideoStream,
  createAudioStream,
} from '../../tests/fixtures/createProbe.test-support.ts';

it('verifies exact reduced frame cadence, starts and container timing with optional AAC', () => {
  const request = readEncodeRequest(
      createVideoRequest({ frameRate: { numerator: 24000, denominator: 1001 }, frameCount: 6 }),
    ),
    probe = createProbe(request);
  expect(verifyOutputProbe(probe, request)).toMatchObject({
    frameCount: 6,
    audioDurationSeconds: null,
    sampleRate: null,
    channels: null,
  });
  const video = createVideoStream(request);
  video.r_frame_rate = '48000/2002';
  expect(verifyOutputProbe({ ...probe, streams: [video] }, request).frameCount).toBe(6);
  const audio = readEncodeRequest(createVideoRequest({ audio: { path: resolve('audio.wav') } }));
  expect(verifyOutputProbe(createProbe(audio), audio)).toMatchObject({
    sampleRate: 48000,
    channels: 2,
  });
});
it.each([
  { width: 4 },
  { height: 4 },
  { nb_read_frames: '2' },
  { duration: '5' },
  { start_time: '1' },
  { r_frame_rate: 'bad' },
  { avg_frame_rate: '0/0' },
  { r_frame_rate: '60/1' },
  { codec_name: 'hevc' },
  { pix_fmt: 'rgba' },
  { duration: 'NaN' },
])('rejects incorrect video/timing metadata %j', (change) => {
  const request = readEncodeRequest(createVideoRequest());
  expect(() =>
    verifyOutputProbe(
      { ...createProbe(request), streams: [{ ...createVideoStream(request), ...change }] },
      request,
    ),
  ).toThrow('verification-failed');
});
it('requires exactly the declared streams and checks audio timing as well as video', () => {
  const silent = readEncodeRequest(createVideoRequest()),
    audio = readEncodeRequest(createVideoRequest({ audio: { path: resolve('audio.wav') } }));
  const video = createVideoStream(silent),
    sound = createAudioStream(audio);
  for (const streams of [[sound], [video, sound], [video, video], []])
    expect(() => verifyOutputProbe({ streams, format: { duration: '0.033333' } }, silent)).toThrow(
      'verification-failed',
    );
  expect(() => verifyOutputProbe(createProbe(silent), audio)).toThrow('verification-failed');
  expect(() =>
    verifyOutputProbe({ ...createProbe(silent), format: { duration: '10' } }, silent),
  ).toThrow('verification-failed');
  for (const change of [{ duration: '5' }, { start_time: '0.5' }, { sample_rate: '44100' }])
    expect(() =>
      verifyOutputProbe(
        { ...createProbe(audio), streams: [video, { ...sound, ...change }] },
        audio,
      ),
    ).toThrow('verification-failed');
});
