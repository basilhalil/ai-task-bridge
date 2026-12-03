import { spawnSync } from 'node:child_process';

const shared = ['AGENTS.md', 'CLAUDE.md', '.ai/PROTOCOL.md', '.ai/TASK_TEMPLATE.md',
  '.ai/config.json', '.ai/PROJECT.md', '.ai/TASKS.md', '.ai/METRICS.md',
  '.ai/protocol/plan.md', '.ai/protocol/execute.md', '.ai/protocol/review.md', '.ai/.atb-manifest.json', '.ai/tasks/', '.ai/assets/'];

export function gitWarnings(root) {
  const git = args => spawnSync('git', args, { cwd: root, encoding: 'utf8', windowsHide: true });
  if (git(['--version']).error?.code === 'ENOENT') return [];
  if (git(['rev-parse', '--is-inside-work-tree']).stdout?.trim() !== 'true') return ['No Git repository'];
  const ignored = git(['check-ignore', '--no-index', '--', ...shared]);
  return ignored.status === 0 ? ['Git-ignored shared paths: ' + ignored.stdout.trim().split(/\r?\n/).join(', ')] : [];
}

export function printDiagnostics(entries, label, stream) {
  const color = stream.isTTY && process.env.NO_COLOR === undefined;
  const tag = color ? (label === 'Error' ? '\x1b[31m' : '\x1b[33m') + label + '\x1b[0m' : label;
  for (const entry of entries) stream.write(tag + ': ' + entry + '\n');
}
