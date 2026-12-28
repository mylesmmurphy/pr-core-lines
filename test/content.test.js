// Runs the real extension scripts in a simulated page, with GitHub's replies faked.

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { JSDOM } = require('jsdom');
const manifest = require('../extension/manifest.json');

const EXTENSION = path.join(__dirname, '..', 'extension');
const PULL_REQUEST = '/acme/app/pull/7';

// In GitHub's format, which leaves out counts that are zero.
const FILES = [
  { path: 'src/main.go', linesAdded: 1200, linesDeleted: 30 },
  { path: 'src/client.go', linesAdded: 500, linesDeleted: 5 },
  { path: 'src/main_test.go', linesAdded: 40, linesDeleted: 4 },
  { path: 'README.md', linesAdded: 6 },
  { path: 'go.sum', linesAdded: 9, linesDeleted: 1 },
];
const FILES_LABEL = 'Lines changed: 1755 additions & 40 deletions';

function headerHtml(label) {
  return `
    <div data-component="PageHeader">
      <span class="sr-only"> - #7</span>
      <div class="totals"><span class="sr-only">${label}</span></div>
    </div>`;
}

// Opens a page with the extension running. `requests` records what it asked GitHub for.
function openPage(t, options = {}) {
  const {
    url = PULL_REQUEST,
    label = FILES_LABEL,
    files = FILES,
    generated = [],
    status = 200,
    fileList,
  } = options;
  const requests = { list: 0, batches: [], running: 0, mostAtOnce: 0 };

  const dom = new JSDOM(headerHtml(label), {
    url: `https://github.com${url}`,
    runScripts: 'outside-only',
  });
  t.after(() => dom.window.close());

  dom.window.fetch = async (address, { headers }) => {
    const { pathname, searchParams } = new URL(address);
    if (status !== 200) return { ok: false, status };
    if (headers['X-Requested-With'] !== 'XMLHttpRequest') return { ok: false, status: 406 };

    requests.running += 1;
    requests.mostAtOnce = Math.max(requests.mostAtOnce, requests.running);
    await new Promise((resolve) => setTimeout(resolve, 5));
    requests.running -= 1;

    if (pathname === `${PULL_REQUEST}/page_data/file_tree`) {
      requests.list += 1;
      return { ok: true, json: async () => fileList ?? { diffs: files } };
    }

    assert.equal(pathname, `${PULL_REQUEST}/page_data/diff_entries`);
    const paths = searchParams.get('paths').split(',').map(decodeURIComponent);
    requests.batches.push(paths);
    const entries = paths.map((file) => ({
      path: file,
      newTreeEntry: file.startsWith('deleted/') ? null : { isGenerated: generated.includes(file) },
    }));
    return { ok: true, json: async () => entries };
  };

  // Same files, same order and same shared scope as in Chrome.
  for (const script of manifest.content_scripts[0].js) {
    vm.runInContext(readFileSync(path.join(EXTENSION, script), 'utf8'), dom.getInternalVMContext());
  }

  const { document } = dom.window;
  const findBadges = () => [...document.querySelectorAll('.pr-core-lines')];
  return { window: dom.window, document, requests, findBadges };
}

