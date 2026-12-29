# How it works

The extension is a few plain scripts that Chrome runs on github.com. There is no build step, so the files in [`extension`](../extension) are the ones you can read and debug.

## From page to pill

1. **Find the totals.** Ten times a second, `content.js` looks for GitHub's line totals in the page header. GitHub changes pages and redraws the header without reloading, so looking once isn't enough. It finds the totals by their screen-reader label, "Lines changed: 12 additions & 3 deletions". The old "Files changed" page has no such label, so there it looks for the element with the numbers.
2. **Show the pill.** It appears next to the totals straight away, in its loading state.
3. **Get the files.** One request lists every changed file and its line counts. GitHub fails to answer it if a file has a name such as `日本語` or `café`. The extension then gets the same list from the data behind the "Files changed" page, which only works if you're signed in.
4. **Check the sum.** If the files don't add up to GitHub's totals, the pill says "Core unavailable". No count is better than a wrong one. The exception is a list that GitHub cut off at 3,000 files, which gives a partial count that says so.
5. **Sort by path.** Each file goes in the first category with a matching pattern.
6. **Ask about the rest.** Files that match nothing are checked with GitHub, and the ones it treats as generated move to Generated. Whatever is left is core. If this check fails, the count is shown with a warning, and **Try again** only asks about the files that are missing an answer.

The result is kept until you leave or reload the page. A push changes GitHub's totals, which starts a new count. Changing a setting sorts the files again without downloading the list again, and only asks GitHub about files it hasn't asked about yet.

## The GitHub requests

GitHub's own pages use these, but GitHub doesn't document them, so they can change without notice. They start with `https://github.com/<owner>/<repo>/pull/<number>/` and need the headers `X-Requested-With: XMLHttpRequest` and `Accept: application/json`.

| Request                          | Used for                                                                       | Good to know                                                      |
| -------------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| `page_data/file_tree`            | `path`, `linesAdded` and `linesDeleted` of each file in `diffs`                | Leaves out counts that are zero. Lists at most 3,000 files        |
| `page_data/diff_entries?paths=…` | `newTreeEntry.isGenerated` of each file                                        | Paths are encoded twice. `newTreeEntry` is null for deleted files |
| `changes`                        | The same as `file_tree`, from `payload.pullRequestsChangesRoute.diffSummaries` | Only if `file_tree` fails. Needs a signed-in session              |

`diff_entries` is asked about 40 files at a time, with at most four requests running at once.

The documented GitHub API isn't used because it needs an access token for private repos.

Everything that depends on GitHub is in [`extension/github.js`](../extension/github.js). A [daily check](../.github/workflows/live-github.yml) runs the extension on a real pull request to notice changes.

## The pill and popover

The pill lives in a [shadow root](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_shadow_DOM), so GitHub's styles and its own don't affect each other. Its colors come from GitHub's own CSS variables, which is how it follows every GitHub theme. The browser handles opening, closing and placing the popover, which is why it needs Chrome 129. Clicking a category lists the files that were counted, so it sends no request. Animations are short, and off for anyone whose system asks for less motion.

GitHub hides its totals in a narrow window. If **Show in narrow windows** is on, the pill then moves out of the hidden element to a line of its own above the tabs, and back again once the totals show.

## Settings

Settings are saved with `chrome.storage.sync`. A change in one place shows up straight away in every open pull request and settings page. Only what differs from the defaults is stored, so better default patterns in a new version still reach everyone who hasn't changed them. Each category is stored on its own, because Chrome limits each item to about 8 KB. [Settings](settings.md#sharing) describes the JSON for sharing them.
