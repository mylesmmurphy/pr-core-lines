# How it works

The extension is a few plain scripts that Chrome runs on github.com. There is no build step, so the files in [`extension`](../extension) are the ones you can read and debug.

## From page to pill

1. **Find the totals.** Ten times a second, `content.js` looks for GitHub's line totals in the page header. GitHub changes pages and redraws the header without reloading, so looking once isn't enough. It finds the totals by their screen-reader label, "Lines changed: 12 additions & 3 deletions".
2. **Show the pill.** It appears next to the totals straight away, in its loading state.
3. **Get the files.** One request lists every changed file and its line counts.
4. **Check the sum.** If the files don't add up to GitHub's totals, the pill says "Core unavailable". No count is better than a wrong one.
5. **Sort by path.** Each file goes in the first category with a matching pattern.
6. **Ask about the rest.** Files that match nothing are checked with GitHub, and the ones it treats as generated move to Generated. Whatever is left is core.

The result is kept until you leave or reload the page. A push changes GitHub's totals, which starts a new count. Changing a setting sorts the files again without downloading the list again, and only asks GitHub about files it hasn't asked about yet.

## The GitHub requests

GitHub's own pages use these, but GitHub doesn't document them, so they can change without notice. Both start with `https://github.com/<owner>/<repo>/pull/<number>/page_data/` and need an `X-Requested-With: XMLHttpRequest` header.

| Request                | Used for                                                        | Good to know                                                      |
| ---------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------- |
| `file_tree`            | `path`, `linesAdded` and `linesDeleted` of each file in `diffs` | Leaves out counts that are zero. Lists at most 3,000 files        |
| `diff_entries?paths=…` | `newTreeEntry.isGenerated` of each file                         | Paths are encoded twice. `newTreeEntry` is null for deleted files |

`diff_entries` is asked about 40 files at a time, with at most four requests running at once.

The documented GitHub API isn't used because it needs an access token for private repos.

Everything that depends on GitHub is in [`extension/github.js`](../extension/github.js). A [weekly check](../.github/workflows/live-github.yml) runs the extension on a real pull request to notice changes.

## The pill and popover

The pill lives in a [shadow root](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_shadow_DOM), so GitHub's styles and its own don't affect each other. Its colors come from GitHub's own CSS variables, which is how it follows every GitHub theme. The browser handles opening, closing and placing the popover, which is why it needs Chrome 129.

## Settings

Settings are saved with `chrome.storage.sync`. Only what differs from the defaults is stored, so better default patterns in a new version still reach everyone who hasn't changed them. Each category is stored on its own, because Chrome limits each item to about 8 KB.

## Sharing settings

The share icon in the settings panel exports the settings as JSON and imports them again. The JSON leaves out whatever matches the defaults:

```json
{
  "version": 1,
  "useGitHubCheck": true,
  "categories": [
    { "name": "Stories", "color": "purple", "patterns": ["*.stories.tsx", "/.storybook/"] },
    { "builtIn": "generated" },
    { "builtIn": "tests", "name": "Checks" },
    { "builtIn": "docs" }
  ]
}
```

- **Order matters.** Each file goes in the first category that matches.
- **Built-in categories** are `generated`, `tests` and `docs`. Add a `name` or `patterns` to change one, or leave out `tests` or `docs` to delete it. If `generated` is missing, it goes last.
- **Your own categories** need a `name` and `patterns`. The `color` is optional: purple, teal, pink, yellow, coral or lime.
- **`useGitHubCheck`** is on if you leave it out.

Importing replaces all settings. The JSON is checked first, so if something is wrong, the panel says what and nothing changes. The code is in [`extension/share.js`](../extension/share.js).
