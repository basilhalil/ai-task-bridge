import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';

const cli = fileURLToPath(new URL('../../bin/atb.js', import.meta.url));
const windows = process.platform === 'win32';
const id = 'ATB-0003';
const task = '.ai/tasks/' + id + '.md';
const agentSource = String.raw`
const fs = require('node:fs');
const [agent, ...args] = process.argv.slice(2);
const [step, id] = fs.readFileSync(0, 'utf8').split(/\s+/, 2);
const calls = fs.existsSync('calls.jsonl') ? fs.readFileSync('calls.jsonl', 'utf8').trim().split('\n').length : 0;
const action = JSON.parse(fs.readFileSync('scenario.json', 'utf8'))[calls];
fs.appendFileSync('calls.jsonl', JSON.stringify({ agent, step, id, args, pid: process.pid }) + '\n');
if (!action || action.step !== step) process.exit(99);
const file = '.ai/tasks/' + id + '.md';
let text = fs.readFileSync(file, 'utf8');
if (action.status) text = text.replace(/^status: .*$/m, 'status: ' + action.status);
if (action.note) text = text.replace('## Checkpoint\n', '## Checkpoint\n' + action.note + '\n');
if (action.active) text = text.replace(/^active_agent: .*$/m, 'active_agent: ' + agent + '@' + new Date().toISOString());
fs.writeFileSync(file, text);
if (action.bytes) {
  const bytes = Buffer.from(action.bytes, 'base64');
  const split = bytes.indexOf(0xc3) + 1;
  fs.writeSync(1, bytes.subarray(0, split));
  fs.writeSync(1, bytes.subarray(split));
} else {
  console.log(agent, step, 'stdout');
  console.error(agent, step, 'stderr');
}
if (action.holdOutput) {
  require('node:child_process').spawn(process.execPath, ['-e', 'setTimeout(() => {}, 6000)'], {
    windowsHide: true, stdio: ['ignore', 'inherit', 'inherit'],
  }).unref();
}
if (action.sleep) setTimeout(() => {}, action.sleep);
else process.exitCode = action.code || 0;
`;

function fixture(t, actions, { status = 'READY', route = 'STANDARD', prefix = 'atb-run ', auto, install = true, pathPrefix = [] } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.promises.rm(root, { force: true, recursive: true, maxRetries: 20, retryDelay: 50 }));
  const bin = path.join(root, 'test agents');
  fs.mkdirSync(bin);
  const env = { ...process.env, PATH: [...pathPrefix, bin, process.env.PATH].join(path.delimiter) };
  const run = (...args) => {
    const result = spawnSync(process.execPath, [cli, ...args], { cwd: root, env, encoding: 'utf8', timeout: 12_000 });
    if (result.error) throw result.error;
    return result;
  };
  const write = (name, contents) => fs.writeFileSync(path.join(root, name), contents);
  const read = name => fs.readFileSync(path.join(root, name), 'utf8');
  const exists = name => fs.existsSync(path.join(root, name));
  const init = run('init', '--yes');
  assert.equal(init.status, 0, init.stderr);
  write(task, '---\nid: ' + id + '\ntitle: Example task\nroute: ' + route + '\nstatus: ' + status +
    '\nactive_agent: none\n---\n\n## Checkpoint\n- Starting\n\n## Next\nKeep this text.\n');
  write('scenario.json', JSON.stringify(actions));
  if (auto) {
    const config = JSON.parse(read('.ai/config.json'));
    config.auto = auto;
    write('.ai/config.json', JSON.stringify(config));
  }
  if (install) {
    write('test agents/fake.cjs', agentSource);
    for (const agent of ['codex', 'claude']) {
      if (windows) write('test agents/' + agent + '.cmd', '@echo off\r\nnode "%~dp0fake.cjs" ' + agent + ' %*\r\n');
      else {
        const shim = path.join(bin, agent);
        fs.writeFileSync(shim, '#!/bin/sh\nexec node "$(dirname "$0")/fake.cjs" ' + agent + ' "$@"\n', { mode: 0o755 });
      }
    }
  }
  const launch = (...args) => spawn(process.execPath, [cli, ...args], { cwd: root, env, windowsHide: true });
  return { root, read, write, exists, run, launch, calls: () => exists('calls.jsonl')
    ? read('calls.jsonl').trim().split('\n').map(line => JSON.parse(line)) : [] };
}

