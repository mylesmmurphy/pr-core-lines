const { test, expect, getFileId, FILES, PULL_REQUEST } = require('./fake-github.js');

/** The button that shows a category's files. */
const getCategory = (github, name) => github.breakdown.getByRole('button', { name });

for (const layout of ['classic', 'overview', 'old files']) {
  test(`shows core lines beside GitHub’s totals in the ${layout} layout`, async ({ github }) => {
    github.layout = layout;
    github.generated = ['src/client.go'];
    await github.open();

    await expect(github.pill).toHaveText('Core+1,200−30');
    await expect(github.pill).toHaveAccessibleName('Core lines: 1,200 added, 30 deleted');
  });
}

test('shows a loading state until the count is ready', async ({ github }) => {
  const release = github.holdRequests();
  await github.open();
  await expect(github.pill).toHaveAccessibleName('Core lines: loading');
  await expect(github.pill).toHaveText('Core');

  release();
  await expect(github.pill).toHaveText('Core+1,700−35');
});

test('keeps an open popover open, and the same size, while the count arrives', async ({
  github,
}) => {
  const release = github.holdRequests();
  await github.open();
  await github.pill.click();
  await expect(github.breakdown).toContainText('Counting lines…');
  // Not its bounding box, which can be off by a hair while the popover slides in.
  const getSize = () =>
    github.breakdown.evaluate((element) => [element.offsetWidth, element.offsetHeight]);
  const loadingSize = await getSize();
  expect(loadingSize[0]).toBe(320);

  release();
  await expect(github.breakdown).toContainText('5 files changed');
  expect(await getSize()).toEqual(loadingSize);
});

for (const reducedMotion of ['no-preference', 'reduce']) {
  test(`moves only if people are fine with that: ${reducedMotion}`, async ({ page, github }) => {
    await page.emulateMedia({ reducedMotion });
    github.holdRequests();
    await github.open();
    // What is moving right after a click opens the popover.
    const moving = await github.pill.evaluate((pill) => {
      pill.click();
      const animations = pill.getRootNode().getAnimations();
      return animations.map((animation) => animation.animationName ?? animation.transitionProperty);
    });

    if (reducedMotion === 'reduce') expect(moving).toEqual([]);
    else expect(moving).toEqual(expect.arrayContaining(['pulse', 'opacity', 'translate']));
  });
}

test('can be clicked just outside its edge, to make it easier to hit', async ({ github, page }) => {
  await github.open();
  const { x, y, height } = await github.pill.boundingBox();
  await page.mouse.click(x + 20, y - 1);
  await expect(github.breakdown).toBeVisible();
  await page.mouse.click(x + 20, y + height + 1);
  await expect(github.breakdown).toBeHidden();
});

test('shows a pointer over buttons, and no text cursor over the rest', async ({ github }) => {
  await github.open();
  await github.pill.click();
  await getCategory(github, 'Core').click();
  await expect(github.breakdown.getByRole('listitem')).toHaveCount(2);

  const wrong = await github.breakdown.evaluate((breakdown) =>
    [...breakdown.getRootNode().querySelectorAll('*')]
      .filter((element) => {
        const expected = element.closest('button, a') ? 'pointer' : 'default';
        return element.tagName !== 'STYLE' && getComputedStyle(element).cursor !== expected;
      })
      .map((element) => element.outerHTML.slice(0, 60)),
  );
  expect(wrong).toEqual([]);
});

test('opens the breakdown, with every category in it', async ({ github }) => {
  github.generated = ['src/client.go'];
  await github.open();
  await github.pill.click();

  await expect(github.breakdown).toMatchAriaSnapshot(`
    - dialog "Changed lines by category":
      - heading "5 files changed" [level=2]
      - table:
        - rowgroup:
          - row "Category Files Added Deleted"
        - rowgroup:
          - row "Core 1 file +1,200 −30"
          - row "Tests 1 file +40 −4"
          - row "Docs 1 file +6 −0"
          - row "Generated 2 files +509 −6"
  `);
});

