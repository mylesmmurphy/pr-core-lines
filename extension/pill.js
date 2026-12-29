// The pill beside GitHub's totals, and the popover it opens. It only draws what it is given:
// content.js decides what to load and when.

const pillStyleSheet = new CSSStyleSheet();
pillStyleSheet.replaceSync(PILL_STYLES);

function formatNumber(number) {
  return number.toLocaleString('en-US');
}

/** Makes an element. Children can be elements or text. */
function createElement(tag, attributes = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

/** Makes an element that knows its category's colour, for the styles to use. */
function createColoredElement(tag, category, ...children) {
  const element = createElement(tag, {}, ...children);
  element.style.setProperty('--category-color', `var(--data-${category.color}-color-emphasis)`);
  return element;
}

/** Makes an icon from SVG shapes, each a tag and its attributes. */
function createIcon(className, ...shapes) {
  const createShape = (tag, attributes) => {
    const shape = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attributes)) shape.setAttribute(name, value);
    return shape;
  };
  const icon = createShape('svg', {
    class: className,
    viewBox: '0 0 16 16',
    'aria-hidden': 'true',
  });
  icon.append(...shapes.map(([tag, attributes]) => createShape(tag, attributes)));
  return icon;
}

/** Draws a gear: a ring, with a dashed circle around it for the teeth. */
function createGearIcon() {
  const teeth = {
    cx: 8,
    cy: 8,
    r: 6,
    'stroke-width': 2,
    pathLength: 16,
    'stroke-dasharray': '1 1',
  };
  return createIcon(
    'gear',
    ['circle', { cx: 8, cy: 8, r: 4, 'stroke-width': 2 }],
    ['circle', teeth],
  );
}

/** Draws a triangle with an exclamation mark. */
function createWarningIcon() {
  return createIcon(
    'warning',
    ['path', { d: 'M8 2L14.5 13.5h-13z', 'stroke-width': 1.5, 'stroke-linejoin': 'round' }],
    ['path', { d: 'M8 6v3.5M8 11v1.2', 'stroke-width': 1.5 }],
  );
}

function createChevronIcon() {
  return createIcon('chevron', ['path', { d: 'M5 6.5l3 3 3-3', 'stroke-width': 1.5 }]);
}

function createPlaceholder() {
  return createElement('span', { class: 'placeholder' });
}

/** How many files were counted. */
function countFiles(categories) {
  return categories.reduce((sum, category) => sum + category.files.length, 0);
}

/**
 * Says what may be missing from or wrong in the counts, if anything. Each warning has a `label`
 * for screen readers, a `tooltip` for the pill and a `note` for the popover.
 */
function getWarnings({ categories, unlisted, checkError }) {
  const warnings = [];
  if (unlisted) {
    const files = formatNumber(countFiles(categories));
    const added = `+${formatNumber(unlisted.added)}`;
    const deleted = `−${formatNumber(unlisted.deleted)}`;
    warnings.push({
      label: `in the first ${files} files only`,
      tooltip: `Partial count: the first ${files} files only`,
      note: `GitHub doesn't list the other files, so their ${added} ${deleted} aren't counted.`,
    });
  }
  if (checkError) {
    warnings.push({
      label: 'may include generated files',
      tooltip: 'May include generated files',
      note: `GitHub's generated check failed, so core may include generated files. ${checkError}`,
    });
  }
  return warnings;
}

/** Fills the pill itself: "Core +1,272 −321", or its loading or failed state. */
function drawPill(button, result) {
  button.classList.toggle('failed', result.state === 'failed');
  button.classList.remove('has-warning');

  if (result.state === 'loading') {
    button.setAttribute('aria-label', 'Core lines: loading');
    button.replaceChildren('Core', createPlaceholder());
    return;
  }
  if (result.state === 'failed') {
    button.setAttribute('aria-label', 'Core lines: unavailable');
    button.replaceChildren('Core unavailable');
    return;
  }

  const [core] = result.categories;
  const added = formatNumber(core.added);
  const deleted = formatNumber(core.deleted);
  const label = `Core lines: ${added} added, ${deleted} deleted`;
  button.setAttribute('aria-label', label);
  button.replaceChildren(
    'Core',
    createElement('span', { class: 'added' }, `+${added}`),
    createElement('span', { class: 'deleted' }, `−${deleted}`),
  );

  const warnings = getWarnings(result);
  if (warnings.length === 0) return;
  button.classList.add('has-warning');
  button.setAttribute('aria-label', [label, ...warnings.map((each) => each.label)].join(', '));
  // The popover has room for the others.
  button.dataset.tooltip = warnings[0].tooltip;
  button.append(createWarningIcon());
}

