import { expect, it } from 'vitest';
import {
  createEncoderPreflightCache,
  isEncoderPreflightCache,
  readPreflightCache,
} from './createEncoderPreflightCache.ts';

it('owns opaque validated handles and supports explicit invalidation', () => {
  const cache = createEncoderPreflightCache({ environmentIdentity: 'runtime-one' });
  expect(isEncoderPreflightCache(cache)).toBe(true);
  expect(Object.isFrozen(cache)).toBe(true);
  expect(isEncoderPreflightCache(null)).toBe(false);
  expect(isEncoderPreflightCache('cache')).toBe(false);
  expect(isEncoderPreflightCache({})).toBe(false);
  expect(readPreflightCache(undefined)).toBeUndefined();
  expect(() => readPreflightCache({ clear: () => undefined })).toThrow('invalid-request');
  const state = readPreflightCache(cache);
  expect(state?.settings.ttlMs).toBe(30000);
  cache.clear();
  expect(state?.generation).toBe(1);
});
it.each([
  { environmentIdentity: '' },
  { environmentIdentity: 'runtime', ttlMs: 60001 },
  { environmentIdentity: 'runtime', maximumEntries: 65 },
  { environmentIdentity: 'runtime', hardwareIdentity: ' ' },
])('rejects invalid cache policy %j', (options) => {
  expect(() => createEncoderPreflightCache(options)).toThrow('invalid-request');
});