test('leaves out empty categories, except Core', async ({ github }) => {
  // An image has no lines, but does count as a file.
  github.files = [{ path: 'docs/diagram.png' }, { path: 'go.sum', linesAdded: 9 }];
  await github.open();
  await expect(github.pill).toHaveText('Core+0−0');
  await github.pill.click();
  await expect(github.breakdown.getByRole('row')).toHaveText([
    'CategoryFilesAddedDeleted',
    'Core0 files+0−0',
    'Docs1 file+0−0',
    'Generated1 file+9−0',
  ]);
});

test.describe('the files in a category', () => {
  const getFiles = (github) => github.breakdown.getByRole('listitem');

  test('show when you click anywhere on its row, most lines first', async ({ github }) => {
    github.files = [
      { path: 'src/small.go', linesAdded: 1 },
      { path: 'main.go', linesAdded: 1200, linesDeleted: 30 },
      { path: 'src/client.go', linesAdded: 5, linesDeleted: 500 },
      { path: 'go.sum', linesAdded: 9 },
    ];
    await github.open();
    await github.pill.click();
    const core = getCategory(github, 'Core');
    await expect(core).toHaveAttribute('aria-expanded', 'false');
    await expect(getFiles(github)).toHaveCount(0);

    const row = await github.breakdown.getByRole('row', { name: 'Core' }).boundingBox();
    const clickAt = (x) => github.page.mouse.click(x, row.y + row.height / 2);
    await clickAt(row.x + row.width - 4);
    await expect(core).toHaveAttribute('aria-expanded', 'true');
    await expect(github.breakdown.getByRole('list', { name: 'Core files' })).toBeVisible();
    await expect(getFiles(github)).toHaveText([
      'main.go+1,200−30',
      'src/client.go+5−500',
      'src/small.go+1−0',
    ]);

    await clickAt(row.x + 4);
    await expect(core).toHaveAttribute('aria-expanded', 'false');
    await expect(getFiles(github)).toHaveCount(0);
    await expect(github.breakdown).toBeVisible();
  });

  test('show for one category at a time', async ({ github }) => {
    await github.open();
    await github.pill.click();
    await getCategory(github, 'Core').click();
    await getCategory(github, 'Docs').click();
    await expect(getFiles(github)).toHaveText(['README.md+6−0']);
    await expect(github.breakdown.locator('[aria-expanded="true"]')).toHaveText('Docs');
  });

  test('work from the keyboard', async ({ page, github }) => {
    await github.open();
    await expect(github.pill).toHaveText('Core+1,700−35');
    await github.pill.press('Enter');
    await expect(github.breakdown).toBeVisible();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const core = getCategory(github, 'Core');
    await expect(core).toBeFocused();
    const getOutline = () =>
      core.evaluate((button) => getComputedStyle(button, '::after').outlineStyle);
    expect(await getOutline()).toBe('solid');

    await page.keyboard.press('Space');
    await expect(getFiles(github)).toHaveCount(2);
    await expect(core).toBeFocused();
    await page.keyboard.press('Tab');
    const file = github.breakdown.getByRole('link', { name: 'src/main.go' });
    await expect(file).toBeFocused();
    await expect(file).toHaveCSS('outline-style', 'solid');
    await page.keyboard.press('Escape');
    await expect(github.breakdown).toBeHidden();
  });

  test('show an arrow only on the row you point at, or reach by keyboard', async ({
    page,
    github,
  }) => {
    await github.open();
    await github.pill.click();
    const getVisibleArrows = () =>
      github.breakdown
        .getByRole('button')
        .filter({ has: page.locator('.chevron') })
        .evaluateAll((buttons) =>
          buttons
            .filter((button) => getComputedStyle(button.querySelector('.chevron')).opacity !== '0')
            .map((button) => button.textContent),
        );
    await expect.poll(getVisibleArrows).toEqual([]);

    const row = await github.breakdown.getByRole('row', { name: 'Tests' }).boundingBox();
    await page.mouse.click(row.x + row.width - 4, row.y + row.height / 2);
    await expect.poll(getVisibleArrows).toEqual(['Tests']);
    await getFiles(github).first().hover();
    await expect(getCategory(github, 'Tests')).toHaveAttribute('aria-expanded', 'true');
    await expect.poll(getVisibleArrows).toEqual([]);

    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect(getCategory(github, 'Tests')).toBeFocused();
    await expect.poll(getVisibleArrows).toEqual(['Tests']);
  });

  test('lead to their place in Files changed', async ({ page, github }) => {
    await github.open();
    await github.pill.click();
    await getCategory(github, 'Docs').click();
    await github.breakdown.getByRole('link', { name: 'README.md' }).click();
    await expect(page).toHaveURL(`${PULL_REQUEST}/changes#${getFileId('README.md')}`);
    await expect(page.locator(`#${getFileId('README.md')}`)).toBeInViewport();
  });

  for (const view of ['/changes?w=1', '/files?w=1']) {
    test(`jump within the page if ${view} is already open`, async ({ page, github }) => {
      // Playwright scrolls a page this tall if it has to wait for the popover to slide in, and
      // can then click beside it.
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await github.open(PULL_REQUEST + view);
      await page.evaluate(() => (window.isSamePage = true));
      for (const [category, file] of [
        ['Generated', 'go.sum'],
        ['Core', 'src/client.go'],
      ]) {
        await github.pill.click();
        await getCategory(github, category).click();
        await github.breakdown.getByRole('link', { name: file }).click();
        await expect(page).toHaveURL(`${PULL_REQUEST}${view}#${getFileId(file)}`);
        await expect(page.locator(`#${getFileId(file)}`)).toBeInViewport();
        await expect(github.breakdown).toBeHidden();
      }
      expect(await page.evaluate(() => window.isSamePage)).toBe(true);
    });
  }

  test('lead to all changes from a page with only some commits', async ({ github }) => {
    await github.open(`${PULL_REQUEST}/changes/1a2b3c..4d5e6f`);
    await github.pill.click();
    await getCategory(github, 'Docs').click();
    await expect(github.breakdown.getByRole('link')).toHaveAttribute(
      'href',
      `${PULL_REQUEST}/changes#${getFileId('README.md')}`,
    );
  });

  test('can open in a new tab, which leaves the list open', async ({ page, github }) => {
    await github.open();
    await github.pill.click();
    await getCategory(github, 'Docs').click();
    const newTab = page.context().waitForEvent('page');
    await github.breakdown.getByRole('link').click({ modifiers: ['ControlOrMeta'] });
    await (await newTab).close();
    // Closing takes a moment to show, so this asks the popover itself.
    const isOpen = await github.breakdown.evaluate((popover) => popover.matches(':popover-open'));
    expect(isOpen).toBe(true);
    await expect(page).toHaveURL(PULL_REQUEST);
  });

  test('show without links if GitHub stops saying where they are', async ({ github }) => {
    github.files = FILES.map((file) => ({ ...file, pathDigest: undefined }));
    await github.open();
    await github.pill.click();
    await getCategory(github, 'Docs').click();
    await expect(getFiles(github)).toHaveText(['README.md+6−0']);
    await expect(github.breakdown.getByRole('link')).toHaveCount(0);
  });

  test('has nothing to click in an empty Core', async ({ github }) => {
    github.files = [{ path: 'go.sum', linesAdded: 9 }];
    await github.open();
    await github.pill.click();
    await expect(github.breakdown.getByRole('row', { name: 'Core' })).toBeVisible();
    await expect(getCategory(github, 'Core')).toHaveCount(0);
    await expect(getCategory(github, 'Generated')).toBeVisible();
  });

  test('scroll in a list of their own, which leaves the other rows in view', async ({ github }) => {
    github.files = [
      ...Array.from({ length: 300 }, (_, i) => ({ path: `src/${i}.go`, linesAdded: 1 })),
      { path: 'go.sum', linesAdded: 9 },
    ];
    await github.open();
    await github.pill.click();
    await getCategory(github, 'Core').click();
    await expect(getFiles(github)).toHaveCount(300);
    await expect(getCategory(github, 'Generated')).toBeInViewport({ ratio: 1 });

    // The page behind it stays where it is, also once the list is at its end.
    await github.page.setViewportSize({ width: 1280, height: 500 });
    await github.breakdown.getByRole('list').hover();
    for (let i = 0; i < 3; i += 1) {
      await github.page.mouse.wheel(0, 100_000);
      await expect(getFiles(github).last()).toBeInViewport();
      await github.page.waitForTimeout(200);
    }
    expect(await github.page.evaluate(() => window.scrollY)).toBe(0);
  });

  test('keep the end of a long path in view, and the popover as wide', async ({ github }) => {
    const folder = `.config/${'deeply/nested/'.repeat(8)}`;
    github.files = [
      { path: `${folder}(page).tsx`, linesAdded: 2 },
      { path: '.env.(local)', linesAdded: 1 },
    ];
    await github.open();
    await github.pill.click();
    const width = await github.breakdown.evaluate((element) => element.offsetWidth);
    await getCategory(github, 'Core').click();
    await expect(getFiles(github).first()).toHaveAttribute('title', `${folder}(page).tsx`);
    expect(await github.breakdown.evaluate((element) => element.offsetWidth)).toBe(width);

    // Where the first and last character of each path are, from the left edge of its box.
    const places = await github.breakdown.locator('.path').evaluateAll((paths) =>
      paths.map((path) => {
        const box = path.getBoundingClientRect();
        const texts = [...path.querySelectorAll('bdi, bdi *')].flatMap((element) =>
          [...element.childNodes].filter((node) => node.nodeType === 3 && node.length > 0),
        );
        texts.sort((a, b) => (a.compareDocumentPosition(b) & 4 ? -1 : 1));
        const getX = (node, i, side) => {
          const range = new Range();
          range.setStart(node, i);
          range.setEnd(node, i + 1);
          return range.getBoundingClientRect()[side] - box.left;
        };
        const last = texts.at(-1);
        return {
          start: getX(texts[0], 0, 'left'),
          end: getX(last, last.length - 1, 'right'),
          width: box.width,
        };
      }),
    );
    const [long, short] = places;
    expect(long.start).toBeLessThan(0);
    expect(long.end).toBeCloseTo(long.width, 0);
    expect(short.start).toBeCloseTo(0, 0);
    expect(short.end).toBeGreaterThan(20);
    expect(short.end).toBeLessThan(short.width);
  });

  for (const reducedMotion of ['no-preference', 'reduce']) {
    test(`slide only if people are fine with that: ${reducedMotion}`, async ({ page, github }) => {
      await page.emulateMedia({ reducedMotion });
      await github.open();
      await github.pill.click();
      await expect(github.breakdown).toContainText('5 files changed');
      const moving = await getCategory(github, 'Core').evaluate((button) => {
        button.click();
        const animations = button.getRootNode().getAnimations();
        return animations.map((animation) => animation.transitionProperty);
      });
      if (reducedMotion === 'reduce') expect(moving).toEqual([]);
      else expect(moving).toEqual(expect.arrayContaining(['height', 'rotate']));
    });
  }
});

