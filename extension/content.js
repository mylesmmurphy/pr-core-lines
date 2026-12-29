// Runs on every GitHub page. Watches for a pull request's header, loads its counts once,
// and keeps the pill beside GitHub's own totals.

const CHECK_EVERY_MS = 100;

// Set before the first update, and again whenever a setting changes.
let useGitHubCheck;
let showWhenNarrow;
let categories;
let classify;

// One result per PR and line totals (see createPill for their shape). New totals, after a
// push say, make a new key, which loads the counts again.
const results = new Map();

// What GitHub said for each of those keys, so that changing a setting doesn't ask again. Each
// is a promise, since a setting can change before GitHub has answered:
// { files, unlisted, isGenerated }. The first two are from fetchFiles, and isGenerated maps the
// paths asked about to GitHub's verdict.
const answers = new Map();

// The pill in each header, and the result it last drew.
const pills = new Map();

async function loadResult(key, pullRequestUrl, expected) {
  if (!answers.has(key)) {
    const answer = fetchFiles(pullRequestUrl, expected).then((list) => ({
      ...list,
      isGenerated: new Map(),
    }));
    answers.set(key, answer);
    // So that "Try again" asks again.
    answer.catch(() => answers.delete(key));
  }
  const { files, unlisted, isGenerated } = await answers.get(key);
  const addUp = (generatedPaths, checkError) => ({
    state: 'ready',
    categories: addUpLines(files, categories, classify, generatedPaths),
    unlisted,
    checkError,
  });
  if (!useGitHubCheck) return addUp(new Set(), null);

  const unsorted = files.map((file) => file.path).filter((path) => classify(path) === CORE.id);
  const unasked = unsorted.filter((path) => !isGenerated.has(path));
  const { verdicts, error } = await fetchGeneratedPaths(pullRequestUrl, unasked);
  for (const [path, verdict] of verdicts) isGenerated.set(path, verdict);

  const generatedPaths = new Set(unsorted.filter((path) => isGenerated.get(path)));
  return addUp(generatedPaths, error?.message ?? null);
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
  loadResult(key, pullRequestUrl, expected).then(finish, (error) =>
    finish({ state: 'failed', message: error.message }),
  );
}

function openSettings() {
  chrome.runtime.sendMessage('open-settings');
}

/** Puts the pill beside GitHub's totals, or on a line of its own if GitHub hides those. */
function place(host, element) {
  const line = showWhenNarrow ? findVisibleParent(element) : null;
  host.classList.toggle('own-line', line !== null);
  if (host.parentElement === (line ?? element)) return;
  if (line) line.prepend(host);
  else element.append(host);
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
    place(pill.host, element);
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
  ({ useGitHubCheck, showWhenNarrow } = settings);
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
