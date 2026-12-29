// Runs the extension on the real github.com, to notice when GitHub changes something it
// depends on. Everything else is tested against a stand-in, in test/browser.

const { test, expect } = require('../browser/fake-github.js');

// One of this repo's own pull requests. It is merged, so its files can't change.
const PULL_REQUEST = 'https://github.com/mylesmmurphy/pr-core-lines/pull/3';

// With no patterns, Generated only gets what GitHub's own check finds: package-lock.json.
test.beforeEach(({ extension }) =>
  extension.worker.evaluate(() =>
    chrome.storage.sync.set({
      'category:generated': { id: 'generated', name: 'Generated', color: 'gray', patterns: '' },
    }),
  ),
);

// Playwright scrolls a tall page if it has to wait for the popover to slide in, and can then
// click beside it.
test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: 'reduce' }));

const getPill = (page) => page.getByRole('button', { name: /^Core lines: (?!loading)/ });

test('counts the lines of a real pull request', async ({ page }) => {
  await page.goto(PULL_REQUEST);
  await getPill(page).click();

  // If the count failed, this shows the reason that the popover gives.
  const breakdown = page.getByRole('dialog', { name: 'Changed lines by category' });
  await expect(breakdown).toContainText('15 files changed');
  await expect(breakdown.getByRole('row')).toHaveText([
    'CategoryFilesAddedDeleted',
    'Core10 files+542−152',
    'Tests3 files+385−217',
    'Docs1 file+19−13',
    'Generated1 file+46−357',
  ]);
  await breakdown.getByRole('button', { name: 'Generated' }).click();
  await expect(breakdown.getByRole('listitem')).toHaveText('package-lock.json+46−357');
});

test('shows the pill on the old Files changed page', async ({ page }) => {
  // Visitors who aren't signed in still get the old page.
  await page.goto(`${PULL_REQUEST}/files`);
  await expect(page.locator('#diffstat')).toBeVisible();
  await expect(getPill(page)).toHaveText('Core+542−152');

  // A file's link has to match the id that GitHub gives its place on the page.
  await getPill(page).click();
  await page.getByRole('button', { name: 'Generated' }).click();
  const link = page.getByRole('link', { name: 'package-lock.json' }).and(page.locator('.path'));
  const [address, id] = (await link.getAttribute('href')).split('#');
  expect(new URL(address, page.url()).href).toBe(`${PULL_REQUEST}/files`);
  await expect(page.locator(`[id="${id}"]`)).toContainText('package-lock.json');
});

test('can show the pill in a narrow window', async ({ page, extension }) => {
  await extension.worker.evaluate(() => chrome.storage.sync.set({ showWhenNarrow: true }));
  await page.setViewportSize({ width: 500, height: 800 });
  for (const url of [PULL_REQUEST, `${PULL_REQUEST}/files`]) {
    await page.goto(url);
    await expect(getPill(page)).toBeInViewport({ ratio: 1 });
  }
});