test('works from the keyboard', async ({ page, github }) => {
  await github.open();
  await expect(github.pill).toHaveText('Core+1,700−35');
  await github.pill.focus();
  await page.keyboard.press('Enter');
  await expect(github.breakdown).toBeVisible();
  await expect(github.pill).toHaveAttribute('aria-haspopup', 'dialog');

  await page.keyboard.press('Escape');
  await expect(github.breakdown).toBeHidden();
  await expect(github.pill).toBeFocused();
});

test('stays highlighted while the popover is open', async ({ page, github }) => {
  await github.open();
  const getBackground = () =>
    github.pill.evaluate((pill) => getComputedStyle(pill).backgroundColor);
  const normal = await getBackground();
  await github.pill.click();
  await page.mouse.move(0, 400);
  const highlighted = 'rgb(239, 239, 239)';
  expect(normal).not.toBe(highlighted);
  await expect.poll(getBackground).toBe(highlighted);
  await page.keyboard.press('Escape');
  await expect.poll(getBackground).toBe(normal);
});

test('closes when you click elsewhere', async ({ page, github }) => {
  await github.open();
  await github.pill.click();
  await expect(github.breakdown).toBeVisible();

  await page.getByRole('heading', { name: 'A pull request' }).click();
  await expect(github.breakdown).toBeHidden();
});

