import fs from 'node:fs';
import path from 'node:path';

const windows = process.platform === 'win32';
const names = ['codex', 'claude'];
const reviewDefaults = ['npm test'];
const defaults = { implementer: 'codex', reviewer: 'claude', maxFixRounds: 2, stepTimeoutMinutes: 45,
  reviewCommands: reviewDefaults };

export function autoConfig(config = {}, flags = {}) {
  if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('Invalid auto config');
  const settings = { ...defaults, ...config };
  if (!Array.isArray(settings.reviewCommands) || settings.reviewCommands.some(command =>
    typeof command !== 'string' || !command || command !== command.trim() || command.length > 200 ||
    /[\r\n\0\u2028\u2029;&|`<>*()]/.test(command))) {
    throw new Error('Invalid auto.reviewCommands: expected an array of single commands up to 200 characters');
  }
  for (const [flag, key] of Object.entries({ implementer: 'implementer', reviewer: 'reviewer',
    'max-fix-rounds': 'maxFixRounds', timeout: 'stepTimeoutMinutes' })) {
    if (flags[flag] !== undefined) {
      const value = flags[flag];
      settings[key] = key === flag ? value : value.trim() ? Number(value) : NaN;
    }
  }
  if (!names.includes(settings.implementer) || !names.includes(settings.reviewer) || settings.implementer === settings.reviewer) {
    throw new Error('Auto-run needs distinct implementer and reviewer roles (codex or claude)');
  }
  if (!Number.isSafeInteger(settings.maxFixRounds) || settings.maxFixRounds < 0) {
    throw new Error('maxFixRounds must be a non-negative integer');
  }
  const timeoutMs = settings.stepTimeoutMinutes * 60_000;
  if (typeof settings.stepTimeoutMinutes !== 'number' || !Number.isFinite(timeoutMs) || timeoutMs < 1 || timeoutMs > 2_147_483_647) {
    throw new Error('stepTimeoutMinutes is outside the supported timer range');
  }
  return settings;
}

export function findAgent(name) {
  const extensions = windows ? ['.exe', '.cmd', '.bat'] : [''];
  for (const entry of (process.env.PATH ?? '').split(path.delimiter)) {
    const directory = entry.replace(/^"|"$/g, '');
    if (!path.isAbsolute(directory)) continue;
    for (const extension of extensions) {
      const candidate = path.resolve(directory, name + extension);
      try {
        if (!fs.statSync(candidate).isFile()) continue;
        fs.accessSync(candidate, windows ? fs.constants.F_OK : fs.constants.X_OK);
        return candidate;
      } catch {
        // Continue searching PATH for an executable.
      }
    }
  }
}

export const criticalApproval = 'Review: approved, awaiting user approval';
export const validTaskId = id => typeof id === 'string' && /^[A-Z][A-Z0-9]{1,5}-\d{4}$/.test(id);

export function agentCommand(agent, step, id, lastMessage, reviewCommands = reviewDefaults) {
  if (!names.includes(agent) || !['EXECUTE', 'FIX', 'REVIEW'].includes(step) || !validTaskId(id)) {
    throw new Error('Invalid agent, step or task ID');
  }
  const review = step === 'REVIEW';
  const prompt = [
    step + ' ' + id,
    'Follow .ai/protocol/' + (review ? 'review' : 'execute') + '.md.',
    'This is a non-interactive run. Never push, publish, deploy, rewrite history, or delete user files.',
    'Leave TASKS.md generation to the orchestrator. Release active_agent when handing off.',
    ...(review ? [
      'Edit only this task file. Do not edit code or claim a visual review.',
      'Set DONE or CHANGES_REQUESTED. For CRITICAL, never set DONE: on approval leave TESTED and add the following line verbatim to the Checkpoint:',
      criticalApproval,
    ] : [
      'Do not commit, stage, or modify `.git`. Leave all changes in the working tree; the user commits after review.',
      'Never ask a user question. If blocked, write the reason in the Checkpoint and set BLOCKED.',
      'Finish by setting TESTED or BLOCKED.',
    ]),
  ].join('\n') + '\n';
  if (agent === 'codex') {
    return { args: ['-a', 'never', 'exec', '--json', '--sandbox', 'workspace-write',
      '-c', 'sandbox_workspace_write.network_access=false', '-o', lastMessage, '-'], prompt };
  }
  const readTools = ['Read', 'Grep', 'Glob'];
  const editPath = review ? '/.ai/tasks/' + id + '.md' : '/**';
  const shell = [...reviewCommands.map(command => 'Bash(' + command + ')'),
    'Bash(git diff --no-ext-diff*)', 'Bash(git status*)', 'Bash(git log*)'];
  const allowed = [...readTools, 'Edit(' + editPath + ')', ...shell];
  if (!review) allowed.push('Write(' + editPath + ')');
  return {
    args: ['-p', '--output-format', 'stream-json', '--verbose', '--permission-mode', 'dontAsk', '--no-session-persistence',
      '--setting-sources', '', '--strict-mcp-config', '--tools',
      [...readTools, 'Edit', ...(!review ? ['Write'] : []), 'Bash'].join(','),
      '--allowedTools', ...allowed, '--disallowedTools', 'Bash(git push*)', 'Bash(npm publish*)'],
    prompt,
  };
}

export function invocation(executable, args) {
  if (!windows || !/\.(?:cmd|bat)$/i.test(executable)) return { executable, args };
  // Only the resolved shim and generated arguments reach cmd.exe. The prompt goes via stdin.
  const words = [executable, ...args];
  if (words.some(word => /["%\r\n\0]/.test(word))) {
    throw new Error('Unsupported character in Windows agent shim path or arguments');
  }
  const command = '"' + words.map(word => '"' + word + '"').join(' ') + '"';
  return { executable: process.env.ComSpec || 'cmd.exe', args: ['/d', '/v:off', '/s', '/c', command],
    windowsVerbatimArguments: true };
}
