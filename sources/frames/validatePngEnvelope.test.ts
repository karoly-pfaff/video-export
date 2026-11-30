import { expect, it } from 'vitest';
import { PNG } from 'pngjs';
import { validatePngEnvelope } from './validatePngEnvelope.ts';

function chunk(kind: string, length = 0): Buffer {
  const bytes = Buffer.alloc(12 + length);
  bytes.writeUInt32BE(length);
  bytes.write(kind, 4, 'ascii');
  return bytes;
}

const PNG_BYTES = PNG.sync.write(
  Object.assign(new PNG({ width: 2, height: 2 }), { ['data']: Buffer.alloc(16, 255) }),
);

const SIGNATURE = PNG_BYTES.subarray(0, 8),
  HEADER = PNG_BYTES.subarray(8, 33);

it('accepts one complete PNG envelope and rejects incomplete, animated or trailing content', () => {
  validatePngEnvelope(PNG_BYTES);
  const invalid = [
    Buffer.alloc(0),
    Buffer.concat([SIGNATURE, chunk('IDAT'), chunk('IEND')]),
    Buffer.concat([SIGNATURE, chunk('IHDR'), chunk('IEND')]),
    Buffer.concat([SIGNATURE, HEADER, HEADER, chunk('IEND')]),
    Buffer.concat([SIGNATURE, HEADER, chunk('IEND', 1)]),
    Buffer.concat([PNG_BYTES, Buffer.from([0])]),
    Buffer.concat([SIGNATURE, HEADER]),
    ...['acTL', 'fcTL', 'fdAT'].map((kind) =>
      Buffer.concat([SIGNATURE, HEADER, chunk(kind), chunk('IEND')]),
    ),
  ];
  for (const bytes of invalid)
    expect(() => {
      validatePngEnvelope(bytes);
    }).toThrow('invalid-frame');
  const overflow = Buffer.from(PNG_BYTES);
  overflow.writeUInt32BE(0xffffffff, 8);
  expect(() => {
    validatePngEnvelope(overflow);
  }).toThrow('invalid-frame');
});
