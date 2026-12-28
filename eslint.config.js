const js = require('@eslint/js');
const globals = require('globals');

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
    languageOptions: { sourceType: 'script', globals: globals.browser },
  },
  {
    files: ['extension/classify.js'],
    languageOptions: { globals: { module: 'readonly' } },
  },
  {
    files: ['extension/content.js'],
    languageOptions: { globals: { classifyPath: 'readonly', addUpLines: 'readonly' } },
  },
];
