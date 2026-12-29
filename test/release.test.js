const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
const manifest = require('../extension/manifest.json');

/** The width and height from a PNG file's header, as "128x128". */
function pngSize(...path) {
  const png = readFileSync(join(root, ...path));
  assert.equal(png.toString('latin1', 1, 4), 'PNG', `${path.join('/')} is a PNG`);
  return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
}

test('the version is the same everywhere', () => {
  const lock = require('../package-lock.json');
  assert.equal(require('../package.json').version, manifest.version);
  assert.equal(lock.version, manifest.version);
  assert.equal(lock.packages[''].version, manifest.version);
  assert.match(
    readFileSync(join(root, 'CHANGELOG.md'), 'utf8'),
    new RegExp(`^## ${manifest.version.replaceAll('.', '\\.')}$`, 'm'),
  );
});

test("the description fits the Web Store's limit", () => {
  assert.ok(manifest.description.length <= 132);
});

test('the icons are the size the manifest says', () => {
  assert.deepEqual(Object.keys(manifest.icons), ['16', '32', '48', '128']);
  for (const icons of [manifest.icons, manifest.action.default_icon]) {
    for (const [size, path] of Object.entries(icons)) {
      assert.equal(pngSize('extension', path), `${size}x${size}`);
    }
  }
});

test('the store images are sizes the Web Store accepts', () => {
  const images = readdirSync(join(root, 'docs/store')).filter((name) => name.endsWith('.png'));
  const screenshots = images.filter((name) => name.startsWith('screenshot-'));
  assert.ok(screenshots.length >= 1 && screenshots.length <= 5);
  for (const name of screenshots) assert.equal(pngSize('docs/store', name), '1280x800', name);
  assert.equal(pngSize('docs/store/promo-small.png'), '440x280');
});
