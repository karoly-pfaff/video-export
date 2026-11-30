import { createEncoderPreflightCache } from '../../cache/createEncoderPreflightCache.ts';
import { readToolCacheIdentity } from '../../cache/readToolCacheIdentity.ts';
import { beforeEach, expect, it, vi } from 'vitest';
import { selectEncoder } from './selectEncoder.ts';
import { preflightEncoder } from './preflightEncoder.ts';
import { createEncodingPreferences } from '../../contracts/encodingPreferences.ts';
import {
  createSelectionContext,
  createCapabilities,
} from '../../../tests/fixtures/createEncodingContext.test-support.ts';

vi.mock('../../cache/readToolCacheIdentity.ts', () => ({ readToolCacheIdentity: vi.fn() }));

vi.mock('./preflightEncoder.ts', () => ({ preflightEncoder: vi.fn() }));
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(readToolCacheIdentity).mockResolvedValue('tools-one');
  vi.mocked(preflightEncoder).mockResolvedValue(0.999);
});
it('qualifies software and preserves the explicit legacy recipe', async () => {
  const context = createSelectionContext();
  const signal = new AbortController().signal;
  expect((await selectEncoder(context, signal)).candidate.encoder).toBe('libx264');
  expect(
    (
      await selectEncoder(
        { ...context, request: { ...context.request, encoding: 'legacy-libx264-v1' } },
        signal,
      )
    ).candidate.preset,
  ).toBe('fast');
});
it('qualifies automatic hardware, falling back only before producer consumption', async () => {
  const base = createSelectionContext();
  const context = { ...base, request: { ...base.request, encoding: createEncodingPreferences() } };
  expect((await selectEncoder(context, new AbortController().signal)).candidate.encoder).toBe(
    'h264_qsv',
  );
  vi.mocked(preflightEncoder).mockRejectedValueOnce(Error('hardware probe'));
  const fallback = await selectEncoder(context, new AbortController().signal);
  expect(fallback.automaticSoftwareFallback).toBe(true);
  expect(fallback.candidate.encoder).toBe('libx264');
  expect(
    (
      await selectEncoder(
        { ...context, capabilities: createCapabilities(false) },
        new AbortController().signal,
      )
    ).candidate.encoder,
  ).toBe('libx264');
});
it('rejects unavailable encoders and unsuccessful qualification with the public code', async () => {
  const base = createSelectionContext();
  const signal = new AbortController().signal;
  const explicit = {
    ...base,
    request: { ...base.request, encoding: createEncodingPreferences({ mode: 'intel-qsv' }) },
  };
  await expect(
    selectEncoder({ ...explicit, capabilities: createCapabilities(false) }, signal),
  ).rejects.toThrow('encoder-unavailable');
  vi.mocked(preflightEncoder).mockRejectedValue(Error('probe failed'));
  await expect(selectEncoder(explicit, signal)).rejects.toThrow('encoder-unavailable');
  await expect(
    selectEncoder(
      { ...explicit, request: { ...base.request, encoding: createEncodingPreferences() } },
      signal,
    ),
  ).rejects.toThrow('encoder-unavailable');
  await expect(
    selectEncoder(
      {
        ...base,
        capabilities: {
          ...base.capabilities,
          software: { available: false, reason: 'probe-failed' },
        },
      },
      signal,
    ),
  ).rejects.toThrow('encoder-unavailable');
});
it('preserves caller cancellation during preflight', async () => {
  const controller = new AbortController();
  vi.mocked(preflightEncoder).mockImplementation(() => {
    controller.abort(Error('stop'));
    return Promise.reject(Error('probe'));
  });
  await expect(selectEncoder(createSelectionContext(), controller.signal)).rejects.toThrow('stop');
});

it('binds exact geometry, timebase, settings, threads and tools without binding an output path', async () => {
  const base = createSelectionContext(),
    cache = createEncoderPreflightCache({ environmentIdentity: 'runtime' }),
    signal = new AbortController().signal;
  const context = { ...base, request: { ...base.request, preflightCache: cache } };
  await selectEncoder(context, signal);
  await selectEncoder({ ...context, probePath: 'another.mp4' }, signal);
  expect(vi.mocked(preflightEncoder)).toHaveBeenCalledOnce();
  for (const override of [
    { width: 4 },
    { height: 4 },
    { frameRate: { numerator: 24000, denominator: 1001 } },
    { threads: 2 },
    { encoding: createEncodingPreferences({ mode: 'software', quality: 'compact' }) },
    { encoding: createEncodingPreferences({ mode: 'software', speed: 'thorough' }) },
  ])
    await selectEncoder({ ...context, request: { ...context.request, ...override } }, signal);
  expect(vi.mocked(preflightEncoder)).toHaveBeenCalledTimes(7);
  vi.mocked(readToolCacheIdentity).mockResolvedValue('tools-two');
  await selectEncoder(context, signal);
  expect(vi.mocked(preflightEncoder)).toHaveBeenCalledTimes(8);
  vi.mocked(readToolCacheIdentity).mockResolvedValue(undefined);
  await selectEncoder(context, signal);
  expect(vi.mocked(preflightEncoder)).toHaveBeenCalledTimes(9);
});
it('caches identified hardware success but retries failed qualification before fallback', async () => {
  const base = createSelectionContext(),
    cache = createEncoderPreflightCache({
      environmentIdentity: 'runtime',
      hardwareIdentity: 'driver-one',
    }),
    signal = new AbortController().signal;
  const context = {
    ...base,
    request: { ...base.request, preflightCache: cache, encoding: createEncodingPreferences() },
  };
  vi.mocked(preflightEncoder).mockRejectedValueOnce(Error('hardware failed'));
  expect((await selectEncoder(context, signal)).automaticSoftwareFallback).toBe(true);
  expect((await selectEncoder(context, signal)).candidate.encoder).toBe('h264_qsv');
  await selectEncoder(context, signal);
  expect(vi.mocked(preflightEncoder)).toHaveBeenCalledTimes(3);
});
