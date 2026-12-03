const begin = /^<!-- ai-task-bridge:begin v=\d+\.\d+\.\d+ .+ -->$/;
const end = '<!-- ai-task-bridge:end -->';
const importLine = /^[ \t]*@AGENTS\.md[ \t]*\r?$/gm;

export function inspectBlock(value, file) {
  const bom = value.startsWith('\uFEFF') ? '\uFEFF' : '';
  const content = value.slice(bom.length);
  const hits = [];
  let offset = 0;
  for (const [index, raw] of content.split('\n').entries()) {
    const line = raw.replace(/\r$/, '');
    if (line.includes('<!-- ai-task-bridge:')) {
      hits.push({ line, number: index + 1, offset, end: offset + line.length });
    }
    offset += raw.length + 1;
  }
  if (!hits.length) return { before: value, block: '', after: '' };
  if (hits.length !== 2 || !begin.test(hits[0].line) || hits[1].line !== end) {
    throw new Error(file + ': invalid managed markers at lines ' + hits.map(hit => hit.number).join(', '));
  }
  const start = hits[0].offset;
  const finish = hits[1].end;
  return { before: bom + content.slice(0, start), block: content.slice(start, finish), after: content.slice(finish), line: hits[0].number };
}

export function countImports(value) {
  return [...value.replace(/^\uFEFF/, '').matchAll(importLine)].length;
}

export function mergeBlock(current, template, file) {
  if (current === undefined) return template;
  const { before, block, after } = inspectBlock(current, file);
  const eol = (block || current).match(/\r?\n/)?.[0] ?? '\n';
  let body = template.replace(/\r?\n/g, '\n').trimEnd();
  if (file === 'CLAUDE.md' && (countImports(before) || countImports(after))) {
    body = body.replace(/^@AGENTS\.md\n(?:\n)?/m, '');
  }
  body = body.replaceAll('\n', eol);
  if (block) return before + body + after;
  const hasText = current.replace(/^\uFEFF/, '').length > 0;
  const gap = !hasText || current.endsWith(eol + eol) ? '' : current.endsWith(eol) ? eol : eol + eol;
  return current + gap + body + eol;
}