/** A thin bar showing each category's share of the lines. The table says the same in words. */
function createBar(categories) {
  const bar = createElement('div', { class: 'bar', 'aria-hidden': 'true' });
  for (const category of categories) {
    const lines = category.added + category.deleted;
    if (lines === 0) continue;

    const share = createColoredElement('span', category);
    share.style.flexGrow = lines;
    bar.append(share);
  }
  return bar;
}

/** Makes the two elements that say how many lines were added and deleted. */
function createCounts(tag, { added, deleted }) {
  return [
    createElement(tag, { class: added > 0 ? 'added' : 'muted' }, `+${formatNumber(added)}`),
    createElement(tag, { class: deleted > 0 ? 'deleted' : 'muted' }, `−${formatNumber(deleted)}`),
  ];
}

/** Lists files with the most lines first. */
function createFileList(category) {
  const countLines = (file) => file.added + file.deleted;
  const sorted = category.files.toSorted((a, b) => countLines(b) - countLines(a));
  const items = sorted.map((file) => {
    const nameStart = file.path.lastIndexOf('/') + 1;
    const folder = createElement('span', { class: 'muted' }, file.path.slice(0, nameStart));
    // The styles cut off the start of a long path, which only works in right-to-left text.
    // This keeps the path itself from left to right.
    const path = createElement('bdi', { dir: 'ltr' }, folder, file.path.slice(nameStart));
    // GitHub's script for faster links would undo a jump within the page, so this turns it off.
    const link = createElement('a', { class: 'path', 'data-turbo': 'false' }, path);
    if (file.digest) link.href = getFileUrl(file);
    return createElement('li', { title: file.path }, link, ...createCounts('span', file));
  });
  return createElement('ul', { 'aria-label': `${category.name} files` }, ...items);
}

function setOpen(row, isOpen) {
  row.querySelector('button').ariaExpanded = isOpen;
  row.nextElementSibling.hidden = !isOpen;
}

/** Returns a category's row, and a hidden one below it for its files. Clicking shows them. */
function createRows(category) {
  const { id, name, files } = category;
  const nameText = createElement('span', {}, name);
  const button = createElement(
    'button',
    { class: 'name', type: 'button', 'aria-expanded': 'false', 'aria-controls': `files-${id}` },
    nameText,
    createChevronIcon(),
  );
  const isEmpty = files.length === 0;
  const row = createColoredElement(
    'tr',
    category,
    createElement(
      'th',
      { scope: 'row' },
      isEmpty ? createElement('span', { class: 'name' }, nameText) : button,
    ),
    createElement(
      'td',
      { class: 'muted' },
      `${formatNumber(files.length)} ${files.length === 1 ? 'file' : 'files'}`,
    ),
    ...createCounts('td', category),
  );
  if (isEmpty) return [row];

  const box = createElement('div');
  const filesRow = createElement(
    'tr',
    { id: `files-${id}`, class: 'files', hidden: '' },
    createElement('td', { colspan: '4' }, box),
  );
  button.addEventListener('click', () => {
    const wasOpen = button.ariaExpanded === 'true';
    // Only one is open at a time, so that the others stay in view.
    const open = row.parentElement.querySelector('[aria-expanded="true"]');
    if (open) setOpen(open.closest('tr'), false);
    if (wasOpen) return;
    if (!box.hasChildNodes()) box.append(createFileList(category));
    setOpen(row, true);
  });
  return [row, filesRow];
}

function createTable(categories) {
  const columns = ['Category', 'Files', 'Added', 'Deleted'];
  // Only screen readers need the headings: the rows explain themselves.
  const headings = columns.map((name) =>
    createElement(
      'th',
      { scope: 'col' },
      createElement('span', { class: 'visually-hidden' }, name),
    ),
  );
  return createElement(
    'table',
    {},
    createElement('thead', {}, createElement('tr', {}, ...headings)),
    createElement('tbody', {}, ...categories.flatMap(createRows)),
  );
}

