const test = require('node:test');
const assert = require('node:assert/strict');
const { loadScripts } = require('./load-scripts.js');

const { createMatcher, tokenizeLine } = loadScripts(
  ['globs.js'],
  ['createMatcher', 'tokenizeLine'],
);

function check(globs, { matches = [], misses = [] }) {
  const isMatch = createMatcher(globs.join('\n'));
  for (const path of matches) assert.equal(isMatch(path), true, `${globs} should match ${path}`);
  for (const path of misses) assert.equal(isMatch(path), false, `${globs} should miss ${path}`);
}

test('a name matches files and folders anywhere', () => {
  check(['*.md'], {
    matches: ['README.md', 'src/deep/notes.md', '.md'],
    misses: ['README.mdx', 'README', 'readme.MD', 'READMExmd'],
  });
  check(['vendor'], {
    matches: ['vendor', 'vendor/a.go', 'src/vendor/b/c.go'],
    misses: ['vendors/a.go', 'src/my-vendor/a.go'],
  });
});

test('a trailing slash matches only what is inside a folder', () => {
  check(['tests/'], {
    matches: ['tests/a.js', 'src/tests/deep/a.js'],
    misses: ['tests', 'src/tests', 'contests/a.js', 'tests.js'],
  });
});

test('a slash anywhere else starts from the top of the repo', () => {
  check(['/docs/'], { matches: ['docs/a.html'], misses: ['src/docs/a.go'] });
  check(['src/gen/'], { matches: ['src/gen/a.go'], misses: ['app/src/gen/a.go'] });
});

test('* and ? stay within one name, and ** crosses folders', () => {
  check(['src/*.js'], { matches: ['src/a.js'], misses: ['src/lib/a.js'] });
  check(['v?.txt'], { matches: ['v1.txt'], misses: ['v.txt', 'v12.txt'] });
  check(['src/**/*.js'], { matches: ['src/a.js', 'src/lib/deep/a.js'], misses: ['a.js'] });
  check(['**/gen/api.ts'], { matches: ['gen/api.ts', 'a/b/gen/api.ts'], misses: ['regen/api.ts'] });
});

test('repeating **/ means the same as writing it once, and stays fast', () => {
  const matches = createMatcher(`${'**/'.repeat(30)}x.ts`);
  assert.equal(matches('a/b/x.ts'), true);
  assert.equal(matches(`${'a/'.repeat(60)}y.ts`), false);
});

test('braces list alternatives', () => {
  check(['*{Test,Tests}.{java,kt}'], {
    matches: ['UserTest.java', 'a/UserTests.kt'],
    misses: ['UserTest.js', 'Latest.java', 'Test.java.txt'],
  });
});

test('other characters are ordinary', () => {
  check(['pages/[id].tsx', 'a+b(c).js', 'open{brace'], {
    matches: ['pages/[id].tsx', 'a+b(c).js', 'open{brace'],
    misses: ['pages/i.tsx', 'aab(c).js'],
  });
});

test('! makes an exception, and the last matching line wins', () => {
  check(['tests/', '!tests/helpers/', 'tests/helpers/fake.js'], {
    matches: ['tests/a.js', 'tests/helpers/fake.js'],
    misses: ['tests/helpers/run.js'],
  });
});

test('ignores blank lines, comments and spaces around a glob', () => {
  check(['', '  ', '# *.js', '  *.ts  '], { matches: ['a.ts'], misses: ['a.js', '# a.js', ''] });
  check([], { misses: ['a.js'] });
});

test('splits a line into the pieces to colour', () => {
  const describe = (line) => tokenizeLine(line).map(({ kind, text }) => `${kind} ${text}`);

  assert.deepEqual(describe('  # *.js'), ['comment   # *.js']);
  assert.deepEqual(describe('!src/**/*.{js,ts}'), [
    'exception !',
    'plain src/',
    'wildcard **',
    'plain /',
    'wildcard *',
    'plain .',
    'wildcard {js,ts}',
  ]);
  assert.deepEqual(describe('a!b#c[d]{e'), ['plain a!b#c[d]{e']);
  assert.deepEqual(describe(''), []);
});
