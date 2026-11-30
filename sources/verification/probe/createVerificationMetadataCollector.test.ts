import { expect, it } from 'vitest';
import { createVerificationMetadataCollector } from './createVerificationMetadataCollector.ts';
import { createMetadataText } from '../../../tests/fixtures/verificationDecode.test-support.ts';

it.each([true, false])(
  'streams bounded metadata across CRLF chunks, final newline=%s',
  (newline) => {
    const collector = createVerificationMetadataCollector();
    const text =
      '\n' + createMetadataText().trimEnd().replaceAll('\n', '\r\n') + (newline ? '\n' : '');
    for (let index = 0; index < text.length; index += 7)
      collector.acceptChunk(Buffer.from(text.slice(index, index + 7)));
    expect(collector.finish()).toMatchObject({
      streams: [
        { codec_type: 'video', width: 2, height: 2 },
        { codec_type: 'audio', channels: 2 },
      ],
      format: { duration: '1' },
    });
  },
);

it.each([
  'x'.repeat(65537),
  'x'.repeat(65537) + '\n',
  'unknown|key=value\n',
  'stream|badfield\n',
  'stream|=missing\n',
  'stream|key=one=two\n',
  'frame|media_type=subtitle\n',
  'frame|media_type=video\n',
  createMetadataText() + 'stream|codec_type=audio\n',
])('rejects malformed, extra-stream or unexpected frame output', (text) => {
  const collector = createVerificationMetadataCollector();
  expect(() => {
    collector.acceptChunk(Buffer.from(text));
    collector.finish();
  }).toThrow('verification-failed');
});
