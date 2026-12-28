// Runs on every GitHub page. Watches for a pull request's header, loads its counts once,
// and keeps the pill beside GitHub's own totals.

const CHECK_EVERY_MS = 100;

// Set before the first update, and again whenever a setting changes.
let useGitHubCheck;
let categories;
let classify;

// One result per PR and line totals (see createPill for their shape). New totals, after a
// push say, make a new key, which loads the counts again.
const results = new Map();

// What GitHub said for each of those keys, so that changing a setting doesn't ask again:
// { files, isGenerated }, where isGenerated maps the paths asked about to GitHub's verdict.
const answers = new Map();

// The pill in each header, and the result it last drew.
const pills = new Map();

async function loadTotals(key, pullRequestUrl, expected) {
  if (!answers.has(key)) {
    const files = await fetchFiles(pullRequestUrl, expected);
    answers.set(key, { files, isGenerated: new Map() });
  }
  const { files, isGenerated } = answers.get(key);
  if (!useGitHubCheck) return addUpLines(files, categories, classify, new Set());

  const unsorted = files.map((file) => file.path).filter((path) => classify(path) === CORE.id);
  const unasked = unsorted.filter((path) => !isGenerated.has(path));
  const generated = await fetchGeneratedPaths(pullRequestUrl, unasked);
  for (const path of unasked) isGenerated.set(path, generated.has(path));

  const generatedPaths = new Set(unsorted.filter((path) => isGenerated.get(path)));
  return addUpLines(files, categories, classify, generatedPaths);
}

/** Starts loading the counts, and redraws when they arrive or fail. */
function load(key, pullRequestUrl, expected) {
  const loading = { state: 'loading', categories };
  results.set(key, loading);

  const finish = (result) => {
    // A setting changed in the meantime, so a newer load has taken over.
    if (results.get(key) !== loading) return;
    results.set(key, result);
    update();
  };
  loadTotals(key, pullRequestUrl, expected).then(
    (totals) => finish({ state: 'ready', categories: totals }),
    (error) => finish({ state: 'failed', message: error.message }),
  );
}

function openSettings() {
  chrome.runtime.sendMessage('open-settings');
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

    if (!pills.has(element)) pills.set(element, { ...createPill(openSettings), drawn: null });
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

/** Sorts the files again with new settings. */
function applySettings(settings) {
  useGitHubCheck = settings.useGitHubCheck;
  categories = orderForDisplay(settings.categories);
  classify = createClassifier(settings.categories);
  results.clear();
  update();
}

async function start() {
  onSettingsChange(applySettings);
  applySettings(await loadSettings());

  // GitHub swaps pages and redraws the header without a page load, so keep checking.
  setInterval(update, CHECK_EVERY_MS);
}

start();
