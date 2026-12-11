// Regression for a black frame at the mall's first bail cue. Render after skipping
// straight to the lip, then sample the following frames. Exclude the CCTV inset.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      let seed = 412;
      Math.random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'balanced', rider: 'meshy', motion: false }));
    });
    const file = process.env.FF_BUILD || path.resolve(__dirname, '../../index.html');
    await page.goto(pathToFileURL(file).href + '?nointro&balanceSeed=fest', { timeout: 180000 });
    await page.waitForFunction(() => !!window.FF, null, { timeout: 180000 });
    await page.evaluate(async () => {
      FF.manualFrames = true; await document.fonts.ready; FF.advance(0.5, 60, false);
      document.querySelector('[data-course="mall"]').click(); FF.advance(0.65, 60, true);
      document.getElementById('startbtn').click(); FF.advance(0.7, 60, true);
    });
    const samples = await page.evaluate(() => {
      FF.key('Space'); FF.advance(0.4, 60, false); FF.G.charge = 0.88; FF.key('Space', 'keyup');
      const cue = document.getElementById('huckCue');
      for (let i = 0; i < 500 && FF.G.state === 'rolling'; i++) {
        FF.advance(1 / 120, 120, false);
        if (!cue.hidden && !cue.classList.contains('bail-soon')) break;
      }
      if (cue.hidden || cue.classList.contains('bail-soon') || FF.G.state !== 'rolling') throw new Error('Bail window was missed');
      const gl = FF.renderer.getContext(), info = FF.renderer.info, pixels = new Uint8Array(160 * 90 * 4);
      // Inspect the full, unblurred scene too. A working bloom guard can conceal
      // an invalid fragment in a distant tree. Half floats use 5 exponent bits.
      const scene = FF.composer.passes[0], render = scene.render.bind(scene);
      const target = FF.composer.readBuffer;
      if (target.texture.type !== FF.THREE.HalfFloatType) throw new Error('Expected half-float render target');
      const raw = new Uint16Array(target.width * target.height * 4);
      let invalid;
      scene.render = (renderer, write, read, dt, mask) => {
        render(renderer, write, read, dt, mask);
        renderer.readRenderTargetPixels(read, 0, 0, read.width, read.height, raw);
        invalid = 0;
        for (const v of raw) if ((v & 0x7c00) === 0x7c00) invalid++;
      };
      info.autoReset = false;
      return Array.from({ length: 7 }, (_, i) => {
        info.reset(); FF.advance(i ? 1 / 60 : 0.001, 60, true);
        gl.readPixels(560, 315, 160, 90, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        let green = 0;
        for (let j = 1; j < pixels.length; j += 4) green += pixels[j];
        return { frame: i, invalid, meanGreen: Math.round(green / (160 * 90)), calls: info.render.calls, triangles: info.render.triangles, err: gl.getError() };
      });
    });
    console.log(JSON.stringify(samples));
    assert.ok(samples.every(r => r.err === 0 && r.meanGreen > 10), 'dark or failed frame in the main view');
    assert.ok(samples.every(r => r.invalid === 0), 'non-finite HDR sample before bloom');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
