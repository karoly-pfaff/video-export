import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';

export const PACKAGE_ROOT = fileURLToPath(new URL('../../', import.meta.url));

export function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

export function writeJson(file, value) {
  mkdirSync(resolve(file, '..'), { recursive: true });
  writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
}

export function digest(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

export function runPackageManager(argumentsList, directory = PACKAGE_ROOT) {
  const executable = process.env.npm_execpath;
  if (!executable) throw new Error('Run package tools through pnpm scripts.');
  return execFileSync(process.execPath, [executable, ...argumentsList], {
    cwd: directory,
    encoding: 'utf8',
    timeout: 60000,
    env: { ...process.env, npm_config_ignore_scripts: 'true' },
    maxBuffer: 4_000_000,
  });
}
