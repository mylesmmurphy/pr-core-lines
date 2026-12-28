// Matches file paths against globs that work like .gitignore lines:
//
//   *.md         any file or folder with a name like this, anywhere
//   tests/       everything inside any folder with this name
//   /docs/       the same, but only at the top of the repo
//   src/**/*.gen.ts   a path from the top of the repo; ** is any number of folders
//   *Test.{java,kt}   either ending
//   !tests/helpers/   an exception to the lines above it
//
// * and ? never match a slash. Blank lines and lines starting with # are ignored.
// Unlike in .gitignore, [ and ] are ordinary characters, because paths like
// "pages/[id].tsx" are common.

const GLOB_TOKENS = /(?:\*\*\/)+|\*+|\?|\{[^{}]*\}|[^*?{]+|\{/g;

/** Turns the wildcards in part of a glob into regular expression source. */
function globToSource(glob) {
  return glob.replace(GLOB_TOKENS, (token) => {
    if (token.endsWith('**/')) return '(?:.*/)?';
    if (token === '*') return '[^/]*';
    if (token.startsWith('*')) return '.*';
    if (token === '?') return '[^/]';
    if (/^\{.*\}$/.test(token)) {
      return `(?:${token.slice(1, -1).split(',').map(globToSource).join('|')})`;
    }
    return token.replace(/[\\^$.+()[\]{}|]/g, '\\$&');
  });
}

/** Turns one glob into a regular expression that tests a file's full path. */
function globToRegExp(glob) {
  const insideFolder = glob.endsWith('/');
  const name = insideFolder ? glob.slice(0, -1) : glob;
  const fromTop = name.includes('/');

  const start = fromTop ? '' : '(?:.*/)?';
  const end = insideFolder ? '/.+' : '(?:/.+)?';
  return new RegExp(`^${start}${globToSource(name.replace(/^\//, ''))}${end}$`);
}

/** Splits text into globs, one per line, without the blank lines and comments. */
function parseGlobs(text) {
  const lines = text.split('\n').map((line) => line.trim());
  return lines.filter((line) => line && !line.startsWith('#'));
}

/** Splits one line into pieces to colour: its comment, exception mark, wildcards and plain text. */
function tokenizeLine(line) {
  if (line.trim().startsWith('#')) return [{ kind: 'comment', text: line }];

  const [exception] = line.match(/^\s*!/) ?? [''];
  // Splitting on a group keeps the wildcards, as every second part.
  const parts = line.slice(exception.length).split(/(\*+|\?|\{[^{}]*\})/);
  const tokens = [
    { kind: 'exception', text: exception },
    ...parts.map((text, i) => ({ kind: i % 2 === 1 ? 'wildcard' : 'plain', text })),
  ];
  return tokens.filter((token) => token.text !== '');
}

/** Returns a function that says whether a path matches the globs. The last matching line wins. */
function createMatcher(text) {
  const rules = parseGlobs(text).map((line) => {
    const isException = line.startsWith('!');
    return { isException, pattern: globToRegExp(isException ? line.slice(1) : line) };
  });

  return (path) => {
    const lastMatch = rules.findLast((rule) => rule.pattern.test(path));
    return lastMatch !== undefined && !lastMatch.isException;
  };
}
