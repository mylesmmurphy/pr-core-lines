const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { loadScripts } = require('./load-scripts.js');

const { DEFAULT_CATEGORIES, fromStored, toJson, fromJson } = loadScripts(
  ['globs.js', 'classify.js', 'settings.js', 'share.js'],
  ['DEFAULT_CATEGORIES', 'fromStored', 'toJson', 'fromJson'],
);
const [generated, tests, docs] = DEFAULT_CATEGORIES;
const stories = {
  id: 'mine',
  name: 'Stories',
  color: 'teal',
  patterns: '# Storybook\n*.stories.tsx',
};

const read = (settings) => fromJson(JSON.stringify(settings));

test('exports only what differs from the defaults', () => {
  const renamed = { ...tests, name: 'Checks' };
  const settings = { useGitHubCheck: false, categories: [stories, generated, renamed] };

  assert.deepEqual(JSON.parse(toJson(settings)), {
    version: 1,
    useGitHubCheck: false,
    categories: [
      { name: 'Stories', color: 'teal', patterns: ['# Storybook', '*.stories.tsx'] },
      { builtIn: 'generated' },
      { builtIn: 'tests', name: 'Checks' },
    ],
  });
});

test('keeps unchanged categories on one line', () => {
  assert.equal(
    toJson({ useGitHubCheck: true, categories: [generated, docs] }),
    `{
  "version": 1,
  "useGitHubCheck": true,
  "categories": [
    { "builtIn": "generated" },
    { "builtIn": "docs" }
  ]
}`,
  );
});

test('imports what was exported', () => {
  const edited = { ...docs, patterns: 'guide/' };
  const settings = { useGitHubCheck: false, categories: [stories, tests, generated, edited] };

  const imported = fromJson(toJson(settings));
  assert.notEqual(imported.categories[0].id, 'mine');
  imported.categories[0].id = 'mine';
  assert.deepEqual(imported, settings);
  assert.deepEqual(fromJson(toJson(fromStored({}))).categories, fromStored({}).categories);
});

test('leaves out what only concerns your own windows', () => {
  const settings = { useGitHubCheck: true, showWhenNarrow: true, categories: [generated] };
  assert.doesNotMatch(toJson(settings), /showWhenNarrow/);
  assert.equal('showWhenNarrow' in fromJson(toJson(settings)), false);
});

test('fills in what a hand-written file leaves out', () => {
  const { useGitHubCheck, categories } = read({
    categories: [
      { name: ' API ', patterns: ['api/'] },
      { name: 'Web', color: 'url(https://example.com)', patterns: [] },
    ],
  });

  assert.equal(useGitHubCheck, true);
  assert.deepEqual(
    categories.map(({ name, color }) => [name, color]),
    [
      ['API', 'purple'],
      ['Web', 'teal'],
      ['Generated', 'gray'],
    ],
  );
});

test('imports the example in the docs', () => {
  const page = readFileSync(path.join(__dirname, '..', 'docs', 'settings.md'), 'utf8');
  const [, example] = page.match(/```json\n([^]*?)```/);

  const names = fromJson(example).categories.map((category) => category.name);
  assert.deepEqual(names, ['Stories', 'Generated', 'Checks', 'Docs']);
});

const MISTAKES = [
  ['{ "categories": [ }', /^This isn't valid JSON\. ./],
  ['null', /no list of "categories"/],
  ['[]', /no list of "categories"/],
  ['{ "name": "some-package", "version": "2.0.0" }', /no list of "categories"/],
  ['{ "version": 2, "categories": {} }', /newer version/],
  ['{ "useGitHubCheck": "false", "categories": [] }', /true or false/],
  ['{ "categories": [null] }', /^Category 1 needs a name/],
  ['{ "categories": [{ "builtIn": "docs" }, { "patterns": [] }] }', /^Category 2 needs a name/],
  ['{ "categories": [{ "name": "API" }] }', /^"API" needs a list of patterns/],
  ['{ "categories": [{ "name": "API", "patterns": "api/" }] }', /needs a list of patterns/],
  ['{ "categories": [{ "name": "API", "patterns": [1] }] }', /needs a list of patterns/],
  ['{ "categories": [{ "builtIn": "constructor" }] }', /no built-in category called "constructor"/],
  ['{ "categories": [{ "builtIn": "docs" }, { "builtIn": "docs" }] }', /"docs" is listed twice/],
];

for (const [json, message] of MISTAKES) {
  test(`explains what is wrong with ${json}`, () => {
    assert.throws(() => fromJson(json), { message });
  });
}
