// Acceptance test for the replay postcard (1.18).
// After a run, the replay's Postcard button (and C) saves a PNG of the frame on screen, framed with the logo,
// the course, the score and the worst diagnosis. Opened as a plain file, the game saves through a download link.
// Inside the artifact viewer it saves through the viewer's downloads capability, stubbed here: a declined or
// busy save gets a plain message, and a view that cannot save hides both save buttons.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const errors = [];
    const open = async viewer => {
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, acceptDownloads: true });
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(() => localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false })));
      if (viewer) await page.addInitScript(viewer);
      const url = pathToFileURL(path.resolve(__dirname, '../../index.html'));
      url.search = '?nointro&balanceSeed=postcard';
      await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
      await page.waitForFunction(() => window.FF, null, { timeout: 120000 });
      return page;
    };
    const toReplay = () => {
      FF.manualFrames = true; // Hold the selected photo during the real button and keyboard downloads.
      document.querySelector('[data-mode=arcade]').click(); document.querySelector('[data-course="loading-dock"]').click();
      document.getElementById('startbtn').click(); FF.advance(0.3, 60, false);
      FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = 0.8; FF.key('Space', 'keyup');
      for (let i = 0; i < 900 && FF.G.state === 'rolling'; i++) FF.advance(1 / 60, 60, false);
      for (let i = 0; i < 900 && FF.G.state === 'ragdoll'; i++) FF.advance(1 / 60, 60, false);
      for (let i = 0; i < 1200 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
      document.getElementById('replaybtn').click();
      document.getElementById('replay-peak').click();
      const button = document.getElementById('replay-postcard');
      return { total: Math.round(FF.run.score), button: !!button && getComputedStyle(button).display !== 'none', label: button?.textContent };
    };
    const page = await open();
    const run = await page.evaluate(toReplay);
    assert.ok(run.button, 'the replay has a Postcard button');
    const card = await page.evaluate(() => { const cv = FF.Replay.postcardCanvas(); return { w: cv.width, h: cv.height }; });
    assert.equal(card.w, 1280);
    assert.ok(card.h > 800 && card.h < 900, `a 16:9 photo plus the strip (${card.h})`);
    const [download] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), page.click('#replay-postcard', { timeout: 120000 })]);
    assert.match(download.suggestedFilename(), /^fracture-fest-postcard-loading-dock-\d+\.png$/);
    const file = await download.path();
    const bytes = require('node:fs').readFileSync(file);
    assert.deepEqual([...bytes.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 'a PNG file');
    await page.waitForFunction(() => document.getElementById('replay-mode').textContent === 'Postcard saved', null, { timeout: 10000 });
    // C saves another from the keyboard
    const [again] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), page.evaluate(() => { document.activeElement?.blur(); FF.key('KeyC'); })]);
    assert.match(again.suggestedFilename(), /postcard/);
    await page.close();

    // In the viewer: the first save meets a prompt that is already open, the second is accepted.
    const viewer = await open(() => {
      const saves = window.__saves = [];
      window.claude = { use: async name => name === 'downloads' ? {
        save: async ({ filename, data }) => {
          saves.push({ filename, size: data.size });
          if (saves.length === 1) throw { code: 'rate_limited', message: 'busy' };
          if (saves.length === 3) throw { code: 'declined', message: 'no' };
          return { status: 'saved' };
        },
      } : null };
    });
    await viewer.evaluate(toReplay);
    const message = () => viewer.evaluate(() => document.getElementById('replay-mode').textContent);
    await viewer.click('#replay-postcard', { timeout: 120000 });
    await viewer.waitForFunction(() => /waiting/.test(document.getElementById('replay-mode').textContent), null, { timeout: 10000 });
    const busy = await message();
    await viewer.click('#replay-postcard', { timeout: 120000 });
    await viewer.waitForFunction(() => document.getElementById('replay-mode').textContent === 'Postcard saved', null, { timeout: 10000 });
    await viewer.click('#replay-postcard', { timeout: 120000 });
    await viewer.waitForFunction(() => document.getElementById('replay-mode').textContent === 'Postcard not saved', null, { timeout: 10000 });
    const saves = await viewer.evaluate(() => window.__saves);
    assert.equal(saves.length, 3);
    assert.match(saves[1].filename, /^fracture-fest-postcard-loading-dock-\d+\.png$/);
    assert.ok(saves[1].size > 10000, 'the viewer is handed the PNG');
    await viewer.close();

    // A view that cannot save: no save buttons, and C does nothing.
    const blocked = await open(() => { window.claude = { use: async () => null }; });
    const hidden = await blocked.evaluate(toReplay);
    assert.equal(hidden.button, false, 'the Postcard button is hidden');
    assert.equal(await blocked.evaluate(() => getComputedStyle(document.getElementById('replay-clip')).display), 'none', 'the clip button is hidden');
    await blocked.evaluate(() => { document.activeElement?.blur(); FF.key('KeyC'); });
    assert.notEqual(await blocked.evaluate(() => document.getElementById('replay-mode').textContent), 'Saving postcard…');
    await blocked.close();
    console.log(JSON.stringify({ run, card, file: download.suggestedFilename(), bytes: bytes.length, busy, viewerSaves: saves.length }));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
  console.log('postcard: ok');
})().catch(error => { console.error(error); process.exit(1); });
