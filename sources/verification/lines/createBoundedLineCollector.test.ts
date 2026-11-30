import { expect, it } from 'vitest';
import { createBoundedLineCollector } from './createBoundedLineCollector.ts';

it.each([true, false])(
  'preserves arbitrary chunks, empty lines and final newline=%s',
  (newline) => {
    const rows: string[] = [],
      collector = createBoundedLineCollector((line) => {
        rows.push(line);
      });
    collector.acceptChunk(Buffer.from('one\r\n\ntw'));
    collector.acceptChunk(Buffer.from('o' + (newline ? '\n' : '')));
    collector.finish();
    expect(rows).toEqual(['one\r', '', 'two']);
  },
);

it.each(['x'.repeat(65537), 'x'.repeat(65537) + '\n'])(
  'rejects oversized pending and complete records',
  (text) => {
    const collector = createBoundedLineCollector(() => undefined);
    expect(() => {
      collector.acceptChunk(Buffer.from(text));
      collector.finish();
    }).toThrow('verification-failed');
  },
);
