const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

/**
 * Runs extension scripts the way Chrome does, in order and in one shared scope,
 * then returns the functions and constants asked for.
 */
function loadScripts(files, names) {
  for (const file of files) {
    const filename = path.join(__dirname, '..', 'extension', file);
    vm.runInThisContext(readFileSync(filename, 'utf8'), { filename });
  }
  return Object.fromEntries(names.map((name) => [name, vm.runInThisContext(name)]));
}

module.exports = { loadScripts };
