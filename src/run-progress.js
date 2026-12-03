import fs from 'node:fs';
import { atomicWrite } from './apply.js';
import { read, safePath } from './files.js';
import { eventSummary, progressClock, shortText } from './progress.js';
import { checkpoint } from './run-records.js';

export function watchProgress(root, file, { id, agent, step, quiet }) {
  const statePath = () => safePath(root, '.ai/.runs/' + id + '/current.json');
  const tty = Boolean(process.stdout.isTTY);
  const locale = process.env.LC_ALL || process.env.LC_CTYPE || process.env.LANG || process.env.CHCP;
  const utf8 = locale ? /utf-?8|65001/i.test(locale) : process.platform !== 'win32';
  let live = false;
  const clear = () => {
    if (live) process.stdout.write('\r\x1b[2K');
    live = false;
  };
  const show = (summary, isCheckpoint, elapsed) => {
    if (quiet) return;
    clear();
    const separator = utf8 ? ' · ' : ' | ';
    const label = agent + ' ' + step + ' ' + id;
    const line = isCheckpoint ? (utf8 ? '✎ ' : '') + 'checkpoint: ' + summary :
      elapsed ? (utf8 ? '… ' : '... ') + label + ' still working' + separator + elapsed +
        (summary ? separator + 'last: ' + summary : '') : label + separator + summary;
    live = tty && !isCheckpoint;
    process.stdout.write(live ? line.slice(0, Math.max(1, (process.stdout.columns ?? 80) - 1)) : line + '\n');
  };
  const clock = progressClock({ tty, show, save(activity) {
    try {
      atomicWrite(statePath(), JSON.stringify({ step, agent, ...activity, pid: process.pid }) + '\n', 0o600);
    } catch {
      // A display artifact must never decide task status.
    }
  } });
  let previous = [];
  let stamp;
  function checkTask(initial = false) {
    try {
      const stat = fs.statSync(safePath(root, file));
      const modified = [stat.ino, stat.mtimeMs, stat.size].join(':');
      if (modified === stamp) return;
      const lines = checkpoint(read(root, file)?.toString('utf8') ?? '').trim().split(/\r?\n/);
      const latest = lines.findLast(line => line.trim() && !previous.includes(line));
      previous = lines;
      stamp = modified;
      if (!initial && latest) clock.activity(shortText(latest.replace(/^\s*-\s*/, '')), true);
    } catch {
      // Task validation still happens at the end of the step.
    }
  }
  checkTask(true);
  const timer = setInterval(() => {
    checkTask();
    clock.tick();
  }, 2000);
  const maxLine = 256 * 1024;
  let line = Buffer.alloc(0);
  let overflow = false;
  function consume(segment) {
    overflow ||= line.length + segment.length > maxLine;
    if (!overflow) line = Buffer.concat([line, segment]);
  }
  function flush() {
    const summary = !overflow && eventSummary(line.toString('utf8'), agent, root);
    if (summary) clock.activity(summary);
    line = Buffer.alloc(0);
    overflow = false;
  }
  return {
    feed(chunk) {
      let start = 0;
      for (let end = chunk.indexOf(10); end !== -1; end = chunk.indexOf(10, start)) {
        consume(chunk.subarray(start, end));
        flush();
        start = end + 1;
      }
      consume(chunk.subarray(start));
    },
    finish() {
      clearInterval(timer);
      flush();
      checkTask();
      clear();
      try {
        fs.rmSync(statePath(), { force: true });
      } catch {
        // The status command ignores state left behind by dead processes.
      }
    },
  };
}
