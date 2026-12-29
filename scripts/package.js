// Makes the zip for the Chrome Web Store: exactly the committed extension folder, nothing else.

const { execFileSync } = require('node:child_process');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { version } = require('../extension/manifest.json');

const root = join(__dirname, '..');
const file = join('dist', `pr-core-lines-${version}.zip`);
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });

if (git('status', '--porcelain', '--', 'extension')) {
  console.error('The extension folder has uncommitted changes. Commit or undo them first.');
  process.exit(1);
}

mkdirSync(join(root, 'dist'), { recursive: true });
git('archive', '--format=zip', `--output=${file}`, 'HEAD:extension');
console.log(`Made ${file}`);
