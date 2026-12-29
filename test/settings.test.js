const test = require('node:test');
const assert = require('node:assert/strict');
const { loadScripts } = require('./load-scripts.js');

const { DEFAULT_CATEGORIES, toStored, fromStored } = loadScripts(
  ['globs.js', 'classify.js', 'settings.js'],
  ['DEFAULT_CATEGORIES', 'toStored', 'fromStored'],
);
const [generated, tests, docs] = DEFAULT_CATEGORIES;
const mine = { id: 'mine', name: 'Stories', color: 'purple', patterns: '*.stories.tsx' };

test('stores nothing for the defaults', () => {
  const defaults = fromStored({});

  assert.deepEqual(defaults, {
    useGitHubCheck: true,
    showWhenNarrow: false,
    categories: DEFAULT_CATEGORIES,
  });
  assert.deepEqual(toStored(defaults), {});
});

test('stores only what differs from the defaults', () => {
  const renamed = { ...docs, name: 'Writing' };
  const settings = {
    useGitHubCheck: false,
    showWhenNarrow: true,
    categories: [mine, generated, tests, renamed],
  };

  const stored = toStored(settings);
  assert.deepEqual(stored, {
    useGitHubCheck: false,
    showWhenNarrow: true,
    order: ['mine', 'generated', 'tests', 'docs'],
    'category:mine': mine,
    'category:docs': renamed,
  });
  assert.deepEqual(fromStored(stored), settings);
});

test('remembers that a category was deleted', () => {
  const settings = { useGitHubCheck: true, showWhenNarrow: false, categories: [generated, tests] };

  assert.deepEqual(fromStored(toStored(settings)), settings);
});

test('skips a category that has not synced from another browser yet', () => {
  const settings = fromStored({ order: ['mine', 'generated', 'tests', 'docs'] });

  assert.deepEqual(settings.categories, DEFAULT_CATEGORIES);
});

test('changing the settings leaves the defaults alone', () => {
  const settings = fromStored({});
  settings.categories[0].name = 'Changed';

  assert.equal(generated.name, 'Generated');
});
