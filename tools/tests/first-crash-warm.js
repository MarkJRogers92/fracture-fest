// 1.55: the first crash of a visit used to compile shaders mid-air. The X-ray skeleton, the impact debris and the fans
// who step into the front row near the landing each built their shaders on the frame they first appeared, a 30-90 ms
// stall at the most dramatic moment. Everything that can appear in a crash is now drawn once off screen while nothing
// is moving: on the loading screen, on a course's first visit and when a model finishes loading.
// This plays a first crash on every course and counts the shader programs built from launch to the end of the X-ray.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

const html = process.env.FF_TEST_HTML || path.resolve(__dirname, '../../index.html');
const COURSES = ['plaza', 'skatepark', 'garage', 'carwash', 'ramp', 'loading-dock', 'mall'];
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [], report = [];
  try {
    for (const course of COURSES) {
      const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
      page.on('pageerror', e => errors.push(`${course}: ${e.message}`));
      await page.addInitScript(() => {
        localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false }));
        localStorage.setItem('ff-tutorial-v1', 'done');
      });
      await page.goto(pathToFileURL(html).href + '?nointro&balanceSeed=warm', { timeout: 180000 });
      await page.waitForFunction(() => window.FF && FF.G.state === 'title', null, { timeout: 180000 });
      // a full-power launch, so every course breaks a bone and shows the X-ray
      // pick the course, then let the title run as a player would see it while the models arrive
      await page.evaluate(c => document.querySelector(`[data-course="${c}"]`).click(), course);
      await page.waitForTimeout(4000);
      const r = await page.evaluate(async () => {
        const info = FF.renderer.info, frame = () => new Promise(done => requestAnimationFrame(() => done()));
        FF.manualFrames = true;
        document.querySelector('[data-mode=arcade]').click(); FF.advance(0.05, 60, false);
        document.getElementById('startbtn').click(); FF.advance(0.4, 30, true);
        const programs = info.programs.length, built = [];
        FF.key('Space'); for (let i = 0; i < 90 && FF.G.charge < 0.99; i++) FF.advance(1 / 30, 30, true); FF.key('Space', 'keyup');
        for (let i = 0; i < 900 && FF.G.state !== 'ragdoll'; i++) { await frame(); FF.advance(1 / 60, 60, true); }
        let xray = 0;
        for (let i = 0; i < 240; i++) {
          const before = new Set(info.programs);
          await frame(); FF.advance(1 / 60, 60, true);
          for (const p of info.programs) if (!before.has(p)) built.push(`${p.name || p.cacheKey.split(',').slice(0, 2).join(',')} (frame ${i})`);
          xray = Math.max(xray, FF.G.xray || 0);
        }
        return { course: FF.course.id, state: FF.G.state, xray, built, programs: info.programs.length - programs };
      });
      report.push(`${r.course}: ${r.built.length} built ${r.built.join(', ')}`);
      assert.equal(r.course, course);
      assert.ok(r.xray > 0.9, `${course}: the crash reached the X-ray (${r.xray})`);
      assert.deepEqual(r.built, [], `${course}: no shader built during the first crash`);
      await page.close();
    }
    assert.deepEqual(errors, [], 'no page errors');
    console.log(report.join('\n'));
    console.log('first-crash-warm: OK');
  } catch (error) {
    console.log(report.join('\n'));
    console.error(error);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
