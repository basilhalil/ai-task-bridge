import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { hash } from '../../src/manifest.js';
import { version } from '../../src/files.js';

const cli = fileURLToPath(new URL('../../bin/atb.js', import.meta.url));
const managed = '.ai/PROTOCOL.md';

function fixture(t, name = 'atb-') {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), name));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return {
    root,
    run(...args) {
      const result = spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: 'utf8' });
      if (result.error) throw result.error;
      return result;
    },
    read: file => fs.readFileSync(path.join(root, file), 'utf8'),
    write: (file, data) => fs.writeFileSync(path.join(root, file), data),
    exists: file => fs.existsSync(path.join(root, file)),
    files: () => fs.readdirSync(root).sort(),
    backups: file => fs.readdirSync(path.join(root, '.ai/.backup')).map(folder =>
      path.join(root, '.ai/.backup', folder, file)).filter(item => fs.existsSync(item)).map(item => fs.readFileSync(item, 'utf8')),
  };
}

function ok(result) {
  assert.equal(result.status, 0, result.stderr + result.stdout);
  return result.stdout;
}

test('1: empty project, dry-run, full install, budget, and idempotency', t => {
  const f = fixture(t);
  assert.match(ok(f.run('init', '--dry-run')), /create.*AGENTS.md/);
  assert.deepEqual(f.files(), []);
  assert.match(ok(f.run('init', '--yes', '--prefix', 'AB')), /Next:/);
  assert.equal(JSON.parse(f.read('.ai/config.json')).prefix, 'AB');
  assert.match(ok(f.run('init')), /No changes planned/);
  assert.match(ok(f.run('update', '--dry-run')), /No changes planned/);
  ok(f.run('doctor', '--budget'));
});

test('2: existing AGENTS instructions and backup', t => {
  const f = fixture(t);
  const original = 'Existing instructions  \nSecond line';
  f.write('AGENTS.md', original);
  assert.doesNotMatch(ok(f.run('init', '--dry-run')), /Backup ->/);
  ok(f.run('init', '--yes'));
  assert.ok(f.read('AGENTS.md').startsWith(original + '\n\n'));
  assert.deepEqual(f.backups('AGENTS.md'), [original]);
});

test('3: existing Claude import stays unique', t => {
  const f = fixture(t);
  f.write('CLAUDE.md', '@AGENTS.md\n\nExisting Claude rules\n');
  ok(f.run('init', '--yes'));
  assert.equal(f.read('CLAUDE.md').match(/@AGENTS\.md/g).length, 1);
  assert.match(ok(f.run('init', '--yes')), /No changes planned/);
});

test('4: CRLF and BOM on both entry files', t => {
  const f = fixture(t);
  const original = '\uFEFFFirst line\r\nSecond line\r\n';
  for (const file of ['AGENTS.md', 'CLAUDE.md']) f.write(file, original);
  ok(f.run('init', '--yes'));
  for (const file of ['AGENTS.md', 'CLAUDE.md']) {
    assert.ok(f.read(file).startsWith(original + '\r\n<!--'));
    assert.doesNotMatch(f.read(file), /(?<!\r)\n/);
    assert.deepEqual(f.backups(file), [original]);
    f.write(file, f.read(file).replace('v=' + version, 'v=2.0.0') + '\r\nTail');
  }
  ok(f.run('update', '--yes'));
  for (const file of ['AGENTS.md', 'CLAUDE.md']) {
    const actual = f.read(file);
    assert.ok(actual.startsWith(original + '\r\n<!--'));
    assert.ok(actual.endsWith('\r\nTail'));
    assert.ok(actual.includes('v=' + version));
  }
});

