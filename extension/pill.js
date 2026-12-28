// The pill beside GitHub's totals, and the popover it opens. It only draws what it is given:
// content.js decides what to load and when.

const GROUP_NAMES = { core: 'Core', tests: 'Tests', docs: 'Docs', generated: 'Generated' };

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

function createPlaceholder() {
  return createElement('span', { class: 'placeholder' });
}

/** Fills the pill itself: "Core +1,272 −321", or its loading or failed state. */
function drawPill(button, result) {
  button.classList.toggle('failed', result.state === 'failed');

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

  const added = formatNumber(result.totals.core.added);
  const deleted = formatNumber(result.totals.core.deleted);
  button.setAttribute('aria-label', `Core lines: ${added} added, ${deleted} deleted`);
  button.replaceChildren(
    'Core',
    createElement('span', { class: 'added' }, `+${added}`),
    createElement('span', { class: 'deleted' }, `−${deleted}`),
  );
}

/**
 * A thin bar showing each group's share of the changed lines. The table says the same in words.
 * Without totals, it is the loading state.
 */
function createBar(totals) {
  const bar = createElement('div', { class: 'bar', 'aria-hidden': 'true' });
  if (!totals) {
    bar.append(createPlaceholder());
    return bar;
  }

  for (const group of Object.keys(GROUP_NAMES)) {
    const lines = totals[group].added + totals[group].deleted;
    if (lines === 0) continue;

    const share = createElement('span', { class: group });
    share.style.flexGrow = lines;
    bar.append(share);
  }
  return bar;
}

function createRow(group, { files, added, deleted }) {
  return createElement(
    'tr',
    { class: group },
    createElement('th', { scope: 'row' }, GROUP_NAMES[group]),
    createElement(
      'td',
      { class: 'muted' },
      `${formatNumber(files)} ${files === 1 ? 'file' : 'files'}`,
    ),
    createElement('td', { class: added > 0 ? 'added' : 'muted' }, `+${formatNumber(added)}`),
    createElement('td', { class: deleted > 0 ? 'deleted' : 'muted' }, `−${formatNumber(deleted)}`),
  );
}

function createTable(totals) {
  const columns = ['Group', 'Files', 'Added', 'Deleted'];
  // Only screen readers need the headings: the rows explain themselves.
  const headings = columns.map((name) =>
    createElement(
      'th',
      { scope: 'col' },
      createElement('span', { class: 'visually-hidden' }, name),
    ),
  );
  const rows = Object.keys(GROUP_NAMES).map((group) => createRow(group, totals[group]));
  return createElement(
    'table',
    {},
    createElement('thead', {}, createElement('tr', {}, ...headings)),
    createElement('tbody', {}, ...rows),
  );
}

/** The table while loading: the same rows, so the popover keeps its size when the counts arrive. */
function createLoadingTable() {
  const table = createElement('table', { 'aria-hidden': 'true' });
  for (const [group, name] of Object.entries(GROUP_NAMES)) {
    table.append(
      createElement(
        'tr',
        { class: group },
        createElement('th', {}, name),
        createElement('td', {}, createPlaceholder()),
      ),
    );
  }
  return table;
}

/** Fills the popover: every group's files and lines, or why they couldn't be counted. */
function drawBreakdown(popover, result, onRetry) {
  if (result.state === 'loading') {
    popover.replaceChildren(
      createElement('h2', {}, 'Counting lines…'),
      createBar(),
      createLoadingTable(),
    );
    return;
  }

  if (result.state === 'failed') {
    const retry = createElement('button', { class: 'retry', type: 'button' }, 'Try again');
    retry.addEventListener('click', () => {
      // The button is about to go, so keep keyboard focus inside the popover.
      popover.focus();
      onRetry();
    });
    popover.replaceChildren(
      createElement('h2', {}, "Couldn't count the lines"),
      createElement('p', {}, result.message),
      retry,
    );
    return;
  }

  const files = Object.values(result.totals).reduce((sum, group) => sum + group.files, 0);
  popover.replaceChildren(
    createElement('h2', {}, `${formatNumber(files)} ${files === 1 ? 'file' : 'files'} changed`),
    createBar(result.totals),
    createTable(result.totals),
  );
}

/**
 * Makes a pill to add to the page as `host`. Call `draw` with a result whenever it changes:
 * { state: 'loading' }, { state: 'failed', message } or { state: 'ready', totals }.
 */
function createPill() {
  const host = createElement('span', { class: 'pr-core-lines' });
  const root = host.attachShadow({ mode: 'open' });
  root.adoptedStyleSheets = [pillStyleSheet];

  // The browser opens and closes the popover, handles Escape and returns focus by itself.
  const button = createElement('button', {
    class: 'pill',
    type: 'button',
    popovertarget: 'breakdown',
    'aria-haspopup': 'dialog',
  });
  const popover = createElement('div', {
    id: 'breakdown',
    class: 'breakdown',
    popover: 'auto',
    role: 'dialog',
    'aria-label': 'Changed lines by group',
    tabindex: '-1',
  });
  root.append(button, popover);

  function draw(result, onRetry) {
    drawPill(button, result);
    drawBreakdown(popover, result, onRetry);
  }
  return { host, draw };
}
