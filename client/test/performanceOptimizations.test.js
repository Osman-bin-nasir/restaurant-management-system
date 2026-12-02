import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';

const clientUrl = (relativePath) => new URL(relativePath, import.meta.url);

test('unused oversized public assets have been removed from client/public', async () => {
  for (const filename of ['../public/logo.png', '../public/restomanager.png', '../public/vite.svg']) {
    await assert.rejects(
      () => access(clientUrl(filename)),
      { code: 'ENOENT' },
      `${filename} should be removed`,
    );
  }
  await assert.doesNotReject(() => access(clientUrl('../public/rr.png')));
});

test('vite config isolates react, charts, and socket vendor chunks', async () => {
  const source = await readFile(clientUrl('../vite.config.js'), 'utf8');

  assert.match(source, /name:\s*'react-vendor'/);
  assert.match(source, /name:\s*'charts-vendor'/);
  assert.match(source, /name:\s*'socket-vendor'/);
});

test('CreateOrder uses O(1) cart Map lookup and lazy-loaded menu images', async () => {
  const source = await readFile(clientUrl('../src/pages/Waiter/CreateOrder.jsx'), 'utf8');

  assert.match(source, /cartById\.get\(item\._id\)/);
  assert.match(source, /loading="lazy"/);
  assert.match(source, /decoding="async"/);
});
