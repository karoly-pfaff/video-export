import { expect, it } from 'vitest';
import { createDecodedTimestampCollector } from './createDecodedTimestampCollector.ts';
import {
  createDecodedDiagnostics,
  diagnosticLine,
} from '../../../tests/fixtures/verificationDecode.test-support.ts';

it.each([true, false])(
  'uses integer PTS rather than rounded pts_time, arbitrary chunks, newline=%s',
  (newline) => {
    const collector = createDecodedTimestampCollector(30, 30);
    const text = 'unrelated log\n' + createDecodedDiagnostics().trimEnd() + (newline ? '\r\n' : '');
    for (let index = 0; index < text.length; index += 7)
      collector.acceptChunk(Buffer.from(text.slice(index, index + 7)));
    expect(collector.finish()).toBeCloseTo(1 / 3000000, 12);
  },
);

it('preserves fractional rational cadence and ignores side-data/other filter diagnostics', () => {
  const collector = createDecodedTimestampCollector(3, 30000 / 1001);
  collector.acceptChunk(
    Buffer.from(
      createDecodedDiagnostics(3, '1/30000', 1001) +
        diagnosticLine('color_range:unknown') +
        diagnosticLine('config out time_base: 0/0, frame_rate: 0/0') +
        '[showinfo@other @ 123] n: 99 pts: 123 \n',
    ),
  );
  expect(collector.finish()).toBeLessThan(0.000001);
});

it.each([
  '',
  'x'.repeat(65537),
  'x'.repeat(65537) + '\n',
  diagnosticLine('config in time_base: unknown,'),
  diagnosticLine('config in time_base: 0/1,'),
  diagnosticLine('config in time_base: 1/0,'),
  diagnosticLine('config in time_base: 9007199254740992/1,'),
  diagnosticLine('config in time_base: 1/9007199254740992,'),
  createDecodedDiagnostics(1) + diagnosticLine('config in time_base: 1/15360,'),
  diagnosticLine('n: 0 pts: 0 '),
  createDecodedDiagnostics(0) + diagnosticLine('n: 0 pts: NOPTS '),
  createDecodedDiagnostics(0) + diagnosticLine('n: 0 pts: 9007199254740992 '),
  createDecodedDiagnostics(0) + diagnosticLine('n: 1 pts: 512 '),
  createDecodedDiagnostics(1) + diagnosticLine('n: 0 pts: 0 '),
  createDecodedDiagnostics(2),
  createDecodedDiagnostics(4),
  createDecodedDiagnostics(3).replace('pts: 512 ', 'pts: 0 '),
  createDecodedDiagnostics(3).replace('pts: 0 ', 'pts: -1 '),
])('fails closed on missing, malformed, reordered, extra or shifted timestamp records', (text) => {
  const collector = createDecodedTimestampCollector(3, 30);
  expect(() => {
    collector.acceptChunk(Buffer.from(text));
    collector.finish();
  }).toThrow('verification-failed');
});
