import { z } from 'zod';
import { VideoExportError } from '../VideoExportError.ts';

export interface EncoderPreflightCache {
  readonly clear: () => void;
}

export interface EncoderPreflightCacheOptions {
  readonly environmentIdentity: string;
  readonly hardwareIdentity?: string;
  readonly ttlMs?: number;
  readonly maximumEntries?: number;
}

const OPTIONS = z.strictObject({
  environmentIdentity: z.string().trim().min(1).max(200),
  hardwareIdentity: z.string().trim().min(1).max(200).optional(),
  ttlMs: z.number().int().min(1).max(60000).default(30000),
  maximumEntries: z.number().int().min(1).max(64).default(32),
});

interface CacheEntry {
  readonly value: number;
  readonly expiresAt: number;
}

interface CacheState {
  readonly settings: z.infer<typeof OPTIONS>;
  readonly entries: Map<string, CacheEntry>;
  generation: number;
}

const STATES = new WeakMap<object, CacheState>();

export function createEncoderPreflightCache(
  options: EncoderPreflightCacheOptions,
): EncoderPreflightCache {
  const parsed = OPTIONS.safeParse(options);
  if (!parsed.success) throw new VideoExportError('invalid-request', { cause: parsed.error });
  const state: CacheState = {
    settings: Object.freeze(parsed.data),
    entries: new Map(),
    generation: 0,
  };
  const cache = Object.freeze({
    clear: () => {
      state.generation++;
      state.entries.clear();
    },
  });
  STATES.set(cache, state);
  return cache;
}

export function isEncoderPreflightCache(value: unknown): value is EncoderPreflightCache {
  return typeof value === 'object' && value !== null && STATES.has(value);
}

export function readPreflightCache(
  cache: EncoderPreflightCache | undefined,
): CacheState | undefined {
  if (cache === undefined) return undefined;
  const state = STATES.get(cache);
  if (!state) throw new VideoExportError('invalid-request');
  return state;
}
