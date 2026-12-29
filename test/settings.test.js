const { afterEach, beforeEach, describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { loadScripts } = require('./load-scripts.js');

const { DEFAULT_CATEGORIES, toStored, fromStored, loadSettings, saveSettings, onSettingsChange } =
  loadScripts(
    ['globs.js', 'classify.js', 'settings.js'],
    [
      'DEFAULT_CATEGORIES',
      'toStored',
      'fromStored',
      'loadSettings',
      'saveSettings',
      'onSettingsChange',
    ],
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

describe('noticing changes made elsewhere', () => {
  const RENAMED = { id: 'docs', name: 'Papers', color: 'orange', patterns: '*.md' };
  let stored;
  let changed;
  let seen;

  /** Changes what is stored, as another page would, and waits until this page has read it. */
  async function changeElsewhere(items) {
    Object.assign(stored, items);
    await changed({}, 'sync');
  }

  beforeEach(async () => {
    stored = {};
    seen = [];
    globalThis.chrome = {
      storage: {
        sync: {
          get: async () => structuredClone(stored),
          set: async (items) => void Object.assign(stored, structuredClone(items)),
          remove: async (keys) => keys.forEach((key) => delete stored[key]),
        },
        onChanged: { addListener: (listener) => (changed = listener) },
      },
    };
    onSettingsChange((settings) => seen.push(settings));
    await loadSettings();
  });
  afterEach(() => delete globalThis.chrome);

  test('reports them, but not what this page saved', async () => {
    const settings = { ...fromStored({}), showWhenNarrow: true };
    await saveSettings(settings);
    await changed({}, 'sync');
    assert.equal(seen.length, 0);

    await changeElsewhere({ 'category:docs': RENAMED });
    assert.deepEqual(
      seen.map(({ showWhenNarrow, categories }) => [showWhenNarrow, categories.at(-1).name]),
      [[true, 'Papers']],
    );
  });

  test('knows its own save, also if Chrome orders it differently or it was edited since', async () => {
    const settings = fromStored({ 'category:docs': RENAMED });
    await saveSettings(settings);
    settings.categories.at(-1).name = 'Not saved yet';
    const { patterns, color, name, id } = stored['category:docs'];
    await changeElsewhere({ 'category:docs': { patterns, color, name, id } });
    assert.equal(seen.length, 0);
  });

  test('ignores what it read if it has saved again since', async () => {
    await saveSettings({ ...fromStored({}), showWhenNarrow: true });
    const reading = changed({}, 'sync');
    await saveSettings({ ...fromStored({}), useGitHubCheck: false });
    await reading;
    assert.equal(seen.length, 0);
    assert.deepEqual(stored, { useGitHubCheck: false });
  });
});
