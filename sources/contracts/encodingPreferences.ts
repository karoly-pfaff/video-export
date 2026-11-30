import { z } from 'zod';

export const encodingPreferencesSchema = z.strictObject({
  version: z.literal('h264-aac-v1'),
  quality: z.enum(['compact', 'high', 'maximum']),
  speed: z.enum(['balanced', 'thorough']),
  mode: z.enum(['automatic', 'software', 'intel-qsv']),
});

export type EncodingPreferences = Readonly<z.infer<typeof encodingPreferencesSchema>>;

export function createEncodingPreferences(
  preferences: Partial<EncodingPreferences> = {},
): EncodingPreferences {
  return encodingPreferencesSchema.parse({
    version: 'h264-aac-v1',
    quality: 'high',
    speed: 'balanced',
    mode: 'automatic',
    ...preferences,
  });
}
