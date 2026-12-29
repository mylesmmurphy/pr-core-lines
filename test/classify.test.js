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
    'backend/uv.lock',
    'tests/__snapshots__/test_api.ambr',
    'test/integ.api.js.snapshot/manifest.json',
    'src/routeTree.gen.ts',
    'proto/user.pbgrpc.dart',
    'Views/Main.Designer.cs',
    'types/worker-configuration.d.ts',
    'web/db/schema.rb',
    'src/db/meta/0001_snapshot.json',
    '.github/workflows/triage.lock.yml',
    'ios/App.xcodeproj/project.pbxproj',
    'vendor/github.com/acme/log/README.md',
    'dist/index.js',
    'actions/setup/dist/setup/index.js',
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
    'src/__test__/button.ts',
    'compiler/testData/enums/entry.kt',
    'pkg/parser/testdata/query.golden',
    'api/test-data/prom.http',
    'src/test_fixtures/profile.ts',
    'tools/test_assets/bar.svg',
    'mobile/integration_test/login_helper.dart',
    'lib/src/jvmTest/kotlin/Recorder.kt',
    'lib/src/commonTest/kotlin/Recorder.kt',
    'app/src/androidUnitTest/kotlin/Recorder.kt',
    'crates/resolver-tests/src/lib.rs',
    'server/integration_tests/start.ts',
    'src/cdp/_tests/state.json',
    'devtools/cypress/support/index.js',
    'playwright/pages/insight.ts',
    'web/login.e2e.ts',
    'src/setup.tests.ts',
    'scripts/run-tests.js',
    'src/query_tests.rs',
    'flow/texture_unittests.cc',
    'ax/node_unittest.cc',
    'src/Button.cy.tsx',
    'src/parser/tests.rs',
    'polls/tests.py',
    'src/Mailer/TransportTestCase.php',
    'internal/testutil/daemon.go',
    'src/panel/test-utils.ts',
    'lib/mailbox/test_helper.rb',
    'web/api/testhelpers/openapi.go',
    'src/form/testUtils.ts',
    'src/query/testHelpers.ts',
    'src/setupTests.ts',
    'src/service.mock.ts',
    'src/mocks/handlers.ts',
    'packages/cli/jest.config.js',
    'packages/cli/vitest.integration.config.ts',
    'playwright.config.ts',
    'cypress.config.ts',
    'karma.conf.js',
    'phpunit.xml.dist',
    'pytest.ini',
    '.mocharc.json',
    'gems/csv/.rspec',
  ],
  docs: [
    'README.md',
    'packages/ui/README.md',
    'docs/specs/architecture.md',
    'docs/images/flow.svg',
    'guide/install.rst',
    'LICENSE',
    'CHANGELOG',
    'doc/classes/Button.xml',
    'README',
    'src/README.txt',
    'guide/install.markdown',
    'src/plugins/guide.asciidoc',
    'activerecord/RUNNING.rdoc',
    'packages/ui/NOTICE',
    'LICENCE.txt',
    'COPYING',
    'CHANGES',
    'AUTHORS',
    'CONTRIBUTING',
    'SECURITY.txt',
    // Written about tests, or about a specification.
    'docs/functional-tests.md',
    'review/regression-test.md',
    'design/api-spec.md',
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
    // All like tests or docs, but part of a product in real projects.
    'internal/command/test.go',
    'okhttp/ConnectionSpec.kt',
    'src/latest-utils.ts',
    'config/locales/devise.cy.yml',
    'icons/karma.svg',
    'packages/next/jest.js',
    'lib/integrations/mock.ts',
    'apps/docs/components/Search.tsx',
    'examples/basic/index.ts',
    // Mocks in Go are usually generated, which GitHub recognizes.
    'pkg/session/mocks/Client.go',
    // All like something generated, but written by hand in real projects.
    'buf.gen.yaml',
    'src/fields/generated.py',
    'misc/dist/html/service-worker.js',
    'vendor/patches/fix.rb',
    'src/db/schema.ts',
    'src/snapshots/restore.go',
    // Often generated, but that is for each repo's .gitattributes to say.
    'api/swagger.json',
    'api/openapi.json',
  ],
};

for (const [category, paths] of Object.entries(EXAMPLES)) {
  test(`${category} paths`, () => {
    for (const path of paths) assert.equal(classify(path), category, path);
  });
}

test('the default patterns leave plenty of room for people to add their own', () => {
  // Chrome stores at most 8 KB for each category.
  for (const category of DEFAULT_CATEGORIES) {
    assert.ok(JSON.stringify(category).length < 4096, category.name);
  }
});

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
    totals.map((total) => [
      total.id,
      total.files.map((file) => file.path),
      total.added,
      total.deleted,
    ]),
    [
      ['core', ['src/main.go'], 10, 1],
      ['tests', ['src/main_test.go'], 30, 3],
      ['docs', ['docs/api.md'], 5, 0],
      ['generated', ['src/marked_by_comment.go', 'go.sum'], 204, 24],
    ],
  );
});
