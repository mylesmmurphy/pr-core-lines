# PR Core Lines

A Chrome extension that shows how much of a GitHub pull request is core code, tests, docs or generated files. It adds a pill next to GitHub's own totals with just the core lines:

`+1,670 −2,192   ( Core +1,019 −896 )`

Click the pill to see the files and lines in every group. It follows your GitHub theme and works from the keyboard and with screen readers.

It needs no access token. It uses your normal GitHub session and contacts only github.com.

## Install

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and pick this repo's `extension` folder.
3. Open or reload a pull request.

After changing the code, press the reload button on the extension's card, then reload the GitHub tab.

## How files are sorted

Each file goes in the first group that matches:

1. **Generated:** lockfiles, build output, snapshots and common generated names.
2. **Tests:** test folders and test file names.
3. **Docs:** the top-level `docs` folder, Markdown and similar files, licenses and changelogs.
4. **Core:** everything else, unless GitHub itself treats the file as generated. GitHub's check covers `linguist-generated` rules and "Code generated … DO NOT EDIT" comments.

To change the first three, edit `DEFAULT_GLOBS` in [`extension/classify.js`](extension/classify.js), then run `npm test`. The globs work like lines in a `.gitignore` file:

| Glob              | Matches                                                        |
| ----------------- | -------------------------------------------------------------- |
| `*.md`            | Any file or folder with a name like this, anywhere             |
| `tests/`          | Everything inside any folder with this name                    |
| `/docs/`          | The same, but only at the top of the repo                      |
| `src/**/*.gen.ts` | A path from the top of the repo. `**` is any number of folders |
| `*Test.{java,kt}` | Either ending                                                  |
| `!tests/helpers/` | An exception to the lines above it                             |

Unlike in `.gitignore`, square brackets are ordinary characters, so `pages/[id].tsx` works as written.

## Known limits

- **Undocumented requests:** it uses the same requests as GitHub's own page, which can change at any time. The pill then says "Core unavailable". Click it to see why, or to try again.
- **Header changes:** if GitHub changes its page header, no pill appears.
- **Narrow windows:** GitHub's classic page hides its totals when the window is narrow, and the pill goes with them.
- **Deleted files:** GitHub doesn't say whether a deleted file was generated, so it counts as core unless its path matches a glob.
- **Generated tests and docs:** a file that matches the tests or docs globs stays there, even if GitHub treats it as generated.
- **Very large PRs:** GitHub lists at most 3,000 files. Past that, the pill says "Core unavailable" instead of showing a partial count.
- **Old "Files changed" page:** no pill. Signed-out visitors get this page.
- **GitHub Enterprise:** only github.com is covered.

## Development

| Path                    | Contents                                                               |
| ----------------------- | ---------------------------------------------------------------------- |
| `extension/`            | Everything Chrome loads. No build step and no third-party code         |
| `extension/classify.js` | The groups and their globs. `globs.js` does the matching               |
| `extension/github.js`   | Everything that depends on GitHub's pages and requests                 |
| `extension/pill.js`     | The pill and popover. `pill-styles.js` has their styles                |
| `extension/content.js`  | Decides what to load and when                                          |
| `test/`                 | Unit tests for the globs and groups                                    |
| `test/browser/`         | Tests of the real extension in Chromium, against a stand-in for GitHub |

The tools below are only for development. You need Node 22.13 or later. The browser tests use their own copy of Chromium, about 100 MB.

```bash
npm install
npx playwright install chromium
npm run check
```

`npm run check` runs the same formatting, lint and test checks as every pull request. `npm run format` fixes formatting.

## License

[MIT](LICENSE)
