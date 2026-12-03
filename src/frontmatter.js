export const statuses = ['PLANNING', 'READY', 'IN_PROGRESS', 'TESTED', 'DONE', 'BLOCKED', 'CHANGES_REQUESTED'];
export const routes = ['FAST', 'STANDARD', 'DESIGN', 'CRITICAL', 'RESUME'];

export function parseFrontmatter(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const end = lines.indexOf('---', 1);
  if (lines[0] !== '---' || end < 0) throw new Error('Missing or unclosed front matter');
  const entries = Object.create(null);
  for (const [index, line] of lines.slice(1, end).entries()) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    const match = /^([a-z_][a-z_0-9]*):[ \t]*(.*)$/.exec(line);
    if (!match || Object.hasOwn(entries, match[1])) throw new Error('Invalid front matter at line ' + (index + 2));
    const value = match[2].trim();
    entries[match[1]] = value.startsWith('"') ? JSON.parse(value) :
      value.startsWith("'") && value.endsWith("'") ? value.slice(1, -1).replaceAll("''", "'") : value;
    if (typeof entries[match[1]] !== 'string') throw new Error('Expected a string at line ' + (index + 2));
  }
  return entries;
}
