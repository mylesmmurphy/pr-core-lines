// The settings panel. Every change is saved by itself, shortly after you stop typing.

const SAVE_DELAY_MS = 400;

// How far a press on a grip has to go before it moves the category, rather than opens it.
const MIN_DRAG_PX = 3;

const getById = (id) => document.getElementById(id);
const statusLine = getById('status');
const undoButton = getById('undo');
// Each is named after its setting.
const switches = [getById('useGitHubCheck'), getById('showWhenNarrow')];
const list = getById('categories');
const template = document.querySelector('template');
const tabs = [getById('exportTab'), getById('importTab')];

let settings;

// The settings before the last move, reset, delete or import, for the Undo button.
let previousSettings = null;

let saveTimer = null;

// Whether something here isn't stored, because it is about to be or Chrome refused it.
let isUnsaved = false;

/** Saves the settings, then says so. */
async function save(message = 'Saved') {
  clearTimeout(saveTimer);
  saveTimer = null;
  isUnsaved = true;
  try {
    await saveSettings(settings);
    // Unless there was more typing in the meantime.
    isUnsaved = saveTimer !== null;
    statusLine.textContent = message;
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
  isUnsaved = true;
}

/** Shows a change from another page or browser, so that saving here doesn't undo it. */
function handleChangeElsewhere(latest) {
  // Don't take away what someone is typing here.
  if (isUnsaved) return;
  settings = latest;
  previousSettings = null;
  draw();
}

/** Slides a row to its place from where it was in the window. */
function slideFrom(row, oldTop) {
  const distance = oldTop - (row.offsetTop - window.scrollY);
  const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches;
  return row.animate(
    { translate: [`0 ${distance}px`, '0 0'] },
    { duration: isStill ? 0 : 150, easing: 'ease-out' },
  );
}

/** Swaps a row with the one next to it. Takes only that one out of the page and back in, which
    would make the row itself lose the pointer and the focus. */
function swap(row, neighbor) {
  const oldTop = neighbor.getBoundingClientRect().top;
  if (neighbor === row.previousElementSibling) row.after(neighbor);
  else row.before(neighbor);
  slideFrom(neighbor, oldTop);
}

/** Saves the categories in the order of their rows, if a row was moved. This can be undone. */
function saveOrder(movedRow) {
  const rows = [...list.children];
  const categories = rows.map((row) => settings.categories.find(({ id }) => id === row.dataset.id));
  if (categories.every((category, i) => category === settings.categories[i])) return;

  previousSettings = settings;
  settings = { ...settings, categories };
  updateButtons();
  save(`Moved to ${rows.indexOf(movedRow) + 1} of ${rows.length}`);
}

/** Lets a row be dragged by its grip, or moved with the arrow keys. */
function makeMovable(row) {
  const grip = row.querySelector('.grip');
  const details = row.querySelector('details');
  const header = row.querySelector('summary');
  const getMiddle = (other) => other.offsetTop + other.offsetHeight / 2;

  grip.addEventListener('keydown', (event) => {
    if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const isUp = event.key === 'ArrowUp';
    const neighbor = isUp ? row.previousElementSibling : row.nextElementSibling;
    if (!neighbor) return;

    const oldTop = row.getBoundingClientRect().top;
    swap(row, neighbor);
    row.scrollIntoView({ block: 'nearest' });
    slideFrom(row, oldTop);
    saveOrder(row);
  });

  /** Draws the row this far down, within the list, and swaps it with any it is halfway over. */
  function dragTo(wantedTop) {
    const lastTop = list.offsetTop + list.offsetHeight - row.offsetHeight;
    const top = Math.max(list.offsetTop, Math.min(wantedTop, lastTop));
    const bottom = top + header.offsetHeight;
    let other;
    while ((other = row.previousElementSibling) && top < getMiddle(other)) swap(row, other);
    while ((other = row.nextElementSibling) && bottom > getMiddle(other)) swap(row, other);

    row.style.translate = `0 ${top - row.offsetTop}px`;
    row.scrollIntoView({ block: 'nearest' });
  }

  let drag = null;
  grip.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    grip.setPointerCapture(event.pointerId);
    drag = { startY: event.pageY, offset: event.pageY - row.offsetTop, hasMoved: false };
  });
  grip.addEventListener('pointermove', (event) => {
    if (!drag) return;
    if (!drag.hasMoved) {
      if (Math.abs(event.pageY - drag.startY) < MIN_DRAG_PX) return;
      drag.hasMoved = true;
      details.open = false;
      row.classList.add('moving');
    }
    dragTo(event.pageY - drag.offset);
  });
  // However the press ends.
  grip.addEventListener('lostpointercapture', async () => {
    const { hasMoved } = drag;
    drag = null;
    if (!hasMoved) {
      // The grip covers the start of the row, which opens it everywhere else.
      details.open = !details.open;
      return;
    }
    const oldTop = row.getBoundingClientRect().top;
    row.style.translate = '';
    saveOrder(row);
    await slideFrom(row, oldTop).finished;
    if (!drag) row.classList.remove('moving');
  });
}

/** Adds a category's row, which opens to edit it. */
function createRow(category) {
  const row = template.content.cloneNode(true).querySelector('.category');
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
  makeMovable(row);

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
  const openId = list.querySelector('[open]')?.parentElement.dataset.id;
  for (const input of switches) input.checked = settings[input.id];
  list.replaceChildren(...settings.categories.map(createRow));
  for (const row of list.children) {
    row.querySelector('details').open = row.dataset.id === openId;
  }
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
  row.querySelector('details').open = true;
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
  onSettingsChange(handleChangeElsewhere);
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