/** The bar and table while loading. With files in every category, they are the same size as after. */
function createLoadingBreakdown(categories) {
  const rows = categories.map((category) =>
    createColoredElement(
      'tr',
      category,
      createElement('th', {}, category.name),
      createElement('td', {}, createPlaceholder()),
    ),
  );
  return [
    createElement('div', { class: 'bar', 'aria-hidden': 'true' }, createPlaceholder()),
    createElement('table', { 'aria-hidden': 'true' }, createElement('tbody', {}, ...rows)),
  ];
}

function createRetryButton(retry) {
  const button = createElement('button', { class: 'retry', type: 'button' }, 'Try again');
  button.addEventListener('click', retry);
  return button;
}

/** Returns the popover's content: what is in each category, or why it couldn't be counted. */
function createBreakdown(result, retry) {
  if (result.state === 'loading') {
    return { title: 'Counting lines…', content: createLoadingBreakdown(result.categories) };
  }

  if (result.state === 'failed') {
    return {
      title: "Couldn't count the lines",
      content: [createElement('p', {}, result.message), createRetryButton(retry)],
    };
  }

  const files = countFiles(result.categories);
  const count = `${formatNumber(files)} ${files === 1 ? 'file' : 'files'}`;
  // Leaves out empty categories, except core, which the pill is about.
  const [core, ...others] = result.categories;
  const listed = [core, ...others.filter((category) => category.files.length > 0)];
  const notes = getWarnings(result).map(({ note }) =>
    createElement('p', { class: 'note' }, createWarningIcon(), createElement('span', {}, note)),
  );
  return {
    title: result.unlisted ? `First ${count}` : `${count} changed`,
    content: [
      ...notes,
      createBar(listed),
      createTable(listed),
      ...(result.checkError ? [createRetryButton(retry)] : []),
    ],
  };
}

/**
 * Makes a pill to add to the page as `host`. Call `draw` with a result whenever it changes:
 * { state: 'loading', categories }, { state: 'ready', categories, unlisted, checkError } or
 * { state: 'failed', message }. Core comes first in `categories`, and they have files and counts
 * once ready (see addUpLines). `unlisted` has the lines that couldn't be counted (see fetchFiles),
 * and `checkError` says why GitHub's generated check failed. Both are null if all went well.
 */
function createPill(onOpenSettings) {
  const host = createElement('span', { class: 'pr-core-lines' });
  const root = host.attachShadow({ mode: 'open' });
  root.adoptedStyleSheets = [pillStyleSheet];

  // The browser opens and closes the popover, handles Escape and returns focus by itself.
  const pill = createElement('button', {
    class: 'pill',
    type: 'button',
    popovertarget: 'breakdown',
    'aria-haspopup': 'dialog',
  });
  const title = createElement('h2');
  const settings = createElement(
    'button',
    { class: 'settings', type: 'button', 'aria-label': 'Settings' },
    createGearIcon(),
  );
  const content = createElement('div');
  const popover = createElement(
    'div',
    {
      id: 'breakdown',
      class: 'breakdown',
      popover: 'auto',
      role: 'dialog',
      'aria-label': 'Changed lines by category',
      tabindex: '-1',
    },
    // Not a <header>, which screen readers would take for the page's own.
    createElement('div', { class: 'header' }, title, settings),
    content,
  );
  root.append(pill, popover);

  settings.addEventListener('click', () => {
    popover.hidePopover();
    onOpenSettings();
  });

  // Gets out of the way of the file, unless that opens in another tab or window.
  popover.addEventListener('click', (event) => {
    const opensElsewhere = event.metaKey || event.ctrlKey || event.shiftKey;
    if (event.target.closest('a[href]') && !opensElsewhere) popover.hidePopover();
  });

  function draw(result, onRetry) {
    drawPill(pill, result);

    const breakdown = createBreakdown(result, () => {
      // The button is about to go, so keep keyboard focus inside the popover.
      popover.focus();
      onRetry();
    });
    title.textContent = breakdown.title;
    content.replaceChildren(...breakdown.content);
  }
  return { host, draw };
}
