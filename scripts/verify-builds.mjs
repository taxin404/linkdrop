import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const failures = [];

function fail(message) {
  failures.push(message);
}

function assert(condition, message) {
  if (!condition) fail(message);
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function checkIcons(dir, manifest, label) {
  for (const size of ['16', '32', '48', '128']) {
    const rel = manifest.icons?.[size];
    assert(Boolean(rel), `${label}: missing manifest icon ${size}`);
    if (rel) {
      assert(fs.existsSync(path.join(dir, rel)), `${label}: missing icon file ${rel}`);
      const bytes = fs.readFileSync(path.join(dir, rel));
      assert(
        bytes.length > 8 &&
          bytes[0] === 0x89 &&
          bytes[1] === 0x50 &&
          bytes[2] === 0x4e &&
          bytes[3] === 0x47,
        `${label}: ${rel} is not a PNG`,
      );
    }
  }
}

function scanForSecrets(dir, label) {
  const forbidden = [
    'linkwarden.taxin404.xyz.ci',
    'e2e-token',
    'e2e-session-token',
    'password123',
    'LINKDROP_TEST_TOKEN',
  ];
  const files = walk(dir).filter((file) => /\.(js|mjs|html|json|css)$/.test(file));
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf-8');
    for (const secret of forbidden) {
      if (text.includes(secret)) {
        fail(`${label}: forbidden test/instance string "${secret}" in ${path.relative(dir, file)}`);
      }
    }
    if (/<script[^>]+src=["']https?:\/\//i.test(text)) {
      fail(`${label}: remote script reference in ${path.relative(dir, file)}`);
    }
  }
}

function checkChrome(dir) {
  const manifestPath = path.join(dir, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    fail('Chromium build not found at .output/chrome-mv3');
    return;
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
  assert(manifest.manifest_version === 3, 'Chromium: manifest_version must be 3');
  assert(manifest.action?.default_popup === 'popup.html', 'Chromium: popup missing');
  assert(
    manifest.background?.service_worker === 'background.js',
    'Chromium: service worker missing',
  );
  assert(
    manifest.optional_host_permissions?.includes('https://*/*'),
    'Chromium: optional_host_permissions missing https://*/*',
  );
  assert(
    !manifest.host_permissions,
    'Chromium: production build must not declare install-time host_permissions',
  );
  assert(
    !manifest.permissions?.includes('unlimitedStorage'),
    'Chromium: unused unlimitedStorage permission should not be requested',
  );
  const csp = manifest.content_security_policy?.extension_pages ?? '';
  assert(csp.includes("script-src 'self'"), 'Chromium: CSP script-src');
  assert(!csp.includes('unsafe-eval'), 'Chromium: CSP must not allow unsafe-eval');
  checkIcons(dir, manifest, 'Chromium');
  for (const file of ['popup.html', 'options.html', 'background.js']) {
    assert(fs.existsSync(path.join(dir, file)), `Chromium: missing ${file}`);
  }
  scanForSecrets(dir, 'Chromium');
}

function checkFirefox(dir) {
  const manifestPath = path.join(dir, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    fail('Firefox build not found at .output/firefox-mv2');
    return;
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
  assert(manifest.manifest_version === 2, 'Firefox: expected MV2 build for Firefox');
  assert(
    manifest.browser_action?.default_popup === 'popup.html',
    'Firefox: browser_action popup missing',
  );
  assert(
    Array.isArray(manifest.background?.scripts) &&
      manifest.background.scripts.includes('background.js'),
    'Firefox: background scripts missing',
  );
  assert(
    manifest.background?.persistent === false,
    'Firefox: background event page should be persistent: false',
  );
  assert(
    manifest.optional_permissions?.includes('https://*/*'),
    'Firefox: optional_permissions missing https://*/*',
  );
  assert(
    !manifest.permissions?.some((p) => p.includes('://')),
    'Firefox: production build must not declare install-time host permissions',
  );
  assert(
    manifest.browser_specific_settings?.gecko?.id,
    'Firefox: gecko add-on id missing',
  );
  checkIcons(dir, manifest, 'Firefox');
  for (const file of ['popup.html', 'options.html', 'background.js']) {
    assert(fs.existsSync(path.join(dir, file)), `Firefox: missing ${file}`);
  }
  scanForSecrets(dir, 'Firefox');
}

checkChrome(path.join(root, '.output/chrome-mv3'));
checkFirefox(path.join(root, '.output/firefox-mv2'));

if (failures.length > 0) {
  console.error('Build verification failed:');
  for (const f of failures) console.error(` - ${f}`);
  process.exit(1);
}
console.log('Build verification passed for Chromium (.output/chrome-mv3) and Firefox (.output/firefox-mv2).');
