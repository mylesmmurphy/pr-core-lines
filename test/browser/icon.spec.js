const { test, expect } = require('./fake-github.js');

test('the store icon has 16 pixels of transparent padding on each side', async ({ extension }) => {
  const padding = await extension.worker.evaluate(async () => {
    const path = chrome.runtime.getManifest().icons[128];
    const response = await fetch(chrome.runtime.getURL(path));
    const icon = await createImageBitmap(await response.blob());
    const context = new OffscreenCanvas(128, 128).getContext('2d');
    context.drawImage(icon, 0, 0);
    const { data } = context.getImageData(0, 0, 128, 128);
    let left = 128;
    let right = 128;
    let top = 128;
    let bottom = 128;
    for (let y = 0; y < 128; y++) {
      for (let x = 0; x < 128; x++) {
        if (data[(y * 128 + x) * 4 + 3] === 0) continue;
        left = Math.min(left, x);
        right = Math.min(right, 127 - x);
        top = Math.min(top, y);
        bottom = Math.min(bottom, 127 - y);
      }
    }
    return { left, right, top, bottom };
  });
  expect(padding).toEqual({ left: 16, right: 16, top: 16, bottom: 16 });
});