test('5: previous-version hashes authorize replacing old managed files', t => {
  const f = fixture(t);
  ok(f.run('init', '--yes'));
  const current = f.read(managed);
  const file = '.ai/.atb-manifest.json';
  const manifest = JSON.parse(f.read(file));
  manifest.version = '2.0.0';
  manifest.files[managed] = hash('previous release\n');
  f.write(managed, 'previous release\n');
  f.write(file, JSON.stringify(manifest));
  f.write('.ai/PROJECT.md', 'Local project facts');
  ok(f.run('update', '--yes'));
  assert.equal(f.read(managed), current);
  assert.equal(f.read('.ai/PROJECT.md'), 'Local project facts');
  assert.deepEqual(f.backups(managed), ['previous release\n']);
  assert.equal(f.backups(file).length, 1);
  assert.equal(JSON.parse(f.read(file)).version, version);
});

test('6: local managed edits produce a stable conflict, even across retries', t => {
  const f = fixture(t);
  ok(f.run('init', '--yes'));
  const baseline = f.read(managed);
  f.write(managed, baseline + 'Local edits');
  ok(f.run('update', '--dry-run'));
  assert.equal(f.exists(managed + '.atb-new'), false);
  for (let run = 0; run < 2; run++) {
    assert.equal(f.run('update', '--yes').status, 3);
    assert.equal(f.read(managed), baseline + 'Local edits');
    assert.equal(f.read(managed + '.atb-new'), baseline);
  }
});

test('update accepts CRLF managed files and preserves equivalent files byte for byte', t => {
  const f = fixture(t);
  ok(f.run('init', '--yes'));
  const manifest = '.ai/.atb-manifest.json';
  const files = [managed, '.ai/TASK_TEMPLATE.md', manifest];
  for (const file of files) f.write(file, f.read(file).replaceAll('\n', '\r\n'));
  assert.match(ok(f.run('update', '--yes')), /No changes planned/);
  for (const file of files) assert.doesNotMatch(f.read(file), /(?<!\r)\n/);
  assert.equal(f.exists(managed + '.atb-new'), false);

  // A real content change still conflicts when the file uses CRLF.
  f.write(managed, f.read(managed) + 'Local change\r\n');
  assert.equal(f.run('update', '--yes').status, 3);
  assert.match(f.read(managed), /Local change\r\n$/);
});

test('update migrates legacy CRLF hashes after a checkout normalizes an older file', t => {
  const f = fixture(t);
  ok(f.run('init', '--yes'));
  const original = f.read(managed);
  const file = '.ai/.atb-manifest.json';
  const manifest = JSON.parse(f.read(file));
  manifest.files[managed] = hash('Older protocol\r\n');
  f.write(file, JSON.stringify(manifest));
  f.write(managed, 'Older protocol\n');

  ok(f.run('update', '--yes'));
  assert.equal(f.read(managed), original);
  assert.equal(JSON.parse(f.read(file)).files[managed], hash(original));
  assert.deepEqual(f.backups(managed), ['Older protocol\n']);
});

test('a stale lock blocks updates with recovery instructions and ignore rules migrate safely', t => {
  const f = fixture(t);
  ok(f.run('init', '--yes'));
  const lock = '.ai/.atb-lock';
  const ignore = '.ai/.gitignore';
  const existing = '# Local rules\r\n/.backup/\r\n.local\r\n';
  f.write(ignore, existing);
  f.write(lock, '');
  const result = f.run('update', '--yes');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Another atb run may be in progress/);
  assert.match(result.stderr, /delete \.ai\/\.atb-lock and retry/);
  assert.equal(f.read(ignore), existing);
  assert.equal(f.read(lock), '');

  fs.unlinkSync(path.join(f.root, lock));
  ok(f.run('update', '--yes'));
  assert.equal(f.read(ignore), existing + '.runs/\r\n.atb-lock\r\n*.atb-new\r\n');
  assert.deepEqual(f.backups(ignore), [existing]);
  assert.equal(f.exists(lock), false);
  assert.match(ok(f.run('update', '--yes')), /No changes planned/);
});

