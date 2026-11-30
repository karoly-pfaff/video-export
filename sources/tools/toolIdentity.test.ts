import { expect, it } from 'vitest';
import { readToolIdentity } from './toolIdentity.ts';

it('binds the complete observed version/configuration output without inventing missing fields', () => {
  const source = Buffer.from('ffmpeg version 9\nconfiguration: --enable-libx264\n');
  expect(readToolIdentity(source)).toMatchObject({
    version: 'ffmpeg version 9',
    configuration: 'configuration: --enable-libx264',
  });
  expect(readToolIdentity(source).sha256).toHaveLength(64);
  expect(Object.isFrozen(readToolIdentity(source))).toBe(true);
  expect(readToolIdentity(Buffer.from('ffprobe version 9')).configuration).toBe('');
  expect(() => readToolIdentity(Buffer.alloc(0))).toThrow('tool-unavailable');
  expect(() => readToolIdentity(Buffer.from('not ffmpeg'))).toThrow('tool-unavailable');
});
