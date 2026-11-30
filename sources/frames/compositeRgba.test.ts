import { expect, it } from 'vitest';
import { compositeRgba } from './compositeRgba.ts';

it('composites straight alpha over a declared color without changing opaque RGB', () => {
  const bytes = Buffer.from([100, 200, 0, 128, 10, 20, 30, 0, 90, 80, 70, 255]);
  expect([...compositeRgba(bytes, [20, 40, 60])]).toEqual([
    60, 120, 30, 255, 20, 40, 60, 255, 90, 80, 70, 255,
  ]);
});
