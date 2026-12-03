import { mergeBlock } from './blocks.js';
import { hash, json, matchesManagedHash, normalizeEol, parseManifest } from './manifest.js';
import { entryFiles, initial, managed, manifestFile } from './files.js';

export function buildPlan({ read, template, version, prefix, language, command }) {
  const actions = [];
  const add = (file, before, contents, kind) => {
    const after = Buffer.from(contents);
    if (!before?.equals(after)) actions.push({ file, before, after, kind });
  };

  for (const file of entryFiles) {
    const current = read(file);
    const text = current?.toString('utf8');
    if (current && !Buffer.from(text).equals(current)) throw new Error('Invalid UTF-8 in ' + file);
    const result = mergeBlock(text, template(file.replace('.md', '.block.md')), file);
    add(file, current, result, !current ? 'create' : text.includes('<!-- ai-task-bridge:begin') ? 'replace-block' : 'append-block');
  }

  const previous = read(manifestFile);
  if (command === 'update' && !previous) throw new Error('Missing installation manifest. Run atb init first.');
  const old = previous ? parseManifest(previous) : { files: {} };
  const next = { version, files: {} };
  let conflict = false;
  for (const file of managed) {
    const current = read(file);
    const desired = normalizeEol(Buffer.from(template(file)));
    const normalized = current && normalizeEol(current);
    const upToDate = normalized?.equals(desired);
    if (current && !upToDate && !matchesManagedHash(current, normalized, old.files[file])) {
      conflict = true;
      const sidecar = file + '.atb-new';
      const candidate = read(sidecar);
      if (candidate && !normalizeEol(candidate).equals(desired)) {
        actions.push({ file: sidecar, kind: 'skip-conflict (existing candidate preserved)' });
      } else {
        actions.push({ file: sidecar, before: candidate, after: candidate ? undefined : desired, kind: 'skip-conflict' });
      }
      if (old.files[file]) next.files[file] = old.files[file];
      continue;
    }
    if (!upToDate) add(file, current, desired, current ? 'replace-managed' : 'create');
    next.files[file] = hash(desired);
  }

  for (const file of initial) {
    const current = read(file);
    if (file === '.ai/.gitignore' && current) {
      const ignore = current.toString('latin1');
      const existing = ignore.split(/\r?\n/).map(line => line.replace(/^\//, ''));
      const missing = template('.ai/backup.gitignore').trimEnd().split(/\r?\n/)
        .filter(rule => !existing.includes(rule));
      if (missing.length) {
        const eol = ignore.includes('\r\n') ? '\r\n' : '\n';
        const updated = ignore + (ignore && !ignore.endsWith('\n') ? eol : '') + missing.join(eol) + eol;
        add(file, current, Buffer.from(updated, 'latin1'), 'append-ignore');
      }
    } else if (!current) {
      const contents = file === '.ai/config.json'
        ? template(file).replace('{{version}}', version).replace('{{prefix}}', prefix).replace('{{userLanguage}}', language)
        : template(file === '.ai/.gitignore' ? '.ai/backup.gitignore' : file);
      add(file, undefined, contents, 'create');
    }
  }
  const manifest = Buffer.from(json(next));
  if (!previous || !normalizeEol(previous).equals(manifest)) {
    add(manifestFile, previous, manifest, previous ? 'replace-managed' : 'create');
  }
  return { actions, conflict };
}
