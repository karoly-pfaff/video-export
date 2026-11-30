import { afterEach, expect, it, vi } from 'vitest';
import { createEncoderPreflightCache, readPreflightCache } from './createEncoderPreflightCache.ts';
import { reusePreflightProbe } from './reusePreflightProbe.ts';

function context(
  options: Parameters<typeof createEncoderPreflightCache>[0] = { environmentIdentity: 'runtime' },
) {
  return { cache: createEncoderPreflightCache(options), key: 'profile-one', hardware: false };
}

const SIGNAL = new AbortController().signal;

afterEach(() => {
  vi.restoreAllMocks();
});
it('reuses only completed successful values and expires without extending a hit', async () => {
  let now = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  const input = context({ environmentIdentity: 'runtime', ttlMs: 10 }),
    probe = vi.fn(() => Promise.resolve(0.99));
  await expect(reusePreflightProbe(input, probe, SIGNAL)).resolves.toBe(0.99);
  now = 9;
  await reusePreflightProbe(input, probe, SIGNAL);
  expect(probe).toHaveBeenCalledOnce();
  now = 10;
  await reusePreflightProbe(input, probe, SIGNAL);
  expect(probe).toHaveBeenCalledTimes(2);
});
it('separates keys, bounds entries and explicitly clears previous results', async () => {
  const input = context({ environmentIdentity: 'runtime', maximumEntries: 2 }),
    probe = vi.fn(() => Promise.resolve(0.99));
  for (const key of ['first', 'second', 'third'])
    await reusePreflightProbe({ ...input, key }, probe, SIGNAL);
  expect(readPreflightCache(input.cache)?.entries.size).toBe(2);
  await reusePreflightProbe({ ...input, key: 'first' }, probe, SIGNAL);
  expect(probe).toHaveBeenCalledTimes(4);
  input.cache.clear();
  await reusePreflightProbe({ ...input, key: 'first' }, probe, SIGNAL);
  expect(probe).toHaveBeenCalledTimes(5);
  const single = context({ environmentIdentity: 'other', maximumEntries: 1 });
  await reusePreflightProbe(single, probe, SIGNAL);
  await reusePreflightProbe({ ...single, key: 'second' }, probe, SIGNAL);
  expect(readPreflightCache(single.cache)?.entries.size).toBe(1);
});
it('does not cache failures, long probes, invalidated in-flight work or cancellation', async () => {
  let now = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  const input = context({ environmentIdentity: 'runtime', ttlMs: 10 }),
    failed = vi.fn(() => Promise.reject(Error('probe failed')));
  await expect(reusePreflightProbe(input, failed, SIGNAL)).rejects.toThrow('probe failed');
  await expect(reusePreflightProbe(input, failed, SIGNAL)).rejects.toThrow();
  expect(failed).toHaveBeenCalledTimes(2);
  const slow = vi.fn(() => {
    now += 20;
    return Promise.resolve(0.99);
  });
  await reusePreflightProbe(input, slow, SIGNAL);
  expect(readPreflightCache(input.cache)?.entries.size).toBe(0);
  const cleared = () => {
    input.cache.clear();
    return Promise.resolve(0.99);
  };
  await reusePreflightProbe(input, cleared, SIGNAL);
  expect(readPreflightCache(input.cache)?.entries.size).toBe(0);
  const controller = new AbortController(),
    cancel = () => {
      controller.abort();
      return Promise.resolve(0.99);
    };
  await expect(reusePreflightProbe(input, cancel, controller.signal)).rejects.toThrow();
  await expect(reusePreflightProbe(input, slow, controller.signal)).rejects.toThrow();
  expect(readPreflightCache(input.cache)?.entries.size).toBe(0);
});
it('bypasses absent cache/identity and unidentified hardware, but permits explicitly identified hardware', async () => {
  const input = context(),
    probe = vi.fn(() => Promise.resolve(1));
  for (const request of [
    { ...input, cache: undefined },
    { ...input, key: undefined },
    { ...input, hardware: true },
  ]) {
    await reusePreflightProbe(request, probe, SIGNAL);
    await reusePreflightProbe(request, probe, SIGNAL);
  }
  expect(probe).toHaveBeenCalledTimes(6);
  const hardware = {
    ...context({ environmentIdentity: 'runtime', hardwareIdentity: 'driver-revision' }),
    hardware: true,
  };
  await reusePreflightProbe(hardware, probe, SIGNAL);
  await reusePreflightProbe(hardware, probe, SIGNAL);
  expect(probe).toHaveBeenCalledTimes(7);
});

it('does not share a pending probe or caller cancellation between concurrent requests', async () => {
  const input = context(),
    controller = new AbortController();
  let finish: (value: number) => void = (_value: number) => undefined;
  const pending = new Promise<number>((resolve) => {
    finish = resolve;
  });
  const first = reusePreflightProbe(input, () => pending, controller.signal),
    probe = vi.fn(() => Promise.resolve(0.99));
  await expect(reusePreflightProbe(input, probe, SIGNAL)).resolves.toBe(0.99);
  controller.abort();
  finish(0.98);
  await expect(first).rejects.toThrow();
  await expect(reusePreflightProbe(input, probe, SIGNAL)).resolves.toBe(0.99);
  expect(probe).toHaveBeenCalledOnce();
});
