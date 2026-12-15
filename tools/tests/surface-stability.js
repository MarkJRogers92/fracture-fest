// Material ID repro of real surfaces at different camera positions. Only the
// competing meshes are drawn so that leaves and moving shadows cannot mask them.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 517, height: 289 }, deviceScaleFactor: 2 });
    const errors = [];
    page.on('pageerror', e => { console.error(e.message); errors.push(e.message); });
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      if (!localStorage.getItem('ff-settings-v1')) localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'balanced', rider: 'classic' }));
    });
    const file = process.env.FF_BUILD || path.resolve(__dirname, '../../index.html');
    await page.goto(pathToFileURL(file).href + '?nointro&balanceSeed=fest', { timeout: 180000 });
    await page.waitForFunction(() => !!window.FF, null, { timeout: 180000 });
    const result = await page.evaluate(() => {
      FF.manualFrames = true; FF.advance(0.4, 60, false);
      const { THREE: T, renderer, composer } = FF;
      const camera = FF.camera.clone();
      camera.aspect = 2; camera.fov = 13; camera.updateProjectionMatrix();
      const target = new T.WebGLRenderTarget(128, 64);
      const pixel = new Uint8Array(4), gl = renderer.getContext();
      function sweep(top, base, at, vantage, side = 0) {
        const scene = new T.Scene();
        FF.courseGroup.traverseVisible(o => {
          const mat = o.material, color = mat?.color?.getHex();
          if (!o.isMesh || !o.userData.static || (color !== top && color !== base)) return;
          // Avoid unrelated geometry that also uses a white texture tint.
          if (base === 0xffffff && color === base && mat.map !== FF.MAT.grass.map) return;
          if (base === 0x636679 && color === top && mat.map?.image?.dataset?.park !== 'mural') return;
          if (base === 0x15263a && color === top && !mat.emissiveMap) return;
          const { polygonOffset, polygonOffsetFactor, polygonOffsetUnits } = mat;
          const id = new T.MeshBasicMaterial({color: color === top ? 0x00ff00 : 0xff0000, polygonOffset, polygonOffsetFactor, polygonOffsetUnits });
          scene.add(new T.Mesh(o.geometry, id));
        });
        if (!scene.children.some(m => m.material.color.r) || !scene.children.some(m => m.material.color.g)) {
          throw Error('fixture is missing a surface ' + base.toString(16));
        }
        renderer.setRenderTarget(target);
        let misses = 0;
        for (let i = 0; i < 24; ++i) {
          camera.position.set(...vantage);
          camera.position.setComponent(side, camera.position.getComponent(side) + (i - 12) * .17);
          camera.lookAt(...at);
          renderer.render(scene, camera);
          renderer.readRenderTargetPixels(target, 64, 32, 1, 1, pixel);
          if (pixel[1] < 250) misses++;
        }
        renderer.setRenderTarget(null);
        scene.children.forEach(o => o.material.dispose());
        return misses;
      }
      const planter = sweep(0x4a3626, 0xe8dccb, [0,.7,23.5], [0,8,-3]);
      const road = sweep(0x3b3e42, 0xffffff, [25, -.012, 50], [16, 19, -21]);
      function choose(id) {
        document.querySelector('[data-course="' + id + '"]').click();
        FF.advance(.12,60,false);
        if (FF.course.id !== id) throw Error('failed to select ' + id);
      }
      // Stress a mural and the exit sign from distance with a long lens.
      camera.fov = 5; camera.updateProjectionMatrix();
      choose('skatepark');
      const mural = sweep(0xffffff, 0x636679, [-11.054, 1.9, 7.9], [118, 3, 7.9], 2);
      choose('garage');
      const exit = sweep(0xffffff, 0x15263a, [-5.72, 3.25, 14.51], [-5.72, 4, -117]);
      target.dispose();
      return {planter, road, mural, exit, size: [composer.readBuffer.width, composer.readBuffer.height], canvas: [renderer.domElement.width, renderer.domElement.height], err:gl.getError()};
    });
    console.log(result);
    const modes = await page.evaluate(() => {
      const { renderer, composer, antialiasPass } = FF;
      const gl = renderer.getContext(), pixels = new Uint8Array(32 * 32 * 4);
      const select = document.getElementById('quality');
      return ['stable', 'balanced', 'high', 'stable', 'high'].map(quality => {
        select.value = quality;
        select.dispatchEvent(new Event('input', { bubbles: true }));
        FF.advance(0.1, 60, true);
        // Check a complete frame after the switch, including the current depth buffer.
        let sceneDraws = 0;
        const render = renderer.render;
        renderer.render = function(scene, camera, ...args) {
          if (scene === FF.scene && camera === FF.camera) sceneDraws++;
          return render.call(this, scene, camera, ...args);
        };
        try { composer.render(1 / 60); } finally { renderer.render = render; }
        const { width, height } = renderer.domElement;
        gl.readPixels((width >> 1) - 16, (height >> 1) - 16, 32, 32, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        const grade = composer.passes.find(p => p.uniforms?.uFlare);
        const saved = JSON.parse(localStorage.getItem('ff-settings-v1'));
        return {
          sceneDraws, quality: saved.quality, near: FF.camera.near, ratio: renderer.getPixelRatio(),
          shadow: renderer.shadowMap.enabled, bloom: FF.bloom.enabled, ao: !!FF.gtao?.enabled,
          flare: grade.uniforms.uFlare.value, cloud: FF.Lighting.cloud.x,
          matching: width === composer.readBuffer.width && height === composer.readBuffer.height &&
            antialiasPass.uniforms.resolution.value.x === 1 / width && antialiasPass.uniforms.resolution.value.y === 1 / height,
          visible: pixels.some((v, i) => i % 4 === 1 && v > 10), err: gl.getError()
        };
      });
    });
    console.log(modes);
    const [stable, balanced] = modes;
    assert.equal(stable.quality, 'stable'); assert.equal(balanced.quality, 'balanced');
    assert.ok(stable.near > balanced.near && stable.ratio <= 1);
    assert.ok(!stable.shadow && !stable.bloom && !stable.ao && !stable.flare && !stable.cloud);
    assert.ok(balanced.shadow && balanced.bloom && balanced.cloud > 0);
    for (const high of [modes[2], modes[4]]) {
      assert.equal(high.quality, 'high');
      assert.ok(high.ao && high.shadow && high.bloom && high.ratio > balanced.ratio);
      assert.equal(high.sceneDraws, 1);
    }
    assert.equal(modes[3].ao, false);
    assert.ok(modes.every(m => m.matching && m.visible && m.err === 0));
    assert.equal(result.planter, 0); assert.equal(result.road, 0);
    assert.equal(result.err, 0); assert.equal(result.mural, 0); assert.equal(result.exit, 0);
    assert.deepEqual(result.size, result.canvas);
    await page.setViewportSize({ width: 601, height: 337 });
    await page.waitForFunction(() => FF.renderer.domElement.width === Math.floor(innerWidth * FF.renderer.getPixelRatio()));
    const resized = await page.evaluate(() => {
      const { renderer, Lighting, scene, composer } = FF;
      Lighting.setClock(0);
      const prior = scene.environment;
      Lighting.tick(18, true, false);
      const deferred = Lighting.clock > .05 && scene.environment === prior;
      Lighting.flush();
      const refreshed = prior !== scene.environment;
      composer.render(1 / 60);
      const depth = FF.gtao.depthTexture.image;
      return { deferred, refreshed, width: depth.width, height: depth.height,
        canvas: [renderer.domElement.width, renderer.domElement.height], err: renderer.getContext().getError() };
    });
    assert.ok(resized.deferred && resized.refreshed);
    assert.deepEqual([resized.width, resized.height], resized.canvas);
    assert.equal(resized.err, 0);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
