import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const readClientFile = (relativePath) =>
  readFile(new URL(relativePath, import.meta.url), 'utf8');

const listSourceFiles = async (dir) => {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map((entry) => {
      const fullPath = join(dir, entry.name);
      return entry.isDirectory() ? listSourceFiles(fullPath) : fullPath;
    }),
  );
  return files.flat().filter((file) => /\.(js|jsx)$/.test(file));
};

test('no native blocking alert() or window.confirm() dialogs remain in client/src', async () => {
  const srcRoot = fileURLToPath(new URL('../src', import.meta.url));
  const files = await listSourceFiles(srcRoot);

  for (const file of files) {
    const content = await readFile(file, 'utf8');
    assert.doesNotMatch(content, /\bwindow\.confirm\s*\(/, `Found window.confirm in ${file}`);
    assert.doesNotMatch(content, /\balert\s*\(/, `Found alert() in ${file}`);
  }
});

test('Login includes one-click demo access and inline OTP password reset flow', async () => {
  const source = await readClientFile('../src/pages/Shared/Login.jsx');

  assert.match(source, /DEMO_ACCOUNTS/);
  assert.match(source, /\/auth\/send-reset-otp/);
  assert.match(source, /\/auth\/verify-reset-otp/);
});

test('Sidebar wires ProfileSettingsModal and RoleLayout provides responsive mobile navigation', async () => {
  const [sidebarSource, layoutSource, kpiSource, profileSource, kitchenSource] = await Promise.all([
    readClientFile('../src/components/Sidebar.jsx'),
    readClientFile('../src/layouts/RoleLayout.jsx'),
    readClientFile('../src/components/revenue/KPIWidget.jsx'),
    readClientFile('../src/components/ProfileSettingsModal.jsx'),
    readClientFile('../src/pages/Kitchen/KitchenDashboard.jsx'),
  ]);

  assert.match(sidebarSource, /ProfileSettingsModal/);
  assert.match(sidebarSource, /useSyncExternalStore/);
  assert.match(sidebarSource, /useDialogFocus/);
  assert.match(layoutSource, /aria-label="Open navigation menu"/);
  assert.match(kpiSource, /icon:\s*MetricIcon/);
  assert.match(profileSource, /currentPassword:\s*formData\.currentPassword/);
  assert.match(profileSource, /newPassword:\s*formData\.newPassword/);
  assert.match(kitchenSource, /aria-pressed=\{orderTypeFilter === tab\.id\}/);
});
