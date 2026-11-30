import type * as Filesystem from 'node:fs/promises';
import * as filesystem from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createOutputStaging } from './createOutputStaging.ts';
import { temporaryDirectory } from '../../tests/fixtures/temporaryDirectory.test-support.ts';

vi.mock('node:fs/promises', async (load) => {
  const actual = await load<typeof Filesystem>();
  return { ...actual, lstat: vi.fn(actual.lstat), statfs: vi.fn(actual.statfs) };
});

let fixture: Awaited<ReturnType<typeof temporaryDirectory>>;

beforeEach(async () => {
  fixture = await temporaryDirectory();
});
afterEach(async () => {
  await fixture.dispose();
});

it('publishes atomically and preserves caller-owned files including publication races', async () => {
  const output = join(fixture.directory, 'result.mp4'),
    staging = await createOutputStaging(output, 1);
  await filesystem.writeFile(staging.videoPath, 'verified movie');
  await filesystem.writeFile(staging.probePath, 'probe');
  await staging.publish();
  expect((await filesystem.readFile(output)).toString()).toBe('verified movie');
  expect(await staging.dispose()).toBe(true);
  await expect(createOutputStaging(output, 1)).rejects.toThrow('output-exists');
  const race = join(fixture.directory, 'race.mp4'),
    racing = await createOutputStaging(race, 1);
  await filesystem.writeFile(racing.videoPath, 'SDK');
  await filesystem.writeFile(race, 'caller');
  await expect(racing.publish()).rejects.toMatchObject({ code: 'EEXIST' });
  await racing.dispose();
  expect((await filesystem.readFile(race)).toString()).toBe('caller');
});
it('cleans only the two known files and reports incomplete cleanup without deleting a foreign child', async () => {
  const staging = await createOutputStaging(join(fixture.directory, 'owned.mp4'), 1),
    foreign = join(dirname(staging.videoPath), 'preserve.txt');
  await filesystem.writeFile(foreign, 'keep');
  expect(await staging.dispose()).toBe(false);
  expect((await filesystem.readFile(foreign)).toString()).toBe('keep');
});
it('rejects inaccessible destinations and insufficient space before allocating a staging directory', async () => {
  vi.mocked(filesystem.lstat).mockRejectedValueOnce(
    Object.assign(Error('permission'), { code: 'EACCES' }),
  );
  await expect(createOutputStaging(join(fixture.directory, 'denied.mp4'), 1)).rejects.toThrow(
    'permission',
  );
  const space = await filesystem.statfs(fixture.directory);
  vi.mocked(filesystem.statfs).mockResolvedValueOnce(Object.assign(space, { bavail: 0 }));
  await expect(createOutputStaging(join(fixture.directory, 'no-space.mp4'), 1)).rejects.toThrow(
    'insufficient-space',
  );
  expect(await filesystem.readdir(fixture.directory)).toEqual([]);
});
