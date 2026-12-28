// Adds the badge next to GitHub's own line totals. See README.md for the overview.

const BADGE_CLASS = 'pr-core-lines';
const FILES_PER_REQUEST = 40;
const REQUESTS_AT_ONCE = 4;

// One entry per PR and line totals: { totals } or { error } once loaded, {} while loading.
// New totals (after a push, say) make a new key, which loads the counts again.
const results = new Map();

function findPullRequestUrl() {
  const match = location.pathname.match(/^\/[^/]+\/[^/]+\/pull\/\d+(?=\/|$)/);
  return match && location.origin + match[0];
}

// GitHub's header has a screen-reader label: "Lines changed: 12 additions & 3 deletions".
function findHeaderLabels() {
  const labels = [];
  for (const element of document.querySelectorAll('[data-component="PageHeader"] .sr-only')) {
    const match = element.textContent.match(/([\d,]+) additions? & ([\d,]+) deletions?/i);
    if (!match) continue;
    const [added, deleted] = match.slice(1).map((number) => Number(number.replaceAll(',', '')));
    labels.push({ element, added, deleted });
  }
  return labels;
}

async function fetchJson(url) {
  const response = await fetch(url, {
    // GitHub answers 406 without X-Requested-With.
    headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
  });
  if (!response.ok)
    throw new Error(`GitHub returned ${response.status} for ${new URL(url).pathname}`);
  return response.json();
}

// Asks GitHub which of these files it treats as generated.
async function fetchGeneratedPaths(pullRequestUrl, paths) {
  const batches = [];
  for (let i = 0; i < paths.length; i += FILES_PER_REQUEST)
    batches.push(paths.slice(i, i + FILES_PER_REQUEST));

  const generated = new Set();
  async function work() {
    while (batches.length > 0) {
      // GitHub expects each path encoded, then the whole list encoded again.
      const list = encodeURIComponent(batches.shift().map(encodeURIComponent).join(','));
      const entries = await fetchJson(`${pullRequestUrl}/page_data/diff_entries?paths=${list}`);
      for (const entry of entries) {
        // newTreeEntry is null for deleted files, so those stay core.
        if (entry.newTreeEntry?.isGenerated) generated.add(entry.path);
      }
    }
  }
  await Promise.all(Array.from({ length: REQUESTS_AT_ONCE }, work));
  return generated;
}

async function loadTotals(pullRequestUrl, { added, deleted }) {
  const { diffSummaries: files } = await fetchJson(
    `${pullRequestUrl}/page_data/base_comparison_info`,
  );

  // Don't show a confident number if the file list is incomplete or out of date.
  const listed = { added: 0, deleted: 0 };
  for (const file of files) {
    listed.added += file.linesAdded;
    listed.deleted += file.linesDeleted;
  }
  if (listed.added !== added || listed.deleted !== deleted) {
    throw new Error(
      `GitHub's file list adds up to ${formatLines(listed)}, but the page says ${formatLines({ added, deleted })}`,
    );
  }

  const unsorted = files.map((file) => file.path).filter((path) => classifyPath(path) === 'core');
  return addUpLines(files, await fetchGeneratedPaths(pullRequestUrl, unsorted));
}

function getResult(pullRequestUrl, label) {
  const key = `${pullRequestUrl} +${label.added} -${label.deleted}`;
  if (!results.has(key)) {
    const result = {};
    results.set(key, result);
    loadTotals(pullRequestUrl, label)
      .then((totals) => {
        result.totals = totals;
      })
      .catch((error) => {
        result.error = error;
      })
      .finally(update);
  }
  return { key, ...results.get(key) };
}

function formatLines({ added, deleted }) {
  return `+${added.toLocaleString('en-US')} −${deleted.toLocaleString('en-US')}`;
}

function createBadge({ key, totals, error }) {
  const badge = document.createElement('span');
  badge.className = `${BADGE_CLASS} f6 fgColor-muted`;
  badge.dataset.key = key;
  badge.style.cssText = 'margin-left: 8px; white-space: nowrap;';

  if (error) {
    badge.textContent = 'Core count unavailable';
    badge.title = error.message;
    return badge;
  }

  const core = document.createElement('strong');
  core.className = 'fgColor-default';
  core.textContent = `Core ${formatLines(totals.core)}`;
  badge.append(
    core,
    ` · Tests ${formatLines(totals.tests)} · Generated ${formatLines(totals.generated)}`,
  );
  badge.title = `Files: ${totals.core.files} core, ${totals.tests.files} tests, ${totals.generated.files} generated`;
  return badge;
}

function update() {
  const pullRequestUrl = findPullRequestUrl();
  const labels = pullRequestUrl ? findHeaderLabels() : [];
  const current = new Set();

  for (const label of labels) {
    const result = getResult(pullRequestUrl, label);
    if (!result.totals && !result.error) continue;

    const githubTotals = label.element.parentElement;
    let badge = githubTotals.nextElementSibling;
    if (!badge?.classList.contains(BADGE_CLASS) || badge.dataset.key !== result.key) {
      badge = createBadge(result);
      githubTotals.after(badge);
    }
    current.add(badge);
  }

  // Remove badges left over from another PR or from older totals.
  for (const badge of document.querySelectorAll(`.${BADGE_CLASS}`)) {
    if (!current.has(badge)) badge.remove();
  }
}

// GitHub swaps pages and re-renders the header without a page load, so keep checking.
setInterval(update, 100);
update();
