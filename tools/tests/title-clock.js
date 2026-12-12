// A long synchronous boot can make the browser's first frame timestamp older
// than performance.now() when the game created its frame clock.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: true }));
      localStorage.setItem('ff-tutorial-v1', 'done');
      // Only the timestamps lag. Leave the game clock, timeouts and real RAF cadence intact.
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = draw => raf(t => draw(t - 1000));
    });
    const file = process.env.FF_BUILD || path.resolve(__dirname, '../../index.html');
    await page.goto(pathToFileURL(file).href + '?nointro&balanceSeed=bounce', { timeout: 180000 });
    await page.waitForFunction(() => window.FF && FF.G.state === 'title', null, { timeout: 180000 });
    const sample = await page.evaluate(async () => {
      FF.manualFrames = true;
      await document.fonts.ready;
      FF.advance(1/60, 60, true);
      const gl = FF.renderer.getContext(), pixels = new Uint8Array(160 * 120 * 4);
      gl.readPixels(Math.floor(gl.drawingBufferWidth * .68), Math.floor(gl.drawingBufferHeight * .38),
        160, 120, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      const grade = FF.composer.passes.find(p => p.uniforms?.uXray);
      let green = 0;
      for (let i = 1; i < pixels.length; i += 4) green += pixels[i];
      return { state: FF.G.state, time: grade.uniforms.uTime.value, xray: FF.G.xray, blend: grade.uniforms.uXray.value,
        meanGreen: Math.round(green / (160 * 120)), err: gl.getError() };
    });
    console.log(sample);
    if (process.env.FF_SHOTS) await page.screenshot({ path: path.join(process.env.FF_SHOTS, 'title-good.jpg'), quality: 94, timeout: 90000 });
    assert.equal(sample.state, 'title');
    assert.ok(sample.time >= 0, 'first frame moved the clock backwards');
    assert.equal(sample.xray, 0); assert.equal(sample.blend, 0);
    assert.ok(sample.meanGreen > 10 && sample.meanGreen < 230, 'title frame was dark or blown out');
    assert.equal(sample.err, 0); assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
