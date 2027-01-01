import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('browser Supabase client uses only public browser configuration', async () => {
  const source = await read('../src/supabase.js');
  assert.match(source, /VITE_SUPABASE_URL/);
  assert.match(source, /VITE_SUPABASE_ANON_KEY/);
  assert.doesNotMatch(source, /SERVICE_ROLE|service_role|serviceRole|SUPABASE_SECRET/i);
});

test('service worker refuses non-GET and cross-origin requests', async () => {
  const source = await read('../public/sw.js');
  assert.match(source, /request\.method !== 'GET'/);
  assert.match(source, /url\.origin !== self\.location\.origin/);
});

test('service worker caches only app shell and static asset paths', async () => {
  const source = await read('../public/sw.js');
  assert.match(source, /const APP_SHELL = \[/);
  assert.match(source, /url\.pathname\.startsWith\(\`\$\{APP_BASE\}assets\//);
  assert.match(source, /url\.pathname\.startsWith\(\`\$\{APP_BASE\}icons\//);
  assert.doesNotMatch(source, /url\.pathname\.startsWith\(.*(?:rest\/v1|auth\/v1|storage\/v1|functions\/v1)/);
});

test('temporary chat remains explicitly marked and honestly labelled', async () => {
  const source = await read('../src/Chat.jsx');
  assert.match(source, /\.eq\('is_temporary',\s*true\)/);
  assert.match(source, /is_temporary:\s*true/);
  assert.match(source, /NOT END-TO-END ENCRYPTED/);
  assert.match(source, /end-to-end encryption is not yet available/i);
});

test('environment files are excluded from version control', async () => {
  const ignore = await read('../.gitignore');
  assert.match(ignore, /^\.env\s*$/m);
});

test('browser source contains no service-role credential configuration or PEM private key', async () => {
  const files = ['../src/App.jsx', '../src/Chat.jsx', '../src/main.jsx', '../src/supabase.js', '../public/sw.js'];
  const sources = await Promise.all(files.map(read));
  const source = sources.join('\n');
  assert.doesNotMatch(source, /SUPABASE_SERVICE_ROLE_KEY|VITE_SUPABASE_SERVICE_ROLE_KEY|service_role_key/i);
  assert.doesNotMatch(source, /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/);
});