test.describe('in a narrow window', () => {
  const showWhenNarrow = (extension) =>
    extension.worker.evaluate(() => chrome.storage.sync.set({ showWhenNarrow: true }));

  test.beforeEach(({ page }) => page.setViewportSize({ width: 340, height: 500 }));

  for (const layout of ['classic', 'old files']) {
    test(`is hidden with GitHub’s totals in the ${layout} layout`, async ({ page, github }) => {
      github.layout = layout;
      await github.open();
      // Its role can't find it, since that skips what is hidden.
      await expect(page.locator('.pr-core-lines .pill .added')).toHaveText('+1,700');
      await expect(github.pill).toBeHidden();
    });

    test(`can show anyway in the ${layout} layout`, async ({ page, github, extension }) => {
      github.layout = layout;
      await github.open();
      await expect(github.pill).toBeHidden();
      await showWhenNarrow(extension);
      await expect(github.pill).toHaveText('Core+1,700−35');

      // On a line of its own, above the tabs.
      const pill = await github.pill.boundingBox();
      const tabs = await page.getByRole('link', { name: 'Conversation' }).boundingBox();
      expect(pill.y + pill.height).toBeLessThan(tabs.y);
      await expect(page.locator('.pr-core-lines')).toHaveCount(1);

      // Back beside GitHub's totals once those show again.
      await page.setViewportSize({ width: 1000, height: 500 });
      await expect(page.locator('.wide-only .pr-core-lines')).toBeVisible();
      await expect(page.locator('.pr-core-lines')).toHaveCount(1);
      expect(github.requests.list).toBe(1);
    });
  }

  for (const layout of ['classic', 'overview', 'old files']) {
    test(`the popover fits in the ${layout} layout`, async ({ github, extension }) => {
      await showWhenNarrow(extension);
      github.layout = layout;
      await github.open();
      await github.pill.click();
      await expect(github.breakdown).toBeInViewport({ ratio: 1 });
    });
  }
});

