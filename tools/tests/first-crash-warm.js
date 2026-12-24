// 1.55: the first crash of a visit used to compile shaders mid-air. The X-ray skeleton, the impact debris and the fans
// who step into the front row near the landing each built their shaders on the frame they first appeared, a 30-90 ms
// stall at the most dramatic moment. Everything that can appear in a crash is now drawn once off screen while nothing
// is moving: on the loading screen, on a course's first visit and when a model finishes loading.
// This plays the first crashes of a visit on every course (up to three, until one shows the X-ray) and counts the
// shader programs built from launch to the end of the X-ray.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

const html = process.env.FF_TEST_HTML || path.resolve(__dirname, '../../index.html');
const COURSES = ['plaza', 'skatepark', 'garage', 'carwash', 'ramp', 'loading-dock', 'mall', 'airport', 'bowling', 'barn'];
// A successful spring or foam landing need not cause a fracture. Exercise the
// actual first landing and keep the X-ray requirement on the ten original courses.
const EXPANSION = ['trampoline', 'furniture', 'splash', 'midway', 'putt', 'royal', 'cinema', 'picnic', 'superstore', 'court', 'cruise', 'wedding', 'studio', 'site', 'village', 'funeral','scrapyard','lodge','museum'];
const ALL = [...COURSES,...EXPANSION];
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [], report = [];
  try {
    const selected = process.argv.slice(2);
    const group = process.env.FF_WARM_GROUP;
    if (group) {
      const [index, count] = group.split('/').map(Number);
      assert.ok(Number.isInteger(index) && Number.isInteger(count) && index >= 0 && index < count && count <= ALL.length);
      selected.push(...ALL.filter((_, i) => i % count === index));
    }
    for (const course of selected.length ? selected : ALL) {
      assert.ok(ALL.includes(course), 'Unknown course '+course);
      console.log('Checking '+course);
      const page = await browser.newPage({ viewport: { width: 540, height: 304 } });
      page.on('pageerror', e => errors.push(`${course}: ${e.message}`));
      page.on('console', msg => { if (msg.type() === 'error') errors.push(course + ': ' + msg.text()); });
      await page.addInitScript(() => {
        localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false }));
        localStorage.setItem('ff-tutorial-v1', 'done');
      });
      await page.goto(pathToFileURL(html).href + '?nointro&balanceSeed=warm', { timeout: 180000 });
      await page.waitForFunction(() => window.FF && FF.G.state === 'title', null, { timeout: 180000 });
      // pick the course, then let the title run as a player would see it while the models arrive
      await page.evaluate(c => {
        if(c==='ramp') FF.chooseRide('wheelchair');
        document.getElementById('venue-change').click();
        const button=document.querySelector(`[data-course="${c}"]`);
        if(!button || button.disabled || button.hidden) throw Error('Unavailable venue '+c);
        button.click();
      },course);
      await page.waitForTimeout(4000);
      const r = await page.evaluate(async expansion => {
        const info = FF.renderer.info, frame = () => new Promise(done => requestAnimationFrame(() => done()));
        const step = async () => { await frame(); FF.advance(1 / 60, 60, true); };
        const built = [];
        FF.manualFrames = true;
        document.querySelector('[data-mode=arcade]').click(); FF.advance(0.05, 60, false);
        document.getElementById('startbtn').click(); FF.advance(0.4, 30, true);
        // up to three crashes, until one breaks a bone and shows the X-ray; a shader built in any of them counts
        let xray = 0, tries = 0;
        for (; tries < (expansion ? 1 : 3) && xray < 0.9; tries++) {
          if (tries) { FF.key('KeyR'); FF.key('KeyR','keyup'); FF.advance(0.4, 30, true); }
          const programs = new Set(info.programs);
          // launch and bail at the cue, as the X-ray test does: the bail throws the rider hard enough to break a bone
          FF.key('Space'); FF.advance(1 / 60, 60, true); FF.G.charge = [0.9, 0.75, 1][tries]; FF.key('Space', 'keyup');
          const cue = document.getElementById('huckCue');
          for (let i = 0; i < 900 && FF.G.state === 'rolling'; i++) { await step(); if (!cue.hidden && !cue.classList.contains('bail-soon')) { FF.key('Space'); await step(); FF.key('Space', 'keyup'); break; } }
          for (let i = 0; i < 240 && FF.G.state !== 'ragdoll'; i++) await step();
          // A perfect bail can keep the rider in flight for over four seconds.
          // Include the actual landing and first X-ray in the shader audit.
          for (let i = 0; i < 600; i++) {
            await step(); xray = Math.max(xray, FF.G.xray || 0);
            if (i >= 239 && (expansion || xray > 0.9 || FF.G.state === 'report')) break;
          }
          for (const p of info.programs) if (!programs.has(p)) built.push(`${p.name || p.cacheKey.split(',').slice(0, 2).join(',')} (crash ${tries + 1})`);
        }
        return { course: FF.course.id, state: FF.G.state, xray, tries, built, hits:[...FF.run.surfaces] };
      }, EXPANSION.includes(course));
      report.push(`${r.course}: ${r.built.length} built in ${r.tries} crash(es) ${r.built.join(', ')}`);
      assert.equal(r.course, course);
      if (EXPANSION.includes(course)) assert.ok(r.hits.length, course+': the rider reached a surface');
      else assert.ok(r.xray > 0.9, `${course}: the crash reached the X-ray (${r.xray})`);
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
