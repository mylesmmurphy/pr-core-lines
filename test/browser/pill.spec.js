const { test, expect, FILES, PULL_REQUEST } = require('./fake-github.js');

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
  expect(loadingSize[0]).toBe(288);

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
  await expect(github.breakdown).toContainText('5 files changed');

  const wrong = await github.breakdown.evaluate((breakdown) =>
    [...breakdown.getRootNode().querySelectorAll('*')]
      .filter((element) => {
        const expected = element.closest('button') ? 'pointer' : 'default';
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
    await expect(github.breakdown.getByRole('row')).toHaveCount(5);
  });

  test('leaves room for the names beside long numbers', async ({ github }) => {
    github.files = github.files.map((file) => ({ ...file, linesAdded: 100, linesDeleted: 100 }));
    github.totals = { added: 900_000, deleted: 900_000 };
    await github.open();
    await github.pill.click();
    await expect(github.breakdown).toContainText('+299,000');
    const cutOff = await github.breakdown
      .getByRole('rowheader')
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
