import assert from 'node:assert/strict';
import { test } from 'node:test';
import { autoConfig, agentCommand, validTaskId } from '../../src/agents.js';
import { nextStep } from '../../src/run.js';

test('auto-run states and fix round boundaries', () => {
  for (const [status, step, code] of [
    ['READY', 'EXECUTE'], ['IN_PROGRESS', 'EXECUTE'], ['CHANGES_REQUESTED', 'FIX'], ['TESTED', 'REVIEW'],
    ['DONE', undefined, 0], ['BLOCKED', undefined, 4], ['PLANNING', undefined, 1], ['BOGUS', undefined, 4],
  ]) {
    const result = nextStep({ status, fixes: 1, maxFixRounds: 2 });
    assert.equal(result.step, step);
    assert.equal(result.code, code);
  }
  assert.equal(nextStep({ status: 'CHANGES_REQUESTED', fixes: 2, maxFixRounds: 2 }).code, 5);
  assert.equal(nextStep({ status: 'CHANGES_REQUESTED', fixes: 0, maxFixRounds: 0 }).code, 5);
});

test('config defaults, flag precedence and validation', () => {
  assert.deepEqual(autoConfig(), { implementer: 'codex', reviewer: 'claude', maxFixRounds: 2, stepTimeoutMinutes: 45 });
  assert.deepEqual(autoConfig({ maxFixRounds: 4, stepTimeoutMinutes: 20 },
    { implementer: 'claude', reviewer: 'codex', 'max-fix-rounds': '0', timeout: '0.5' }),
  { implementer: 'claude', reviewer: 'codex', maxFixRounds: 0, stepTimeoutMinutes: 0.5 });
  for (const config of [null, [], { implementer: 'claude' }, { reviewer: 'other' }, { maxFixRounds: -1 },
    { maxFixRounds: 1.5 }, { stepTimeoutMinutes: 0 }, { stepTimeoutMinutes: 100000 }, { stepTimeoutMinutes: '45' }]) {
    assert.throws(() => autoConfig(config));
  }
  for (const flag of ['', ' ', 'Infinity', 'invalid']) assert.throws(() => autoConfig({}, { timeout: flag }));
});

test('agent builders set permissions and accept only the prescribed task ID format', () => {
  const id = 'ATB-0003';
  const codex = agentCommand('codex', 'EXECUTE', id, 'last.md');
  assert.deepEqual(codex.args.slice(0, 5), ['-a', 'never', 'exec', '--sandbox', 'workspace-write']);
  assert.ok(!codex.args.some(arg => arg.includes('bypass')));
  assert.match(codex.prompt, /^EXECUTE ATB-0003/);
  const claude = agentCommand('claude', 'REVIEW', id, 'last.md');
  assert.ok(claude.args.includes('Edit(/.ai/tasks/ATB-0003.md)'));
  assert.ok(!claude.args.includes('Write'));
  assert.ok(claude.args.includes('dontAsk'));
  assert.ok(claude.args.includes('Bash(git push*)'));
  assert.match(claude.prompt, /Review: approved, awaiting user approval/);
  assert.equal(validTaskId('ATB-0003&whoami'), false);
  assert.throws(() => agentCommand('codex', 'EXECUTE', '../ATB-0003', 'last.md'));
});
