const js = require('@eslint/js');
const globals = require('globals');

// Functions and constants that one of the extension's scripts defines and another uses.
const SHARED_NAMES = [
  'CORE',
  'DEFAULT_CATEGORIES',
  'NEW_COLORS',
  'PILL_STYLES',
  'addUpLines',
  'createClassifier',
  'createMatcher',
  'createPill',
  'fetchFiles',
  'fetchGeneratedPaths',
  'findHeaderTotals',
  'findPullRequestUrl',
  'findVisibleParent',
  'fromJson',
  'fromStored',
  'getFileUrl',
  'isDefaultCategory',
  'isTooLong',
  'loadSettings',
  'onSettingsChange',
  'orderForDisplay',
  'parseGlobs',
  'pickColor',
  'saveSettings',
  'toJson',
  'toStored',
  'tokenizeLine',
];

module.exports = [
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
    rules: { eqeqeq: 'error', 'prefer-const': 'error' },
  },
  {
    // Chrome loads these as plain scripts that share one scope, in the order manifest.json lists them.
    files: ['extension/**/*.js'],
    languageOptions: {
      sourceType: 'script',
      globals: {
        ...globals.browser,
        ...globals.webextensions,
        ...Object.fromEntries(SHARED_NAMES.map((name) => [name, 'readonly'])),
      },
    },
    rules: {
      'no-redeclare': ['error', { builtinGlobals: false }],
      'no-unused-vars': ['error', { vars: 'local' }],
    },
  },
  {
    // Parts of these tests run inside the page.
    files: ['test/{browser,live}/**/*.js'],
    languageOptions: { globals: { ...globals.browser, ...globals.webextensions } },
  },
];