test.describe('when GitHub doesn’t list every file', () => {
  test.beforeEach(({ github }) => {
    github.files = Array.from({ length: 3000 }, (_, i) => ({
      path: `${i}${i < 10 ? '.md' : '.go'}`,
      linesAdded: 1,
    }));
    github.totals = { added: 4500, deleted: 20 };
  });

  test('shows a partial count, and says so', async ({ github }) => {
    await github.open();
    await expect(github.pill).toHaveText('Core+2,990−0');
    await expect(github.pill).toHaveAccessibleName(
      'Core lines: 2,990 added, 0 deleted, in the first 3,000 files only',
    );
    await expect(github.pill.locator('.warning')).toBeVisible();

    await github.pill.click();
    await expect(github.breakdown.getByRole('heading')).toHaveText('First 3,000 files');
    await expect(github.breakdown).toContainText("their +1,500 −20 aren't counted");
    await expect(github.breakdown.getByRole('row')).toHaveText([
      'CategoryFilesAddedDeleted',
      'Core2,990 files+2,990−0',
      'Docs10 files+10−0',
    ]);
  });

  test('leaves room for the names beside long numbers', async ({ github }) => {
    github.files = github.files.map(({ path }, i) => ({
      path: i === 0 ? 'go.sum' : path,
      linesAdded: 100,
      linesDeleted: 100,
    }));
    github.totals = { added: 900_000, deleted: 900_000 };
    await github.open();
    await github.pill.click();
    await expect(github.breakdown).toContainText('+299,000');
    await expect(getCategory(github, 'Generated')).toBeVisible();
    const cutOff = await github.breakdown
      .locator('.name span')
      .evaluateAll((names) => names.filter((name) => name.scrollWidth > name.clientWidth).length);
    expect(cutOff).toBe(0);
  });

  test('has a tooltip, until the popover opens', async ({ page, github }) => {
    await github.open();
    await expect(github.pill).toHaveText('Core+2,990−0');
    const getTooltip = () =>
      github.pill.evaluate((pill) => getComputedStyle(pill, '::after').content);
    expect(await getTooltip()).toBe('none');
    await github.pill.hover();
    expect(await getTooltip()).toBe('"Partial count: the first 3,000 files only"');
    await page.mouse.move(0, 300);
    await page.keyboard.press('Tab');
    await expect(github.pill).toBeFocused();
    expect(await getTooltip()).toContain('Partial count');
    await page.keyboard.press('Enter');
    expect(await getTooltip()).toBe('none');
  });
});

