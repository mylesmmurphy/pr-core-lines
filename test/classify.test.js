const test = require('node:test');
const assert = require('node:assert/strict');
const { classifyPath, addUpLines } = require('../extension/classify.js');

const EXAMPLES = {
  generated: [
    'package-lock.json',
    'web/yarn.lock',
    'go.sum',
    'api/v1/service.pb.go',
    'src/__generated__/schema.ts',
    'pkg/apis/core/v1/zz_generated.deepcopy.go',
    'src/__tests__/__snapshots__/Button.test.tsx.snap',
    'dist/app.min.js',
  ],
  tests: [
    'pkg/sql/parser/helpmap_test.go',
    'src/components/Button.test.tsx',
    'src/__tests__/button.ts',
    'tests/baselines/reference/api.d.ts',
    'test/e2e/dra/dra.go',
    'app/test_models.py',
    'spec/models/user_spec.rb',
    'app/src/test/java/com/acme/UserTest.java',
    'AcmeUITests/LoginFlow.swift',
  ],
  core: [
    'src/index.ts',
    'src/latest.ts',
    'docs/specs/architecture.md',
    'src/contest/entry.go',
    'pkg/attestation/verify.go',
    'src/inspector/panel.ts',
    'src/Latest.java',
    'src/generator/run.ts',
    'package.json',
    'Makefile',
  ],
};

for (const [group, paths] of Object.entries(EXAMPLES)) {
  test(`${group} paths`, () => {
    for (const path of paths) assert.equal(classifyPath(path), group, path);
  });
}

test('adds up lines, and GitHub’s verdict only moves core files', () => {
  const files = [
    { path: 'src/main.go', linesAdded: 10, linesDeleted: 1 },
    { path: 'src/marked_by_comment.go', linesAdded: 200, linesDeleted: 20 },
    { path: 'src/main_test.go', linesAdded: 30, linesDeleted: 3 },
    { path: 'go.sum', linesAdded: 4, linesDeleted: 4 },
  ];
  const generated = new Set(['src/marked_by_comment.go', 'src/main_test.go']);

  assert.deepEqual(addUpLines(files, generated), {
    core: { files: 1, added: 10, deleted: 1 },
    tests: { files: 1, added: 30, deleted: 3 },
    generated: { files: 2, added: 204, deleted: 24 },
  });
});
