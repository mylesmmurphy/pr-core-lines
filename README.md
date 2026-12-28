# PR Core Lines

A Chrome extension that shows how much of a GitHub pull request is core code, tests, docs or generated files. It adds a pill next to GitHub's own totals with just the core lines:

`+1,670 −2,192   ( Core +1,019 −896 )`

Click the pill to see the files and lines in every category. It follows your GitHub theme and works from the keyboard and with screen readers.

It needs no access token. It uses your normal GitHub session and contacts only github.com. Its one Chrome permission, `storage`, is for saving your settings.

## Install

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and pick this repo's `extension` folder.
3. Open or reload a pull request.

After changing the code, press the reload button on the extension's card, then reload the GitHub tab.

## How files are sorted

Each file goes in the first category that matches:

1. **Generated:** lockfiles, build output, snapshots and common generated names.
2. **Tests:** test folders and test file names.
3. **Docs:** the top-level `docs` folder, Markdown and similar files, licenses and changelogs.
4. **Core:** everything else, unless GitHub itself treats the file as generated. That check is automatic, and covers `linguist-generated` rules in `.gitattributes` and "Code generated … DO NOT EDIT" comments.

You can change all of this in the settings, and add categories of your own.

## Settings

Click the extension's toolbar icon, or the gear in the popover. Changes save by themselves and apply to open pull requests straight away. Chrome syncs them if you have sync turned on.

- **Categories:** open one to rename it, change its patterns or delete it. **Add category** puts a new one at the top, so it wins over the others.
- **GitHub's generated check:** turn it off to sort files by path alone. The count then appears sooner, but some generated files count as core.
- **Undo and reset:** you can undo a reset or delete until your next change.

Core is always whatever is left over. Generated can't be deleted, because GitHub's check needs it.

Patterns work like lines in a `.gitignore` file:

| Pattern           | Matches                                                        |
| ----------------- | -------------------------------------------------------------- |
| `*.md`            | Any file or folder with a name like this, anywhere             |
| `tests/`          | Everything inside any folder with this name                    |
| `/docs/`          | The same, but only at the top of the repo                      |
| `src/**/*.gen.ts` | A path from the top of the repo. `**` is any number of folders |
| `*Test.{java,kt}` | Either ending                                                  |
| `!tests/helpers/` | An exception to the lines above it                             |

Lines starting with `#` are comments. Unlike in `.gitignore`, square brackets are ordinary characters, so `pages/[id].tsx` works as written.

## Known limits

- **Undocumented requests:** it uses the same requests as GitHub's own page, which can change at any time. The pill then says "Core unavailable". Click it to see why, or to try again.
- **Header changes:** if GitHub changes its page header, no pill appears.
- **Narrow windows:** GitHub's classic page hides its totals when the window is narrow, and the pill goes with them.
- **Deleted files:** GitHub doesn't say whether a deleted file was generated, so it counts as core unless its path matches a pattern.
- **Generated tests and docs:** a file that matches any other category stays there, even if GitHub treats it as generated.
- **Very large PRs:** GitHub lists at most 3,000 files. Past that, the pill says "Core unavailable" instead of showing a partial count.
- **Old "Files changed" page:** no pill. Signed-out visitors get this page.
- **GitHub Enterprise:** only github.com is covered.

## Development

| Path                      | Contents                                                                |
| ------------------------- | ----------------------------------------------------------------------- |
| `extension/`              | Everything Chrome loads. No build step and no third-party code          |
| `extension/classify.js`   | The default categories and their patterns. `globs.js` does the matching |
| `extension/settings.js`   | Saves and loads the settings                                            |
| `extension/settings.html` | The settings panel, with `settings-panel.js` and `settings.css`         |
| `extension/background.js` | Opens the settings panel from the popover                               |
| `extension/github.js`     | Everything that depends on GitHub's pages and requests                  |
| `extension/pill.js`       | The pill and popover. `pill-styles.js` has their styles                 |
| `extension/content.js`    | Decides what to load and when                                           |
| `test/`                   | Unit tests for sorting files and storing settings                       |
| `test/browser/`           | Tests of the real extension in Chromium, against a stand-in for GitHub  |

The tools below are only for development. You need Node 22.13 or later. The browser tests use their own copy of Chromium, about 100 MB.

```bash
npm install
npx playwright install chromium
npm run check
```

`npm run check` runs the same formatting, lint and test checks as every pull request. `npm run format` fixes formatting.

## License

[MIT](LICENSE)
