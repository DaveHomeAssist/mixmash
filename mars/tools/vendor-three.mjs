/* Copy the pinned Three.js browser build into mars/vendor/three.
   The page imports these files from the same origin. CSP script-src is 'self',
   so a CDN build would not run. npm ci checks the package tarball first. */
import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const source = new URL('../../node_modules/three/', import.meta.url);
const target = new URL('../vendor/three/', import.meta.url);
const pkg = JSON.parse(await readFile(new URL('package.json', source), 'utf8'));
assert.equal(pkg.version, '0.184.0', 'Review and pin version updates explicitly');
const files = [
  ['build/three.module.min.js', 'three.module.min.js'],
  ['build/three.core.min.js', 'three.core.min.js'],
  ['LICENSE', 'LICENSE'],
];
await mkdir(target, { recursive: true });
for (const [from, to] of files) {
  const src = new URL(from, source);
  const dst = new URL(to, target);
  await copyFile(src, dst);
  const bytes = await readFile(dst);
  console.log(`${to} sha256:${createHash('sha256').update(bytes).digest('hex')}`);
}
