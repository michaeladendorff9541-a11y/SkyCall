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

test('recovery design requires independent phone and offline recovery layers', async () => {
  const design = await read('../docs/RECOVERY_BACKUP_DESIGN.md');
  assert.match(design, /Layer A — on-phone encrypted vault/);
  assert.match(design, /Layer B — user-controlled offline recovery package/);
  assert.match(design, /dedicated recovery secret, distinct from the account password/);
  assert.match(design, /never upload it automatically/i);
});

test('recovery design requires fail-safe import and preservation of existing state', async () => {
  const design = await read('../docs/RECOVERY_BACKUP_DESIGN.md');
  assert.match(design, /Authenticate the complete package before importing/);
  assert.match(design, /Never partially import a failed package/);
  assert.match(design, /preserve the pre-restore local state/i);
  assert.match(design, /Wrong recovery secret/);
  assert.match(design, /One-bit corruption \/ tampering/);
  assert.match(design, /Interrupted import/);
});

test('recovery design covers Android and iPhone restore testing', async () => {
  const design = await read('../docs/RECOVERY_BACKUP_DESIGN.md');
  assert.match(design, /iOS Safari and installed PWA/);
  assert.match(design, /Android Chrome and installed PWA/);
  assert.match(design, /second device/);
});

test('recovery documentation does not claim a working vault or E2EE', async () => {
  const design = await read('../docs/RECOVERY_BACKUP_DESIGN.md');
  assert.match(design, /No recovery vault or E2EE is implemented/);
  assert.match(design, /phone-local vault, offline export\/import, protocol backup integration, and recovery tests have not been implemented/);
  const chat = await read('../src/Chat.jsx');
  assert.match(chat, /NOT END-TO-END ENCRYPTED/);
});

test('recovery documentation prohibits storing recovery secrets in browser storage', async () => {
  const design = await read('../docs/RECOVERY_BACKUP_DESIGN.md');
  assert.match(design, /Do not save the recovery secret in the export file, app storage, logs, analytics, URL, clipboard/);
  assert.match(design, /do not store plaintext message bodies or recovery secrets there/);
});

test('CI runs security checks before building and does not deploy pull requests', async () => {
  const workflow = await read('../.github/workflows/deploy.yml');
  assert.match(workflow, /npm run test:security/);
  assert.match(workflow, /npm run build/);
  assert.match(workflow, /if: github\.event_name != 'pull_request'/);
  assert.ok(workflow.indexOf('npm run test:security') < workflow.indexOf('npm run build'));
});
