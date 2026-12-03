import fs from 'node:fs';
import { autoConfig, findAgent } from './agents.js';
import { inspectBlock, countImports } from './blocks.js';
import { entryFiles, managed, manifestFile, read, safePath, version } from './files.js';
import { parseManifest } from './manifest.js';
import { validLanguage, validPrefix } from './prefix.js';
import { collectTasks, formatIndex } from './status.js';
import { gitWarnings } from './term.js';

const secret = /\b(?:sk-[A-Za-z0-9_-]{12,}|ghp_[A-Za-z0-9]{16,}|AKIA[A-Z0-9]{16}|xox[bp]-[A-Za-z0-9-]{10,})\b|-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/;

export function secretFindings(contents, file, firstLine = 1) {
  return contents.split('\n').flatMap((line, index) =>
    secret.test(line) ? [file + ':' + (firstLine + index) + ': possible secret [masked]'] : []);
}

function scan(root, directory, errors) {
  for (const item of fs.readdirSync(safePath(root, directory), { withFileTypes: true })) {
    if (item.isSymbolicLink()) continue;
    const file = directory + '/' + item.name;
    if (item.isDirectory()) scan(root, file, errors);
    if (item.isFile()) errors.push(...secretFindings(read(root, file).toString('utf8'), file));
  }
}

export function diagnose(root, budget) {
  const errors = [];
  const warnings = gitWarnings(root);
  const required = [...entryFiles, ...managed, manifestFile, '.ai/config.json', '.ai/PROJECT.md',
    '.ai/TASKS.md', '.ai/METRICS.md', '.ai/.gitignore'];
  const contents = new Map();
  for (const file of required) {
    try {
      const current = read(root, file);
      if (!current) errors.push('Missing ' + file);
      else contents.set(file, current.toString('utf8'));
    } catch (error) {
      errors.push(error.message);
    }
  }
  for (const directory of ['.ai/tasks', '.ai/assets']) {
    try {
      if (!fs.lstatSync(safePath(root, directory), { throwIfNoEntry: false })?.isDirectory()) {
        errors.push('Missing directory ' + directory);
      }
    } catch (error) {
      errors.push(error.message);
    }
  }
  let bytes = Buffer.byteLength(contents.get('.ai/PROTOCOL.md') ?? '');
  for (const file of entryFiles) {
    const value = contents.get(file);
    if (value === undefined) continue;
    try {
      const { block, line } = inspectBlock(value, file);
      if (!block) errors.push('Missing managed block in ' + file);
      bytes += Buffer.byteLength(block);
      errors.push(...secretFindings(block, file, line));
      if (file === 'CLAUDE.md' && countImports(value) > 1) warnings.push('Duplicate @AGENTS.md imports in CLAUDE.md');
    } catch (error) {
      errors.push(error.message);
    }
  }
  if (contents.has('.ai/config.json')) {
    try {
      const config = JSON.parse(contents.get('.ai/config.json'));
      if (!/^\d+\.\d+\.\d+$/.test(config.version ?? '') || !validPrefix(config.prefix) ||
          !validLanguage(config.userLanguage)) throw new Error();
      if (config.auto !== undefined) {
        const { implementer, reviewer } = autoConfig(config.auto);
        for (const name of [implementer, reviewer]) {
          if (!findAgent(name, root)) warnings.push('Auto-run agent ' + name + ' is not on PATH');
        }
      }
    } catch {
      errors.push('Invalid .ai/config.json');
    }
  }
  if (contents.has(manifestFile)) {
    try {
      if (parseManifest(contents.get(manifestFile)).version !== version) warnings.push('Installed manifest version differs from CLI version');
    } catch {
      errors.push('Invalid ' + manifestFile);
    }
  }
  try {
    const tasks = collectTasks(root);
    errors.push(...tasks.errors);
    if (contents.has('.ai/TASKS.md') &&
        contents.get('.ai/TASKS.md').replace(/\r\n/g, '\n') !== formatIndex(tasks.records)) {
      warnings.push('.ai/TASKS.md differs from tasks. Run atb status --write.');
    }
    for (const { file, task } of tasks.records) {
      const updated = Date.parse(task.active_agent?.split('@')[1] ?? task.updated);
      if (task.active_agent && task.active_agent !== 'none' &&
          Date.now() - (Number.isFinite(updated) ? updated : fs.statSync(safePath(root, file)).mtimeMs) > 86_400_000) {
        warnings.push(file + ': active_agent is stale');
      }
    }
    if (fs.existsSync(safePath(root, '.ai'))) scan(root, '.ai', errors);
  } catch (error) {
    errors.push(error.message);
  }
  if (bytes > 8192) (budget ? errors : warnings).push('Always-loaded content exceeds 8192 bytes (' + bytes + ')');
  return { errors, warnings, bytes };
}
