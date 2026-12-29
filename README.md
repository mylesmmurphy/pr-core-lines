# PR Core Lines

A Chrome extension that shows how much of a GitHub pull request is core code, and how much is tests, docs or generated files.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/popover-dark.png">
  <img src="docs/images/popover-light.png" width="560" alt="A pill next to GitHub's own line totals says Core +542 −152. Below it, a popover lists the files and lines in Core, Tests, Docs and Generated.">
</picture>

It adds a pill next to GitHub's own totals with just the core lines. Click it for the full breakdown.

- **No access token.** It uses your normal GitHub session, so it works on any pull request you can open.
- **Private.** It contacts only github.com, with no tracking and no server of its own. See [Privacy](PRIVACY.md).
- **Yours to adjust.** Change what counts as tests, docs or generated, add your own categories, and share them with your team.
- **At home on GitHub.** It follows your GitHub theme, and works from the keyboard and with screen readers.

## Install

It isn't in the Chrome Web Store yet. You need Chrome 129 or later.

1. [Download this repo](https://github.com/mylesmmurphy/pr-core-lines/archive/refs/heads/main.zip) and unzip it, or clone it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and pick the `extension` folder.
4. Open or reload a pull request.

To update, replace the files with the new version. Then press the reload button on the extension's card and reload any open GitHub tabs.

## How files are sorted

Each file goes in the first category that matches:

1. **Generated:** lockfiles, build output, snapshots and common generated names.
2. **Tests:** test folders and test file names.
3. **Docs:** the top-level `docs` folder, Markdown and similar files, licenses and changelogs.
4. **Core:** everything else.

Before a file counts as core, the extension asks GitHub whether it is generated. That covers `linguist-generated` rules in `.gitattributes` and "Code generated … DO NOT EDIT" comments. [How it works](docs/how-it-works.md) has the details.

## Settings

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/settings-dark.png">
  <img src="docs/images/settings-light.png" width="270" align="right" alt="The settings panel, with a switch for GitHub's generated check and a list of categories. A category called Stories is open, showing its name and patterns.">
</picture>

Click the extension's toolbar icon, or the gear in the popover. Changes save by themselves and apply to open pull requests straight away.

- **Categories:** open one to change its patterns or delete it, or click the pencil to rename it. The **+** adds one at the top, so it wins over the others.
- **GitHub's generated check:** turn it off to sort files by path alone. The count then appears sooner, but some generated files count as core.
- **Share:** the icon at the top right exports your settings for your team to import, as text to paste or as a [JSON file](docs/how-it-works.md#sharing-settings).
- **Undo and reset:** you can undo a reset, delete or import until your next change.

Core is always whatever is left over. Generated can't be deleted, because GitHub's check needs it.

Patterns work like lines in a `.gitignore` file. Lines starting with `#` are comments. Unlike in `.gitignore`, square brackets are ordinary characters, so `pages/[id].tsx` works as written.

| Pattern           | Matches                                                        |
| ----------------- | -------------------------------------------------------------- |
| `*.md`            | Any file or folder with a name like this, anywhere             |
| `tests/`          | Everything inside any folder with this name                    |
| `/docs/`          | The same, but only at the top of the repo                      |
| `src/**/*.gen.ts` | A path from the top of the repo. `**` is any number of folders |
| `*Test.{java,kt}` | Either ending                                                  |
| `!tests/helpers/` | An exception to the lines above it                             |

## Known limits

- **Changes at GitHub:** it depends on GitHub's page header and on requests that GitHub doesn't document. If those change, the pill says "Core unavailable" or doesn't appear. A weekly check looks out for this.
- **Narrow windows:** GitHub's classic page hides its totals when the window is narrow, and the pill goes with them.
- **Deleted files:** GitHub doesn't say whether a deleted file was generated, so it counts as core unless its path matches a pattern.
- **Generated tests and docs:** a file that matches any other category stays there, even if GitHub treats it as generated.
- **Very large pull requests:** GitHub lists at most 3,000 files. Past that, the pill says "Core unavailable" instead of showing a partial count.
- **Old "Files changed" page:** no pill. Signed-out visitors get this page.
- **GitHub Enterprise:** only github.com is covered.

## More

- [How it works](docs/how-it-works.md)
- [Privacy](PRIVACY.md)
- [Contributing](CONTRIBUTING.md)
- [Changelog](CHANGELOG.md)
- [Report a bug](https://github.com/mylesmmurphy/pr-core-lines/issues/new?template=bug_report.yml)

## License

[MIT](LICENSE)