function verify(result, code) {
  assert.equal(result.status, code, result.stdout + '\n' + result.stderr);
}

const execute = { step: 'EXECUTE', status: 'TESTED' };
const review = { step: 'REVIEW', status: 'DONE' };
const request = { step: 'REVIEW', status: 'CHANGES_REQUESTED' };
const fix = { step: 'FIX', status: 'TESTED' };

test('happy path writes two logs, metrics and the refreshed index', t => {
  const f = fixture(t, [execute, review]);
  verify(f.run('run', id), 0);
  assert.deepEqual(f.calls().map(({ agent, step }) => [agent, step]), [['codex', 'EXECUTE'], ['claude', 'REVIEW']]);
  assert.ok(f.calls()[0].args.includes('workspace-write'));
  assert.ok(f.calls()[1].args.includes('Edit(/.ai/tasks/ATB-0003.md)'));
  assert.match(f.read('.ai/METRICS.md'), /\| ATB-0003 \| STANDARD \| codex \| claude \| [\d.]+ \| 0 \| DONE \| — \|/);
  assert.match(f.read('.ai/TASKS.md'), /ATB-0003.*DONE/);
  assert.doesNotMatch(f.read(task), /auto-run stopped/);
  assert.equal(f.exists('.ai/.atb-lock'), false);
  const directory = '.ai/.runs/' + id;
  const logs = fs.readdirSync(path.join(f.root, directory));
  assert.equal(logs.length, 2);
  for (const name of logs) {
    const log = f.read(directory + '/' + name);
    assert.match(log, /stdout/);
    assert.match(log, /stderr/);
  }
});

test('live activity, checkpoint, heartbeat, state, and byte-preserving logs', { timeout: 40_000 }, async t => {
  const payload = Buffer.concat([
    Buffer.from('{"type":"item.started","item":{"type":"command_execution","command":"npm test"}}\r\n' +
      '{"type":"item.completed","item":{"type":"agent_message","text":"Café"}}\n' +
      '{"type":"unknown","status":"DONE"}\n' + 'invalid JSON: '),
    Buffer.from([0xff, 0x0a]),
  ]);
  const f = fixture(t, [{ ...execute, note: '- Created result.txt', bytes: payload.toString('base64'), sleep: 26_000 }, review]);
  const dir = '.ai/.runs/' + id;
  const current = dir + '/current.json';
  const proc = f.launch('run', id);
  t.after(() => { if (proc.exitCode === null) proc.kill(); });
  const closed = once(proc, 'close');
  let stdout = '';
  let stderr = '';
  proc.stdout.setEncoding('utf8').on('data', chunk => { stdout += chunk; });
  proc.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk; });
  for (let i = 0; i < 100 && !stdout.includes('checkpoint:'); i++) await delay(50);
  assert.match(stdout, /checkpoint: Created result.txt/);
  const activity = JSON.parse(f.read(current));
  assert.equal(activity.agent, 'codex');
  assert.equal(activity.step, 'EXECUTE');
  assert.equal(activity.pid, proc.pid);
  assert.ok(Number.isFinite(Date.parse(activity.lastActivityAt)));
  assert.match(f.run('status').stdout, /RUNNING: ATB-0003 codex EXECUTE \d+s/);
  const [code] = await closed;
  assert.equal(code, 0, stderr);
  assert.match(stdout, /EXECUTE ATB-0003.*npm test/);
  assert.match(stdout, /Café/);
  assert.match(stdout, /codex EXECUTE ATB-0003 still working.*last: Created result.txt/);
  assert.doesNotMatch(stdout, /invalid JSON|type.*unknown/);
  assert.equal(f.exists(current), false);
  assert.doesNotMatch(f.run('status').stdout, /RUNNING:/);
  const log = fs.readdirSync(path.join(f.root, dir)).find(name => name.endsWith('execute-codex.log'));
  assert.deepEqual(fs.readFileSync(path.join(f.root, dir, log)), payload);
});

