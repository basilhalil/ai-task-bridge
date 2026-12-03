import fs from 'node:fs';
import { parseFrontmatter, routes, statuses } from './frontmatter.js';
import { read, safePath } from './files.js';

const escapeCell = value => (value || '-').replaceAll('\\', '\\\\').replaceAll('|', '\\|').replace(/[\r\n]+/g, ' ');

export function collectTasks(root) {
  const records = [];
  const errors = [];
  const seen = new Set();
  const directory = safePath(root, '.ai/tasks');
  for (const name of (fs.existsSync(directory) ? fs.readdirSync(directory).sort() : [])) {
    if (!name.endsWith('.md')) continue;
    const file = '.ai/tasks/' + name;
    try {
      const task = parseFrontmatter(read(root, file).toString('utf8'));
      if (!/^[A-Z][A-Z0-9]{1,5}-\d{4}$/.test(task.id ?? '') || !task.title) throw new Error('Invalid task ID or title');
      if (seen.has(task.id)) errors.push(file + ': duplicate task ID ' + task.id);
      seen.add(task.id);
      if (!routes.includes(task.route)) errors.push(file + ': invalid route');
      if (!statuses.includes(task.status)) errors.push(file + ': invalid status');
      records.push({ file, task });
    } catch {
      errors.push(file + ': invalid task front matter');
    }
  }
  records.sort((a, b) => a.task.id.localeCompare(b.task.id));
  return { records, errors };
}

export function formatIndex(records) {
  const columns = ['id', 'title', 'route', 'status', 'planner', 'implementer', 'updated'];
  const heading = '# Tasks Index\n\n| ID | Title | Route | Status | Planner | Implementer | Updated |\n| --- | --- | --- | --- | --- | --- | --- |\n';
  return heading + records.map(({ task }) => '| ' + columns.map(key => escapeCell(task[key])).join(' | ') + ' |\n').join('');
}
