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
    outline-offset: 1px;
  }

  .pill {
    anchor-name: --pill;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 0 8px;
    border: 1px solid var(--borderColor-default, ButtonBorder);
    border-radius: 999px;
    background: transparent;
    font-weight: 600;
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
    border: 1px solid var(--borderColor-default, ButtonBorder);
    border-radius: 12px;
    background: var(--overlay-bgColor, Canvas);
    box-shadow: var(--shadow-floating-small, none);
    color: var(--fgColor-default, CanvasText);
    white-space: normal;
  }

  .breakdown:focus { outline: none; }

  h2 {
    margin: 0 0 8px;
    font-size: 14px;
    font-weight: 600;
    line-height: 20px;
  }

  p { margin: 0 0 12px; }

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
    background: var(--group-color, var(--borderColor-default, GrayText));
  }

  .core { --group-color: var(--data-blue-color-emphasis, #006edb); }
  .tests { --group-color: var(--data-green-color-emphasis, #30a147); }
  .docs { --group-color: var(--data-orange-color-emphasis, #eb670f); }
  .generated { --group-color: var(--data-gray-color-emphasis, #808fa3); }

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

  tr > th:first-child {
    padding-left: 0;
    text-align: left;
  }

  tr[class] > th::before {
    content: '';
    display: inline-block;
    width: 8px;
    height: 8px;
    margin-right: 8px;
    border-radius: 50%;
    background: var(--group-color);
  }

  .core th { font-weight: 600; }

  .retry {
    padding: 4px 12px;
    border: 1px solid var(--borderColor-default, ButtonBorder);
    border-radius: 6px;
    background: var(--control-transparent-bgColor-hover, ButtonFace);
    font-weight: 500;
  }

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
`;
