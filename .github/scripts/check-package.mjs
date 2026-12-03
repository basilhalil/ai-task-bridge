import assert from 'node:assert/strict';
import fs from 'node:fs';

const [archive] = JSON.parse(fs.readFileSync(0, 'utf8'));
const files = archive.files.map(file => file.path);
const rootFiles = ['package.json', 'README.md', 'README.ar.md', 'LICENSE', 'CHANGELOG.md'];
for (const file of files) {
  assert.ok(rootFiles.includes(file) || /^(bin|src|templates)\//.test(file), 'Unexpected package file: ' + file);
}
for (const file of [...rootFiles, 'bin/atb.js', 'templates/.ai/backup.gitignore',
  'templates/.ai/tasks/.gitkeep', 'templates/.ai/assets/.gitkeep']) {
  assert.ok(files.includes(file), 'Missing package file: ' + file);
}
console.log('Package whitelist verified (' + files.length + ' files).');
