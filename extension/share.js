// Turns settings into JSON to share, and back. The JSON leaves out whatever matches the
// defaults, which keeps it short:
//
//   {
//     "version": 1,
//     "useGitHubCheck": true,
//     "categories": [
//       { "name": "Stories", "color": "purple", "patterns": ["*.stories.tsx"] },
//       { "builtIn": "generated" },
//       { "builtIn": "tests", "name": "Checks" }
//     ]
//   }
//
// It also leaves out showWhenNarrow, which is about your own windows and changes no counts.

const FORMAT_VERSION = 1;

function toJson({ useGitHubCheck, categories }) {
  const shared = categories.map(({ id, name, color, patterns }) => {
    const original = DEFAULT_CATEGORIES.find((category) => category.id === id);
    const lines = patterns.trimEnd().split('\n');
    if (!original) return { name, color, patterns: lines };
    return {
      builtIn: id,
      ...(name !== original.name && { name }),
      ...(patterns !== original.patterns && { patterns: lines }),
    };
  });
  const settings = { version: FORMAT_VERSION, useGitHubCheck, categories: shared };
  // Built-in categories that haven't changed fit on one line.
  return JSON.stringify(settings, null, 2).replace(/\{\s+("builtIn": "\w+")\s+\}/g, '{ $1 }');
}

/** Checks one category from the JSON and fills in what was left out. */
function readCategory(entry, previousCategories) {
  const original = DEFAULT_CATEGORIES.find((category) => category.id === entry?.builtIn);
  if (entry?.builtIn !== undefined && !original) {
    throw new Error(`There is no built-in category called "${entry.builtIn}".`);
  }
  if (original && previousCategories.some((category) => category.id === original.id)) {
    throw new Error(`The built-in category "${original.id}" is listed twice.`);
  }

  const name = entry?.name ?? original?.name;
  if (typeof name !== 'string' || name.trim() === '') {
    throw new Error(`Category ${previousCategories.length + 1} needs a name.`);
  }
  const patterns = entry.patterns ?? original?.patterns.split('\n');
  if (!Array.isArray(patterns) || !patterns.every((line) => typeof line === 'string')) {
    throw new Error(`"${name}" needs a list of patterns, such as ["*.md"].`);
  }

  const color = NEW_COLORS.includes(entry.color) ? entry.color : pickColor(previousCategories);
  return {
    id: original?.id ?? crypto.randomUUID(),
    name: name.trim(),
    color: original?.color ?? color,
    patterns: patterns.join('\n'),
  };
}

/** Reads shared settings. Anyone can write these, so it fails with a reason if they're wrong. */
function fromJson(text) {
  let shared;
  try {
    shared = JSON.parse(text);
  } catch (error) {
    throw new Error(`This isn't valid JSON. ${error.message}`, { cause: error });
  }
  if (shared?.version > FORMAT_VERSION) {
    throw new Error('These settings need a newer version of PR Core Lines.');
  }
  if (!Array.isArray(shared?.categories)) {
    throw new Error('These aren\'t PR Core Lines settings. There is no list of "categories".');
  }
  const { useGitHubCheck = true } = shared;
  if (typeof useGitHubCheck !== 'boolean') {
    throw new Error('"useGitHubCheck" needs to be true or false.');
  }

  const categories = [];
  for (const entry of shared.categories) categories.push(readCategory(entry, categories));

  // Files that GitHub says are generated need somewhere to go.
  if (!categories.some((category) => category.id === 'generated')) {
    categories.push(readCategory({ builtIn: 'generated' }, categories));
  }
  return { useGitHubCheck, categories };
}
