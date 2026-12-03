import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { eventSummary, progressClock } from '../../src/progress.js';

const events = (agent) => fs.readFileSync(
  new URL('../../.ai/assets/ATB-0004/' + agent + '-events.jsonl', import.meta.url), 'utf8',
).trim().split(/\r?\n/).map(line => eventSummary(line, agent));

test('progress parses supported events and ignores invalid or unrelated input', () => {
  assert.deepEqual(events('codex'), ['npm test', 'Editing src/app.js', 'Tests passed.']);
  assert.deepEqual(events('claude'), ['Read src/app.js, Bash npm test', null]);
  for (const line of ['invalid', 'null', '[]', '{"type":"item.completed"}', '{"type":"result","status":"DONE"}',
    '{"type":"assistant","message":{"content":{}}}']) {
    for (const agent of ['claude', 'codex']) assert.equal(eventSummary(line, agent), null);
  }
  assert.equal(eventSummary(JSON.stringify({
    type: 'item.completed', item: { type: 'agent_message', text: 'hello\x1b[2J\rworld' },
  }), 'codex'), 'hello [2J world');
});

test('progress summarizes real CLI events and ignores all other captured lines', () => {
  const summaries = agent => fs.readFileSync(new URL(
    '../../.ai/assets/ATB-0004/real/' + agent + '-2026-12-04.jsonl', import.meta.url,
  ), 'utf8').trim().split(/\r?\n/).map(line => eventSummary(line, agent));
  assert.deepEqual(summaries('codex'), [null, null,
    'I’ll check the Node.js version, then create `b.txt`.', 'node --version', null,
    "Set-Content -LiteralPath b.txt -Value done -NoNewline -ErrorAction Stop; if ((Get-Content -LiteralPath b.txt -Raw -ErrorAction Stop) -cne 'done') { throw 'Unexp",
    null, 'DONE', null]);
  assert.deepEqual(summaries('claude'), [null, 'Read <tmp>\\a.txt', null, null, null, null, null, null, null]);
});

test('Claude displays project files relative to the root and retains outside paths', () => {
  const root = path.resolve('project');
  const summarize = file => eventSummary(JSON.stringify({ type: 'assistant', message: { content: [
    { type: 'tool_use', name: 'Read', input: { file_path: file } },
  ] } }), 'claude', root);
  assert.equal(summarize(path.join(root, 'src', 'app.js')), 'Read ' + path.join('src', 'app.js'));
  const outside = path.resolve('project-other', 'app.js');
  assert.equal(summarize(outside), 'Read ' + outside);
  assert.equal(summarize('app.js'), 'Read app.js');
});

test('progress throttles state writes and non-TTY heartbeats', () => {
  let time = 0;
  const displayed = [];
  const states = [];
  const clock = progressClock({ tty: false, now: () => time, show: (...args) => displayed.push(args),
    save: state => states.push(state) });
  const tickAt = value => { time = value; clock.tick(); };
  clock.activity('started');
  time = 1000;
  clock.activity('npm test');
  tickAt(1999);
  assert.equal(states.length, 1);
  tickAt(2000);
  assert.equal(states.length, 2);
  assert.equal(states[1].lastActivity, 'npm test');
  assert.equal(states[1].lastActivityAt, new Date(1000).toISOString());
  tickAt(20_999);
  assert.equal(displayed.length, 2);
  tickAt(21_000);
  tickAt(50_999);
  assert.deepEqual(displayed.slice(2), [['npm test', false, '21s']]);
  tickAt(51_000);
  assert.deepEqual(displayed.at(-1), ['npm test', false, '51s']);
  assert.equal(states.length, 2);
});
