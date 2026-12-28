const test = require('node:test');
const assert = require('node:assert/strict');
const { loadScripts } = require('./load-scripts.js');

const { DEFAULT_CATEGORIES, createClassifier, orderForDisplay, addUpLines } = loadScripts(
  ['globs.js', 'classify.js'],
  ['DEFAULT_CATEGORIES', 'createClassifier', 'orderForDisplay', 'addUpLines'],
);
const classify = createClassifier(DEFAULT_CATEGORIES);

const EXAMPLES = {
  generated: [
    'package-lock.json',
    'web/yarn.lock',
    'go.sum',
    'api/v1/service.pb.go',
    'api/v1/service_pb2_grpc.py',
    'src/__generated__/schema.ts',
    'src/schema.generated.ts',
    'pkg/apis/core/v1/zz_generated.deepcopy.go',
    'src/__tests__/__snapshots__/Button.test.tsx.snap',
    'dist/app.min.js',
    'dist/app.js.map',
  ],
  tests: [
    'pkg/sql/parser/helpmap_test.go',
    'src/components/Button.test.tsx',
    'src/user-spec.js',
    'src/__tests__/button.ts',
    'tests/baselines/reference/api.d.ts',
    'tests/README.md',
    'test/e2e/dra/dra.go',
    'app/test_models.py',
    'spec/models/user_spec.rb',
    'app/src/androidTest/java/com/acme/Login.java',
    'app/src/main/UserTest.java',
    'AcmeUITests/LoginFlow.swift',
  ],
  docs: [
    'README.md',
    'packages/ui/README.md',
    'docs/specs/architecture.md',
    'docs/images/flow.svg',
    'guide/install.rst',
    'LICENSE',
    'CHANGELOG',
  ],
  core: [
    'src/index.ts',
    'src/latest.ts',
    'src/contest/entry.go',
    'pkg/attestation/verify.go',
    'src/inspector/panel.ts',
    'src/Latest.java',
    'src/generator/run.ts',
    'internal/docs/markdown.go',
    'package.json',
    'Makefile',
  ],
};

for (const [category, paths] of Object.entries(EXAMPLES)) {
  test(`${category} paths`, () => {
    for (const path of paths) assert.equal(classify(path), category, path);
  });
}

test('the first category that matches wins', () => {
  const custom = createClassifier([
    { id: 'browser-tests', patterns: '# Slow ones\ne2e/' },
    { id: 'tests', patterns: 'e2e/\n*.test.js' },
  ]);

  assert.equal(custom('e2e/a.test.js'), 'browser-tests');
  assert.equal(custom('src/a.test.js'), 'tests');
  assert.equal(custom('README.md'), 'core');
});

test('shows core first and generated last', () => {
  const categories = orderForDisplay([{ id: 'mine' }, ...DEFAULT_CATEGORIES]);

  assert.deepEqual(
    categories.map((category) => category.id),
    ['core', 'mine', 'tests', 'docs', 'generated'],
  );
});

test('adds up lines, and GitHub’s verdict only moves core files', () => {
  const files = [
    { path: 'src/main.go', added: 10, deleted: 1 },
    { path: 'src/marked_by_comment.go', added: 200, deleted: 20 },
    { path: 'src/main_test.go', added: 30, deleted: 3 },
    { path: 'docs/api.md', added: 5, deleted: 0 },
    { path: 'go.sum', added: 4, deleted: 4 },
  ];
  const generated = new Set(['src/marked_by_comment.go', 'src/main_test.go', 'docs/api.md']);

  const totals = addUpLines(files, orderForDisplay(DEFAULT_CATEGORIES), classify, generated);
  assert.deepEqual(
    totals.map(({ id, files: count, added, deleted }) => [id, count, added, deleted]),
    [
      ['core', 1, 10, 1],
      ['tests', 1, 30, 3],
      ['docs', 1, 5, 0],
      ['generated', 2, 204, 24],
    ],
  );
});
