import { expect, it } from 'vitest';
import { verifyDecodedTiming } from './verifyDecodedTiming.ts';
import { createVerificationMetadataCollector } from './createVerificationMetadataCollector.ts';
import { readVerificationRequest } from '../../validation/readVerificationRequest.ts';
import { createVerificationRequest } from '../../../tests/fixtures/createVerificationRequest.test-support.ts';
import { createMetadataText } from '../../../tests/fixtures/verificationDecode.test-support.ts';

it('uses the actual decoded frame count, retaining every stream/timing guard', () => {
  const collector = createVerificationMetadataCollector();
  collector.acceptChunk(Buffer.from(createMetadataText()));
  const metadata = collector.finish(),
    request = readVerificationRequest(createVerificationRequest());
  expect(verifyDecodedTiming(metadata, request, 30)).toMatchObject({ frameCount: 30 });
  expect(() => verifyDecodedTiming(metadata, request, 29)).toThrow('verification-failed');
  expect(() => verifyDecodedTiming(metadata, request, 31)).toThrow('verification-failed');
  expect(() =>
    verifyDecodedTiming(
      metadata,
      { ...request, audio: { ...request.audio, durationSeconds: 0.9 } },
      30,
    ),
  ).toThrow('verification-failed');
});

it.each([
  '',
  createMetadataText().replace('codec_name=h264', 'codec_name=hevc'),
  createMetadataText().replace('r_frame_rate=30/1', 'r_frame_rate=60/1'),
  createMetadataText().replace('width=2', 'width=4'),
  createMetadataText().replace('format|duration=1', 'format|duration=2'),
  createMetadataText()
    .split('\n')
    .filter((line) => !line.includes('codec_type=audio'))
    .join('\n'),
])('rejects missing streams and invalid codec, dimensions, rate or duration', (text) => {
  const collector = createVerificationMetadataCollector();
  collector.acceptChunk(Buffer.from(text));
  expect(() =>
    verifyDecodedTiming(
      collector.finish(),
      readVerificationRequest(createVerificationRequest()),
      30,
    ),
  ).toThrow('verification-failed');
});
