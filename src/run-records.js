import { apply, backupFolder } from './apply.js';
import { read } from './files.js';
import { collectTasks, formatIndex } from './status.js';

export function checkpoint(text) {
  const section = text.split(/^## /m).find(part => /^Checkpoint[ \t]*\r?\n/.test(part));
  return section?.replace(/^Checkpoint[ \t]*\r?\n/, '') ?? '';
}

function appendNote(text, note) {
  const lines = text.split(/(?<=\n)/);
  const start = lines.findIndex(line => /^## Checkpoint\s*$/.test(line));
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  if (start < 0) return text.trimEnd() + eol + eol + '## Checkpoint' + eol + '- ' + note + eol;
  const end = lines.findIndex((line, index) => index > start && /^## /.test(line));
  const boundary = end < 0 ? lines.length : end;
  return lines.slice(0, boundary).join('').trimEnd() + eol + '- ' + note + eol +
    (end < 0 ? '' : eol + lines.slice(boundary).join(''));
}

const heading = '## Auto-run metrics';
const table = '| Task | Route | Implementer | Reviewer | Elapsed seconds | Fix rounds | Final status | Usage |\n' +
  '| --- | --- | --- | --- | --- | --- | --- | --- |\n';

export function recordRun(root, lock, { id, route, settings, elapsed, fixes, status, file, note, restoreStatus, lastAgent }) {
  const actions = [];
  const add = (file, before, after) => {
    const bytes = Buffer.from(after);
    if (!before?.equals(bytes)) actions.push({ file, before, after: bytes });
  };
  const task = read(root, file);
  if (task && note) {
    let text = task.toString('utf8');
    const end = text.search(/^---[ \t]*\r?$/m);
    const close = text.slice(end + 3).search(/^---[ \t]*\r?$/m);
    if (end >= 0 && close >= 0) {
      const boundary = end + 3 + close;
      let frontmatter = text.slice(0, boundary);
      if (restoreStatus) frontmatter = frontmatter.replace(/^status:[^\r\n]*/m, 'status: ' + restoreStatus);
      if (lastAgent) {
        const owned = new RegExp('^active_agent:[ \\t]*' + lastAgent + '@[^\\r\\n]*', 'im');
        frontmatter = frontmatter.replace(owned, 'active_agent: none');
      }
      text = frontmatter + text.slice(boundary);
    }
    add(file, task, appendNote(text, note));
  }
  const metricsPath = '.ai/METRICS.md';
  const before = read(root, metricsPath);
  const metrics = before?.toString('utf8') ?? '# Metrics\n';
  const eol = metrics.includes('\r\n') ? '\r\n' : '\n';
  const row = '| ' + [id, route, settings.implementer, settings.reviewer, elapsed.toFixed(2), fixes, status, '—'].join(' | ') + ' |';
  // The existing manual metrics table has a different schema.
  const sections = metrics.split(/(?=^## )/m);
  const index = sections.findIndex(section => section.split(/\r?\n/, 1)[0] === heading);
  if (index < 0) {
    const gap = metrics.endsWith(eol + eol) ? '' : metrics.endsWith(eol) ? eol : eol + eol;
    sections.push(gap + heading + eol + eol + table.replaceAll('\n', eol) + row + eol);
  } else {
    sections[index] = sections[index].trimEnd() + eol + row + eol + (index < sections.length - 1 ? eol : '');
  }
  add(metricsPath, before, sections.join(''));
  const { records, errors } = collectTasks(root);
  if (!errors.length) {
    const record = records.find(record => record.file === file);
    if (record && restoreStatus) record.task.status = status;
    const index = '.ai/TASKS.md';
    add(index, read(root, index), formatIndex(records));
  }
  apply(root, actions, backupFolder(), lock);
}
