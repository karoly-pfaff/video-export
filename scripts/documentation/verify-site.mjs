import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { resolve, dirname, relative, sep } from 'node:path';

export function verifySite(root) {
  const output = resolve(root, 'docs/site/build'),
    identity = JSON.parse(readFileSync(resolve(root, 'docs/site/site.json'), 'utf8'));
  const files = readdirSync(output, { recursive: true })
    .map((file) => resolve(output, file))
    .filter((file) => statSync(file).isFile());
  for (const file of files.filter((file) => file.endsWith('.html')))
    verifyDocument(file, { output, version: identity.version });
  assert.ok(existsSync(resolve(output, '.nojekyll')), 'Missing Pages marker');
  return {
    version: identity.version,
    files: files.length,
    htmlFiles: files.filter((file) => file.endsWith('.html')).length,
  };
}

function verifyDocument(file, context) {
  const html = readFileSync(file, 'utf8'),
    ids = Array.from(html.matchAll(/\bid="([^"]+)"/g), (match) => match[1]);
  assert.equal(new Set(ids).size, ids.length, 'Duplicate document IDs');
  assert.ok(!/__PACKAGE_VERSION__|<!-- EXAMPLE_/.test(html), 'Unrendered template');
  assert.ok(
    html.includes('name="package-version" content="' + context.version + '"'),
    'Missing/mismatched version',
  );
  assert.ok(
    !/<(?:script|link|img)\b[^>]*(?:src|href)=["']https?:/i.test(html),
    'Remote runtime asset',
  );
  for (const match of html.matchAll(/\b(?:href|src)="([^"]+)"/g))
    verifyLink(match[1], file, context.output);
}

function verifyLink(link, file, output) {
  if (/^(?:https?:|mailto:|data:)/.test(link)) return;
  const url = new URL(link, 'file:///' + file.replaceAll('\\', '/'));
  const target = resolve(
    dirname(file),
    decodeURIComponent(link.split(/[?#]/)[0] || relative(dirname(file), file)),
  );
  assert.ok(!relative(output, target).split(sep).includes('..'), 'Link escapes site: ' + link);
  assert.ok(existsSync(target), 'Broken link: ' + link);
  if (url.hash && target.endsWith('.html'))
    assert.ok(
      readFileSync(target, 'utf8').includes('id="' + decodeURIComponent(url.hash.slice(1)) + '"'),
      'Broken fragment: ' + link,
    );
}
