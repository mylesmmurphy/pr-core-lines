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
  .pill[aria-expanded='true'] {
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
    animation: pulse 1.2s ease-in-out 0.2s infinite;
  }

  @keyframes pulse {
    50% { opacity: 0.4; }
  }

  @media (prefers-reduced-motion: reduce) {
    .placeholder { animation: none; }
  }

  .breakdown {
    position-anchor: --pill;
    position-area: block-end span-inline-start;
    box-sizing: border-box;
    width: 288px;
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

  header {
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

  /* The tooltip. Unlike the browser's own, it also shows on keyboard focus. */
  .settings:is(:hover, :focus-visible)::after {
    content: attr(aria-label);
    position: absolute;
    z-index: 1;
    top: calc(100% + 4px);
    right: 0;
    padding: 4px 8px;
    border-radius: 6px;
    background: var(--tooltip-bgColor, CanvasText);
    color: var(--tooltip-fgColor, Canvas);
    pointer-events: none;
  }

  svg {
    width: 16px;
    height: 16px;
    fill: none;
    stroke: currentColor;
  }

  h2 {
    margin: 0;
    font-size: 14px;
    font-weight: 600;
    line-height: 20px;
  }

  /* An error, which people may want to select and copy. */
  p {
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

  td { white-space: nowrap; }

  /* Takes the width that is left, and cuts off a name that doesn't fit. */
  tbody th {
    width: 100%;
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

  .retry {
    padding: 4px 8px;
    border: 1px solid var(--button-default-borderColor-rest, ButtonBorder);
    border-radius: 6px;
    background: var(--button-default-bgColor-rest, ButtonFace);
    font-weight: 500;
  }

  .retry:hover { background: var(--button-default-bgColor-hover, ButtonFace); }

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
`;
