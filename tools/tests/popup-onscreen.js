// Comic words (HUCK IT!, bone labels) stay whole on screen. A word spawned anywhere in view,
// including the corners, must keep its full starburst inside the window once its pop-in settles.
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const url = process.env.FF_TEST_URL || pathToFileURL(process.env.FF_TEST_HTML || path.resolve(__dirname, '../../index.html')).href;
const VIEWS = [
  {name: 'desktop', viewport: {width: 1280, height: 720}},
  {name: 'landscape', viewport: {width: 844, height: 390}, isMobile: true, hasTouch: true, deviceScaleFactor: 1},
  {name: 'portrait', viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: 1},
];
(async () => {
  const browser = await chromium.launch({executablePath: process.env.FF_CHROMIUM_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
  const problems = [];
  try {
    for (const {name, ...options} of VIEWS) {
      const context = await browser.newContext(options);
      const page = await context.newPage();
      page.setDefaultTimeout(180000);
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(() => {
        localStorage.setItem('ff-settings-v1', JSON.stringify({quality: 'performance', rider: 'classic', motion: true}));
        localStorage.setItem('ff-tutorial-v1', 'done');
      });
      await page.goto(url + '?nointro&balanceSeed=popup', {timeout: 180000});
      await page.waitForFunction(() => window.FF && !FF.G.splash && FF.G.state === 'title');
      await page.click('#startbtn');
      await page.waitForFunction(() => FF.G.state === 'aim');
      const rows = await page.evaluate(() => {
        FF.manualFrames = true;
        FF.advance(0.2, 30, false);
        const {THREE, camera} = FF, v = new THREE.Vector3(), out = [];
        const W = innerWidth, H = innerHeight, tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
        for (const depth of [3, 6, 14]) for (const nx of [-0.99, -0.6, 0, 0.6, 0.99]) for (const ny of [-0.95, 0, 0.95]) {
          // a world point at this place on screen and this distance along the view
          v.set(nx, ny, 0.5).unproject(camera).sub(camera.position).normalize();
          const forward = new THREE.Vector3(); camera.getWorldDirection(forward);
          const p = camera.position.clone().addScaledVector(v, depth / v.dot(forward));
          for (const T of FF.texts) { T.life = 0; T.s.visible = false; }
          FF.spawnText(p, 'HUCK IT!', 'perfect bail', '#7cf0ff', true);
          FF.advance(0.3, 30, false);
          const T = FF.texts.find(t => t.life > 0);
          const c = T.s.position.clone(), z = -c.clone().applyMatrix4(camera.matrixWorldInverse).z;
          c.project(camera);
          const hw = T.s.scale.x / 2 / (z * tanH * camera.aspect), hh = T.s.scale.y / 2 / (z * tanH);
          const box = {left: (c.x - hw + 1) / 2 * W, right: (c.x + hw + 1) / 2 * W, top: (1 - c.y - hh) / 2 * H, bottom: (1 - c.y + hh) / 2 * H};
          out.push({depth, nx, ny, box});
        }
        FF.manualFrames = false;
        return {W: innerWidth, H: innerHeight, out};
      });
      for (const {depth, nx, ny, box} of rows.out) {
        const off = Math.max(0, -box.left, box.right - rows.W, -box.top, box.bottom - rows.H);
        if (off > 2) problems.push(`${name}: a word spawned at (${nx}, ${ny}) ${depth} m away runs ${off.toFixed(0)} px off screen`);
      }
      console.log(name, rows.out.length, 'words checked');
      assert.deepEqual(errors, [], name + ' page errors');
      await context.close();
    }
    assert.deepEqual(problems, []);
    console.log('PASS pop-up words stay on screen');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
