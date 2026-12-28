// Runs the extension on the real github.com, to notice when GitHub changes something it
// depends on. Everything else is tested against a stand-in, in test/browser.

const { test, expect } = require('../browser/fake-github.js');

// One of this repo's own pull requests. It is merged, so its files can't change.
const PULL_REQUEST = 'https://github.com/mylesmmurphy/pr-core-lines/pull/3';

test('counts the lines of a real pull request', async ({ page, extension }) => {
  // With no patterns, Generated only gets what GitHub's own check finds: package-lock.json.
  await extension.worker.evaluate(() =>
    chrome.storage.sync.set({
      'category:generated': { id: 'generated', name: 'Generated', color: 'gray', patterns: '' },
    }),
  );
  await page.goto(PULL_REQUEST);
  await page.getByRole('button', { name: /^Core lines: (?!loading)/ }).click();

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
});
