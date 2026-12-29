// The settings panel. Every change is saved by itself, shortly after you stop typing.

const SAVE_DELAY_MS = 400;

const getById = (id) => document.getElementById(id);
const statusLine = getById('status');
const undoButton = getById('undo');
// Each is named after its setting.
const switches = [getById('useGitHubCheck'), getById('showWhenNarrow')];
const list = getById('categories');
const template = document.querySelector('template');
const tabs = [getById('exportTab'), getById('importTab')];

let settings;

// The settings before the last reset, delete or import, for the Undo button.
let previousSettings = null;

let saveTimer = null;

async function save() {
  clearTimeout(saveTimer);
  saveTimer = null;
  try {
    await saveSettings(settings);
    statusLine.textContent = 'Saved';
    statusLine.className = 'note';
  } catch {
    const tooLong = settings.categories.find(isTooLong);
    statusLine.textContent = tooLong ? `Not saved: ${tooLong.name} is too long` : "Couldn't save";
    statusLine.className = 'note failed';
  }
}

/** Fills the layer behind a text box with the same text, in colour. */
function drawColors(layer, text) {
  const pieces = text.split('\n').flatMap((line) => {
    const tokens = tokenizeLine(line).map(({ kind, text: tokenText }) => {
      const piece = document.createElement('span');
      piece.className = kind;
      piece.textContent = tokenText;
      return piece;
    });
    return [...tokens, '\n'];
  });
  layer.replaceChildren(...pieces);
}

/** Shows which buttons apply now. */
function updateButtons() {
  undoButton.hidden = previousSettings === null;
  getById('resetAll').hidden = Object.keys(toStored(settings)).length === 0;
}

/** Handles typing in a category. */
function handleEdit() {
  previousSettings = null;
  updateButtons();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, SAVE_DELAY_MS);
}

/** Adds a category's row, which opens to edit it. */
function createRow(category) {
  const row = template.content.cloneNode(true).querySelector('details');
  const find = (selector) => row.querySelector(selector);
  const nameField = find('.edit-name');
  const patternsField = find('.edit-patterns');
  const original = DEFAULT_CATEGORIES.find(({ id }) => id === category.id);

  function update() {
    const count = parseGlobs(category.patterns).length;
    find('.name').textContent = category.name;
    find('.count').textContent = `${count} ${count === 1 ? 'pattern' : 'patterns'}`;
    find('.reset').hidden = !original || isDefaultCategory(category);
    drawColors(find('.colors'), category.patterns);
  }

  row.dataset.id = category.id;
  row.style.setProperty('--name-anchor', `--name-${category.id}`);
  find('.dot').style.setProperty(
    '--category-color',
    `var(--data-${category.color}-color-emphasis)`,
  );
  patternsField.value = category.patterns;
  update();

  // Renaming works like a title on GitHub: Enter keeps the new name, and Escape the old one.
  let oldName;
  function rename(name) {
    category.name = name.trim() || oldName;
    update();
    handleEdit();
  }
  find('.rename').addEventListener('click', () => {
    oldName = category.name;
    nameField.value = oldName;
    row.classList.add('renaming');
    nameField.select();
  });
  nameField.addEventListener('input', () => rename(nameField.value));
  nameField.addEventListener('blur', () => row.classList.remove('renaming'));
  nameField.addEventListener('keydown', (event) => {
    // While composing, such as in Japanese, these keys belong to the keyboard.
    if (event.isComposing || !['Enter', 'Escape'].includes(event.key)) return;
    // Escape would also close the toolbar popup.
    event.preventDefault();
    if (event.key === 'Escape') rename(oldName);
    nameField.blur();
    // A new category needs patterns next.
    if (category.patterns === '') patternsField.focus();
    else find('.rename').focus();
  });
  patternsField.addEventListener('input', () => {
    category.patterns = patternsField.value;
    update();
    handleEdit();
  });
  find('.reset').addEventListener('click', () => {
    replaceSettings({
      ...settings,
      categories: settings.categories.map((other) => (other === category ? original : other)),
    });
  });

  // Files that GitHub says are generated need somewhere to go.
  find('.delete').hidden = category.id === 'generated';
  find('.delete').addEventListener('click', () => {
    replaceSettings({
      ...settings,
      categories: settings.categories.filter((other) => other !== category),
    });
  });
  return row;
}

