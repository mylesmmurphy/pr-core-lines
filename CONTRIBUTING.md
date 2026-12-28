# Contributing

Bug reports, ideas and pull requests are all welcome. For anything bigger than a small fix, please [open an issue](https://github.com/mylesmmurphy/pr-core-lines/issues) first, so we can agree on the approach before you spend time on it.

## Set up

You need Node 22.13 or later. The browser tests use their own copy of Chromium, about 100 MB.

```bash
npm install
npx playwright install chromium
```

To try your changes, load the `extension` folder as the [README](README.md#install) describes. After changing the code, press the reload button on the extension's card in `chrome://extensions`, then reload the GitHub tab.

## Check your changes

| Command                | What it does                                                         |
| ---------------------- | -------------------------------------------------------------------- |
| `npm run check`        | Everything a pull request is checked for: formatting, lint and tests |
| `npm run format`       | Fixes formatting                                                     |
| `npm run test:unit`    | Tests sorting and settings, in a second or so                        |
| `npm run test:browser` | Tests the real extension in Chromium, against a stand-in for GitHub  |
| `npm run test:live`    | Runs the extension on a real pull request on github.com              |

## Find your way around

| Path                      | Contents                                                                |
| ------------------------- | ----------------------------------------------------------------------- |
| `extension/`              | Everything Chrome loads                                                 |
| `extension/classify.js`   | The default categories and their patterns. `globs.js` does the matching |
| `extension/github.js`     | Everything that depends on GitHub's pages and requests                  |
| `extension/content.js`    | Decides what to load and when                                           |
| `extension/pill.js`       | The pill and popover. `pill-styles.js` has their styles                 |
| `extension/settings.js`   | Saves and loads the settings                                            |
| `extension/share.js`      | Turns settings into JSON to share, and back                             |
| `extension/settings.html` | The settings panel, with `settings-panel.js` and `settings.css`         |
| `extension/background.js` | Opens the settings panel from the popover                               |
| `test/`                   | Unit tests                                                              |
| `test/browser/`           | Browser tests, and `fake-github.js`, the stand-in for GitHub            |
| `test/live/`              | The check against the real GitHub                                       |

[How it works](docs/how-it-works.md) explains how the parts fit together.

## Common changes

**A file is in the wrong category for everyone.** Change the patterns in `extension/classify.js` and add the path to the examples in `test/classify.test.js`. Default patterns should be safe in any repo, so prefer well-known names over broad guesses.

**The weekly check failed.** Run `npm run test:live` to see what changed. The fix most likely belongs in `extension/github.js`. Update `test/browser/fake-github.js` to match, so the other tests keep testing what GitHub really does.

GitHub pauses scheduled workflows after 60 days without activity in a repo. You can turn the weekly check back on, or run it by hand, from the [Actions tab](https://github.com/mylesmmurphy/pr-core-lines/actions/workflows/live-github.yml).

## Pull requests

- Keep each one to a single change, and add a test for it.
- Use a [Conventional Commits](https://www.conventionalcommits.org) title in lowercase, such as `fix: count renamed files`.
- Add a line to [CHANGELOG.md](CHANGELOG.md) if people using the extension will notice the change.
- Please don't add third-party code or new permissions to the extension. Keeping it small and easy to check is part of the point.
