import { createEncoderPreflightCache } from '../cache/createEncoderPreflightCache.ts';
import { expect, it } from 'vitest';
import { readEncodeRequest, readMediaTools } from './readEncodeRequest.ts';
import { createVideoRequest } from '../../tests/fixtures/createVideoRequest.test-support.ts';
import { resolve } from 'node:path';

it('owns metadata and a reduced cadence while leaving the producer and caller objects untouched', () => {
  const input = createVideoRequest({ frameRate: { numerator: 60, denominator: 2 } }),
    parsed = readEncodeRequest(input);
  expect(parsed.frameRate).toEqual({ numerator: 30, denominator: 1 });
  expect(Object.isFrozen(parsed)).toBe(true);
  expect(Object.isFrozen(parsed.tools)).toBe(true);
  expect(Object.isFrozen(input.tools)).toBe(false);
  expect(readMediaTools(input.tools)).toEqual(input.tools);
  expect(() => readMediaTools({ ffmpeg: 'ffmpeg', ffprobe: 'ffprobe' })).toThrow('invalid-request');
  const defaults = { ...input };
  delete defaults.encoding;
  delete defaults.background;
  delete defaults.threads;
  expect(readEncodeRequest(defaults)).toMatchObject({ threads: 2, background: [0, 0, 0] });
});
it('snapshots ordered files and audio, retains legacy settings and binds prototype producers', async () => {
  const files = [resolve('.local/one.png')],
    audio = { path: resolve('.local/one.wav') };
  const parsed = readEncodeRequest(
    createVideoRequest({
      input: { kind: 'png-sequence', files },
      audio,
      encoding: 'legacy-libx264-v1',
    }),
  );
  files[0] = resolve('.local/changed.png');
  expect(parsed.input).toEqual({ kind: 'png-sequence', files: [resolve('.local/one.png')] });
  expect(Object.isFrozen(parsed.input.kind === 'png-sequence' && parsed.input.files)).toBe(true);
  expect(parsed.audio).toEqual({ ...audio, offsetSeconds: 0 });
  expect(Object.isFrozen(audio)).toBe(false);
  const producer = {
    pixels: Buffer.alloc(16, 255),
    [Symbol.asyncIterator]() {
      return {
        next: () =>
          Promise.resolve({ done: false as const, value: { index: 0, bytes: this.pixels } }),
      };
    },
  };
  const bound = readEncodeRequest(
    createVideoRequest({ input: { kind: 'png-stream', frames: producer } }),
  );
  if (bound.input.kind === 'png-sequence') throw Error('Expected stream');
  expect((await bound.input.frames[Symbol.asyncIterator]().next()).value).toEqual({
    index: 0,
    bytes: producer.pixels,
  });
});
it.each([
  { width: 3 },
  { height: 3 },
  { width: 0 },
  { width: 16384, height: 16384 },
  { frameCount: 0 },
  { frameCount: Number.MAX_SAFE_INTEGER },
  { frameRate: { numerator: 1, denominator: 0 } },
  { outputPath: 'relative.mp4' },
  { outputPath: resolve('bad.webm') },
  { outputPath: resolve('bad') + String.fromCharCode(0) + '.mp4' },
  { onProgress: 1 },
  { input: { kind: 'rgba-stream', frames: null } },
  { input: { kind: 'rgba-stream', frames: { [Symbol.asyncIterator]: 1 } } },
  { input: { kind: 'png-sequence', files: [resolve('a.png'), resolve('b.png')] } },
  { background: [256, 0, 0] },
])('rejects invalid geometry, ownership or request fields %j', (overrides) => {
  expect(() => readEncodeRequest({ ...createVideoRequest(), ...overrides })).toThrow(
    'invalid-request',
  );
});

it('accepts only genuine opaque cache handles without copying their identity', () => {
  const cache = createEncoderPreflightCache({ environmentIdentity: 'validated-runtime' });
  expect(readEncodeRequest(createVideoRequest({ preflightCache: cache })).preflightCache).toBe(
    cache,
  );
  expect(() =>
    readEncodeRequest(createVideoRequest({ preflightCache: { clear: () => undefined } })),
  ).toThrow('invalid-request');
});

it('preserves the explicit RGBA alpha mode and rejects unsupported modes or PNG overrides', () => {
  const request = createVideoRequest(),
    input = { ...request.input, alphaMode: 'opaque' as const };
  const parsed = readEncodeRequest({ ...request, input });
  expect(parsed.input).toMatchObject({ kind: 'rgba-stream', alphaMode: 'opaque' });
  expect(Object.isFrozen(parsed.input)).toBe(true);
  expect(input.alphaMode).toBe('opaque');
});

it.each([
  { kind: 'rgba-stream', alphaMode: 'premultiplied' },
  { kind: 'rgba-stream', alphaMode: null },
  { kind: 'png-stream', alphaMode: 'opaque' },
])('rejects unsupported alpha contracts %j', (input) => {
  const request = createVideoRequest();
  expect(() => readEncodeRequest({ ...request, input: { ...request.input, ...input } })).toThrow(
    'invalid-request',
  );
});
