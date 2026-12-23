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
        const W = innerWidth, H = innerHeight;
        function bounds(T) {
          camera.updateMatrixWorld();
          const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
          const c = T.s.position.clone(), z = -c.clone().applyMatrix4(camera.matrixWorldInverse).z;
          c.project(camera);
          // Project the extreme corners of the tilted sprite, including its vertical overhang.
          const cos = Math.abs(Math.cos(T.s.material.rotation)), sin = Math.abs(Math.sin(T.s.material.rotation));
          const hw = (T.s.scale.x*cos + T.s.scale.y*sin) / (2*z*tanH*camera.aspect);
          const hh = (T.s.scale.y*cos + T.s.scale.x*sin) / (2*z*tanH);
          if (!(hw > .01 && hh > .01)) throw Error('Word is not visible');
          return {left: (c.x - hw + 1) / 2 * W, right: (c.x + hw + 1) / 2 * W, top: (1 - c.y - hh) / 2 * H, bottom: (1 - c.y + hh) / 2 * H};
        }
        for (const depth of [3, 6, 14]) for (const nx of [-0.99, -0.6, 0, 0.6, 0.99]) for (const ny of [-0.95, 0, 0.95]) {
          // a world point at this place on screen and this distance along the view
          v.set(nx, ny, 0.5).unproject(camera).sub(camera.position).normalize();
          const forward = new THREE.Vector3(); camera.getWorldDirection(forward);
          const p = camera.position.clone().addScaledVector(v, depth / v.dot(forward));
          for (const T of FF.texts) { T.life = 0; T.s.visible = false; }
          FF.spawnText(p, 'HUCK IT!', 'perfect bail', '#7cf0ff', true);
          FF.advance(0.3, 30, false);
          const T = FF.texts.find(t => t.life > 0);
          out.push({depth, nx, ny, box: bounds(T)});
        }
        // A camera cut can leave a word far outside the view. It must fade, not pile up in the corner over the score.
        for (const [nx, ny] of [[1.9, 0], [-1.9, .4], [.2, 2.1]]) {
          v.set(nx, ny, .5).unproject(camera).sub(camera.position).setLength(6).add(camera.position);
          for (const T of FF.texts) { T.life = 0; T.s.visible = false; }
          FF.spawnText(v, 'SNAP!', 'left behind', '#ff5a5a', true);
          FF.advance(.3, 30, false);
          const T = FF.texts.find(t => t.life > 0);
          if (T.s.visible && T.s.material.opacity > .01) throw Error(`A word left behind at (${nx}, ${ny}) was dragged back on screen`);
        }
        if (W < H) {
          // On portrait screens, a word can be on screen but completely behind the air card.
          FF.key('Space'); FF.advance(1/30, 30, false); FF.G.charge = .85; FF.key('Space', 'keyup');
          const cue = document.getElementById('huckCue');
          for (let i=0; i<400 && FF.G.state==='rolling' && (cue.hidden || cue.classList.contains('bail-soon')); i++) FF.advance(1/30,30,false);
          FF.key('Space'); FF.advance(1/30,30,false); FF.key('Space','keyup');
          for (let i=0; i<200 && FF.G.state==='rolling'; i++) FF.advance(1/30,30,false);
          FF.advance(.4,30,false);
          const card = document.getElementById('air-panel').getBoundingClientRect();
          if (!card.width) throw Error('No air card during the portrait launch');
          for (const t of FF.texts) { t.life = 0; t.s.visible = false; }
          v.set(0, 1 - (card.top + card.bottom)/H, .5).unproject(camera).sub(camera.position).setLength(6).add(camera.position);
          FF.spawnText(v, 'HUCK IT!', 'perfect bail', '#7cf0ff', true);
          const word = FF.texts.find(t => t.life > 0);
          FF.advance(1/30,30,false);
          if (bounds(word).bottom > card.top + 1) throw Error('The air card covered the comic word');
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
