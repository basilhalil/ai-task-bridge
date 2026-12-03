import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inspectBlock, mergeBlock } from '../../src/blocks.js';
import { template, version } from '../../src/files.js';
import { parseFrontmatter } from '../../src/frontmatter.js';
import { hash, parseManifest } from '../../src/manifest.js';
import { derivePrefix, validPrefix } from '../../src/prefix.js';
import { secretFindings } from '../../src/doctor.js';

test('markers preserve the rest of the file, including BOM and mixed surroundings', () => {
  const block = template('AGENTS.block.md').trimEnd().replaceAll('\n', '\r\n');
  const old = '\uFEFFintro\n' + block.replace('v=' + version, 'v=2.0.0') + '\r\nend\n';
  assert.equal(mergeBlock(old, template('AGENTS.block.md'), 'AGENTS.md'), '\uFEFFintro\n' + block + '\r\nend\n');
  assert.throws(() => inspectBlock(block + '\n' + block, 'AGENTS.md'), /lines /);
  assert.throws(() => inspectBlock(block.split('\r\n')[0], 'AGENTS.md'), /lines 1/);
});

test('flat front matter handles quoted text, colons, and duplicate fields', () => {
  assert.equal(parseFrontmatter('---\r\ntitle: "Plan: A | B"\r\n---\r\n# Body').title, 'Plan: A | B');
  assert.equal(parseFrontmatter("---\ntitle: 'It''s ready'\n---\n").title, "It's ready");
  assert.throws(() => parseFrontmatter('---\nid: one\nid: two\n---'), /line 3/);
});

test('prefix and manifest validation', () => {
  assert.equal(derivePrefix('ai-task-bridge'), 'ATB');
  assert.equal(derivePrefix('مشروع'), 'ATB');
  assert.equal(derivePrefix('hello'), 'HELLO');
  assert.equal(validPrefix('A2'), true);
  assert.equal(validPrefix('1A'), false);
  assert.equal(hash('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.throws(() => parseManifest('{"version":"2","files":{"a":"bad"}}'));
});

test('secret diagnostics show location only', () => {
  const fixtures = ['sk-' + 'x'.repeat(25), 'ghp_' + 'x'.repeat(30),
    'AKIA' + 'X'.repeat(16), 'xoxb-' + 'x'.repeat(25),
    '-----BEGIN ' + 'OPENSSH PRIVATE KEY-----'];
  assert.deepEqual(secretFindings(fixtures.join('\n'), 'fixture', 3),
    fixtures.map((_, index) => 'fixture:' + (index + 3) + ': possible secret [masked]'));
});
