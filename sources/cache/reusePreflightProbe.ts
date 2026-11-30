import { readPreflightCache } from './createEncoderPreflightCache.ts';
import type { EncoderPreflightCache } from './createEncoderPreflightCache.ts';

export interface PreflightReuse {
  readonly cache: EncoderPreflightCache | undefined;
  readonly key: string | undefined;
  readonly hardware: boolean;
}

type CacheState = NonNullable<ReturnType<typeof readPreflightCache>>;

interface CacheToken {
  readonly state: CacheState;
  readonly key: string;
  readonly generation: number;
  readonly expiresAt: number;
}

export async function reusePreflightProbe(
  input: PreflightReuse,
  probe: () => Promise<number>,
  signal: AbortSignal,
): Promise<number> {
  signal.throwIfAborted();
  const token = createCacheToken(input);
  const cached = readCachedValue(token);
  if (cached !== undefined) return cached;
  return runAndCache(token, probe, signal);
}

function createCacheToken(input: PreflightReuse): CacheToken | undefined {
  const state = readPreflightCache(input.cache);
  if (!state || !input.key) return undefined;
  if (input.hardware && !state.settings.hardwareIdentity) return undefined;
  const key = JSON.stringify([
    'preflight-cache-v1',
    state.settings.environmentIdentity,
    state.settings.hardwareIdentity,
    input.key,
  ]);
  return {
    state,
    key,
    generation: state.generation,
    expiresAt: performance.now() + state.settings.ttlMs,
  };
}

function readCachedValue(token: CacheToken | undefined): number | undefined {
  if (!token) return undefined;
  const entry = token.state.entries.get(token.key);
  if (!entry) return undefined;
  if (performance.now() < entry.expiresAt) return entry.value;
  token.state.entries.delete(token.key);
  return undefined;
}

async function runAndCache(
  token: CacheToken | undefined,
  probe: () => Promise<number>,
  signal: AbortSignal,
): Promise<number> {
  const value = await probe();
  signal.throwIfAborted();
  if (token) storeCachedValue(token, value);
  return value;
}

function storeCachedValue(token: CacheToken, value: number): void {
  if (token.state.generation !== token.generation || performance.now() >= token.expiresAt) return;
  const entries = token.state.entries;
  if (entries.size >= token.state.settings.maximumEntries) evictOldestEntry(entries);
  entries.set(token.key, { value, expiresAt: token.expiresAt });
}

function evictOldestEntry(entries: CacheState['entries']): void {
  const retained = [...entries].slice(1);
  entries.clear();
  for (const [key, entry] of retained) entries.set(key, entry);
}
