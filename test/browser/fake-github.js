// Loads the real extension in Chromium, against a stand-in for github.com. Nothing here
// touches the network. The pages keep only the parts of GitHub's markup that matter.

const { createHash } = require('node:crypto');
const path = require('node:path');
const { test: base, chromium, expect } = require('@playwright/test');

const EXTENSION = path.join(__dirname, '..', '..', 'extension');
const PULL_REQUEST = 'https://github.com/acme/app/pull/7';

// In GitHub's format, which leaves out counts that are zero.
const FILES = [
  { path: 'src/main.go', linesAdded: 1200, linesDeleted: 30 },
  { path: 'src/client.go', linesAdded: 500, linesDeleted: 5 },
  { path: 'src/main_test.go', linesAdded: 40, linesDeleted: 4 },
  { path: 'README.md', linesAdded: 6 },
  { path: 'go.sum', linesAdded: 9, linesDeleted: 1 },
];

/** The id of a file's place in the "Files changed" view. GitHub makes it from the path. */
function getFileId(filePath) {
  return `diff-${createHash('sha256').update(filePath).digest('hex')}`;
}

function totalsHtml(className, { added, deleted }) {
  return `
    <div class="${className}" style="display: flex; align-items: center; gap: 4px">
      <span aria-hidden="true">+${added}</span><span aria-hidden="true">-${deleted}</span>
      <span class="sr-only">Lines changed: ${added} additions &amp; ${deleted} deletions</span>
    </div>`;
}

// GitHub has three page headers: the classic one, the one in its Overview preview, and the one
// on the old "Files changed" page. The first and last hide their totals in a narrow window.
const HEADERS = {
  classic: (totals) => `
    <div data-component="PageHeader">
      <div>
        <div class="wide-only" style="float: right">
          ${totalsHtml('d-flex flex-items-center gap-1', totals)}
        </div>
        <nav><a href="#">Conversation</a></nav>
      </div>
    </div>`,
  overview: (totals) => `
    <div data-component="PageHeader">
      <div style="display: flex; gap: 8px">
        <span class="sr-only">Base branch:</span><a href="#">main</a>
        ${totalsHtml('diffStat', totals)}
      </div>
      <nav><a href="#">Overview</a></nav>
    </div>`,
  'old files': ({ added, deleted }) => `
    <div class="tabnav">
      <div class="tabnav-extra wide-only" style="float: right">
        <span class="diffstat" id="diffstat">
          <span> +${added.toLocaleString('en-US')} </span>
          <span> −${deleted.toLocaleString('en-US')} </span>
          <span><span class="diffstat-block-added"></span></span>
        </span>
      </div>
      <nav><a href="#">Conversation</a></nav>
    </div>`,
};

function pageHtml(header, files) {
  return `<!doctype html>
    <meta charset="utf-8">
    <title>Fake GitHub</title>
    <style>
      .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; }
      @media (max-width: 767px) { .wide-only { display: none; } }
    </style>
    <h1>A pull request</h1>
    <div id="header">${header}</div>
    <p style="height: 500px">The conversation</p>
    ${files.map((file) => `<p id="${getFileId(file.path)}" style="height: 600px">A file</p>`).join('')}
    <script>
      // GitHub's script for faster links undoes a jump within the page.
      document.addEventListener('click', (event) => {
        const link = event.composedPath()[0].closest('a');
        if (link && link.dataset.turbo !== 'false') event.preventDefault();
      });
    </script>`;
}

/** What the stand-in GitHub serves. Tests change these before or after opening a page. */
class FakeGitHub {
  layout = 'classic';
  files = FILES;
  generated = [];
  totals = null;
  fileList = null;
  status = 200;
  // The status of only some requests, by the last part of their address.
  statuses = {};
  isOffline = false;
  isSignedIn = true;
  requests = { list: 0, filesPage: 0, batches: [], running: 0, mostAtOnce: 0 };
  #held = { name: '', until: null };

  constructor(page) {
    this.page = page;
    this.pill = page.getByRole('button', { name: /^Core lines/ });
    this.breakdown = page.getByRole('dialog', { name: 'Changed lines by category' });
  }

  /** The totals GitHub shows, which normally match the files. */
  getTotals() {
    const sum = (name) => this.files.reduce((total, file) => total + (file[name] ?? 0), 0);
    return this.totals ?? { added: sum('linesAdded'), deleted: sum('linesDeleted') };
  }

  /** Makes requests with this in their address wait until the returned function is called. */
  holdRequests(name = '') {
    let release;
    this.#held = { name, until: new Promise((resolve) => (release = resolve)) };
    return release;
  }