test('quiet suppresses activity and checkpoints while keeping step results and dirty-tree hint', t => {
  const event = '{"type":"item.completed","item":{"type":"agent_message","text":"Progress message"}}';
  const f = fixture(t, [{ ...execute, bytes: Buffer.from(event).toString('base64'), note: '- Created result.txt' }, review]);
  const git = spawnSync('git', ['init', '-q'], { cwd: f.root, encoding: 'utf8' });
  assert.equal(git.status, 0, git.stderr);
  const result = f.run('run', id, '--quiet');
  verify(result, 0);
  assert.match(result.stdout, /codex EXECUTE ATB-0003 -> TESTED/);
  assert.match(result.stdout, /Changes are uncommitted — review with git status \/ git diff, then commit\./);
  assert.doesNotMatch(result.stdout, /Progress message|checkpoint:|still working/);
});

test('invalid review configuration fails before spawning or writing a run', t => {
  const f = fixture(t, [execute], { auto: { reviewCommands: ['npm test; echo unexpected'] } });
  const result = f.run('run', id);
  verify(result, 1);
  assert.match(result.stderr, /auto.reviewCommands/);
  assert.equal(f.exists('.ai/.runs'), false);
  assert.deepEqual(f.calls(), []);
});

test('one fix round supports swapped roles', t => {
  const f = fixture(t, [execute, request, fix, review]);
  verify(f.run('run', id, '--implementer', 'claude', '--reviewer', 'codex'), 0);
  assert.deepEqual(f.calls().map(({ agent, step }) => [agent, step]), [
    ['claude', 'EXECUTE'], ['codex', 'REVIEW'], ['claude', 'FIX'], ['codex', 'REVIEW'],
  ]);
  assert.match(f.read('.ai/METRICS.md'), /\| 1 \| DONE \|/);
});

test('fix round cap leaves CHANGES_REQUESTED intact', t => {
  const f = fixture(t, [execute, request, fix, request], { auto: { maxFixRounds: 4 } });
  verify(f.run('run', id, '--max-fix-rounds', '1'), 5);
  assert.equal(f.calls().length, 4);
  assert.match(f.read(task), /status: CHANGES_REQUESTED/);
  assert.match(f.read('.ai/METRICS.md'), /\| 1 \| CHANGES_REQUESTED \|/);
});

test('an implementer can report BLOCKED', t => {
  const f = fixture(t, [{ step: 'EXECUTE', status: 'BLOCKED', note: '- Missing input' }]);
  const result = f.run('run', id);
  verify(result, 4);
  assert.match(result.stdout, /Missing input[\s\S]*npx ai-task-bridge run ATB-0003/);
  assert.equal(f.calls().length, 1);
});

