# Privacy

PR Core Lines has no server, no tracking and no ads. It talks only to github.com, and nothing about your pull requests leaves your browser for anywhere else.

## What it reads

On a pull request page, it reads GitHub's line totals from the page header. It then makes these requests to github.com, the same ones GitHub's own pages make:

- **The list of changed files**, with the number of lines added and deleted in each.
- **Whether files are generated**, for the files your patterns don't match. GitHub's answer also includes the changed code in those files. The extension ignores that part and doesn't keep it. If you turn off **Use GitHub's generated check** in the settings, this request isn't made.
- **The "Files changed" page**, only if GitHub can't give the list above, which happens with file names such as `日本語`. This has the same list. It also includes some of the changed code, which the extension ignores and doesn't keep.

These requests use your normal GitHub session, so they can only reach what you can already open. The extension never sees your password and doesn't ask for a token.

It uses all of this only to count lines and show which files they are in. None of it is sold, or passed on to the developer or anyone else. This follows the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/limited-use), including the Limited Use requirements.

## What it keeps

- **Pull requests:** file names and line counts stay in the tab's memory until you close or reload it. They are never saved.
- **Settings:** your categories, their patterns and the switches are saved in Chrome. If you have Chrome sync turned on, Google syncs them between your browsers, like your other Chrome settings.

Exporting only copies or downloads your settings on your own computer. Where you share them is up to you.

**Reset all settings**, the round arrow at the top of the panel, deletes what is saved, including the synced copy. If you use Chrome sync, do that before removing the extension.

## What it asks Chrome for

- **`storage`**, to save your settings.
- **Access to github.com**, to add the pill and make the requests above. It covers all of github.com because GitHub moves between pages without reloading them. Away from pull requests, the extension only looks at the page's address.

## Check for yourself

The [`extension`](extension) folder is exactly what Chrome runs: there is no build step and no third-party code. Every request it makes is in [`extension/github.js`](extension/github.js), and everything it saves goes through [`extension/settings.js`](extension/settings.js).

Questions are welcome in the [issues](https://github.com/mylesmmurphy/pr-core-lines/issues).
