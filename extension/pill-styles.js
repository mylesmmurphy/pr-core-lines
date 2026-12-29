// The pill lives in a shadow root, so these styles and GitHub's don't affect each other.
// The variables are GitHub's own, which is how the pill follows every GitHub theme.

const PILL_STYLES = `
  :host {
    display: inline-flex;
    margin-left: 4px;
    font: 12px/18px var(--fontStack-sansSerif, system-ui, sans-serif);
    font-variant-numeric: tabular-nums;
    text-align: left;
    white-space: nowrap;
  }

  /* Above the page's tabs, in a window too narrow for GitHub's own totals. */
  :host(.own-line) {
    display: flex;
    margin: 0 0 8px;
  }

  button {
    color: var(--fgColor-default, CanvasText);
    font: inherit;
    cursor: pointer;
  }

  button:focus-visible {
    outline: 2px solid var(--focus-outlineColor, Highlight);
    outline-offset: -2px;
  }

  .pill {
    anchor-name: --pill;
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 0 8px;
    border: 1px solid var(--borderColor-default, ButtonBorder);
    border-radius: 999px;
    background: transparent;
    font-weight: 600;
  }

  /* Makes the pill easier to hit: 24px high, without looking any bigger. */
  .pill::before {
    content: '';
    position: absolute;
    inset: -3px 0;
  }

  .pill:hover,
  .pill:has(+ :popover-open) {
    background: var(--control-transparent-bgColor-hover, ButtonFace);
  }

  .pill.failed,
  .muted {
    color: var(--fgColor-muted, GrayText);
    font-weight: 400;
  }

  .added { color: var(--fgColor-success, CanvasText); }
  .deleted { color: var(--fgColor-danger, CanvasText); }

  .placeholder {
    display: inline-block;
    width: 68px;
    height: 8px;
    border-radius: 4px;
    background: var(--borderColor-default, GrayText);
  }

  .breakdown {
    position-anchor: --pill;
    position-area: block-end span-inline-start;
    box-sizing: border-box;
    /* Grows for long numbers. */
    width: max-content;
    min-width: 320px;
    max-width: min(400px, 100vw - 16px);
    margin: 6px 0;
    padding: 12px 16px;
    /* Only seen in high contrast modes. The shadow draws the edge otherwise. */
    border: 1px solid transparent;
    border-radius: 12px;
    background: var(--overlay-bgColor, Canvas);
    box-shadow: var(--shadow-floating-small, none);
    color: var(--fgColor-default, CanvasText);
    cursor: default;
    white-space: normal;
  }

  .breakdown:focus { outline: none; }

  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
  }

  .settings {
    position: relative;
    display: flex;
    margin: -4px -6px -4px 0;
    padding: 6px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: var(--fgColor-muted, CanvasText);
  }

  .settings:hover {
    background: var(--control-transparent-bgColor-hover, ButtonFace);
  }

  /* The tooltips. Unlike the browser's own, they also show on keyboard focus. */
  .settings:is(:hover, :focus-visible)::after {
    content: attr(aria-label);
  }

  /* The popover says the same, in the same place. */
  .has-warning:is(:hover, :focus-visible):not(:has(+ :popover-open))::after {
    content: attr(data-tooltip);
  }

  .settings::after,
  .has-warning::after {
    position: absolute;
    z-index: 1;
    top: calc(100% + 4px);
    right: 0;
    padding: 4px 8px;
    border-radius: 6px;
    background: var(--tooltip-bgColor, CanvasText);
    color: var(--tooltip-fgColor, Canvas);
    font-weight: 400;
    pointer-events: none;
  }

  svg {
    width: 16px;
    height: 16px;
    fill: none;
    stroke: currentColor;
  }

  .warning { color: var(--fgColor-attention, CanvasText); }

  .pill .warning {
    width: 14px;
    height: 14px;
  }

  .note {
    display: flex;
    gap: 8px;
    margin-bottom: 8px;
  }

  .note .warning {
    flex: none;
    margin-top: 1px;
  }

  h2 {
    margin: 0;
    font-size: 14px;
    font-weight: 600;
    line-height: 20px;
  }

  /* A warning or an error, which people may want to select and copy. */
  p {
    /* As wide as the popover, without making it any wider. */
    width: 0;
    min-width: 100%;
    margin: 0 0 12px;
    cursor: auto;
  }

  .bar {
    display: flex;
    gap: 2px;
    height: 6px;
    margin-bottom: 8px;
  }

  .bar .placeholder {
    flex-grow: 1;
    height: 100%;
  }

  .bar span {
    flex-basis: 0;
    min-width: 3px;
    border-radius: 3px;
    background: var(--category-color, var(--borderColor-default, GrayText));
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 13px;
    line-height: 20px;
  }

  th, td {
    padding: 3px 0 3px 12px;
    font-weight: 400;
    text-align: right;
  }

  thead th {
    padding: 0;
    line-height: 0;
  }

  /* As narrow as the numbers allow, which leaves the rest for the names. */
  td {
    width: 1px;
    white-space: nowrap;
  }

  /* Cuts off a long name, but leaves room for the dot, "Generated" in any font and the arrow. */
  tbody th {
    min-width: calc(32px + 9ch);
    max-width: 0;
    padding-left: 0;
    overflow: hidden;
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  tbody th::before {
    content: '';
    display: inline-block;
    width: 8px;
    height: 8px;
    margin-right: 8px;
    border-radius: 50%;
    background: var(--category-color);
  }

  tbody tr:first-child th { font-weight: 600; }

  /* The whole row is part of the button. */
  tbody tr {
    position: relative;
    isolation: isolate;
  }

  .name {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    max-width: calc(100% - 16px);
    padding: 0;
    border: 0;
    background: none;
    font-weight: inherit;
    vertical-align: top;
  }

  .name span {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  button.name::before,
  button.name::after {
    content: '';
    position: absolute;
    inset: 0 -8px;
    border-radius: 6px;
  }

  button.name::before { z-index: -1; }

  /* Above the numbers, also while those fade in. */
  button.name::after { z-index: 1; }

  button.name:hover::before,
  button.name[aria-expanded='true']::before {
    background: var(--control-transparent-bgColor-hover, ButtonFace);
  }

  button.name:focus-visible { outline: none; }

  button.name:focus-visible::after {
    outline: 2px solid var(--focus-outlineColor, Highlight);
    outline-offset: -2px;
  }

  .chevron {
    flex: none;
    width: 14px;
    height: 14px;
    color: var(--fgColor-muted, CanvasText);
    opacity: 0;
  }

  .name:is(:hover, :focus-visible) .chevron { opacity: 1; }

  [aria-expanded='true'] .chevron { rotate: 180deg; }

  .files td {
    padding: 0;
    text-align: left;
  }

  .files[hidden] { display: none; }

  .files div { overflow: clip; }

  ul {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    column-gap: 8px;
    /* The last file in view is cut off, which shows that there are more. */
    max-height: min(190px, 40vh);
    box-sizing: border-box;
    margin: 0 0 6px;
    padding: 4px 0 0 16px;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    font-size: 12px;
    list-style: none;
  }

  li {
    display: grid;
    grid-template-columns: subgrid;
    grid-column: 1 / -1;
    text-align: right;
  }

  /* Cuts off the start of a long path, since the end says the most. */
  .path {
    overflow: hidden;
    direction: rtl;
    color: inherit;
    text-align: left;
    text-decoration: none;
    text-overflow: ellipsis;
  }

  .path:hover { text-decoration: underline; }

  .path:focus-visible {
    border-radius: 3px;
    outline: 2px solid var(--focus-outlineColor, Highlight);
    outline-offset: -2px;
  }

  .retry {
    padding: 4px 8px;
    border: 1px solid var(--button-default-borderColor-rest, ButtonBorder);
    border-radius: 6px;
    background: var(--button-default-bgColor-rest, ButtonFace);
    font-weight: 500;
  }

  table + .retry { margin-top: 8px; }

  .retry:hover { background: var(--button-default-bgColor-hover, ButtonFace); }

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  /* Motion, for people who haven't asked their system for less of it. */
  @media (prefers-reduced-motion: no-preference) {
    .placeholder { animation: pulse 1.2s ease-in-out 0.2s infinite; }

    @keyframes pulse {
      50% { opacity: 0.4; }
    }

    button { transition: background-color 80ms; }

    .chevron {
      transition: 150ms ease-out;
      transition-property: opacity, rotate;
    }

    .files { transition: display 150ms allow-discrete; }

    .files div {
      height: auto;
      interpolate-size: allow-keywords;
      transition: height 150ms ease-out;
    }

    .files[hidden] div { height: 0; }

    @starting-style {
      .files:not([hidden]) div { height: 0; }
    }

    /* The counts, once they arrive, and the tooltips. */
    .pill > :not(.placeholder),
    .bar > :not(.placeholder),
    td,
    button::after {
      animation: fade-in 150ms ease-out;
    }

    @keyframes fade-in {
      from { opacity: 0; }
    }

    .breakdown {
      opacity: 0;
      translate: 0 -4px;
      transition: 150ms ease-out allow-discrete;
      transition-property: opacity, translate, display, overlay;
    }

    .breakdown:popover-open {
      opacity: 1;
      translate: 0;
    }

    @starting-style {
      .breakdown:popover-open {
        opacity: 0;
        translate: 0 -4px;
      }
    }
  }
`;
