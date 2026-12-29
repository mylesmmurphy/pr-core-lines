# Chrome Web Store listing

What to enter in the [developer dashboard](https://chrome.google.com/webstore/devconsole), tab by tab. If the extension changes what it reads, saves or asks for, update this page and [PRIVACY.md](../../PRIVACY.md) too. Google can remove an extension whose answers don't match what it does.

## Store listing

The name, summary and icon come from the zip.

**Description**

```text
See how much of a GitHub pull request is core code, and how much is tests, docs or generated files.

A pull request that says +2,000 might be 300 lines of code to review, plus tests and a lockfile. PR Core Lines adds a pill next to GitHub's own totals with just the core lines. Click it for the lines in every category, and click a category to see its files, with links to their changes.

• No access token. It uses your normal GitHub session, so it works on any pull request you can open, private ones included.
• Private. It contacts only github.com, with no tracking and no server of its own.
• Yours to adjust. Change what counts as tests, docs or generated, or add your own categories. Patterns work like lines in a .gitignore file.
• Made for teams. Export your settings and share them, so everyone counts the same way.
• At home on GitHub. It follows your GitHub theme, and works from the keyboard and with screen readers.

GOOD TO KNOW

• After installing, reload any GitHub tabs you already have open.
• It works on github.com, but not on GitHub Enterprise servers.
• On pull requests with more than 3,000 files, it counts the first 3,000 and marks the count as partial, because GitHub doesn't list the rest.
• GitHub hides its totals in narrow windows. A setting keeps the pill visible there.

WHAT IT READS

On pull request pages, it reads the line totals, the list of changed files and whether GitHub treats each one as generated. This stays in your browser and is never saved. Only your settings are saved, and Chrome syncs them if you have sync turned on.

PR Core Lines is free and open source: https://github.com/mylesmmurphy/pr-core-lines

It is not made or endorsed by GitHub.
```

| Field            | Value                                                      |
| ---------------- | ---------------------------------------------------------- |
| Category         | Developer Tools                                            |
| Language         | English                                                    |
| Store icon       | [`extension/icons/128.png`](../../extension/icons/128.png) |
| Screenshots      | `screenshot-1.png` to `screenshot-4.png`, in order         |
| Small promo tile | [`promo-small.png`](promo-small.png)                       |
| Homepage URL     | `https://github.com/mylesmmurphy/pr-core-lines`            |
| Support URL      | `https://github.com/mylesmmurphy/pr-core-lines/issues`     |
| Mature content   | No                                                         |

## Privacy

**Single purpose**

```text
Shows how many of a GitHub pull request's changed lines are core code, tests, docs or generated files.
```

**Why it needs `storage`**

```text
Saves the user's settings: their categories, the file patterns in each, whether to use GitHub's check for generated files, and whether to show the count in narrow windows.
```

**Why it needs access to github.com**

```text
Adds the line count to pull request pages, and asks github.com for the list of changed files and which of them are generated. It runs on all of github.com because GitHub moves between pages without reloading them, so it has to be there before a pull request is opened. Away from pull requests it only checks the page's address.
```

**Remote code:** No, I am not using remote code.

**Data usage:** tick only **Website content**. The extension reads line totals and file names from GitHub. That counts even though it never leaves the browser, because Google also asks about data that is only used on the user's own computer.

Tick all three statements below it: the data isn't sold, isn't used for anything unrelated, and isn't used for credit or lending.

**Privacy policy URL**

```text
https://github.com/mylesmmurphy/pr-core-lines/blob/main/PRIVACY.md
```

## Distribution

Free, public, in all regions.

## Images

The screenshots are 1280×800 and the promo tile is 440×280, as the store requires.

Use [`icon-16.svg`](icon-16.svg) for the 16-pixel toolbar icon and [`icon.svg`](icon.svg) for the 32- and 48-pixel icons. For the 128-pixel store icon, center the 96-pixel drawing on a transparent canvas with 16 pixels of padding on each side. Save all four PNGs in `extension/icons`.
