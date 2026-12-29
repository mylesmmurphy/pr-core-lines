# Known limits

- **Very large pull requests:** GitHub lists at most 3,000 files. Past that, the pill shows a partial count with a warning icon, and the popover says how many lines are missing. Opening several of these in a row can also make GitHub limit requests for a minute or so.
- **File names with letters outside English:** GitHub's file list fails if any changed file has a name such as `日本語` or `café`. The extension can still count the lines if you're signed in, but says "Core unavailable" if you aren't.
- **Narrow windows:** GitHub hides its totals when the window is narrow, and the pill goes with them. Turn on **Show in narrow windows** in the [settings](settings.md) to keep it.
- **Deleted files:** GitHub doesn't say whether a deleted file was generated, so it counts as core unless its path matches a pattern.
- **Generated tests and docs:** a file that matches any other category stays there, even if GitHub treats it as generated.
- **Links to files while signed out:** they open the right page, but GitHub's own script often stops it from scrolling to the file. This works if you're signed in.
- **GitHub Enterprise:** only github.com is covered.
