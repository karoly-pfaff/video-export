import { expect, it, vi } from 'vitest';
import { PNG } from 'pngjs';
import { prepareFrame } from './prepareFrame.ts';
import * as compositing from './compositeRgba.ts';
import { readEncodeRequest } from '../validation/readEncodeRequest.ts';
import {
  createVideoRequest,
  createByteSource,
} from '../../tests/fixtures/createVideoRequest.test-support.ts';

it('owns RGBA bytes before consumption and validates PNG CRC/geometry before decoding', () => {
  const bytes = Buffer.alloc(16, 128),
    request = readEncodeRequest(createVideoRequest({ background: [20, 40, 60] }));
  const result = prepareFrame({ index: 0, bytes }, request, 0);
  expect(result).not.toBe(bytes);
  expect(bytes[3]).toBe(128);
  expect(result[3]).toBe(255);
  const png = PNG.sync.write(Object.assign(new PNG({ width: 2, height: 2 }), { ['data']: bytes })),
    pngRequest = readEncodeRequest(
      createVideoRequest({
        input: { kind: 'png-stream', frames: createByteSource([]) },
        background: [20, 40, 60],
      }),
    );
  expect(prepareFrame({ index: 0, bytes: png }, pngRequest, 0)).toEqual(result);
  const corrupt = Buffer.from(png);
  corrupt[corrupt.length - 1] = 0;
  expect(() => prepareFrame({ index: 0, bytes: corrupt }, pngRequest, 0)).toThrow('invalid-frame');
  expect(() =>
    prepareFrame(
      {
        index: 0,
        bytes: PNG.sync.write(
          Object.assign(new PNG({ width: 4, height: 2 }), { ['data']: Buffer.alloc(32) }),
        ),
      },
      pngRequest,
      0,
    ),
  ).toThrow('invalid-frame');
  expect(() => prepareFrame({ index: 0, bytes: Buffer.alloc(5) }, pngRequest, 0)).toThrow(
    'invalid-frame',
  );
  const decoded = PNG.sync.read(png);
  vi.spyOn(PNG.sync, 'read').mockReturnValueOnce(
    Object.assign(decoded, { ['data']: Buffer.alloc(0) }),
  );
  expect(() => prepareFrame({ index: 0, bytes: png }, pngRequest, 0)).toThrow('invalid-frame');
});
it.each([
  null,
  {},
  { index: 1, bytes: Buffer.alloc(16) },
  { index: 0, bytes: new Uint8Array(15) },
  { index: 0, bytes: 'png' },
  { index: 0, bytes: Buffer.alloc(16), extra: true },
])('rejects malformed packet %j', (packet) => {
  expect(() => prepareFrame(packet, readEncodeRequest(createVideoRequest()), 0)).toThrow(
    'invalid-frame',
  );
});

it('preserves opaque RGB without reading alpha or compositing and still owns the packet bytes', () => {
  const composite = vi.spyOn(compositing, 'compositeRgba'),
    frames = createByteSource([]),
    bytes = Buffer.from([12, 34, 56, 0, 78, 90, 123, 128, 144, 166, 188, 255, 210, 220, 230, 1]);
  const request = readEncodeRequest(
    createVideoRequest({
      input: { kind: 'rgba-stream', frames, alphaMode: 'opaque' },
      background: [255, 0, 255],
    }),
  );
  const result = prepareFrame({ index: 0, bytes }, request, 0);
  expect(composite).not.toHaveBeenCalled();
  expect(result).toEqual(bytes);
  expect(result).not.toBe(bytes);
  bytes.fill(0);
  expect([...result.subarray(0, 4)]).toEqual([12, 34, 56, 0]);
  expect(() => prepareFrame({ index: 0, bytes: bytes.subarray(1) }, request, 0)).toThrow(
    'invalid-frame',
  );
});

it('keeps explicit straight-alpha compositing equivalent to the existing default', () => {
  const bytes = Buffer.alloc(16, 128),
    request = createVideoRequest({ background: [20, 40, 60] });
  const straight = readEncodeRequest({
    ...request,
    input: { ...request.input, alphaMode: 'straight' },
  });
  expect(prepareFrame({ index: 0, bytes }, straight, 0)).toEqual(
    prepareFrame({ index: 0, bytes }, readEncodeRequest(request), 0),
  );
});
