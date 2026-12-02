import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const readClientFile = (relativePath) =>
  readFile(new URL(relativePath, import.meta.url), 'utf8');

test('ParcelBilling sends raw discount value so percentage discounts are not double-applied', async () => {
  const source = await readClientFile('../src/pages/Cashier/ParcelBilling.jsx');

  assert.doesNotMatch(
    source,
    /discount:\s*discountAmount/,
    'ParcelBilling should not send pre-computed discountAmount when backend applies percentage',
  );
  assert.match(source, /discount:\s*Number\(discount\)\s*\|\|\s*0/);
});

test('KitchenDashboard renders almostReady orders and uses absolute mark-ready path', async () => {
  const source = await readClientFile('../src/pages/Kitchen/KitchenDashboard.jsx');

  assert.match(source, /queue\.almostReady/);
  assert.match(source, /axios\.post\(\s*['"]\/kitchen\/items\/mark-ready['"]/);
  assert.doesNotMatch(source, /axios\.post\(\s*['"]kitchen\/items\/mark-ready['"]/);
});

test('Sidebar supports chef role and avoids broken kitchen subroutes', async () => {
  const source = await readClientFile('../src/components/Sidebar.jsx');

  assert.match(source, /\bchef\s*:/);
  assert.doesNotMatch(source, /\/kitchen\/orders/);
  assert.doesNotMatch(source, /\/kitchen\/menu/);
});

test('index.html preconnect matches the Vercel backend origin', async () => {
  const [indexHtml, vercelConfig] = await Promise.all([
    readClientFile('../index.html'),
    readClientFile('../vercel.json'),
  ]);

  const backendMatch = vercelConfig.match(/https:\/\/[^/]+/);
  assert.ok(backendMatch, 'Expected backend origin in vercel.json');
  assert.match(indexHtml, new RegExp(backendMatch[0].replace(/\./g, '\\.')));
});

test('App wraps routes with an ErrorBoundary and mounts react-hot-toast Toaster', async () => {
  const source = await readClientFile('../src/App.jsx');

  assert.match(source, /ErrorBoundary/);
  assert.match(source, /<Toaster/);
});

test('MenuManagement does not hardcode a MongoDB branchId', async () => {
  const source = await readClientFile('../src/pages/Admin/MenuManagement.jsx');

  assert.doesNotMatch(source, /68f7d54d52294df4e0fcc184/);
});