test('agent failure adds a checkpoint note and releases its own active_agent', t => {
  const f = fixture(t, [{ step: 'EXECUTE', code: 9, active: true }]);
  verify(f.run('run', id), 4);
  assert.match(f.read(task), /active_agent: none/);
  assert.match(f.read(task), /## Checkpoint[\s\S]*auto-run stopped at EXECUTE: agent exited with 9; resume with npx ai-task-bridge run ATB-0003[\s\S]*## Next/);
  assert.equal(f.exists('.ai/.atb-lock'), false);
});

test('a successful agent exit drains logs without waiting for a descendant holding stdout', t => {
  const f = fixture(t, [{ ...execute, holdOutput: true }, review]);
  verify(f.run('run', id, '--timeout', '0.05'), 0);
  assert.equal(f.calls().length, 2);
  const directory = '.ai/.runs/' + id;
  const log = fs.readdirSync(path.join(f.root, directory)).find(name => name.endsWith('execute-codex.log'));
  assert.match(f.read(directory + '/' + log), /codex EXECUTE stdout/);
});

test('an unchanged status stops the loop', t => {
  const f = fixture(t, [{ step: 'EXECUTE' }]);
  verify(f.run('run', id), 4);
  assert.match(f.read(task), /task status unchanged/);
  assert.equal(f.calls().length, 1);
});

test('timeout records a resume note and releases the lock when tree exit is confirmed', t => {
  const f = fixture(t, [{ step: 'EXECUTE', sleep: 8_000 }]);
  const result = f.run('run', id, '--timeout', '0.02');
  verify(result, 4);
  assert.match(f.read(task), /auto-run stopped at EXECUTE: timeout/);
  assert.equal(f.exists('.ai/.runs/' + id + '/current.json'), false);
  if (windows && result.stderr.includes('could not confirm agent tree stopped')) {
    assert.equal(f.exists('.ai/.atb-lock'), true);
    assert.match(f.read(task), /could not confirm agent tree stopped, lock retained/);
    return;
  }
  assert.equal(f.exists('.ai/.atb-lock'), false);
  assert.throws(() => process.kill(f.calls()[0].pid, 0), { code: 'ESRCH' });
});

test('CRITICAL stops for user approval with status TESTED', t => {
  const f = fixture(t, [execute, { step: 'REVIEW', note: 'Review: approved, awaiting user approval' }], { route: 'CRITICAL' });
  verify(f.run('run', id), 6);
  assert.match(f.read(task), /status: TESTED/);
  assert.doesNotMatch(f.read(task), /auto-run stopped/);
  assert.match(f.read('.ai/METRICS.md'), /\| TESTED \|/);
});

test('a CRITICAL reviewer cannot mark the task DONE', t => {
  const f = fixture(t, [execute, review], { route: 'CRITICAL' });
  verify(f.run('run', id), 4);
  assert.match(f.read(task), /status: TESTED/);
  assert.match(f.read(task), /agent attempted DONE before CRITICAL user approval/);
  assert.match(f.read('.ai/TASKS.md'), /ATB-0003.*TESTED/);
});

test('PLANNING refuses to start', t => {
  const f = fixture(t, [], { status: 'PLANNING' });
  verify(f.run('run', id), 1);
  assert.deepEqual(f.calls(), []);
  assert.equal(f.exists('.ai/.runs'), false);
});

test('a held lock refuses a second run', t => {
  const f = fixture(t, []);
  f.write('.ai/.atb-lock', 'existing lock');
  const result = f.run('run', id);
  verify(result, 1);
  assert.match(result.stderr, /Another atb run may be in progress/);
  assert.equal(f.read('.ai/.atb-lock'), 'existing lock');
  assert.deepEqual(f.calls(), []);
});

test('dry run prints commands and does not spawn or write', t => {
  const f = fixture(t, []);
  const before = f.read(task);
  const metrics = f.read('.ai/METRICS.md');
  const result = f.run('run', id, '--dry-run');
  verify(result, 0);
  assert.match(result.stdout, /workspace-write[\s\S]*EXECUTE ATB-0003[\s\S]*REVIEW ATB-0003/);
  assert.equal(f.read(task), before);
  assert.equal(f.read('.ai/METRICS.md'), metrics);
  assert.deepEqual(f.calls(), []);
  assert.equal(f.exists('.ai/.runs'), false);
  assert.equal(f.exists('.ai/.atb-lock'), false);
});

test('invalid task ID cannot reach any agent or create records', t => {
  const f = fixture(t, []);
  verify(f.run('run', 'ATB-0003&echo nope'), 1);
  assert.deepEqual(f.calls(), []);
  assert.equal(f.exists('.ai/.runs'), false);
});

test('agent lookup ignores shims reached through project-relative PATH entries', t => {
  const f = fixture(t, [execute, review], { pathPrefix: ['.', '"relative agents"'] });
  const shim = windows ? 'codex.cmd' : 'codex';
  const planted = windows ? '@echo off\r\necho planted > planted.txt\r\n' : '#!/bin/sh\necho planted > planted.txt\n';
  const relative = path.join(f.root, 'relative agents');
  fs.mkdirSync(relative);
  for (const directory of [f.root, relative]) {
    fs.writeFileSync(path.join(directory, shim), planted, { mode: 0o755 });
  }

  const preview = f.run('run', id, '--dry-run');
  verify(preview, 0);
  assert.match(preview.stdout, /test agents/);
  assert.doesNotMatch(preview.stdout, /relative agents/);
  verify(f.run('run', id), 0);
  assert.equal(f.exists('planted.txt'), false);
  assert.deepEqual(f.calls().map(({ step }) => step), ['EXECUTE', 'REVIEW']);
});

test('native launch handles Arabic paths and Windows shims', t => {
  const f = fixture(t, [execute, review], { prefix: 'atb مشروع تجريبي ' });
  verify(f.run('run', id), 0);
  assert.deepEqual(f.calls().map(({ step }) => step), ['EXECUTE', 'REVIEW']);
});
