import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { readToolCacheIdentity } from './readToolCacheIdentity.ts';
import { temporaryDirectory } from '../../tests/fixtures/temporaryDirectory.test-support.ts';
import { createCapabilities } from '../../tests/fixtures/createEncodingContext.test-support.ts';

let fixture: Awaited<ReturnType<typeof temporaryDirectory>>;

beforeEach(async () => {
  fixture = await temporaryDirectory();
});
afterEach(async () => {
  await fixture.dispose();
  vi.restoreAllMocks();
});
it('binds both canonical executable identities and observed versions, bypassing missing/non-file tools', async () => {
  const tools = {
      ffmpeg: join(fixture.directory, 'ffmpeg'),
      ffprobe: join(fixture.directory, 'ffprobe'),
    },
    versions = createCapabilities();
  await writeFile(tools.ffmpeg, 'first');
  await writeFile(tools.ffprobe, 'probe');
  const first = await readToolCacheIdentity(tools, versions);
  expect(first).toHaveLength(64);
  expect(await readToolCacheIdentity(tools, versions)).toBe(first);
  await writeFile(tools.ffmpeg, 'replacement');
  expect(await readToolCacheIdentity(tools, versions)).not.toBe(first);
  expect(
    await readToolCacheIdentity(tools, {
      ...versions,
      ffprobe: { ...versions.ffprobe, sha256: 'new-version' },
    }),
  ).not.toBe(await readToolCacheIdentity(tools, versions));
  expect(
    await readToolCacheIdentity({ ...tools, ffmpeg: join(fixture.directory, 'missing') }, versions),
  ).toBeUndefined();
  expect(
    await readToolCacheIdentity(
      { ...tools, ffprobe: join(fixture.directory, 'missing') },
      versions,
    ),
  ).toBeUndefined();
  const directory = join(fixture.directory, 'directory');
  await mkdir(directory);
  expect(await readToolCacheIdentity({ ...tools, ffmpeg: directory }, versions)).toBeUndefined();
});
