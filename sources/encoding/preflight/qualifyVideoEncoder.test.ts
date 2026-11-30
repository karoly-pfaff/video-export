import { beforeEach, expect, it, vi } from 'vitest';
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { qualifyVideoEncoder } from './qualifyVideoEncoder.ts';
import { inspectEncoders } from '../../tools/inspectEncoders.ts';
import { selectEncoder } from './selectEncoder.ts';
import {
  createCapabilities,
  createSelection,
} from '../../../tests/fixtures/createEncodingContext.test-support.ts';
import { createEncoderPreflightCache } from '../../cache/createEncoderPreflightCache.ts';

vi.mock('../../tools/inspectEncoders.ts', () => ({ inspectEncoders: vi.fn() }));
vi.mock('./selectEncoder.ts', () => ({ selectEncoder: vi.fn() }));
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(inspectEncoders).mockResolvedValue(createCapabilities());
  vi.mocked(selectEncoder).mockResolvedValue(createSelection());
});

function request() {
  return {
    tools: { ffmpeg: resolve('.local/ffmpeg.exe'), ffprobe: resolve('.local/ffprobe.exe') },
    width: 64,
    height: 48,
    frameRate: { numerator: 60, denominator: 2 },
  };
}

it('normalizes and owns a profile probe without a producer/output, forwarding the exact cache', async () => {
  const preflightCache = createEncoderPreflightCache({ environmentIdentity: 'runtime' });
  const signal = new AbortController().signal;
  const result = await qualifyVideoEncoder({ ...request(), preflightCache }, signal);
  expect(result).toEqual(createSelection());
  expect(inspectEncoders).toHaveBeenCalledWith(request().tools, signal, preflightCache);
  const context = vi.mocked(selectEncoder).mock.calls[0]?.[0];
  if (!context) throw new Error('Missing SDK probe context');
  expect(context.request.frameRate).toEqual({ numerator: 30, denominator: 1 });
  expect(context.request.preflightCache).toBe(preflightCache);
  await expect(stat(dirname(context.probePath))).rejects.toMatchObject({ code: 'ENOENT' });
});
it('removes the owned probe directory on selection failure without a producer retry', async () => {
  vi.mocked(selectEncoder).mockRejectedValueOnce(new Error('probe failed'));
  await expect(qualifyVideoEncoder(request(), new AbortController().signal)).rejects.toThrow(
    'export-failed',
  );
  const context = vi.mocked(selectEncoder).mock.calls[0]?.[0];
  if (!context) throw new Error('Missing failed probe context');
  await expect(stat(dirname(context.probePath))).rejects.toMatchObject({ code: 'ENOENT' });
  expect(selectEncoder).toHaveBeenCalledOnce();
});
it('rejects cancellation and invalid requests before allocating a profile workspace', async () => {
  await expect(qualifyVideoEncoder(request(), AbortSignal.abort())).rejects.toThrow('cancelled');
  await expect(
    qualifyVideoEncoder({ ...request(), width: 3 }, new AbortController().signal),
  ).rejects.toThrow('invalid-request');
  expect(inspectEncoders).not.toHaveBeenCalled();
});
