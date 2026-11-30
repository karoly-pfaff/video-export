import type * as RequestModule from '../validation/readEncodeRequest.ts';
import type * as Filesystem from 'node:fs/promises';
import * as filesystem from 'node:fs/promises';
import type { FileHandle } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { openFrameIterator } from './openFrameIterator.ts';
import { readEncodeRequest } from '../validation/readEncodeRequest.ts';
import { createVideoRequest } from '../../tests/fixtures/createVideoRequest.test-support.ts';
import { temporaryDirectory } from '../../tests/fixtures/temporaryDirectory.test-support.ts';

vi.mock('../validation/readEncodeRequest.ts', async (load) => ({
  ...(await load<typeof RequestModule>()),
  MAXIMUM_PNG_BYTES: 16,
}));
vi.mock('node:fs/promises', async (load) => {
  const actual = await load<typeof Filesystem>();
  return { ...actual, open: vi.fn(actual.open) };
});

let fixture: Awaited<ReturnType<typeof temporaryDirectory>>;

beforeEach(async () => {
  fixture = await temporaryDirectory();
});
afterEach(async () => {
  await fixture.dispose();
});

function iterator(files: string[]) {
  return openFrameIterator(
    readEncodeRequest(
      createVideoRequest({ frameCount: files.length, input: { kind: 'png-sequence', files } }),
    ),
    new AbortController().signal,
  );
}

it('reads exact ordered file bytes and leaves every original file untouched', async () => {
  const first = join(fixture.directory, 'first.png'),
    second = join(fixture.directory, 'second.png');
  await filesystem.writeFile(first, 'first');
  await filesystem.writeFile(second, 'second');
  const source = iterator([second, first]);
  expect(await source.next()).toMatchObject({ value: { index: 0, bytes: Buffer.from('second') } });
  expect(await source.next()).toMatchObject({ value: { index: 1, bytes: Buffer.from('first') } });
  expect(await source.next()).toMatchObject({ done: true });
  expect((await filesystem.readFile(first)).toString()).toBe('first');
});
it('rejects directories and oversize files without reading them', async () => {
  await expect(iterator([fixture.directory]).next()).rejects.toThrow('invalid-frame');
  const file = join(fixture.directory, 'large.png');
  await filesystem.writeFile(file, Buffer.alloc(17));
  await expect(iterator([file]).next()).rejects.toThrow('invalid-frame');
});
it.each([[Buffer.alloc(12), Buffer.alloc(12)], ['unexpected text']].map((chunks) => ({ chunks })))(
  'bounds a growing/incorrect file stream and always closes its owned file',
  async ({ chunks }) => {
    const close = vi.fn(() => Promise.resolve()),
      stat = () => Promise.resolve({ isFile: () => true, size: 1 });
    // Controlled FileHandle port: only stat/createReadStream/close are read by this owner.
    const file = {
      stat,
      createReadStream: () => Readable.from(chunks),
      close,
    } as unknown as FileHandle;
    vi.mocked(filesystem.open).mockResolvedValueOnce(file);
    await expect(iterator([join(fixture.directory, 'growing.png')]).next()).rejects.toThrow(
      'invalid-frame',
    );
    expect(close).toHaveBeenCalledOnce();
  },
);