/** Shows the settings, keeping the same category open. */
function draw() {
  const openId = list.querySelector('[open]')?.dataset.id;
  for (const input of switches) input.checked = settings[input.id];
  list.replaceChildren(...settings.categories.map(createRow));
  for (const row of list.children) row.open = row.dataset.id === openId;
  updateButtons();
}

/** Resets, deletes or imports something, in a way that can be undone. */
function replaceSettings(newSettings) {
  previousSettings = settings;
  settings = structuredClone(newSettings);
  draw();
  save();
  // The button that was clicked is gone, so don't lose keyboard focus.
  undoButton.focus();
}

function undo() {
  settings = previousSettings;
  previousSettings = null;
  draw();
  save();
  getById('add').focus();
}

/** Adds a category at the top, so that it wins over the others. It is saved once edited. */
function addCategory() {
  previousSettings = null;
  settings.categories.unshift({
    id: crypto.randomUUID(),
    name: 'New category',
    color: pickColor(settings.categories),
    patterns: '',
  });
  draw();

  const row = list.firstElementChild;
  row.open = true;
  row.querySelector('.rename').click();
}

/** Whether this is the toolbar popup, rather than a full tab. */
function isPopup() {
  return chrome.extension.getViews({ type: 'popup' }).includes(window);
}

/** Shows one tab of the share dialog. Only that tab can be reached with the Tab key. */
function showTab(selected) {
  for (const tab of tabs) {
    tab.ariaSelected = tab === selected;
    tab.tabIndex = tab === selected ? 0 : -1;
    getById(tab.getAttribute('aria-controls')).hidden = tab !== selected;
  }
}

/** Moves between the two tabs with the arrow keys. */
function handleTabKey(event) {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  const other = tabs.find((tab) => tab !== event.target);
  showTab(other);
  other.focus();
}

function showImportError(message) {
  getById('importError').textContent = message;
  getById('imported').ariaInvalid = message !== '';
}

function openShare(tab) {
  const json = toJson(settings);
  getById('exported').value = json;
  getById('download').href = `data:application/json,${encodeURIComponent(json)}`;
  getById('copy').textContent = 'Copy';
  getById('imported').value = '';
  showImportError('');

  showTab(tab);
  getById('shareDialog').showModal();
}

async function copyExport() {
  await navigator.clipboard.writeText(getById('exported').value);
  getById('copy').textContent = 'Copied';
}

function chooseFile() {
  // Picking a file can close the toolbar popup before the file arrives, so use a tab there.
  if (isPopup()) chrome.tabs.create({ url: 'settings.html#import' });
  else getById('file').click();
}

async function readFile() {
  const [file] = getById('file').files;
  if (!file) return;
  getById('imported').value = await file.text();
  showImportError('');
  // So that choosing the same file again counts as a change.
  getById('file').value = '';
}

function confirmImport() {
  let imported;
  try {
    imported = fromJson(getById('imported').value);
  } catch (error) {
    showImportError(error.message);
    return;
  }
  getById('shareDialog').close();
  // What isn't shared stays as it is.
  replaceSettings({ ...settings, ...imported });
}

async function start() {
  settings = await loadSettings();
  draw();

  for (const input of switches) {
    input.addEventListener('change', () => {
      settings[input.id] = input.checked;
      previousSettings = null;
      updateButtons();
      save();
    });
  }
  getById('add').addEventListener('click', addCategory);
  undoButton.addEventListener('click', undo);
  getById('resetAll').addEventListener('click', () => replaceSettings(fromStored({})));

  getById('share').addEventListener('click', () => openShare(getById('exportTab')));
  for (const tab of tabs) {
    tab.addEventListener('click', () => showTab(tab));
    tab.addEventListener('keydown', handleTabKey);
  }
  getById('copy').addEventListener('click', copyExport);
  getById('chooseFile').addEventListener('click', chooseFile);
  getById('file').addEventListener('change', readFile);
  getById('confirmImport').addEventListener('click', confirmImport);

  // The popup closes as soon as you click elsewhere, so don't wait for the timer.
  window.addEventListener('pagehide', () => {
    if (saveTimer !== null) save();
  });

  document.body.classList.toggle('in-tab', !isPopup());
  document.body.inert = false;
  // Only changes from here on are animated, not the switches moving to where they were saved.
  for (const animation of document.getAnimations()) animation.finish();
  if (location.hash === '#import') openShare(getById('importTab'));
}

start();