  /**
   * Turns off animations. Needed on a page that is taller than the window: if Playwright has to
   * wait for something to stop moving, it scrolls the page, and can then click beside it.
   */
  stopMotion() {
    return this.page.emulateMedia({ reducedMotion: 'reduce' });
  }

  open(url = PULL_REQUEST) {
    return this.page.goto(url);
  }

  /** Replaces the page header, as GitHub does when it redraws. */
  redrawHeader() {
    const header = HEADERS[this.layout](this.getTotals());
    return this.page.evaluate((html) => {
      document.getElementById('header').innerHTML = html;
    }, header);
  }

  async answer(route) {
    const request = route.request();
    const url = new URL(request.url());
    if (request.resourceType() === 'document') {
      const header = HEADERS[this.layout](this.getTotals());
      const files = /\/(files|changes)$/.test(url.pathname) ? this.files : [];
      return route.fulfill({ contentType: 'text/html', body: pageHtml(header, files) });
    }

    const isList = url.href === `${PULL_REQUEST}/page_data/file_tree`;
    if (isList) this.requests.list += 1;
    if (url.pathname.includes(this.#held.name)) await this.#held.until;
    const isFilesPage = url.href === `${PULL_REQUEST}/changes`;
    if (isFilesPage) this.requests.filesPage += 1;
    if (this.isOffline) return route.abort();
    const status = this.statuses[url.pathname.split('/').at(-1)] ?? this.status;
    if (status !== 200) return route.fulfill({ status });
    if (request.headers()['x-requested-with'] !== 'XMLHttpRequest') {
      return route.fulfill({ status: 406 });
    }

    const files = this.files.map((file) => ({
      pathDigest: getFileId(file.path).replace('diff-', ''),
      ...file,
    }));
    if (isList) return route.fulfill({ json: this.fileList ?? { diffs: files } });
    if (isFilesPage) {
      // Without a session, this leads to the old page, which has no data to give.
      if (!this.isSignedIn) return route.fulfill({ status: 406 });
      const pullRequestsChangesRoute = { diffSummaries: files };
      return route.fulfill({ json: { payload: { pullRequestsChangesRoute } } });
    }
    return this.#answerGenerated(route, url);
  }

  async #answerGenerated(route, url) {
    this.requests.running += 1;
    this.requests.mostAtOnce = Math.max(this.requests.mostAtOnce, this.requests.running);
    await new Promise((resolve) => setTimeout(resolve, 20));
    this.requests.running -= 1;

    const paths = url.searchParams.get('paths').split(',').map(decodeURIComponent);
    this.requests.batches.push(paths);
    const entries = paths.map((file) => ({
      path: file,
      newTreeEntry: file.startsWith('deleted/')
        ? null
        : { isGenerated: this.generated.includes(file) },
    }));
    return route.fulfill({ json: entries });
  }
}

const test = base.extend({
  // One browser per worker, since starting it is the slow part.
  browserWithExtension: [
    // eslint-disable-next-line no-empty-pattern
    async ({}, use) => {
      const context = await chromium.launchPersistentContext('', {
        channel: 'chromium',
        args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`],
      });
      await use(context);
      await context.close();
    },
    { scope: 'worker' },
  ],

  // The extension's own background script, which can reach its storage. Every test uses it,
  // so that they all start with the default settings.
  extension: [
    async ({ browserWithExtension: browser }, use) => {
      const worker = browser.serviceWorkers()[0] ?? (await browser.waitForEvent('serviceworker'));
      await worker.evaluate(() => chrome.storage.sync.clear());
      await use({
        worker,
        settingsUrl: new URL('settings.html', worker.url()).href,
        getStored: () => worker.evaluate(() => chrome.storage.sync.get()),
      });
    },
    { auto: true },
  ],

  // The settings panel, open in its own tab.
  settingsPage: async ({ browserWithExtension, extension }, use) => {
    const page = await browserWithExtension.newPage();
    await page.goto(extension.settingsUrl);
    // The rows are drawn once the settings are read, and move everything below them.
    await page.locator('.category').first().waitFor();
    await use(page);
    await page.close();
  },

  page: async ({ browserWithExtension }, use) => {
    const page = await browserWithExtension.newPage();
    await use(page);
    await page.close();
  },

  github: async ({ page }, use) => {
    const github = new FakeGitHub(page);
    await page.route('**/*', (route) => github.answer(route));
    await use(github);
  },
});

module.exports = { test, expect, getFileId, FILES, PULL_REQUEST };
