// A camera translation by whole pixels should not change the lighting at a stationary world point.
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.FF_CHROMIUM_PATH,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 640, height: 400 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.addInitScript(() => localStorage.setItem('ff-settings-v1',
      JSON.stringify({ quality: 'balanced', rider: 'classic', motion: true, tod: 'day' })));
    const url = pathToFileURL(resolve(__dirname, '../../index.html'));
    url.search = '?nointro&balanceSeed=shadow';
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => Boolean(window.FF), null, { timeout: 120000 });

    const results = await page.evaluate(() => {
      FF.manualFrames = true;
      FF.advance(0.1, 60, false);
      const target = FF.sun.target.position;
      const direction = FF.sun.position.clone().sub(target).normalize();
      const right = new FF.THREE.Vector3(direction.z, 0, -direction.x).normalize();
      const up = direction.clone().cross(right);
      const shadow = FF.sun.shadow;
      const grid = [target.dot(right) * shadow.mapSize.x / (shadow.camera.right - shadow.camera.left),
        target.dot(up) * shadow.mapSize.y / (shadow.camera.top - shadow.camera.bottom)];
      const drift = Math.max(...grid.map(value => Math.abs(value - Math.round(value))));

      const T = FF.THREE, scene = new T.Scene(), renderer = FF.renderer;
      const ground = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshStandardMaterial({ color: 0xc4c4c4, roughness: 1 }));
      ground.rotation.x = -Math.PI / 2;
      ground.receiveShadow = true;
      const block = new T.Mesh(new T.BoxGeometry(1.8, 1.6, 1.2), new T.MeshStandardMaterial({ color: 0x696969 }));
      block.position.y = 0.8;
      block.castShadow = true;
      const light = new T.DirectionalLight(0xffffff, 2.6);
      light.position.set(-2, 6, 4);
      light.castShadow = true;
      light.shadow.mapSize.copy(shadow.mapSize);
      Object.assign(light.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 0.1, far: 50 });
      light.shadow.bias = shadow.bias; light.shadow.normalBias = shadow.normalBias; light.shadow.radius = shadow.radius;
      scene.add(ground, block, light, light.target, new T.AmbientLight(0xffffff, 0.65));

      const camera = new T.OrthographicCamera(-4, 4, 2.5, -2.5, 0.12, 30);
      camera.up.set(0, 0, -1);
      const canvas = document.createElement('canvas');
      canvas.width = 640; canvas.height = 400;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const frames = [];
      for (let i = 0; i < 6; i++) {
        const shift = i * 8 / canvas.width;
        camera.position.set(shift, 10, 0);
        camera.lookAt(shift, 0, 0);
        renderer.render(scene, camera);
        ctx.drawImage(renderer.domElement, 0, 0);
        frames.push(ctx.getImageData(30 - i, 12, 580, 376).data);
      }
      const lit = frames[0][(100 * 580 + 80) * 4], shade = frames[0][(82 * 580 + 334) * 4];
      let changed = 0;
      for (let i = 0; i < frames[0].length; i += 4) {
        const reds = frames.map(frame => frame[i]);
        if (Math.max(...reds) - Math.min(...reds) > 3) changed++;
      }
      return { drift, lit, shade, changed };
    });
    console.log(results);
    assert.ok(results.lit > results.shade + 16, 'the fixture rendered a visible shadow');
    assert.ok(results.drift < 1e-6, 'sun shadows align to the texel grid');
    assert.ok(results.changed < 100, 'camera movement must not reroll the shadow kernel');
    assert.deepEqual(errors, []);
    console.log('PASS stable sun shadows under a camera pan');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
