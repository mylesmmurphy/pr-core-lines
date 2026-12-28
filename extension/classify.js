// Sorts files into categories by path. People can change these, and add their own, in the
// settings (see settings.js).

// Files that match no category, unless GitHub says they are generated (see content.js).
const CORE = { id: 'core', name: 'Core', color: 'blue' };

// The first category that matches wins, so a README in a test folder counts as a test.
// Patterns are globs, one per line; globs.js explains the syntax. Colours are the names of
// GitHub's own data colours.
const DEFAULT_CATEGORIES = [
  {
    id: 'generated',
    name: 'Generated',
    color: 'gray',
    patterns: `# Lockfiles
package-lock.json
npm-shrinkwrap.json
yarn.lock
pnpm-lock.yaml
bun.lock
bun.lockb
deno.lock
Cargo.lock
Gemfile.lock
composer.lock
Podfile.lock
Package.resolved
pubspec.lock
mix.lock
flake.lock
poetry.lock
uv.lock
pdm.lock
Pipfile.lock
go.sum
go.work.sum
gradle.lockfile
packages.lock.json
.terraform.lock.hcl

# Generated code
__generated__/
generated/
*.generated.*
*_generated.*
zz_generated*
*.pb.{go,cc,h}
*.pb.gw.go
*_pb2.{py,pyi}
*_pb2_grpc.{py,pyi}
*.g.{dart,cs}
*.freezed.dart
*.{designer,Designer}.cs

# Build output and snapshots
*.min.{js,css}
*.{js,css}.map
*.snap`,
  },
  {
    id: 'tests',
    name: 'Tests',
    color: 'green',
    patterns: `# Test folders
test/
tests/
spec/
e2e/
__tests__/
__mocks__/
__fixtures__/
fixtures/
testdata/
testing/
androidTest/
integrationTest/
testFixtures/
*Tests/

# Test files
*.{test,spec}.*
*-{test,spec}.*
*_{test,spec}.*
test_*.py
conftest.py
*{Test,Tests}.{java,kt,kts,scala,groovy,cs,swift,php,m,mm}`,
  },
  {
    id: 'docs',
    name: 'Docs',
    color: 'orange',
    patterns: `/docs/
*.{md,mdx,rst,adoc}
LICENSE*
CHANGELOG*`,
  },
];

/** Returns a function that gives the id of a path's category. */
function createClassifier(categories) {
  const matchers = categories.map(({ id, patterns }) => ({ id, matches: createMatcher(patterns) }));
  return (path) => matchers.find((category) => category.matches(path))?.id ?? CORE.id;
}

/** Puts categories in the order the popover shows them: core first and generated last. */
function orderForDisplay(categories) {
  const isGenerated = (category) => category.id === 'generated';
  return [
    CORE,
    ...categories.filter((category) => !isGenerated(category)),
    ...categories.filter(isGenerated),
  ];
}

/**
 * Returns the categories with the number of files and lines in each.
 *
 * @param {{ path: string, added: number, deleted: number }[]} files
 * @param {{ id: string }[]} categories every category, including core
 * @param {(path: string) => string} classify from createClassifier
 * @param {Set<string>} generatedPaths files that GitHub says are generated. Only moves core files
 */
function addUpLines(files, categories, classify, generatedPaths) {
  const totals = new Map(
    categories.map((category) => [category.id, { ...category, files: 0, added: 0, deleted: 0 }]),
  );

  for (const file of files) {
    let id = classify(file.path);
    if (id === CORE.id && generatedPaths.has(file.path)) id = 'generated';

    const total = totals.get(id);
    total.files += 1;
    total.added += file.added;
    total.deleted += file.deleted;
  }
  return [...totals.values()];
}
