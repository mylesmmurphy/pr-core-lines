# PR Core Lines

A Chrome extension that shows how much of a GitHub pull request is core code, tests or generated files. It adds a badge next to GitHub's own totals:

`+1,584 −334   Core +97 −41 · Tests +70 −55 · Generated +1,417 −238`

Hover over the badge for the number of files in each group.

It needs no access token. It uses your normal GitHub session and contacts only github.com.

## Install

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and pick this repo's `extension` folder.
3. Open or reload a pull request.

After changing the code, press the reload button on the extension's card, then reload the GitHub tab.

## Change what counts as tests or generated

Edit the two pattern lists at the top of [`extension/classify.js`](extension/classify.js), then run `npm test`.

Files that match neither list are core, unless GitHub itself treats them as generated. That includes docs.

## Known limits

- **Undocumented requests:** it uses the same requests as GitHub's own page, which can change at any time. The badge then says "Core count unavailable". Hover over it for the error, and reload the page to try again.
- **Header changes:** if GitHub changes its page header, no badge appears.
- **Narrow windows:** GitHub hides its totals when the page is narrow, and the badge goes with them.
- **Deleted files:** GitHub doesn't say whether a deleted file was generated, so it counts as core unless its path matches a pattern.
- **Generated tests:** a generated file in a test folder usually counts as a test.
- **Old "Files changed" page:** no badge. Signed-out visitors get this page.
- **GitHub Enterprise:** only github.com is covered.

## Development

| Path         | Contents                                                                   |
| ------------ | -------------------------------------------------------------------------- |
| `extension/` | Everything Chrome loads. No build step and no third-party code             |
| `test/`      | Tests for the path patterns and for the badge, with GitHub's replies faked |

The tools below are only for development. You need Node 24.15 or later.

```bash
npm install
npm run check
```

`npm run check` runs the same formatting, lint and test checks as every pull request. `npm run format` fixes formatting.

## License

[MIT](LICENSE)
