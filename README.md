# PR Core Lines

[![Chrome Web Store](https://badgen.net/chrome-web-store/v/hfmjklnmnfgimgpempagimppkphicdgk)](https://chromewebstore.google.com/detail/pr-core-lines/hfmjklnmnfgimgpempagimppkphicdgk)
[![Release](https://badgen.net/github/release/mylesmmurphy/pr-core-lines)](https://github.com/mylesmmurphy/pr-core-lines/releases/latest)
[![Checks](https://github.com/mylesmmurphy/pr-core-lines/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/mylesmmurphy/pr-core-lines/actions/workflows/checks.yml)
[![GitHub stars](https://badgen.net/github/stars/mylesmmurphy/pr-core-lines)](https://github.com/mylesmmurphy/pr-core-lines)
[![License](https://badgen.net/static/license/MIT/blue)](LICENSE)

A Chrome extension that shows how much of a GitHub pull request is core code, and how much is tests, docs or generated files.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/popover-dark.png">
  <img src="docs/images/popover-light.png" width="560" alt="A pill next to GitHub's own line totals says Core +532 −152. Below it, a popover lists the files and lines in Core, Tests, Docs and Generated. Tests is open and shows its four files.">
</picture>

It adds a pill next to GitHub's own totals with just the core lines. Click it for the full breakdown, and click a category to see its files. Each one links to its changes.

- **No access token.** It uses your normal GitHub session, so it works on any pull request you can open.
- **Private.** It contacts only github.com, with no tracking and no server of its own.
- **Yours to adjust.** Change what counts as tests, docs or generated, add your own categories, and share them with your team.
- **At home on GitHub.** It follows your GitHub theme, and works from the keyboard and with screen readers.

## Install

**[Add it from the Chrome Web Store](https://chromewebstore.google.com/detail/pr-core-lines/hfmjklnmnfgimgpempagimppkphicdgk)**, then reload any GitHub tabs you have open. You need Chrome 129 or later.

To run the newest code instead:

1. [Download this repo](https://github.com/mylesmmurphy/pr-core-lines/archive/refs/heads/main.zip) and unzip it, or clone it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and pick the `extension` folder. Turn off the store version, or you'll see two pills.

To update that copy, replace the files, press the reload button on the extension's card and reload any open GitHub tabs.

## How files are sorted

Each file goes in the first category that matches:

1. **Generated:** lockfiles, build output, snapshots, and whatever GitHub itself treats as generated.
2. **Tests:** test folders, test file names, and the helpers, mocks and settings that go with them.
3. **Docs:** the top-level `doc` or `docs` folder, Markdown and similar files, READMEs, licenses and changelogs.
4. **Core:** everything else.

To change this, click the extension's toolbar icon or the gear in the popover. [Settings](docs/settings.md) explains the options and the patterns.

## More

- [Settings](docs/settings.md)
- [Known limits](docs/known-limits.md)
- [How it works](docs/how-it-works.md)
- [Privacy](PRIVACY.md)
- [Contributing](CONTRIBUTING.md)
- [Changelog](CHANGELOG.md)

Found a problem? [Report a bug](https://github.com/mylesmmurphy/pr-core-lines/issues/new?template=bug_report.yml).

## License

[MIT](LICENSE)
