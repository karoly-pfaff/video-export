import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, writeFileSync, renameSync, mkdtempSync, rmSync, realpathSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { tmpdir } from 'node:os';
import { withConsumerWorkspace } from './consumer-workspace.mjs';

test('removes the owned consumer after successful synchronous and asynchronous operations', async () => {
  let saved;
  const result = await withConsumerWorkspace(async (root) => {
    saved = root;
    assert.ok(existsSync(join(root, '.video-export-consumer.json')));
    await Promise.resolve();
    writeFileSync(join(root, 'consumer-output'), 'owned');
    return 42;
  });
  assert.equal(result, 42);
  assert.equal(existsSync(saved), false);
});

test('cleans the owned consumer when setup or execution fails, retaining the original error', async () => {
  const failure = Error('failed installation');
  let saved;
  await assert.rejects(
    withConsumerWorkspace((root) => {
      saved = root;
      throw failure;
    }),
    (error) => error === failure,
  );
  assert.equal(existsSync(saved), false);
  await assert.rejects(
    withConsumerWorkspace(async (root) => {
      saved = root;
      await Promise.resolve();
      throw failure;
    }),
    (error) => error === failure,
  );
  assert.equal(existsSync(saved), false);
});

test('refuses to delete a replaced directory and preserves unrelated temporary data', async () => {
  const foreign = mkdtempSync(join(realpathSync(tmpdir()), 'consumer-foreign-test-'));
  const moved = join(foreign, 'original');
  let saved;
  try {
    writeFileSync(join(foreign, 'keep.txt'), 'caller-owned');
    await assert.rejects(
      withConsumerWorkspace((root) => {
        saved = root;
        renameSync(root, moved);
        renameSync(foreign, root);
      }),
      /identity changed/,
    );
    assert.ok(existsSync(join(saved, 'keep.txt')));
  } finally {
    if (saved && existsSync(saved)) {
      assert.equal(dirname(saved), realpathSync(tmpdir()));
      assert.ok(basename(saved).startsWith('video-export-consumer-'));
      renameSync(saved, foreign);
    }
    assert.equal(dirname(foreign), realpathSync(tmpdir()));
    assert.ok(basename(foreign).startsWith('consumer-foreign-test-'));
    rmSync(foreign, { recursive: true, force: true });
  }
});
