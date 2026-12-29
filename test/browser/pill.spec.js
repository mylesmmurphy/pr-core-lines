const { test, expect, FILES, PULL_REQUEST } = require('./fake-github.js');

for (const layout of ['classic', 'overview']) {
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
  const loadingBox = await github.breakdown.boundingBox();

  release();
  await expect(github.breakdown).toContainText('5 files changed');
  const { width, height } = await github.breakdown.boundingBox();
  expect({ width, height }).toEqual({ width: loadingBox.width, height: loadingBox.height });
});

test('the loading state is still for people who ask for less motion', async ({ page, github }) => {
  const getAnimations = () =>
    github.pill.evaluate((pill) => pill.getAnimations({ subtree: true }).length);
  github.holdRequests();
  await github.open();
  await expect(github.pill).toBeVisible();
  expect(await getAnimations()).toBeGreaterThan(0);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await getAnimations()).toBe(0);
});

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

test('closes when you click elsewhere', async ({ page, github }) => {
  await github.open();
  await github.pill.click();
  await expect(github.breakdown).toBeVisible();

  await page.getByRole('heading', { name: 'A pull request' }).click();
  await expect(github.breakdown).toBeHidden();
});

for (const layout of ['classic', 'overview']) {
  test(`the popover fits in a narrow window in the ${layout} layout`, async ({ page, github }) => {
    await page.setViewportSize({ width: 340, height: 500 });
    github.layout = layout;
    await github.open();
    await github.pill.click();

    await expect(github.breakdown).toBeInViewport({ ratio: 1 });
  });
}

test.describe('when the count can’t be loaded', () => {
  const PROBLEMS = {
    'you have no access': [{ status: 404 }, /didn't allow access .* \(404\)/],
    'GitHub limits requests': [{ status: 429 }, /limiting requests/],
    'GitHub has an error': [{ status: 500 }, /returned an error \(500\)/],
    'you are offline': [{ isOffline: true }, /Couldn't reach GitHub/],
    'GitHub changes its format': [{ fileList: { files: [] } }, /needs an update/],
    'only the additions differ': [{ totals: { added: 9, deleted: 40 } }, /doesn't match/],
    'only the deletions differ': [{ totals: { added: 1755, deleted: 9 } }, /doesn't match/],
    'the PR has too many files': [
      {
        files: Array.from({ length: 3000 }, (_, i) => ({ path: `${i}.go`, linesAdded: 1 })),
        totals: { added: 3500, deleted: 0 },
      },
      /only lists the first 3,000 files/,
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