async function waitFor(check) {
  const deadline = Date.now() + 3000;
  while (!check()) {
    if (Date.now() > deadline) throw new Error(`Timed out waiting for: ${check}`);
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

// Long enough for the extension to check the page a few more times.
const waitForMoreChecks = () => new Promise((resolve) => setTimeout(resolve, 350));

test('shows the lines in each group beside GitHub’s totals', async (t) => {
  const page = openPage(t, { generated: ['src/client.go'] });
  await waitFor(() => page.findBadges().length === 1);

  const [badge] = page.findBadges();
  assert.equal(
    badge.textContent,
    'Core +1,200 −30 · Tests +40 −4 · Docs +6 −0 · Generated +509 −6',
  );
  assert.equal(badge.title, 'Files: 1 core, 1 tests, 1 docs, 2 generated');
  assert.equal(badge.previousElementSibling.className, 'totals');
});

test('loads the counts once, not on every check', async (t) => {
  const page = openPage(t);
  await waitFor(() => page.findBadges().length === 1);
  await waitForMoreChecks();

  assert.equal(page.requests.list, 1);
  assert.equal(page.findBadges().length, 1);
});

test('asks GitHub only about files that match no glob', async (t) => {
  const page = openPage(t);
  await waitFor(() => page.findBadges().length === 1);

  assert.deepEqual(page.requests.batches, [['src/main.go', 'src/client.go']]);
});

test('splits big PRs into batches of 40, at most 4 at once', async (t) => {
  const files = Array.from({ length: 401 }, (_, i) => ({
    path: `src/a, b & c/${i}%.go`,
    linesAdded: 1,
  }));
  const page = openPage(t, { files, label: 'Lines changed: 401 additions & 0 deletions' });
  await waitFor(() => page.findBadges().length === 1);

  assert.equal(page.requests.batches.length, 11);
  assert.ok(page.requests.batches.every((batch) => batch.length <= 40));
  assert.equal(page.requests.mostAtOnce, 4);
  assert.deepEqual(page.requests.batches.flat().sort(), files.map((file) => file.path).sort());
});

test('counts deleted files as core', async (t) => {
  const page = openPage(t, {
    files: [{ path: 'deleted/old.go', linesDeleted: 12 }],
    label: 'Lines changed: 0 additions & 12 deletions',
  });
  await waitFor(() => page.findBadges().length === 1);

  assert.match(page.findBadges()[0].textContent, /^Core \+0 −12 /);
});

test('says so when GitHub refuses the request', async (t) => {
  const page = openPage(t, { status: 406 });
  await waitFor(() => page.findBadges().length === 1);

  const [badge] = page.findBadges();
  assert.equal(badge.textContent, 'Core count unavailable');
  assert.match(badge.title, /^GitHub returned 406 for /);
});

test('says so when GitHub changes the file list’s format', async (t) => {
  const page = openPage(t, { fileList: { files: FILES } });
  await waitFor(() => page.findBadges().length === 1);

  assert.equal(page.findBadges()[0].title, "GitHub's file list has changed format");
});

test('shows no number when the file list doesn’t match GitHub’s totals', async (t) => {
  const mismatches = {
    'Lines changed: 9,000 additions & 40 deletions': '+9,000 −40',
    'Lines changed: 1755 additions & 1 deletion': '+1,755 −1',
  };

  for (const [label, shown] of Object.entries(mismatches)) {
    const page = openPage(t, { label });
    await waitFor(() => page.findBadges().length === 1);

    const [badge] = page.findBadges();
    assert.equal(badge.textContent, 'Core count unavailable');
    assert.equal(
      badge.title,
      `GitHub's file list adds up to +1,755 −40, but the page says ${shown}`,
    );
  }
});

test('puts the badge back when GitHub redraws the header', async (t) => {
  const page = openPage(t);
  await waitFor(() => page.findBadges().length === 1);

  page.document.body.innerHTML = headerHtml(FILES_LABEL);
  await waitFor(() => page.findBadges().length === 1);
  assert.equal(page.requests.list, 1);
});

test('loads again when the PR’s totals change', async (t) => {
  const files = [...FILES];
  const page = openPage(t, { files });
  await waitFor(() => page.findBadges().length === 1);

  files.push({ path: 'src/extra.go', linesAdded: 1 });
  page.document.querySelector('.totals .sr-only').textContent =
    'Lines changed: 1756 additions & 40 deletions';
  await waitFor(() => page.findBadges()[0]?.textContent.startsWith('Core +1,701 −35 '));

  assert.equal(page.findBadges().length, 1);
  assert.equal(page.requests.list, 2);
});

test('does nothing away from pull requests, and cleans up after leaving one', async (t) => {
  const listPage = openPage(t, { url: '/acme/app/pulls' });
  const page = openPage(t);
  await waitFor(() => page.findBadges().length === 1);
  page.window.history.pushState({}, '', '/acme/app/issues/7');
  await waitFor(() => page.findBadges().length === 0);
  await waitForMoreChecks();

  assert.equal(listPage.findBadges().length, 0);
  assert.equal(listPage.requests.list, 0);
});
