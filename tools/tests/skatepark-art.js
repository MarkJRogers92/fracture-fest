// Exercise the real Drainpipe geometry. Keep the tire stacks movable and cheap, fit the
// three route labels, and catch UV distortion or a detached return-bank graphic.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 650, height: 420 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic' })));
    await page.goto(pathToFileURL(path.resolve(process.env.FF_TEST_HTML || path.join(__dirname, '../../index.html'))).href + '?nointro&balanceSeed=park');
    await page.waitForFunction(() => !!window.FF, null, { timeout: 180000 });
    const result = await page.evaluate(() => {
      FF.manualFrames = true;
      document.querySelector('[data-course=skatepark]').click();
      document.getElementById('startbtn').click();
      FF.advance(.25, 60, true);
      const tires = [], labels = [];
      let bank;
      FF.courseGroup.traverse(m => {
        if (!m.isMesh) return;
        const tex = m.material?.map?.image?.dataset;
        if (tex?.label) labels.push([tex.label, +tex.fit]);
        if (m.name === 'Loose tire') tires.push(m);
        if (tex?.park === 'return') {
          const g = m.geometry;
          g.computeBoundingBox();
          const uv = g.attributes.uv;
          const corners = new Set();
          for (let i = 0; i < uv.count; i++) if ([0, 1].includes(uv.getX(i)) && [0, 1].includes(uv.getY(i))) corners.add(uv.getX(i) + ',' + uv.getY(i));
          bank = { corners: corners.size, rise: g.boundingBox.max.y - g.boundingBox.min.y };
        }
      });
      return { labels, bank, tires: tires.length, bodies: new Set(tires.map(t => t.parent)).size,
        geometries: new Set(tires.map(t => t.geometry)).size, materials: new Set(tires.map(t => t.material)).size,
        solo: tires.every(t => t.parent.children.length === 1 && !Array.isArray(t.material)) };
    });
    console.log(result);
    assert.equal(result.tires, 14, 'all fourteen tires present');
    assert.equal(result.bodies, 14, 'each tire can move independently');
    assert.ok(result.solo && result.geometries === 1 && result.materials === 1, 'one draw per tire with shared resources');
    assert.equal(result.bank?.corners, 4);
    assert.ok(result.bank.rise > 1.7, 'the artwork follows the actual bank');
    for (const word of ['BOWL', 'RUNOUT', 'DROP']) assert.ok(result.labels.some(([label, k]) => label === word && k > 0 && k < .94), word + ' fits');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