test('has no warning on a complete count', async ({ github }) => {
  await github.open();
  await expect(github.pill).toHaveText('Core+1,700−35');
  await github.pill.hover();
  await expect(github.pill.locator('.warning')).toHaveCount(0);
  expect(await github.pill.evaluate((pill) => getComputedStyle(pill, '::after').content)).toBe(
    'none',
  );
});

// GitHub's file list fails if any file has a name like these.
test.describe('when GitHub can’t list the files', () => {
  test.beforeEach(({ github }) => {
    github.files = [
      { path: 'src/日本語/café.go', linesAdded: 12, linesDeleted: 0 },
      { path: 'src/main.go', linesAdded: 5, linesDeleted: 2 },
      { path: 'src/schéma.go', linesAdded: 100, linesDeleted: 9 },
      { path: 'docs/naïve.md', linesAdded: 3, linesDeleted: 0 },
    ];
    github.generated = ['src/schéma.go'];
    github.statuses = { file_tree: 500 };
  });

  test('gets them from its Files changed page', async ({ github }) => {
    await github.open();
    await expect(github.pill).toHaveText('Core+17−2');
    await expect(github.pill.locator('.warning')).toHaveCount(0);

    await github.pill.click();
    await expect(github.breakdown.getByRole('row')).toHaveText([
      'CategoryFilesAddedDeleted',
      'Core2 files+17−2',
      'Docs1 file+3−0',
      'Generated1 file+100−9',
    ]);
    expect(github.requests).toMatchObject({ list: 1, filesPage: 1 });
  });

  test('suggests signing in, which that page needs', async ({ github }) => {
    github.isSignedIn = false;
    await github.open();
    await expect(github.pill).toHaveText('Core unavailable');
    await github.pill.click();
    await expect(github.breakdown).toContainText("error (500). If you're signed out, signing in");
  });

  test('doesn’t try that page if GitHub refused the list', async ({ github }) => {
    for (const status of [404, 429]) {
      github.statuses = { file_tree: status };
      await github.open();
      await expect(github.pill).toHaveText('Core unavailable');
    }
    expect(github.requests).toMatchObject({ list: 2, filesPage: 0 });
  });
});

