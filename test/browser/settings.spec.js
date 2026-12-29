const { test, expect } = require('./fake-github.js');

const getSwitch = (page) => page.getByRole('switch', { name: /GitHub's generated check/ });
const getNarrowSwitch = (page) => page.getByRole('switch', { name: 'Show in narrow windows' });
const getRows = (page) => page.locator('details');
const getButton = (page, name) => page.getByRole('button', { name, exact: true });
const getName = (page) => page.getByRole('textbox', { name: 'Category name' });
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
    await expect(getNarrowSwitch(page)).not.toBeChecked();
    await expect(getButton(page, 'Reset all settings')).toBeHidden();
  });

  test('saves changes by itself, and shows them next time', async ({ settingsPage: page }) => {
    await openCategory(page, 'Tests');
    await getPatterns(page).fill('checks/');
    await getButton(page, 'Rename category').click();
    await getName(page).fill('Checks');
    await expect(page.getByRole('status')).toHaveText('Saved');
    await getSwitch(page).click();
    await getNarrowSwitch(page).click();
    await page.reload();

    await expect(getRows(page).locator('.name')).toHaveText(['Generated', 'Checks', 'Docs']);
    await expect(getRows(page).nth(1)).toContainText('1 pattern');
    await expect(getSwitch(page)).not.toBeChecked();
    await expect(getNarrowSwitch(page)).toBeChecked();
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

  test('renames a category in place', async ({ settingsPage: page, extension }) => {
    await openCategory(page, 'Docs');
    await getButton(page, 'Rename category').click();
    await expect(getName(page)).toHaveValue('Docs');
    await page.keyboard.type('Writing');
    // Only works if the field can really be seen.
    await getName(page).click({ timeout: 2000 });
    await page.keyboard.press('Enter');
    await expect(getName(page)).toBeHidden();
    await expect(getButton(page, 'Rename category')).toBeFocused();
    await expect(getRows(page).last().locator('.name')).toHaveText('Writing');
    await expect
      .poll(async () => (await extension.getStored())['category:docs']?.name)
      .toBe('Writing');
  });

  test('keeps the old name on Escape, or if the new one is empty', async ({
    settingsPage: page,
  }) => {
    await openCategory(page, 'Docs');
    for (const [name, key] of [
      ['Writing', 'Escape'],
      ['  ', 'Enter'],
    ]) {
      await getButton(page, 'Rename category').click();
      await getName(page).fill(name);
      await page.keyboard.press(key);
      await expect(getName(page)).toBeHidden();
      await expect(getRows(page).last().locator('.name')).toHaveText('Docs');
    }
  });

  test('goes from a new category’s name to its patterns', async ({ settingsPage: page }) => {
    await getButton(page, 'Add category').click();
    await page.keyboard.type('Stories');
    await page.keyboard.press('Enter');

    await expect(getPatterns(page)).toBeFocused();
  });

  test('says in words whether the switch is on', async ({ settingsPage: page }) => {
    const getState = () =>
      page
        .locator('.state')
        .first()
        .evaluate((state) => getComputedStyle(state, '::before').content);
    await expect(getSwitch(page)).toHaveAccessibleName("Use GitHub's generated check");
    await expect(getSwitch(page)).toHaveAccessibleDescription('Includes linguist-generated files');
    expect(await getState()).toBe('"On"');
    await getSwitch(page).click();
    expect(await getState()).toBe('"Off"');
  });

  for (const reducedMotion of ['no-preference', 'reduce']) {
    test(`moves only if people are fine with that: ${reducedMotion}`, async ({
      settingsPage: page,
    }) => {
      await page.emulateMedia({ reducedMotion });
      await expect(getRows(page)).toHaveCount(3);
      if (reducedMotion !== 'reduce') {
        // Slow enough to catch the category part-way.
        await page.addStyleTag({ content: '::details-content { transition-duration: 20s; }' });
      }
      // What is moving right after clicking a switch and a category, and how tall that is.
      const { moving, height } = await page.evaluate(async () => {
        document.querySelector('input').click();
        document.querySelector('summary').click();
        const moving = document
          .getAnimations()
          .map((animation) => animation.animationName ?? animation.transitionProperty);
        for (let i = 0; i < 2; i += 1) await new Promise(requestAnimationFrame);
        return { moving, height: document.querySelector('details').offsetHeight };
      });

      if (reducedMotion === 'reduce') {
        expect(moving).toEqual([]);
        expect(height).toBeGreaterThan(200);
      } else {
        expect(moving).toEqual(expect.arrayContaining(['translate', 'rotate']));
        expect(height).toBeLessThan(100);
      }
    });
  }

  test('keeps the pencil beside the name while a category closes', async ({
    settingsPage: page,
  }) => {
    await openCategory(page, 'Tests');
    await expect(getButton(page, 'Rename category')).toBeVisible();
    // Slow enough to catch the category part-way.
    await page.addStyleTag({ content: '::details-content { transition-duration: 20s; }' });
    const gap = await getRows(page)
      .nth(1)
      .evaluate(async (row) => {
        row.querySelector('summary').click();
        for (let i = 0; i < 2; i += 1) await new Promise(requestAnimationFrame);
        const name = row.querySelector('.name').getBoundingClientRect();
        return row.querySelector('.rename').getBoundingClientRect().left - name.right;
      });
    expect(gap).toBe(2);
  });

  test('opens with the switches where they were saved, rather than moving them there', async ({
    settingsPage: page,
    extension,
  }) => {
    await extension.worker.evaluate(() => chrome.storage.sync.set({ useGitHubCheck: false }));
    await page.addInitScript(() => {
      const storage = chrome.storage.sync;
      const get = storage.get.bind(storage);
      storage.get = (...keys) => {
        // Draws the panel with its default settings first, as a slow start would.
        document.body.getBoundingClientRect();
        return get(...keys);
      };
      const observer = new MutationObserver(() => {
        window.movingAtStart = document.getAnimations().length;
        observer.disconnect();
      });
      observer.observe(document, { subtree: true, attributeFilter: ['inert'] });
    });
    await page.reload();

    await expect(getSwitch(page)).not.toBeChecked();
    expect(await page.evaluate(() => window.movingAtStart)).toBe(0);
  });

  test('names an icon in a tooltip, on hover and on focus', async ({ settingsPage: page }) => {
    const share = getButton(page, 'Share settings');
    const getTooltip = () => share.evaluate((icon) => getComputedStyle(icon, '::after').content);
    expect(await getTooltip()).toBe('none');
    await share.hover();
    expect(await getTooltip()).toContain('Share settings');
    await page.mouse.move(0, 0);
    expect(await getTooltip()).toBe('none');
    await page.keyboard.press('Tab');
    await expect(share).toBeFocused();
    expect(await getTooltip()).toContain('Share settings');
  });

  test('has targets of at least 24 pixels, and fits a narrow tab', async ({
    settingsPage: page,
  }) => {
    // As wide as a 1280 pixel window that is zoomed to 400%.
    await page.setViewportSize({ width: 320, height: 600 });
    const check = async () => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
      const small = await page.evaluate(() =>
        [...document.querySelectorAll('button, a, summary, input, textarea')]
          .filter((element) => element.checkVisibility({ visibilityProperty: true }))
          .filter((element) => {
            const { width, height } = element.getBoundingClientRect();
            return width < 24 || height < 24;
          })
          .map((element) => element.outerHTML.slice(0, 60)),
      );
      expect(small).toEqual([]);
    };

    await openCategory(page, 'Docs');
    await getButton(page, 'Delete category').click();
    await expect(getButton(page, 'Undo')).toBeVisible();
    await openCategory(page, 'Tests');
    await check();
    await getButton(page, 'Rename category').click();
    await check();
    await getButton(page, 'Share settings').click();
    await check();
    await page.getByRole('tab', { name: 'Import' }).click();
    await check();
  });

  test('shows the right cursor everywhere', async ({ settingsPage: page }) => {
    const findWrongCursors = () =>
      page.evaluate(() => {
        const visible = [...document.querySelectorAll('body, body *')].filter((element) =>
          element.checkVisibility({ visibilityProperty: true }),
        );
        return visible
          .map((element) => {
            const isClickable = element.closest('button, a, summary, .switch');
            const isText = element.closest('textarea, input');
            const isError = element.closest('#importError');
            const expected = isClickable
              ? 'pointer'
              : isText
                ? 'text'
                : isError
                  ? 'auto'
                  : 'default';
            const { cursor } = getComputedStyle(element);
            return cursor === expected ? null : `${element.outerHTML.slice(0, 60)}: ${cursor}`;
          })
          .filter(Boolean);
      });

    await openCategory(page, 'Docs');
    await getPatterns(page).fill('guide/');
    expect(await findWrongCursors()).toEqual([]);
    await getButton(page, 'Rename category').click();
    expect(await findWrongCursors()).toEqual([]);
    await getButton(page, 'Share settings').click();
    expect(await findWrongCursors()).toEqual([]);
    await page.getByRole('tab', { name: 'Import' }).click();
    await getButton(page, 'Import settings').click();
    expect(await findWrongCursors()).toEqual([]);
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
    await getButton(page, 'Delete category').click();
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

    await getButton(page, 'Delete category').click();
    await expect.poll(extension.getStored).toEqual({});
  });

  test('keeps Generated, which GitHub’s check needs', async ({ settingsPage: page }) => {
    await openCategory(page, 'Generated');

    await expect(getPatterns(page)).toBeVisible();
    await expect(getButton(page, 'Delete category')).toBeHidden();
  });

  test('resets one category, and can undo it', async ({ settingsPage: page, extension }) => {
    await openCategory(page, 'Docs');
    await getPatterns(page).fill('guide/');
    await openCategory(page, 'Tests');
    await expect(getButton(page, 'Reset category')).toBeHidden();
    await getPatterns(page).fill('checks/');
    await getButton(page, 'Reset category').click();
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

  test('a change while the list is loading doesn’t ask for it again', async ({
    github,
    extension,
  }) => {
    const release = github.holdRequests('file_tree');
    await github.open();
    await expect(github.pill).toHaveAccessibleName('Core lines: loading');
    await expect.poll(() => github.requests.list).toBe(1);
    await extension.worker.evaluate(() => chrome.storage.sync.set({ useGitHubCheck: false }));
    await new Promise((resolve) => setTimeout(resolve, 300));

    release();
    await expect(github.pill).toHaveText('Core+1,700−35');
    expect(github.requests.list).toBe(1);
    expect(github.requests.batches).toEqual([]);
  });

  test('asks GitHub only about files that newly count as core', async ({
    github,
    settingsPage,
  }) => {
    github.generated = ['README.md'];
    await github.open();
    await expect(github.pill).toHaveText('Core+1,700−35');

    await openCategory(settingsPage, 'Tests');
    await getButton(settingsPage, 'Delete category').click();
    await expect(github.pill).toHaveText('Core+1,740−39');
    await openCategory(settingsPage, 'Docs');
    await getButton(settingsPage, 'Delete category').click();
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

test.describe('sharing settings', () => {
  const openImport = async (page) => {
    await getButton(page, 'Share settings').click();
    await page.getByRole('tab', { name: 'Import' }).click();
  };
  const getImported = (page) => page.getByRole('textbox', { name: 'Settings to import' });
  const JSON_TO_IMPORT = JSON.stringify({
    version: 1,
    useGitHubCheck: false,
    categories: [{ name: 'Stories', patterns: ['*.stories.tsx'] }, { builtIn: 'generated' }],
  });

  test('copies the settings as they are now', async ({ settingsPage: page }) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await addCategory(page, 'Stories', '*.stories.tsx');
    await getButton(page, 'Share settings').click();
    await getButton(page, 'Copy').click();
    await expect(getButton(page, 'Copied')).toBeVisible();

    const copied = JSON.parse(await page.evaluate(() => navigator.clipboard.readText()));
    expect(copied).toEqual({
      version: 1,
      useGitHubCheck: true,
      categories: [
        { name: 'Stories', color: 'purple', patterns: ['*.stories.tsx'] },
        { builtIn: 'generated' },
        { builtIn: 'tests' },
        { builtIn: 'docs' },
      ],
    });
  });

  test('has tabs that work with the arrow keys', async ({ settingsPage: page }) => {
    await getButton(page, 'Share settings').click();
    await expect(getButton(page, 'Close')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('tab', { name: 'Export', selected: true })).toBeFocused();
    await expect(page.getByRole('tabpanel', { name: 'Export' })).toBeVisible();

    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'Import', selected: true })).toBeFocused();
    await expect(page.getByRole('tabpanel', { name: 'Import' })).toBeVisible();
    await expect(page.getByRole('tabpanel')).toHaveCount(1);
    await page.keyboard.press('Tab');
    await expect(getImported(page)).toBeFocused();
  });

  test('imports a downloaded file', async ({ settingsPage: page }) => {
    await addCategory(page, 'Größe', '# 100%25\n*.größe');
    await getButton(page, 'Share settings').click();
    const downloading = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Download' }).click();
    const download = await downloading;
    expect(download.suggestedFilename()).toBe('pr-core-lines.json');
    await getButton(page, 'Close').click();
    await getButton(page, 'Reset all settings').click();
    await expect(getRows(page)).toHaveCount(3);

    await openImport(page);
    const choosing = page.waitForEvent('filechooser');
    await getButton(page, 'Choose file').click();
    await (await choosing).setFiles(await download.path());
    await expect(getImported(page)).toHaveValue(/"Größe"[^]*"# 100%25"/);
    await getButton(page, 'Import settings').click();
    await expect(getRows(page).locator('.name')).toHaveText([
      'Größe',
      'Generated',
      'Tests',
      'Docs',
    ]);
  });

  test('imports pasted settings, and can undo it', async ({ settingsPage: page, extension }) => {
    await openImport(page);
    await getImported(page).fill(JSON_TO_IMPORT);
    await getButton(page, 'Import settings').click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(getRows(page).locator('.name')).toHaveText(['Stories', 'Generated']);
    await expect(getSwitch(page)).not.toBeChecked();
    await expect.poll(async () => (await extension.getStored()).useGitHubCheck).toBe(false);

    await expect(getButton(page, 'Undo')).toBeFocused();
    await getButton(page, 'Undo').click();
    await expect(getRows(page).locator('.name')).toHaveText(['Generated', 'Tests', 'Docs']);
    await expect.poll(extension.getStored).toEqual({});
  });

  test('an import keeps what isn’t shared', async ({ settingsPage: page, extension }) => {
    await getNarrowSwitch(page).click();
    await openImport(page);
    await getImported(page).fill(JSON_TO_IMPORT);
    await getButton(page, 'Import settings').click();
    await expect(getSwitch(page)).not.toBeChecked();
    await expect(getNarrowSwitch(page)).toBeChecked();
    await expect.poll(async () => (await extension.getStored()).showWhenNarrow).toBe(true);
  });

  test('explains a mistake, and changes nothing', async ({ settingsPage: page, extension }) => {
    await openImport(page);
    await getImported(page).fill('{ "categories": [{ "name": "API" }] }');
    await getButton(page, 'Import settings').click();
    await expect(page.getByRole('alert')).toHaveText(
      '"API" needs a list of patterns, such as ["*.md"].',
    );
    await expect(getImported(page)).toHaveAttribute('aria-invalid', 'true');
    await page.keyboard.press('Escape');

    await expect(getRows(page).locator('.name')).toHaveText(['Generated', 'Tests', 'Docs']);
    expect(await extension.getStored()).toEqual({});
  });

  test('fits in the toolbar panel, also with an error', async ({ settingsPage: page }) => {
    await openImport(page);
    await getImported(page).fill('{ "categories": [{ "name": "API" "patterns": [] }] }');
    await getButton(page, 'Import settings').click();
    await expect(page.getByRole('alert')).toContainText("This isn't valid JSON.");
    // Chrome makes the panel as tall as the page.
    const height = await page.evaluate(() => document.body.offsetHeight);
    await page.setViewportSize({ width: 360, height });

    const hidden = await page
      .getByRole('dialog')
      .evaluate((dialog) => dialog.scrollHeight - dialog.clientHeight);
    expect(hidden).toBe(0);
  });

  test('chooses files in a tab, since a popup may close', async ({
    settingsPage: page,
    extension,
  }) => {
    await page.evaluate(() => (chrome.extension.getViews = () => [window]));
    await openImport(page);
    const opening = page.context().waitForEvent('page');
    await getButton(page, 'Choose file').click();
    const tab = await opening;

    await expect(tab).toHaveURL(`${extension.settingsUrl}#import`);
    await expect(getImported(tab)).toBeVisible();
    await tab.close();
  });

  test('an import applies to an open pull request', async ({ github, settingsPage }) => {
    await github.open();
    await expect(github.pill).toHaveText('Core+1,700−35');

    await openImport(settingsPage);
    await getImported(settingsPage).fill(
      '{ "categories": [{ "name": "Client", "patterns": ["client.go"] }, { "builtIn": "tests" }] }',
    );
    await getButton(settingsPage, 'Import settings').click();
    await expect(github.pill).toHaveText('Core+1,206−30');
  });
});
