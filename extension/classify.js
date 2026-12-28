// Sorts files into groups by path. Edit DEFAULT_GLOBS to change what goes where;
// globs.js explains the syntax.

// The first group with a matching glob wins, so a README in a test folder counts as a test.
// Files that match nothing are core, unless GitHub says they are generated (see content.js).
const DEFAULT_GLOBS = {
  generated: [
    '# Lockfiles',
    'package-lock.json',
    'npm-shrinkwrap.json',
    'yarn.lock',
    'pnpm-lock.yaml',
    'bun.lock',
    'bun.lockb',
    'deno.lock',
    'Cargo.lock',
    'Gemfile.lock',
    'composer.lock',
    'Podfile.lock',
    'Package.resolved',
    'pubspec.lock',
    'mix.lock',
    'flake.lock',
    'poetry.lock',
    'uv.lock',
    'pdm.lock',
    'Pipfile.lock',
    'go.sum',
    'go.work.sum',
    'gradle.lockfile',
    'packages.lock.json',
    '.terraform.lock.hcl',

    '# Generated code',
    '__generated__/',
    'generated/',
    '*.generated.*',
    '*_generated.*',
    'zz_generated*',
    '*.pb.{go,cc,h}',
    '*.pb.gw.go',
    '*_pb2.{py,pyi}',
    '*_pb2_grpc.{py,pyi}',
    '*.g.{dart,cs}',
    '*.freezed.dart',
    '*.{designer,Designer}.cs',

    '# Build output and snapshots',
    '*.min.{js,css}',
    '*.{js,css}.map',
    '*.snap',
  ],

  tests: [
    '# Test folders',
    'test/',
    'tests/',
    'spec/',
    'e2e/',
    '__tests__/',
    '__mocks__/',
    '__fixtures__/',
    'fixtures/',
    'testdata/',
    'testing/',
    'androidTest/',
    'integrationTest/',
    'testFixtures/',
    '*Tests/',

    '# Test files',
    '*.{test,spec}.*',
    '*-{test,spec}.*',
    '*_{test,spec}.*',
    'test_*.py',
    'conftest.py',
    '*{Test,Tests}.{java,kt,kts,scala,groovy,cs,swift,php,m,mm}',
  ],

  docs: ['/docs/', '*.{md,mdx,rst,adoc}', 'LICENSE*', 'CHANGELOG*'],
};

/** Returns a function that gives a path's group: "generated", "tests", "docs" or "core". */
function createClassifier(globsByGroup) {
  const groups = Object.entries(globsByGroup).map(([name, globs]) => ({
    name,
    matches: createMatcher(globs),
  }));

  return (path) => groups.find((group) => group.matches(path))?.name ?? 'core';
}

/**
 * Adds up the files and lines in each group.
 *
 * @param {{ path: string, added: number, deleted: number }[]} files
 * @param {(path: string) => string} classify from createClassifier
 * @param {Set<string>} generatedPaths files that GitHub says are generated. Only moves core files
 */
function addUpLines(files, classify, generatedPaths) {
  const totals = {};
  for (const group of ['core', 'tests', 'docs', 'generated']) {
    totals[group] = { files: 0, added: 0, deleted: 0 };
  }

  for (const file of files) {
    let group = classify(file.path);
    if (group === 'core' && generatedPaths.has(file.path)) group = 'generated';

    totals[group].files += 1;
    totals[group].added += file.added;
    totals[group].deleted += file.deleted;
  }
  return totals;
}
