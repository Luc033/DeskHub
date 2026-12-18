const assert = require('node:assert/strict');

module.exports = async function viewport(page, width, height) {
  try {
    await page.setViewport({ width, height });
  } catch (e) {
    // Firefox ESR 140 sets the dimensions before rejecting the orientation override.
    if (!e.message.includes('unknown command emulation.setScreenOrientationOverride')) throw e;
    await page.waitForFunction((w, h) => innerWidth === w && innerHeight === h, {}, width, height);
  }
  assert.deepEqual(await page.evaluate(() => [innerWidth, innerHeight]), [width, height]);
};
