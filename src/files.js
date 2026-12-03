import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const version = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url))).version;
export const manifestFile = '.ai/.atb-manifest.json';
export const managed = [
  '.ai/PROTOCOL.md', '.ai/protocol/plan.md', '.ai/protocol/execute.md',
  '.ai/protocol/review.md', '.ai/TASK_TEMPLATE.md',
];
export const initial = [
  '.ai/config.json', '.ai/PROJECT.md', '.ai/TASKS.md', '.ai/METRICS.md',
  '.ai/.gitignore', '.ai/tasks/.gitkeep', '.ai/assets/.gitkeep',
];
export const entryFiles = ['AGENTS.md', 'CLAUDE.md'];
export const template = file => fs.readFileSync(new URL('../templates/' + file, import.meta.url), 'utf8');

export function target(directory) {
  const root = fs.realpathSync(directory);
  const home = fs.realpathSync(os.homedir());
  if (root === path.parse(root).root || path.relative(root, home) === '') {
    throw new Error('Choose a project directory outside the filesystem root and home directory targets');
  }
  if (!fs.statSync(root).isDirectory()) throw new Error('Target must be a directory');
  return root;
}

export function safePath(root, relative) {
  const parts = relative.split('/');
  if (parts.some(part => !part || part === '.' || part === '..' || /[\\:\0]/.test(part))) {
    throw new Error('Invalid relative path: ' + relative);
  }
  let current = root;
  for (const [index, part] of parts.entries()) {
    current = path.join(current, part);
    const stats = fs.lstatSync(current, { throwIfNoEntry: false });
    if (stats?.isSymbolicLink()) throw new Error('Symbolic link is outside the supported layout: ' + relative);
    if (stats && index < parts.length - 1 && !stats.isDirectory()) throw new Error('Expected directory: ' + current);
  }
  return current;
}

export function read(root, relative) {
  const file = safePath(root, relative);
  const stats = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!stats) return undefined;
  if (!stats.isFile()) throw new Error('Expected regular file: ' + relative);
  return fs.readFileSync(file);
}