test('7: broken and duplicate markers abort the entire plan', t => {
  const f = fixture(t);
  let broken = '<!-- ai-task-bridge:end -->\n';
  f.write('CLAUDE.md', broken);
  let result = f.run('init', '--yes');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /lines 1/);
  assert.deepEqual(f.files(), ['CLAUDE.md']);
  broken += broken;
  f.write('CLAUDE.md', broken);
  result = f.run('init', '--yes');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /lines 1, 2/);
  assert.equal(f.read('CLAUDE.md'), broken);
  assert.deepEqual(f.files(), ['CLAUDE.md']);
});

test('8: directory with spaces and Arabic, via --dir', t => {
  const f = fixture(t, 'atb مشروع تجريبي ');
  const caller = fixture(t);
  assert.match(ok(caller.run('init', '--dir', f.root, '--lang', 'ar', '--yes')), /تم التثبيت/);
  assert.deepEqual(caller.files(), []);
  ok(f.run('doctor', '--budget'));
});

test('9: no TTY requires confirmation before any writes', t => {
  const f = fixture(t);
  const result = f.run('init');
  assert.equal(result.status, 2);
  assert.match(result.stdout, /create/);
  assert.deepEqual(f.files(), []);
});

test('init explains the fallback for a folder without Latin letters', t => {
  const f = fixture(t);
  const folder = path.join(f.root, 'مشروع');
  fs.mkdirSync(folder);
  assert.match(ok(f.run('init', '--dir', folder, '--dry-run')), /Prefix ATB was used because the folder name has no Latin letters/);
  assert.doesNotMatch(ok(f.run('init', '--dir', folder, '--prefix', 'AR', '--yes')), /Prefix ATB was used/);
  assert.equal(JSON.parse(f.read('مشروع/.ai/config.json')).prefix, 'AR');
});

test('doctor and status report actual task metadata and masked secrets', t => {
  const f = fixture(t);
  ok(f.run('init', '--yes'));
  const metadata = '---\nid: ATB-0001\ntitle: An example\nroute: STANDARD\nstatus: READY\nactive_agent: Codex@2000-01-01T00:00Z\nupdated: 2099-01-01\n---\n';
  f.write('.ai/tasks/ATB-0001.md', metadata);
  assert.match(f.run('doctor').stderr, /stale/);
  assert.match(f.run('doctor').stderr, /differs from tasks/);
  assert.match(ok(f.run('status', '--write')), /ATB-0001/);
  assert.doesNotMatch(f.run('doctor').stderr, /differs from tasks/);
  f.write('.ai/tasks/duplicate.md', metadata.replace('STANDARD', 'bad-route').replace('READY', 'bad-status'));
  const fakeSecret = 'ghp_' + 'x'.repeat(30);
  f.write('.ai/PROJECT.md', fakeSecret);
  f.write('.ai/config.json', '[]');
  f.write(managed, 'x'.repeat(8200));
  f.write('CLAUDE.md', f.read('CLAUDE.md') + '@AGENTS.md\n');
  const result = f.run('doctor', '--budget');
  assert.equal(result.status, 1);
  assert.doesNotMatch(result.stderr, new RegExp(fakeSecret));
  assert.match(result.stderr, /PROJECT.md:1: possible secret \[masked\]/);
  for (const finding of ['duplicate task ID', 'invalid route', 'invalid status', 'Invalid .ai/config.json',
    'exceeds 8192 bytes', 'Duplicate @AGENTS.md imports']) assert.ok(result.stderr.includes(finding));
});

test('installer refuses an .ai symlink or junction without writing through it', t => {
  const f = fixture(t);
  const outside = fixture(t);
  fs.symlinkSync(outside.root, path.join(f.root, '.ai'), 'junction');
  const result = f.run('init', '--yes');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Symbolic link/);
  assert.deepEqual(outside.files(), []);
  assert.deepEqual(f.files(), ['.ai']);
});
