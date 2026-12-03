import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { acquireLock } from './apply.js';
import { agentCommand, autoConfig, criticalApproval, findAgent, invocation, validTaskId } from './agents.js';
import { read, safePath } from './files.js';
import { parseFrontmatter, routes, statuses } from './frontmatter.js';
import { checkpoint, recordRun } from './run-records.js';
import { watchProgress } from './run-progress.js';

const windows = process.platform === 'win32';

export function nextStep({ status, fixes, maxFixRounds }) {
  switch (status) {
    case 'READY':
    case 'IN_PROGRESS': return { step: 'EXECUTE', expected: ['TESTED', 'BLOCKED'] };
    case 'CHANGES_REQUESTED':
      return fixes >= maxFixRounds ? { code: 5 } : { step: 'FIX', expected: ['TESTED', 'BLOCKED'] };
    case 'TESTED': return { step: 'REVIEW', expected: ['DONE', 'CHANGES_REQUESTED'] };
    case 'DONE': return { code: 0 };
    case 'BLOCKED': return { code: 4 };
    case 'PLANNING': return { code: 1 };
    default: return { code: 4 };
  }
}

function readTask(root, file, id) {
  const data = read(root, file);
  if (!data) throw new Error('Missing task ' + file);
  const text = data.toString('utf8');
  const task = parseFrontmatter(text);
  if (task.id !== id || !routes.includes(task.route) || !statuses.includes(task.status)) {
    throw new Error('Task has invalid ID, route or status');
  }
  return { task, text };
}

function fileStem(id, token, step, agent, number) {
  return '.ai/.runs/' + id + '/' + token + '-' + number + '-' + step.toLowerCase() + '-' + agent;
}

function killTree(child) {
  if (!child.pid) return true;
  if (windows) {
    const tool = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'taskkill.exe');
    const result = spawnSync(tool, ['/pid', String(child.pid), '/t', '/f'], { windowsHide: true, timeout: 5000 });
    if (result.status === 0) return true;
    child.kill();
    return false;
  } else {
    try {
      process.kill(-child.pid, 'SIGKILL');
    } catch (error) {
      if (error.code !== 'ESRCH') {
        child.kill();
        return false;
      }
    }
    return true;
  }
}

async function runAgent(root, command, executable, logFile, timeout, signal, file, display) {
  const launch = invocation(executable, command.args);
  const log = safePath(root, logFile);
  fs.mkdirSync(path.dirname(log), { recursive: true, mode: 0o700 });
  const fd = fs.openSync(log, 'wx', 0o600);
  let progress;
  try {
    if (signal.aborted) return { reason: 'interrupted by ' + signal.reason, treeUnconfirmed: false };
    progress = watchProgress(root, file, display);
    return await new Promise(resolve => {
      const child = spawn(launch.executable, launch.args, {
        cwd: root, windowsHide: true, windowsVerbatimArguments: launch.windowsVerbatimArguments,
        detached: !windows, stdio: ['pipe', 'pipe', 'pipe'],
      });
      let failure;
      let treeUnconfirmed = false;
      let drainTimer;
      const stop = reason => {
        if (failure) return;
        failure = reason;
        if (drainTimer) return;
        treeUnconfirmed = !killTree(child);
        if (treeUnconfirmed) {
          failure += '; could not confirm agent tree stopped, lock retained';
          // Surviving descendants may still hold the agent's pipe handles open.
          child.stdout.destroy();
          child.stderr.destroy();
        }
      };
      const interrupt = () => stop('interrupted by ' + signal.reason);
      const writeLog = chunk => {
        try {
          let offset = 0;
          while (offset < chunk.length) offset += fs.writeSync(fd, chunk, offset, chunk.length - offset);
        } catch {
          stop('could not write agent log');
        }
      };
      child.stdout.on('data', chunk => {
        writeLog(chunk);
        progress.feed(chunk);
      });
      child.stderr.on('data', writeLog);
      const timer = setTimeout(() => stop('timeout'), timeout);
      child.once('exit', () => {
        clearTimeout(timer);
        // Let buffered output drain, even if a descendant keeps the pipes open.
        drainTimer = setTimeout(() => {
          child.stdout.destroy();
          child.stderr.destroy();
        }, 2000);
      });
      signal.addEventListener('abort', interrupt, { once: true });
      child.once('error', error => { failure ??= 'spawn failed (' + (error.code ?? 'unknown error') + ')'; });
      child.once('close', (code, childSignal) => {
        clearTimeout(timer);
        clearTimeout(drainTimer);
        signal.removeEventListener('abort', interrupt);
        resolve({ reason: failure ?? (code === 0 ? undefined : 'agent exited with ' + (childSignal ?? code)), treeUnconfirmed });
      });
      child.stdin.on('error', error => {
        if (error.code !== 'EPIPE' && error.code !== 'ERR_STREAM_DESTROYED') stop('could not send prompt');
      });
      child.stdin.end(command.prompt);
      if (signal.aborted) interrupt();
    });
  } finally {
    progress?.finish();
    fs.closeSync(fd);
  }
}