test.describe('when only GitHub’s generated check fails', () => {
  test.beforeEach(({ github }) => {
    github.statuses = { diff_entries: 500 };
    github.generated = ['src/client.go'];
  });

  test('shows the count with a warning, and can try again', async ({ page, github }) => {
    await github.open();
    await expect(github.pill).toHaveText('Core+1,700−35');
    await expect(github.pill).toHaveAccessibleName(
      'Core lines: 1,700 added, 35 deleted, may include generated files',
    );
    await expect(github.pill.locator('.warning')).toBeVisible();

    await github.pill.click();
    await expect(github.breakdown).toContainText('5 files changed');
    await expect(github.breakdown).toContainText(
      "GitHub's generated check failed, so core may include generated files. GitHub returned an error (500).",
    );

    github.statuses = {};
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(github.pill).toHaveText('Core+1,200−30');
    await expect(github.pill).toHaveAccessibleName('Core lines: 1,200 added, 30 deleted');
    await expect(github.breakdown.locator('.warning')).toHaveCount(0);
    await expect(github.breakdown).toBeFocused();
    expect(github.requests.list).toBe(1);
  });

  test('says why if GitHub changes its answer', async ({ page, github }) => {
    await page.route('**/diff_entries*', (route) => route.fulfill({ json: { entries: [] } }));
    github.statuses = {};
    await github.open();
    await expect(github.pill).toHaveText('Core+1,700−35');
    await github.pill.click();
    await expect(github.breakdown).toContainText('needs an update');
  });

  test('keeps the answers it got, and soon stops asking', async ({ page, github }) => {
    github.files = Array.from({ length: 400 }, (_, i) => ({ path: `${i}.go`, linesAdded: 1 }));
    github.generated = ['0.go', '399.go'];
    github.statuses = {};
    let sent = 0;
    // The first request works. The others that start with it fail.
    await page.route('**/diff_entries*', (route) => {
      sent += 1;
      return sent === 1 ? route.fallback() : route.fulfill({ status: 429 });
    });
    await github.open();
    await expect(github.pill).toHaveText('Core+399−0');
    await expect(github.pill.locator('.warning')).toBeVisible();
    expect(sent).toBeLessThanOrEqual(5);

    await page.unroute('**/diff_entries*');
    await github.pill.click();
    await expect(github.breakdown).toContainText('limiting requests');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(github.pill).toHaveText('Core+398−0');
    const asked = github.requests.batches.flat();
    expect(asked.length).toBe(400);
    expect(new Set(asked).size).toBe(400);
  });

  test('still asks about the other files if one request fails', async ({ page, github }) => {
    github.files = Array.from({ length: 400 }, (_, i) => ({ path: `${i}.go`, linesAdded: 1 }));
    github.generated = ['399.go'];
    github.statuses = {};
    await page.route(/diff_entries\?paths=0\.go/, (route) => route.fulfill({ status: 500 }));
    await github.open();
    await expect(github.pill).toHaveText('Core+399−0');
    await expect(github.pill.locator('.warning')).toBeVisible();
    expect(github.requests.batches.flat()).toHaveLength(360);
  });

  test('warns about both problems on a very large pull request', async ({ github }) => {
    github.files = Array.from({ length: 3000 }, (_, i) => ({ path: `${i}.go`, linesAdded: 1 }));
    github.totals = { added: 4500, deleted: 20 };
    await github.open();
    await expect(github.pill).toHaveAccessibleName(
      'Core lines: 3,000 added, 0 deleted, in the first 3,000 files only, may include generated files',
    );
    await github.pill.click();
    await expect(github.breakdown.locator('.note')).toHaveCount(2);
  });
});

