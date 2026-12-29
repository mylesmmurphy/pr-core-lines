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
*.lock
bun.lockb
package-lock.json
npm-shrinkwrap.json
pnpm-lock.yaml
conda-lock.yml
lazy-lock.json
packages.lock.json
cargo-bazel-lock.json
maven_install.json
gradle.lockfile
verification-metadata.xml
cabal.project.freeze
pylock.toml
Manifest.toml
.terraform.lock.hcl
go.sum
go.work.sum
Package.resolved
Cartfile.resolved

# Snapshots and recordings
*.{snap,ambr,snapshot}
{__snapshots__,__Snapshots__,__image_snapshots__}/
*.{spec,test}.*-snapshots/
*.{approved,verified}.{txt,json,xml,html}
{cassettes,vcr_cassettes}/
.gas-snapshot
baseline-prof.txt

# Generated code
__generated__/
generated/
*.generated.*
*_generated.*
*.gen.*
!buf.gen.*
*_gen.{go,ts}
generated.{go,rs,ts,proto}
zz_generated*
*.pb.{go,gw.go,validate.go,cc,h,swift,dart,rs}
*.{pbenum,pbgrpc,pbjson,pbserver}.dart
*.pbobjc.{h,m}
*_pb.{js,ts,d.ts,rb}
*_pb2.{py,pyi}
*_pb2_grpc.{py,pyi}
*.{connect,twirp}.go
*.grpc.swift
*_templ.go
*.{g,gr,freezed,mocks}.dart
*.{g,g.i,feature}.cs
*.{designer,Designer}.{cs,vb}
*ModelSnapshot.cs
*.module.{css,scss,less}.d.ts
{next-env,worker-configuration,auto-imports}.d.ts
mockServiceWorker.js
graphql.schema.json
drift_schema_v*.json
**/db/{schema,*_schema}.rb
**/db/structure.sql
**/meta/{_journal,*_snapshot}.json
**/sorbet/rbi/{annotations,dsl,gems}/
**/config/crd/bases/
/.github/workflows/*.lock.yml

# Written by editors and other tools
*.pbxproj
*.xcworkspacedata
.idea/
.licenses/
.rubocop_todo.yml
.secrets.baseline
eslint-suppressions.json
phpstan-baseline.{neon,php}
{detekt,lint,psalm}-baseline.xml
**/etc/*.api.md
**/api/*.api

# Copies of other people's code
Pods/
**/vendor/*.*/
**/vendor/modules.txt
**/wwwroot/lib/
**/.yarn/{cache,plugins,releases,sdks}/
.pnp.*
{gradlew,gradlew.bat,mvnw,mvnw.cmd}

# Build output
**/dist/*.{js,cjs,mjs,d.ts}
**/dist/**/index.{js,cjs,mjs,d.ts}
*.min.{js,cjs,mjs,css}
*.{bundle,chunk}.{js,css}
*.{js,cjs,mjs,css,ts}.map
*.tsbuildinfo
htmlcov/`,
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
 * Returns the categories with the files in each, and how many lines those add up to.
 *
 * @param {{ path: string, added: number, deleted: number }[]} files
 * @param {{ id: string }[]} categories every category, including core
 * @param {(path: string) => string} classify from createClassifier
 * @param {Set<string>} generatedPaths files that GitHub says are generated. Only moves core files
 */
function addUpLines(files, categories, classify, generatedPaths) {
  const totals = new Map(
    categories.map((category) => [category.id, { ...category, files: [], added: 0, deleted: 0 }]),
  );

  for (const file of files) {
    let id = classify(file.path);
    if (id === CORE.id && generatedPaths.has(file.path)) id = 'generated';

    const total = totals.get(id);
    total.files.push(file);
    total.added += file.added;
    total.deleted += file.deleted;
  }
  return [...totals.values()];
}
