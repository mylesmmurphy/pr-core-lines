// The saved settings, shared by the settings panel and the pull request page:
//
//   useGitHubCheck   whether to ask GitHub which of the core files are generated
//   showWhenNarrow   whether to show the pill in windows where GitHub hides its own totals
//   categories       in the order they are tried (see DEFAULT_CATEGORIES)
//
// Chrome syncs them between the user's own browsers. Only what differs from the defaults is
// stored, so better defaults in a later version still reach everyone who hasn't changed them.
// Each category is stored on its own, because Chrome limits the size of each item.

const DEFAULT_ORDER = DEFAULT_CATEGORIES.map((category) => category.id);

// The colors for new categories, which settings.css defines.
const NEW_COLORS = ['purple', 'teal', 'pink', 'yellow', 'coral', 'lime'];

// What is stored now, as far as this page knows. Saving removes what is out of date, and a
// change to anything else must have come from another page or browser.
let lastStored = {};

function getStorageKey(id) {
  return `category:${id}`;
}

/** Picks a color for a new category, which no other has if possible. */
function pickColor(categories) {
  const used = categories.map((category) => category.color);
  const unused = NEW_COLORS.find((color) => !used.includes(color));
  return unused ?? NEW_COLORS[categories.length % NEW_COLORS.length];
}

function isDefaultCategory({ id, name, patterns }) {
  const original = DEFAULT_CATEGORIES.find((category) => category.id === id);
  return original?.name === name && original.patterns === patterns;
}

/** Turns settings into the items to store. No items means that everything is the default. */
function toStored({ useGitHubCheck, showWhenNarrow, categories }) {
  const stored = {};
  if (!useGitHubCheck) stored.useGitHubCheck = false;
  if (showWhenNarrow) stored.showWhenNarrow = true;

  const order = categories.map((category) => category.id);
  if (order.join() !== DEFAULT_ORDER.join()) stored.order = order;

  for (const category of categories) {
    if (!isDefaultCategory(category)) stored[getStorageKey(category.id)] = category;
  }
  return stored;
}

function fromStored(stored) {
  const defaults = Object.fromEntries(
    DEFAULT_CATEGORIES.map((category) => [category.id, category]),
  );
  const order = stored.order ?? DEFAULT_ORDER;
  return {
    useGitHubCheck: stored.useGitHubCheck ?? true,
    showWhenNarrow: stored.showWhenNarrow ?? false,
    categories: order
      .map((id) => stored[getStorageKey(id)] ?? defaults[id])
      // A category from another browser can be listed before the rest of it has synced.
      .filter((category) => category !== undefined)
      .map((category) => ({ ...category })),
  };
}

async function loadSettings() {
  lastStored = await chrome.storage.sync.get();
  return fromStored(lastStored);
}

/** Saves all settings. Fails if Chrome won't store them, for example because a list is too long. */
async function saveSettings(settings) {
  // A copy, because the panel keeps changing the categories.
  const stored = structuredClone(toStored(settings));
  const outdated = Object.keys(lastStored).filter((key) => !(key in stored));
  lastStored = stored;

  // Both start at once, since the panel can close at any moment.
  await Promise.all([chrome.storage.sync.set(stored), chrome.storage.sync.remove(outdated)]);
}

/** Says whether a category is too big for Chrome to store. */
function isTooLong(category) {
  const item = getStorageKey(category.id) + JSON.stringify(category);
  return new Blob([item]).size > chrome.storage.sync.QUOTA_BYTES_PER_ITEM;
}

/** Whether two values hold the same. Chrome doesn't keep the order of an object's keys. */
function isSame(a, b) {
  if (typeof a !== 'object' || typeof b !== 'object') return a === b;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => isSame(a[key], b[key]));
}

/** Calls back with all settings whenever another page or a synced browser changes them. */
function onSettingsChange(callback) {
  chrome.storage.onChanged.addListener(async (changes, area) => {
    if (area !== 'sync') return;
    const before = lastStored;
    const stored = await chrome.storage.sync.get();
    // This page saved again in the meantime, so what it just read is already out of date.
    if (lastStored !== before) return;
    // This page's own change.
    if (isSame(stored, lastStored)) return;

    lastStored = stored;
    callback(fromStored(stored));
  });
}