test.describe('when the count can’t be loaded', () => {
  const PROBLEMS = {
    'you have no access': [{ status: 404 }, /didn't allow access .* \(404\)/],
    'GitHub limits requests': [{ status: 429 }, /limiting requests/],
    'GitHub has an error': [{ status: 500 }, /returned an error \(500\)/],
    'you are offline': [{ isOffline: true }, /Couldn't reach GitHub/],
    'GitHub changes its format': [{ fileList: { files: [] } }, /needs an update/],
    'only the additions differ': [{ totals: { added: 9, deleted: 40 } }, /doesn't match/],
    'only the deletions differ': [{ totals: { added: 1755, deleted: 9 } }, /doesn't match/],
    'a short list has fewer lines than the totals': [
      { totals: { added: 5000, deleted: 400 } },
      /doesn't match/,
    ],
    'a long list has more lines than the totals': [
      {
        files: Array.from({ length: 3000 }, (_, i) => ({ path: `${i}.go`, linesAdded: 1 })),
        totals: { added: 2500, deleted: 0 },
      },
      /doesn't match/,
    ],
  };

  for (const [problem, [settings, message]] of Object.entries(PROBLEMS)) {
    test(`says why if ${problem}`, async ({ github }) => {
      Object.assign(github, settings);
      await github.open();
      await expect(github.pill).toHaveText('Core unavailable');

      await github.pill.click();
      await expect(github.breakdown).toContainText(message);
    });
  }

  test('Try again loads it, and keeps the popover open and focused', async ({ page, github }) => {
    github.status = 500;
    await github.open();
    await github.pill.click();
    await expect(github.breakdown).toContainText("Couldn't count the lines");

    github.status = 200;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(github.breakdown).toContainText('5 files changed');
    await expect(github.breakdown).toBeFocused();
    await expect(github.pill).toHaveText('Core+1,700−35');
  });
});

test.describe('as GitHub’s page changes', () => {
  test('loads the counts once, not on every check', async ({ page, github }) => {
    await github.open();
    await expect(github.pill).toHaveText('Core+1,700−35');
    await page.waitForTimeout(350);

    expect(github.requests.list).toBe(1);
    await expect(github.pill).toHaveCount(1);
  });

  test('comes back when GitHub redraws the header', async ({ github }) => {
    await github.open();
    await expect(github.pill).toHaveText('Core+1,700−35');

    await github.redrawHeader();
    await expect(github.pill).toHaveText('Core+1,700−35');
    expect(github.requests.list).toBe(1);
  });

  test('counts again when the totals change', async ({ github }) => {
    await github.open();
    await expect(github.pill).toHaveText('Core+1,700−35');

    github.files = [...FILES, { path: 'src/extra.go', linesAdded: 1 }];
    await github.redrawHeader();
    await expect(github.pill).toHaveText('Core+1,701−35');
    await expect(github.pill).toHaveCount(1);
  });

  test('goes away when you leave the pull request', async ({ page, github }) => {
    await github.open();
    await expect(github.pill).toBeVisible();

    await page.evaluate(() => history.pushState({}, '', '/acme/app/issues/7'));
    await expect(github.pill).toHaveCount(0);
  });

  test('does nothing on other pages', async ({ page, github }) => {
    await github.open('https://github.com/acme/app/pulls');
    await page.waitForTimeout(350);

    await expect(github.pill).toHaveCount(0);
    expect(github.requests.list).toBe(0);
  });
});

test.describe('asking GitHub which files are generated', () => {
  test('skips files that already match a glob', async ({ github }) => {
    await github.open(`${PULL_REQUEST}/changes`);
    await expect(github.pill).toHaveText('Core+1,700−35');

    expect(github.requests.batches).toEqual([['src/main.go', 'src/client.go']]);
  });

  test('sends 40 files at a time, at most 4 requests at once', async ({ github }) => {
    github.files = Array.from({ length: 401 }, (_, i) => ({
      path: `src/a, b & c/${i}%.go`,
      linesAdded: 1,
    }));
    await github.open();
    await expect(github.pill).toHaveText('Core+401−0');

    const { batches, mostAtOnce } = github.requests;
    expect(batches.map((batch) => batch.length).sort((a, b) => b - a)).toEqual([
      ...Array(10).fill(40),
      1,
    ]);
    expect(batches.flat().sort()).toEqual(github.files.map((file) => file.path).sort());
    expect(mostAtOnce).toBe(4);
  });

  test('counts deleted files as core', async ({ github }) => {
    github.files = [{ path: 'deleted/old.go', linesDeleted: 12 }];
    await github.open();

    await expect(github.pill).toHaveText('Core+0−12');
  });
});
