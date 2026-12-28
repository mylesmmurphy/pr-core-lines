const { test, expect } = require('./fake-github.js');

const getSwitch = (page) => page.getByRole('switch', { name: /GitHub's generated check/ });
const getRows = (page) => page.locator('details');
const getButton = (page, name) => page.getByRole('button', { name, exact: true });
const getName = (page) => page.getByRole('textbox', { name: 'Name' });
const getPatterns = (page) => page.getByRole('textbox', { name: 'Patterns' });

/** Opens a category to edit it, which closes any other. */
async function openCategory(page, name) {
  await getRows(page).filter({ hasText: name }).locator('summary').click();
}

async function addCategory(page, name, patterns) {
  await getButton(page, 'Add category').click();
  await page.keyboard.type(name);
  await getPatterns(page).fill(patterns);
}

test.describe('the settings panel', () => {
  test('starts with the default categories and GitHub’s check on', async ({
    settingsPage: page,
  }) => {
    await expect(getRows(page).locator('.name')).toHaveText(['Generated', 'Tests', 'Docs']);
    await expect(getRows(page).last()).toContainText('4 patterns');
    await expect(getSwitch(page)).toBeChecked();
    await expect(getButton(page, 'Reset all settings')).toBeHidden();
  });

  test('saves changes by itself, and shows them next time', async ({ settingsPage: page }) => {
    await openCategory(page, 'Tests');
    await getPatterns(page).fill('checks/');
    await getName(page).fill('Checks');
    await expect(page.getByRole('status')).toHaveText('Saved');
    await getSwitch(page).click();
    await page.reload();

    await expect(getRows(page).locator('.name')).toHaveText(['Generated', 'Checks', 'Docs']);
    await expect(getRows(page).nth(1)).toContainText('1 pattern');
    await expect(getSwitch(page)).not.toBeChecked();
  });

  test('adds a category at the top, ready to name', async ({ settingsPage: page, extension }) => {
    await addCategory(page, 'Stories', '*.stories.tsx');
    await expect(getRows(page).locator('.name')).toHaveText([
      'Stories',
      'Generated',
      'Tests',
      'Docs',
    ]);

    await expect.poll(async () => (await extension.getStored()).order).toHaveLength(4);
    const { order, ...stored } = await extension.getStored();
    expect(stored).toEqual({
      [`category:${order[0]}`]: {
        id: order[0],
        name: 'Stories',
        color: 'purple',
        patterns: '*.stories.tsx',
      },
    });
  });

  test('can’t be used until the saved settings have loaded', async ({ settingsPage: page }) => {
    await page.addInitScript(() => {
      const storage = chrome.storage.sync;
      const get = storage.get.bind(storage);
      storage.get = async (...keys) => {
        await new Promise((resolve) => setTimeout(resolve, 500));
        return get(...keys);
      };
    });
    await page.reload();

    // This waits until the button can be clicked. A click that is too early would be lost.
    await getButton(page, 'Add category').click();
    await expect(getName(page)).toBeFocused();
  });

  test('gives each new category its own colour', async ({ settingsPage: page }) => {
    for (let i = 0; i < 6; i += 1) await getButton(page, 'Add category').click();

    const colors = await page
      .locator('.dot')
      .evaluateAll((dots) => dots.map((dot) => getComputedStyle(dot).backgroundColor));
    expect(colors).toHaveLength(10);
    expect(new Set(colors).size).toBe(10);
    expect(colors).not.toContain('rgba(0, 0, 0, 0)');
  });

  test('deletes a category, and can undo it', async ({ settingsPage: page, extension }) => {
    await openCategory(page, 'Docs');
    await getButton(page, 'Delete').click();
    await expect(getRows(page).locator('.name')).toHaveText(['Generated', 'Tests']);
    await expect.poll(extension.getStored).toEqual({ order: ['generated', 'tests'] });

    // The Undo button has the focus, since the Delete button is gone.
    await page.keyboard.press('Enter');
    await expect(getRows(page).locator('.name')).toHaveText(['Generated', 'Tests', 'Docs']);
    await expect.poll(extension.getStored).toEqual({});
  });

  test('cleans up after a deleted category', async ({ settingsPage: page, extension }) => {
    await addCategory(page, 'Stories', '*.stories.tsx');
    await expect.poll(async () => Object.keys(await extension.getStored())).toHaveLength(2);

    await getButton(page, 'Delete').click();
    await expect.poll(extension.getStored).toEqual({});
  });

  test('keeps Generated, which GitHub’s check needs', async ({ settingsPage: page }) => {
    await openCategory(page, 'Generated');

    await expect(getPatterns(page)).toBeVisible();
    await expect(getButton(page, 'Delete')).toBeHidden();
  });

  test('resets one category, and can undo it', async ({ settingsPage: page, extension }) => {
    await openCategory(page, 'Docs');
    await getPatterns(page).fill('guide/');
    await openCategory(page, 'Tests');
    await expect(getButton(page, 'Reset')).toBeHidden();
    await getPatterns(page).fill('checks/');
    await getButton(page, 'Reset').click();
    await expect(getPatterns(page)).toHaveValue(/^# Test folders\ntest\/\n/);
    await expect
      .poll(async () => Object.keys(await extension.getStored()))
      .toEqual(['category:docs']);

    await getButton(page, 'Undo').click();
    await expect(getPatterns(page)).toHaveValue('checks/');
    await expect
      .poll(async () => Object.keys(await extension.getStored()))
      .toEqual(['category:docs', 'category:tests']);
  });

  test('resets everything', async ({ settingsPage: page, extension }) => {
    await addCategory(page, 'Stories', '*.stories.tsx');
    await getSwitch(page).click();
    await expect.poll(async () => Object.keys(await extension.getStored())).toHaveLength(3);

    await getButton(page, 'Reset all settings').click();
    await expect(getRows(page).locator('.name')).toHaveText(['Generated', 'Tests', 'Docs']);
    await expect(getSwitch(page)).toBeChecked();
    await expect.poll(extension.getStored).toEqual({});
  });

  test('saves a change made just before it closes', async ({ settingsPage: page, extension }) => {
    await openCategory(page, 'Tests');
    await getPatterns(page).fill('checks/');
    await page.goto('about:blank');

    await expect.poll(async () => Object.keys(await extension.getStored())).toHaveLength(1);
  });

  test('fits in the toolbar panel while a category is open', async ({ settingsPage: page }) => {
    await openCategory(page, 'Tests');
    await getPatterns(page).fill('checks/');

    const height = await page.evaluate(() => document.body.offsetHeight);
    expect(height).toBeLessThanOrEqual(600); // Chrome's limit
  });

  test('says so when a category is too long to save', async ({ settingsPage: page, extension }) => {
    await openCategory(page, 'Tests');
    await getPatterns(page).fill('a-long-folder-name/\n'.repeat(500));

    await expect(page.getByRole('status')).toHaveText('Not saved: Tests is too long');
    expect(await extension.getStored()).toEqual({});
  });

  test('says so when saving fails for another reason', async ({ settingsPage: page }) => {
    await page.evaluate(() => {
      chrome.storage.sync.set = async () => {
        throw new Error('This request exceeds the MAX_WRITE_OPERATIONS_PER_MINUTE quota.');
      };
    });
    await getSwitch(page).click();

    await expect(page.getByRole('status')).toHaveText("Couldn't save");
  });
});

test.describe('the colours in a pattern box', () => {
  const getColors = (page) => page.locator('[open] .colors');
  const LONG_LINE = `/${'a-long-folder-name/'.repeat(8)}*.{js,ts}`;

  test('follow what you type', async ({ settingsPage: page }) => {
    await openCategory(page, 'Docs');
    await getPatterns(page).fill('# Notes\n!*.{md,mdx}');

    await expect(getColors(page).locator('.comment')).toHaveText('# Notes');
    await expect(getColors(page).locator('.exception')).toHaveText('!');
    await expect(getColors(page).locator('.wildcard')).toHaveText(['*', '{md,mdx}']);
    await expect(getColors(page).locator('.comment')).toHaveCSS('color', 'rgb(26, 127, 55)');
  });

  test('line up with the text, also when it wraps', async ({ settingsPage: page }) => {
    await openCategory(page, 'Docs');
    await getPatterns(page).fill(`# Notes\n${LONG_LINE}\n\n  !*.md\n\n\n\n`);

    const [colors, text] = await page.locator('[open] .editor-box > *').evaluateAll((layers) =>
      layers.map((layer) => {
        const { font, padding, letterSpacing, tabSize, whiteSpace, overflowWrap } =
          getComputedStyle(layer);
        return {
          position: layer.getBoundingClientRect().toJSON(),
          neededHeight: layer.scrollHeight,
          styles: { font, padding, letterSpacing, tabSize, whiteSpace, overflowWrap },
        };
      }),
    );
    expect(colors).toEqual(text);
  });

  test('scroll with the text, keeping the cursor in view', async ({ settingsPage: page }) => {
    await openCategory(page, 'Docs');
    await getPatterns(page).fill('');
    await getPatterns(page).pressSequentially(`${LONG_LINE}\n${'*.md\n'.repeat(12)}`);

    const box = await page.locator('[open] .editor-box').evaluate((element) => {
      const [colors, text] = element.children;
      return {
        distanceFromEnd: element.scrollHeight - element.clientHeight - element.scrollTop,
        isScrolled: element.scrollTop > 0,
        heightDifference: colors.offsetHeight - text.offsetHeight,
        hiddenText: text.scrollHeight - text.clientHeight,
      };
    });
    expect(box.isScrolled).toBe(true);
    expect(box.distanceFromEnd).toBeLessThan(10);
    expect(box.heightDifference).toBe(0);
    expect(box.hiddenText).toBe(0);
  });
});

test.describe('on an open pull request', () => {
  test('a new category applies straight away, without asking GitHub again', async ({
    github,
    settingsPage,
  }) => {
    await github.open();
    await expect(github.pill).toHaveText('Core+1,700−35');

    await addCategory(settingsPage, 'API client', '/src/client.go');
    await expect(github.pill).toHaveText('Core+1,200−30');
    await github.pill.click();
    await expect(github.breakdown.getByRole('rowheader')).toHaveText([
      'Core',
      'API client',
      'Tests',
      'Docs',
      'Generated',
    ]);
    await expect(github.breakdown.getByRole('row', { name: /^API client/ })).toHaveText(
      'API client1 file+500−5',
    );
    expect(github.requests.list).toBe(1);
    expect(github.requests.batches).toHaveLength(1);
  });

  test('asks GitHub only about files that newly count as core', async ({
    github,
    settingsPage,
  }) => {
    github.generated = ['README.md'];
    await github.open();
    await expect(github.pill).toHaveText('Core+1,700−35');

    await openCategory(settingsPage, 'Tests');
    await getButton(settingsPage, 'Delete').click();
    await expect(github.pill).toHaveText('Core+1,740−39');
    await openCategory(settingsPage, 'Docs');
    await getButton(settingsPage, 'Delete').click();
    await expect.poll(() => github.requests.batches).toHaveLength(3);
    expect(github.requests.batches.slice(1)).toEqual([['src/main_test.go'], ['README.md']]);

    await github.pill.click();
    await expect(github.breakdown.getByRole('rowheader')).toHaveText(['Core', 'Generated']);
    await expect(github.breakdown.getByRole('row', { name: /^Generated/ })).toContainText(
      '2 files',
    );
  });

  test('GitHub’s check can be switched off and on', async ({ github, settingsPage }) => {
    github.generated = ['src/client.go'];
    await github.open();
    await expect(github.pill).toHaveText('Core+1,200−30');

    await getSwitch(settingsPage).click();
    await expect(github.pill).toHaveText('Core+1,700−35');
    await getSwitch(settingsPage).click();
    await expect(github.pill).toHaveText('Core+1,200−30');
  });

  test('sends no generated check while it is off', async ({ github, extension }) => {
    await extension.worker.evaluate(() => chrome.storage.sync.set({ useGitHubCheck: false }));
    await github.open();
    await expect(github.pill).toHaveText('Core+1,700−35');

    expect(github.requests.batches).toEqual([]);
  });

  test('a late answer doesn’t undo a change made while loading', async ({
    github,
    page,
    settingsPage,
  }) => {
    github.generated = ['src/client.go'];
    const release = github.holdRequests('diff_entries');
    const lateRequest = page.waitForRequest(/diff_entries/);
    await github.open();
    await lateRequest;

    await getSwitch(settingsPage).click();
    await expect(github.pill).toHaveText('Core+1,700−35');

    release();
    await (await (await lateRequest).response()).finished();
    await page.waitForTimeout(200);
    await expect(github.pill).toHaveText('Core+1,700−35');
  });
});

test.describe('the settings button in the popover', () => {
  test('opens the panel from the toolbar', async ({ github, page, extension }) => {
    await extension.worker.evaluate(() => {
      globalThis.popupsOpened = 0;
      chrome.action.openPopup = async () => (globalThis.popupsOpened += 1);
    });
    await github.open();
    await github.pill.click();
    await page.getByRole('button', { name: 'Settings' }).click();

    await expect(github.breakdown).toBeHidden();
    await expect.poll(() => extension.worker.evaluate(() => globalThis.popupsOpened)).toBe(1);
  });

  test('opens a tab if Chrome won’t open the toolbar panel', async ({
    github,
    page,
    extension,
  }) => {
    await extension.worker.evaluate(() => {
      chrome.action.openPopup = async () => {
        throw new Error('Could not open');
      };
    });
    await github.open();
    await github.pill.click();
    const tab = page.context().waitForEvent('page');
    await page.getByRole('button', { name: 'Settings' }).click();

    await expect(await tab).toHaveURL(extension.settingsUrl);
    await (await tab).close();
  });
});