function approvalCount(text) {
  return checkpoint(text).split(/\r?\n/).filter(line => line.trim().replace(/^- /, '') === criticalApproval).length;
}

function printPreview(id, decision, settings, token) {
  const steps = [decision.step];
  if (decision.step !== 'REVIEW') steps.push('REVIEW');
  if (settings.maxFixRounds > 0 && decision.step !== 'FIX') steps.push('FIX');
  for (const [index, step] of steps.entries()) {
    const agent = step === 'REVIEW' ? settings.reviewer : settings.implementer;
    const executable = findAgent(agent);
    const stem = fileStem(id, token, step, agent, index + 1);
    const command = agentCommand(agent, step, id, stem + '.last.md', settings.reviewCommands);
    const launch = executable ? invocation(executable, command.args) : { executable: agent, args: command.args };
    console.log((index ? 'If needed: ' : '') + JSON.stringify([launch.executable, ...launch.args]) + ' > ' + stem + '.log');
    console.log('stdin:\n' + command.prompt.trimEnd());
    if (!executable) console.log(agent + ' is not on PATH.');
  }
}

export async function runTask(root, id, flags) {
  if (!validTaskId(id)) throw new Error('Expected a task ID such as ATB-0003');
  const config = JSON.parse(read(root, '.ai/config.json') ?? '{}');
  const settings = autoConfig(config.auto === undefined ? {} : config.auto, flags);
  const file = '.ai/tasks/' + id + '.md';
  let state = readTask(root, file, id);
  let decision = nextStep({ status: state.task.status, fixes: 0, maxFixRounds: settings.maxFixRounds });
  if (decision.code === 1) {
    console.error('Task plan is not ready.');
    return 1;
  }
  const token = new Date().toISOString().replace(/[:.]/g, '-') + '-' + randomUUID().slice(0, 8);
  if (flags['dry-run']) {
    if (decision.step) printPreview(id, decision, settings, token);
    else console.log('Task is ' + state.task.status + '. No agent would run.');
    return decision.code ?? 0;
  }
  const lock = acquireLock(root);
  const cancel = new AbortController();
  const interrupt = () => cancel.abort('SIGINT');
  const terminate = () => cancel.abort('SIGTERM');
  process.on('SIGINT', interrupt);
  process.on('SIGTERM', terminate);
  const start = performance.now();
  let fixes = 0;
  let steps = 0;
  let reason;
  let code;
  let restoreStatus;
  let treeUnconfirmed = false;
  let lastAgent;
  let route = state.task.route;
  try {
    state = readTask(root, file, id);
    route = state.task.route;
    const active = state.task.active_agent;
    if (active && active !== 'none') {
      const since = Date.parse(active.split('@')[1]);
      if (!Number.isFinite(since) || Date.now() - since <= 86_400_000) {
        console.error('Task already has an active_agent. Check its handover before running.');
        return 1;
      }
    }
    while (true) {
      decision = nextStep({ status: state.task.status, fixes, maxFixRounds: settings.maxFixRounds });
      if (decision.code !== undefined) {
        code = decision.code;
        break;
      }
      const { step, expected } = decision;
      const agent = step === 'REVIEW' ? settings.reviewer : settings.implementer;
      const executable = findAgent(agent);
      if (!executable) {
        reason = agent + ' is not on PATH';
        code = steps ? 4 : 1;
        break;
      }
      const previous = state;
      lastAgent = agent;
      steps++;
      if (step === 'FIX') fixes++;
      const stem = fileStem(id, token, step, agent, steps);
      const command = agentCommand(agent, step, id, stem + '.last.md', settings.reviewCommands);
      safePath(root, stem + '.last.md');
      const stepStart = performance.now();
      try {
        const result = await runAgent(root, command, executable, stem + '.log',
          settings.stepTimeoutMinutes * 60_000, cancel.signal, file, { id, agent, step, quiet: flags.quiet });
        reason = result.reason;
        treeUnconfirmed = result.treeUnconfirmed;
      } catch (error) {
        reason = error.message;
      }
      if (cancel.signal.aborted) reason ??= 'interrupted by ' + cancel.signal.reason;
      try {
        state = readTask(root, file, id);
        if (state.task.route !== route) reason ??= 'agent changed the task route';
        if (route === 'CRITICAL' && state.task.status === 'DONE') {
          restoreStatus = previous.task.status;
          reason ??= 'agent attempted DONE before CRITICAL user approval';
        }
      } catch (error) {
        reason ??= error.message;
        state = undefined;
      }
      const status = restoreStatus ?? state?.task.status ?? 'UNKNOWN';
      console.log('[' + steps + '] ' + agent + ' ' + step + ' ' + id + ' -> ' + status +
        ' (' + ((performance.now() - stepStart) / 1000).toFixed(1) + 's)');
      if (!reason && step === 'REVIEW' && route === 'CRITICAL' && status === 'TESTED' &&
          approvalCount(state.text) > approvalCount(previous.text)) {
        code = 6;
        break;
      }
      if (reason || status === previous.task.status || !expected.includes(status)) {
        reason ??= status === previous.task.status ? 'task status unchanged' : 'unexpected task status ' + status;
        code = 4;
        break;
      }
    }

    const status = restoreStatus ?? state?.task.status ?? 'UNKNOWN';
    const resume = 'npx ai-task-bridge run ' + id;
    if (code === 5) console.log('Fix round cap reached. Review the task before resuming: ' + resume);
    else if (code === 6) console.log('Awaiting user approval for the CRITICAL task.');
    else if (reason) console.error('Auto-run stopped: ' + reason + '. Resume with ' + resume);
    else if (code === 4) {
      const notes = checkpoint(state.text).trim();
      console.log('Task BLOCKED.' + (notes ? '\n' + notes : '') + '\nResume with ' + resume);
    } else if (code === 1) console.error('Task plan is not ready.');
    else console.log('Task DONE.');
    recordRun(root, lock, { id, route, settings, elapsed: (performance.now() - start) / 1000, fixes, status, file,
      note: reason ? 'auto-run stopped at ' + (decision.step ?? 'start') + ': ' + reason.replace(/[\r\n]+/g, ' ') +
        '; resume with ' + resume : undefined,
      restoreStatus, lastAgent: reason && !treeUnconfirmed ? lastAgent : undefined });
    const git = spawnSync('git', ['--no-optional-locks', 'status', '--porcelain'], {
      cwd: root, encoding: 'utf8', windowsHide: true, timeout: 5000,
    });
    if (git.status === 0 && git.stdout.trim()) {
      console.log('Changes are uncommitted — review with git status / git diff, then commit.');
    }
    return code;
  } finally {
    process.removeListener('SIGINT', interrupt);
    process.removeListener('SIGTERM', terminate);
    lock.release({ preserve: treeUnconfirmed });
  }
}
