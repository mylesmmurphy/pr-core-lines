// Runs on every GitHub page. Watches for a pull request's header, loads its counts once,
// and keeps the pill beside GitHub's own totals.

const CHECK_EVERY_MS = 100;

const classify = createClassifier(DEFAULT_GLOBS);

// One result per PR and line totals (see createPill for their shape). New totals, after a
// push say, make a new key, which loads the counts again.
const results = new Map();

// The pill in each header, and the result it last drew.
const pills = new Map();

async function loadTotals(pullRequestUrl, expected) {
  const files = await fetchFiles(pullRequestUrl, expected);
  const unsorted = files.map((file) => file.path).filter((path) => classify(path) === 'core');
  return addUpLines(files, classify, await fetchGeneratedPaths(pullRequestUrl, unsorted));
}

/** Starts loading the counts, and redraws when they arrive or fail. */
function load(key, pullRequestUrl, expected) {
  results.set(key, { state: 'loading' });
  loadTotals(pullRequestUrl, expected)
    .then((totals) => results.set(key, { state: 'ready', totals }))
    .catch((error) => results.set(key, { state: 'failed', message: error.message }))
    .finally(update);
}

/** Brings the page up to date. Runs often, so it does nothing when nothing has changed. */
function update() {
  const pullRequestUrl = findPullRequestUrl();
  const headers = pullRequestUrl ? findHeaderTotals() : [];

  for (const { element, added, deleted } of headers) {
    const key = `${pullRequestUrl} +${added} -${deleted}`;
    const reload = () => {
      load(key, pullRequestUrl, { added, deleted });
      update();
    };
    if (!results.has(key)) load(key, pullRequestUrl, { added, deleted });

    if (!pills.has(element)) pills.set(element, { ...createPill(), drawn: null });
    const pill = pills.get(element);
    if (pill.drawn !== results.get(key)) {
      pill.drawn = results.get(key);
      pill.draw(pill.drawn, reload);
    }
    if (pill.host.parentElement !== element) element.append(pill.host);
  }

  // Remove pills whose header is gone, or that are left over from another page.
  for (const [element, pill] of pills) {
    if (headers.some((header) => header.element === element)) continue;
    pill.host.remove();
    pills.delete(element);
  }
}

// GitHub swaps pages and redraws the header without a page load, so keep checking.
setInterval(update, CHECK_EVERY_MS);
update();
