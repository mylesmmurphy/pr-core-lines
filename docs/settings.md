# Settings

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/settings-dark.png">
  <img src="images/settings-light.png" width="270" align="right" alt="The settings panel, with switches for GitHub's generated check and for narrow windows, and a list of categories. A category called Stories is open, showing its name and patterns.">
</picture>

Click the extension's toolbar icon, or the gear in the popover. Changes save by themselves and apply to open pull requests straight away.

- **Use GitHub's generated check:** before a file counts as core, the extension asks GitHub whether it is generated. That covers `linguist-generated` rules in `.gitattributes` and "Code generated … DO NOT EDIT" comments. Turn it off to sort files by path alone. The count then appears sooner, but some generated files count as core.
- **Show in narrow windows:** GitHub hides its own totals when the window is narrow, and the pill goes with them. Turn this on to show the pill anyway, above the tabs.
- **Categories:** open one to change its patterns or delete it, or click the pencil to rename it. The **+** adds one at the top, so it wins over the others. The popover leaves out categories without any files.
- **Order:** each file goes in the first category that matches, from top to bottom. To move a category, drag it by the grip that appears when you point at it, or press Tab until you reach the grip and use the up and down arrow keys.
- **Undo and reset:** you can undo a move, reset, delete or import until your next change.

Core is always whatever is left over. Generated can't be deleted, because GitHub's check needs it.

## Patterns

Patterns work like lines in a `.gitignore` file. Lines starting with `#` are comments. Unlike in `.gitignore`, square brackets are ordinary characters, so `pages/[id].tsx` works as written. The default patterns are in [`extension/classify.js`](../extension/classify.js).

To see where files ended up, click a category in the popover. Point at a file for its full path, or click it to go to its changes.

| Pattern           | Matches                                                        |
| ----------------- | -------------------------------------------------------------- |
| `*.md`            | Any file or folder with a name like this, anywhere             |
| `tests/`          | Everything inside any folder with this name                    |
| `/docs/`          | The same, but only at the top of the repo                      |
| `src/**/*.gen.ts` | A path from the top of the repo. `**` is any number of folders |
| `*Test.{java,kt}` | Either ending                                                  |
| `!tests/helpers/` | An exception to the lines above it                             |

## Sharing

The share icon at the top right exports your settings as JSON, to copy or download. Your team can paste it into **Import** or choose the file, which replaces their settings and can be undone. The JSON leaves out whatever matches the defaults:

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

- **Order matters,** as it does in the panel.
- **Built-in categories** are `generated`, `tests` and `docs`. Add a `name` or `patterns` to change one, or leave out `tests` or `docs` to delete it. If `generated` is missing, it goes last.
- **Your own categories** need a `name` and `patterns`. The `color` is optional: purple, teal, pink, yellow, coral or lime.
- **`useGitHubCheck`** is on if you leave it out.

**Show in narrow windows** isn't shared, because it doesn't change any counts. Importing leaves it as it was.

The JSON is checked before anything is replaced, so if something is wrong, the panel says what and nothing changes. The code is in [`extension/share.js`](../extension/share.js).
