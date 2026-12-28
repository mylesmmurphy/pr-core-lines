// Edit the two lists below to change what counts as generated or as tests.
// Each pattern is matched against the file's full path, e.g. "src/app/main.ts".
// Generated is checked first, then tests. Everything else is core, unless
// GitHub itself says the file is generated (see content.js).

const GENERATED_PATTERNS = [
  // Lockfiles
  /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|deno\.lock)$/,
  /(^|\/)(Cargo\.lock|Gemfile\.lock|composer\.lock|Podfile\.lock|Package\.resolved|pubspec\.lock|mix\.lock|flake\.lock)$/,
  /(^|\/)(poetry\.lock|uv\.lock|pdm\.lock|Pipfile\.lock|go\.sum|go\.work\.sum|gradle\.lockfile|packages\.lock\.json)$/,
  /(^|\/)\.terraform\.lock\.hcl$/,

  // Generated code
  /(^|\/)(__generated__|generated)\//,
  /[._]generated\.[^/]+$/,
  /(^|\/)zz_generated[^/]*$/,
  /\.pb\.(go|cc|h)$/,
  /\.pb\.gw\.go$/,
  /_pb2(_grpc)?\.pyi?$/,
  /\.g\.(dart|cs)$/,
  /\.freezed\.dart$/,
  /\.designer\.cs$/i,

  // Build output and snapshots
  /\.min\.(js|css)$/,
  /\.(js|css)\.map$/,
  /\.snap$/,
];

const TEST_PATTERNS = [
  // Test folders
  /(^|\/)(tests?|__tests__|__mocks__|spec|e2e|testdata|testing|fixtures|__fixtures__)\//,
  /(^|\/)src\/(androidTest|integrationTest|testFixtures)\//,
  /(^|\/)[^/]+(Tests|UITests)\//,

  // Test file names
  /[._-](test|spec)\.[^/]+$/,
  /_test\.(go|py|rb|exs|dart|cc|cpp|c|rs)$/,
  /(^|\/)test_[^/]+\.py$/,
  /(^|\/)conftest\.py$/,
  /_spec\.rb$/,
  /[a-z0-9]Tests?\.(java|kt|kts|scala|groovy|cs|swift|php|m|mm)$/,
];

const GROUPS = ['core', 'tests', 'generated'];

function classifyPath(path) {
  if (GENERATED_PATTERNS.some((pattern) => pattern.test(path))) return 'generated';
  if (TEST_PATTERNS.some((pattern) => pattern.test(path))) return 'tests';
  return 'core';
}

// files: [{ path, linesAdded, linesDeleted }]
// generatedPaths: Set of paths that GitHub says are generated
function addUpLines(files, generatedPaths = new Set()) {
  const totals = {};
  for (const group of GROUPS) totals[group] = { files: 0, added: 0, deleted: 0 };

  for (const file of files) {
    let group = classifyPath(file.path);
    if (group === 'core' && generatedPaths.has(file.path)) group = 'generated';
    totals[group].files += 1;
    totals[group].added += file.linesAdded;
    totals[group].deleted += file.linesDeleted;
  }
  return totals;
}

// Lets the unit tests load this file. The browser has no `module`.
if (typeof module !== 'undefined') module.exports = { classifyPath, addUpLines };
