# PR Core Lines

A Chrome extension that shows how much of a GitHub pull request is core code, tests, docs or generated files. It adds a badge next to GitHub's own totals:

`+1,670 −2,192   Core +1,019 −896 · Tests +479 −179 · Docs +168 −169 · Generated +4 −948`

Hover over the badge for the number of files in each group.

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

- **Undocumented requests:** it uses the same requests as GitHub's own page, which can change at any time. The badge then says "Core count unavailable". Hover over it for the error, and reload the page to try again.
- **Header changes:** if GitHub changes its page header, no badge appears.
- **Narrow windows:** GitHub hides its totals when the page is narrow, and the badge goes with them.
- **Deleted files:** GitHub doesn't say whether a deleted file was generated, so it counts as core unless its path matches a glob.
- **Generated tests and docs:** a file that matches the tests or docs globs stays there, even if GitHub treats it as generated.
- **Very large PRs:** GitHub lists at most 3,000 files. Past that, the badge says "Core count unavailable" instead of showing a partial count.
- **Old "Files changed" page:** no badge. Signed-out visitors get this page.
- **GitHub Enterprise:** only github.com is covered.

## Development

| Path         | Contents                                                                   |
| ------------ | -------------------------------------------------------------------------- |
| `extension/` | Everything Chrome loads. No build step and no third-party code             |
| `test/`      | Tests for the globs, the groups and the badge, with GitHub's replies faked |

The tools below are only for development. You need Node 24.15 or later.

```bash
npm install
npm run check
```

`npm run check` runs the same formatting, lint and test checks as every pull request. `npm run format` fixes formatting.

## License

[MIT](LICENSE)
