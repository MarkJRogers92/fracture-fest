const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

// 1.47: the title's action buttons that wrap below Crash now (none should on a desktop screen)
const oneRow = page => page.evaluate(() => {
  const start = document.getElementById('startbtn').getBoundingClientRect(), bar = document.querySelector('#title .menu-actions').getBoundingClientRect();
  return [...document.querySelectorAll('#title .menu-actions > button')].filter(b => !b.hidden && b.getClientRects().length)
    .filter(b => { const r = b.getBoundingClientRect(); return r.top >= start.bottom || r.right > bar.right + 0.5; }).map(b => b.id);
});

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.FF_CHROMIUM_PATH || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    for (const [width, height, touch] of [[1280, 720, false], [390, 844, true], [320, 640, true]]) {
      const page = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch });
      try {
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.addInitScript(() => {
          if (location.protocol === 'file:') localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: true }));
        });
        const file = process.env.FF_BUILD || path.join(__dirname, '../../index.html');
        await page.goto(pathToFileURL(path.resolve(file)).href + '?nointro', { waitUntil: 'domcontentloaded', timeout: 120000 });
        await page.waitForFunction(() => !!window.FF, null, { timeout: 120000 });
        await page.evaluate(async () => { FF.manualFrames = true; await document.fonts.ready; });
        const titleFits = () => page.evaluate(() => {
          const actions = document.querySelector('.menu-actions').getBoundingClientRect();
          const scroller = document.querySelector('.menu-content').getBoundingClientRect();
          const button = document.getElementById('startbtn');
          const r = button.getBoundingClientRect();
          return scroller.bottom <= actions.top + 1 && r.bottom <= innerHeight && button.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2));
        });
        assert.equal(await titleFits(), true, 'The action row has its own unobstructed space.');
        if (!touch) assert.deepEqual(await oneRow(page), [], 'Every title action shares one row on a desktop screen.');
        assert.equal(await page.isVisible('#more-modes'), false);
        const daily = page.locator('#daily-home #dailybtn');
        assert.ok(await daily.isVisible());
        if (!touch) assert.equal(await daily.evaluate(el => {
          const r = el.getBoundingClientRect();
          return el.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2));
        }), true, 'The first Daily shift action is directly reachable at 720p.');
        assert.equal(await page.isVisible('#mode-drawer'), false);
        await page.click('#ride-change');
        const options = page.locator('.rider-options');
        const summary = options.locator('summary');
        await summary.focus(); await page.keyboard.press('Space');
        assert.equal(await options.evaluate(el => el.open), true);
        assert.equal(await page.evaluate(() => FF.G.state), 'title');
        await page.locator('#mutator-picker [data-mutator]:not(:disabled)').first().click();
        await summary.focus(); await page.keyboard.press('Enter');
        assert.equal(await options.evaluate(el => el.open), false);
        assert.equal(await page.evaluate(() => FF.UI.focusables(document.getElementById('title')).some(el => el.closest('.rider-options') && el.tagName !== 'SUMMARY')), false);
        await page.locator('.menu-content').evaluate(el => { el.scrollTop = el.scrollHeight; });
        assert.equal(await titleFits(), true);
        await page.locator('#startbtn').click();
        await page.evaluate(() => FF.advance(0.05, 60, false));
        await page.waitForFunction(() => FF.G.state === 'aim' && !document.querySelector('#dress-controls').hidden);
        const panel = page.locator('#dress-panel');
        if (touch) {
          const geometry = await page.evaluate(() => {
            FF.advance(0.6, 60, false);
            FF.camera.updateMatrixWorld();
            const head = new FF.THREE.Vector3().copy(FF.RB.head.translation());
            const towardHead = head.clone().sub(FF.camera.position);
            const ray = new FF.THREE.Raycaster(FF.camera.position, towardHead.clone().normalize(), 0, towardHead.length() - 0.12);
            ray.camera = FF.camera;
            FF.courseGroup.updateWorldMatrix(true, true);
            const obstructed = ray.intersectObject(FF.courseGroup, true).some(({ object }) => {
              for (let node = object; node; node = node.parent) if (!node.visible) return false;
              const m = object.material;
              return object.isMesh && m.depthWrite !== false && !(m.transparent && m.opacity < 0.6);
            });
            head.project(FF.camera);
            // Exercise the tall HUD state with a ghost, trick, call, combo and crowd at once.
            for (const id of ['ghostline', 'trickline']) {
              const el = document.getElementById(id);
              el.hidden = false;
              el.textContent = id === 'ghostline' ? 'AHEAD OF GHOST' : 'FRONTFLIP';
            }
            for (const id of ['combo', 'combobar', 'hype']) document.getElementById(id).classList.add('on');
            const rect = id => document.getElementById(id).getBoundingClientRect();
            const result = { headX: head.x, obstructed, feedGap: rect('feed').top - rect('scorebox').bottom,
              sameRow: rect('combo').top < rect('hype').bottom && rect('hype').top < rect('combo').bottom };
            for (const id of ['ghostline', 'trickline']) document.getElementById(id).hidden = true;
            for (const id of ['combo', 'combobar', 'hype']) document.getElementById(id).classList.remove('on');
            return result;
          });
          assert.equal(geometry.obstructed, false, 'the start deck must not hide the seated rider');
          assert.ok(Math.abs(geometry.headX) < 0.5, 'seated rider fits the central half of a phone view');
          assert.ok(geometry.sameRow && geometry.feedGap >= 4, 'multipliers share a row and the injury feed clears all score badges');
          const toggle = page.locator('#dress-toggle');
          assert.equal(await panel.isVisible(), false);
          await toggle.tap();
          assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
          const firstSlot = panel.locator('[data-slot]').first();
          assert.ok((await firstSlot.boundingBox()).height >= 44);
          const previous = await firstSlot.getAttribute('data-prop');
          await firstSlot.tap();
          assert.notEqual(await firstSlot.getAttribute('data-prop'), previous);
          await toggle.tap();
          assert.equal(await panel.isVisible(), false);
          assert.equal(await page.locator('#touch-action').isVisible(), true);
        } else {
          assert.equal(await panel.isVisible(), true);
          assert.equal(await page.locator('#dress-toggle').isVisible(), false);
        }
        assert.deepEqual(errors, []);
        console.log('PASS responsive title and aim controls at', width, '×', height);
      } finally { await page.close(); }
    }
    for (const [width, height] of [[1024, 768], [1440, 900], [1920, 1080]]) {
      const page = await browser.newPage({ viewport: { width, height } });
      try {
        await page.addInitScript(() => {
          localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: true }));
          localStorage.setItem('ff-safety-gear-v1', JSON.stringify({ credits: 1250 }));
        });
        const file = process.env.FF_BUILD || path.join(__dirname, '../../index.html');
        await page.goto(pathToFileURL(path.resolve(file)).href + '?nointro', { waitUntil: 'domcontentloaded', timeout: 120000 });
        await page.waitForFunction(() => window.FF && FF.G.state === 'title', null, { timeout: 120000 });
        await page.evaluate(async () => { FF.manualFrames = true; await document.fonts.ready; });
        assert.deepEqual(await oneRow(page), [], `Every title action shares one row at ${width}×${height}.`);
      } finally {
        await page.close();
      }
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
