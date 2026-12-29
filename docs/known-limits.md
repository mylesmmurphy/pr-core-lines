# Known limits

- **Very large pull requests:** GitHub lists at most 3,000 files. Past that, the pill shows a partial count with a warning icon, and the popover says how many lines are missing. Opening several of these in a row can also make GitHub limit requests for a minute or so.
- **Narrow windows:** GitHub hides its totals when the window is narrow, and the pill goes with them. Turn on **Show in narrow windows** in the [settings](settings.md) to keep it.
- **Deleted files:** GitHub doesn't say whether a deleted file was generated, so it counts as core unless its path matches a pattern.
- **Generated tests and docs:** a file that matches any other category stays there, even if GitHub treats it as generated.
- **GitHub Enterprise:** only github.com is covered.
