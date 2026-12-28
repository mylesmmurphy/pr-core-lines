// Everything that depends on how GitHub's pages and requests work. If GitHub changes
// something and the extension stops working, the fix most likely belongs here.
//
// The requests are the ones GitHub's own pages make. They are undocumented, use the
// browser's normal GitHub session, and need no token.

const FILES_PER_REQUEST = 40;
const REQUESTS_AT_ONCE = 4;
const MOST_FILES_LISTED = 3000;

/** Returns the current pull request's address, or null on any other page. */
function findPullRequestUrl() {
  const match = location.pathname.match(/^\/[^/]+\/[^/]+\/pull\/\d+(?=\/|$)/);
  return match && location.origin + match[0];
}

/**
 * Finds GitHub's own line totals in the page header, using their screen-reader label:
 * "Lines changed: 12 additions & 3 deletions".
 */
function findHeaderTotals() {
  const headerTotals = [];
  for (const label of document.querySelectorAll('[data-component="PageHeader"] .sr-only')) {
    const match = label.textContent.match(/([\d,]+) additions? & ([\d,]+) deletions?/i);
    if (!match) continue;

    const [added, deleted] = match.slice(1).map((number) => Number(number.replaceAll(',', '')));
    headerTotals.push({ element: label.parentElement, added, deleted });
  }
  return headerTotals;
}

/** Explains a refused request in words that suggest what to do next. */
function describeStatus(status) {
  if (status === 429)
    return 'GitHub is limiting requests right now. Wait a minute, then try again.';
  if ([401, 403, 404].includes(status)) {
    return `GitHub didn't allow access to this pull request's files (${status}). Check that you're signed in.`;
  }
  return `GitHub returned an error (${status}).`;
}

async function fetchJson(url) {
  let response;
  try {
    response = await fetch(url, {
      // GitHub answers 406 without X-Requested-With.
      headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
    });
  } catch {
    throw new Error("Couldn't reach GitHub. Check your connection.");
  }
  if (!response.ok) throw new Error(describeStatus(response.status));
  return response.json();
}

/**
 * Gets every changed file with its line counts, using the request behind GitHub's file tree.
 * Fails if they don't add up to the totals on the page, so a wrong number is never shown.
 */
async function fetchFiles(pullRequestUrl, expected) {
  const { diffs } = await fetchJson(`${pullRequestUrl}/page_data/file_tree`);
  if (!Array.isArray(diffs)) {
    throw new Error('GitHub changed how it lists files, so PR Core Lines needs an update.');
  }

  const files = diffs.map((file) => ({
    path: file.path,
    // GitHub leaves out counts that are zero.
    added: file.linesAdded ?? 0,
    deleted: file.linesDeleted ?? 0,
  }));

  const added = files.reduce((sum, file) => sum + file.added, 0);
  const deleted = files.reduce((sum, file) => sum + file.deleted, 0);
  if (added === expected.added && deleted === expected.deleted) return files;

  throw new Error(
    files.length >= MOST_FILES_LISTED
      ? 'GitHub only lists the first 3,000 files, and this pull request has more.'
      : "GitHub's file list doesn't match the totals on this page. Try reloading the page.",
  );
}

/** Asks GitHub which of these files it treats as generated. */
async function fetchGeneratedPaths(pullRequestUrl, paths) {
  const batches = [];
  for (let i = 0; i < paths.length; i += FILES_PER_REQUEST) {
    batches.push(paths.slice(i, i + FILES_PER_REQUEST));
  }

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
