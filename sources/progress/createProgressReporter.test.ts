import { expect, it } from 'vitest';
import { createProgressReporter } from './createProgressReporter.ts';
import type { ProgressCallback, VideoProgress } from '../contracts/videoTypes.ts';
import { VideoExportError } from '../VideoExportError.ts';

it('reports accepted/encoded counters monotonically across split records', () => {
  const seen: VideoProgress[] = [],
    reporter = createProgressReporter(2, (progress) => {
      seen.push(progress);
    });
  reporter.reportProgress('preflight');
  reporter.acceptFrame();
  reporter.acceptOutput(Buffer.from('frame='));
  reporter.acceptOutput(Buffer.from('1\r\nfps=1\n'));
  expect(reporter.readEncodedFrames()).toBe(1);
  reporter.acceptFrame();
  reporter.acceptOutput(Buffer.from('frame=2\n'));
  reporter.reportProgress('verifying');
  reporter.reportProgress('publishing');
  expect(seen.at(-1)).toMatchObject({
    stage: 'publishing',
    acceptedFrames: 2,
    encodedFrames: 2,
    totalFrames: 2,
  });
  expect(Object.isFrozen(seen[0])).toBe(true);
  expect(() => {
    reporter.acceptOutput(Buffer.from('frame=0\n'));
  }).toThrow('verification-failed');
  createProgressReporter(1).reportProgress('preflight');
});
it('rejects impossible progress and bounds unterminated stdout', () => {
  const reporter = createProgressReporter(1);
  expect(() => {
    reporter.acceptOutput(Buffer.from('frame=1\n'));
  }).toThrow('verification-failed');
  reporter.acceptFrame();
  expect(() => {
    reporter.acceptOutput(Buffer.from('frame=2\n'));
  }).toThrow('verification-failed');
  expect(() => {
    reporter.acceptOutput(Buffer.from('frame=999999999999999999999999\n'));
  }).toThrow('verification-failed');
  expect(() => {
    reporter.acceptOutput(Buffer.alloc(65537, 65));
  }).toThrow('export-failed');
});
it('contains callback failures and rejects async callbacks without unhandled rejection', async () => {
  for (const value of [0, null, {}, { then: 1 }])
    createProgressReporter(1, () => value).reportProgress('preflight');
  const throwing = createProgressReporter(1, () => {
    throw Error('host');
  });
  expect(() => {
    throwing.reportProgress('preflight');
  }).toThrow('export-failed');
  const expected = new VideoExportError('invalid-frame'),
    preserved = createProgressReporter(1, () => {
      throw expected;
    });
  expect(() => {
    preserved.reportProgress('preflight');
  }).toThrow(expected);
  // Controlled JavaScript violation of the synchronous public callback contract.
  const invalid = (() => Promise.reject(Error('async'))) as unknown as ProgressCallback;
  const asynchronous = createProgressReporter(1, invalid);
  expect(() => {
    asynchronous.reportProgress('preflight');
  }).toThrow('invalid-request');
  await Promise.resolve();
  await Promise.resolve();
});
