import path from 'node:path';
import { parseArgs } from 'node:util';
import { createInterface } from 'node:readline/promises';
import { apply, backupFolder } from './apply.js';
import { diagnose } from './doctor.js';
import { read, target, template, version } from './files.js';
import { buildPlan } from './plan.js';
import { derivePrefix, hasLatinLetters, validLanguage, validPrefix } from './prefix.js';
import { runTask } from './run.js';
import { collectTasks, formatIndex, runningSteps } from './status.js';
import { gitWarnings, printDiagnostics } from './term.js';

const help = 'AI Task Bridge ' + version + '\n\n' +
  '  atb init [--prefix X] [--lang LANG] [--dir DIR] [--dry-run] [--yes]\n' +
  '  atb update [--dry-run] [--yes]\n' +
  '  atb doctor [--budget]\n' +
  '  atb status [--write]\n' +
  '  atb run <ID> [--dry-run] [--quiet] [--implementer AGENT] [--reviewer AGENT] [--max-fix-rounds N] [--timeout MINUTES]\n' +
  '  atb --version | help';
const writeOptions = { 'dry-run': { type: 'boolean' }, yes: { type: 'boolean' } };
const options = {
  init: { ...writeOptions, prefix: { type: 'string' }, lang: { type: 'string' }, dir: { type: 'string' } },
  update: writeOptions,
  doctor: { budget: { type: 'boolean' } },
  status: { write: { type: 'boolean' } },
  run: { 'dry-run': { type: 'boolean' }, quiet: { type: 'boolean' }, implementer: { type: 'string' }, reviewer: { type: 'string' },
    'max-fix-rounds': { type: 'string' }, timeout: { type: 'string' } },
};

export async function main([command = 'help', ...args]) {
  if (!args.length && ['help', '--help', '--version'].includes(command)) {
    console.log(command === '--version' ? version : help);
    return 0;
  }
  if (!Object.hasOwn(options, command)) throw new Error('Unknown command. Run atb help.');
  const { values, positionals } = parseArgs({ args, options: options[command], allowPositionals: command === 'run' });
  const root = target(values.dir ?? process.cwd());
  if (command === 'run') {
    if (positionals.length !== 1) throw new Error('Usage: atb run <ID>');
    return runTask(root, positionals[0], values);
  }
  if (command === 'doctor') {
    const { errors, warnings, bytes } = diagnose(root, values.budget);
    printDiagnostics(errors, 'Error', process.stderr);
    printDiagnostics(warnings, 'Warning', process.stderr);
    console.log('Always-loaded content: ' + bytes + ' / 8192 bytes');
    return errors.length ? 1 : 0;
  }
  if (command === 'status') {
    const { records, errors } = collectTasks(root);
    printDiagnostics(errors, 'Error', process.stderr);
    if (errors.length) return 1;
    const index = formatIndex(records);
    process.stdout.write(index);
    for (const step of runningSteps(root, records)) console.log(step);
    if (values.write) {
      const file = '.ai/TASKS.md';
      const before = read(root, file);
      const after = Buffer.from(index);
      if (!before?.equals(after)) apply(root, [{ file, before, after }], backupFolder());
    }
    return 0;
  }
  const folder = path.basename(root);
  const prefix = values.prefix ?? derivePrefix(folder);
  const language = values.lang ?? 'en';
  if (!validPrefix(prefix)) throw new Error('Invalid prefix. Use 2-6 uppercase letters or digits, starting with a letter.');
  if (!validLanguage(language)) throw new Error('Invalid language tag.');
  const readFile = file => read(root, file);
  const { actions, conflict } = buildPlan({ read: readFile, template, command, version, prefix, language });
  console.log('AI Task Bridge ' + version + ' - ' + command + ' in ' + root);
  if (values.prefix === undefined && !hasLatinLetters(folder) &&
      actions.some(({ file, kind }) => file === '.ai/config.json' && kind === 'create')) {
    console.log('Prefix ATB was used because the folder name has no Latin letters; pass --prefix to choose one.');
  }
  printDiagnostics(gitWarnings(root), 'Warning', process.stderr);
  for (const { file, kind } of actions) {
    console.log('  ' + kind + '  ' + file + (file === '.ai/config.json' ? ' (prefix ' + prefix + ', language ' + language + ')' : ''));
  }
  if (!actions.length) {
    console.log('No changes planned.');
    return 0;
  }
  if (values['dry-run']) return 0;
  const backup = backupFolder();
  if (actions.some(action => action.before && action.after)) console.log('Backup -> ' + backup + '/');
  if (actions.some(action => action.after) && !values.yes) {
    if (!process.stdin.isTTY || !process.stdout.isTTY) {
      console.error('Confirmation required. Re-run with --yes to apply this plan.');
      return 2;
    }
    const prompt = createInterface({ input: process.stdin, output: process.stdout });
    try {
      if (!/^y(?:es)?$/i.test((await prompt.question('Proceed? [y/N] ')).trim())) return 2;
    } finally {
      prompt.close();
    }
  }
  apply(root, actions, backup);
  if (conflict) {
    console.error('Conflict: compare the .atb-new files with your local files.');
    return 3;
  }
  if (command === 'update') {
    console.log('OK Updated.');
  } else if (language.toLowerCase().split('-')[0] === 'ar') {
    console.log('تم التثبيت. الخطوات التالية:\n' +
      '  1. اطلب من Claude تعبئة .ai/PROJECT.md.\n' +
      '  2. أرسل إلى Claude: خطط <الميزة>.\n' +
      '  3. أرسل إلى Codex: نفذ <رقم المهمة>.');
  } else {
    console.log('OK Installed. Next:\n' +
      '  1. Ask Claude to fill .ai/PROJECT.md from this repo.\n' +
      '  2. Ask Claude: PLAN: <feature>.\n' +
      '  3. Ask Codex: EXECUTE <task ID>.');
  }
  return 0;
}
