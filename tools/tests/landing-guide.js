// Acceptance test for the landing marker: seeded flights on Civic Center Steps and Freight Yard with no input,
// ←, → and ↑ held from a perfect bail, at 1280×720 (keyboard) and 390×844 (touch). On at least 90% of airborne
// frames the marker's centre must be on screen and clear of the HUD panels, the air card, the hint and the touch
// buttons, and the marker's lateral position 0.3 s into the flight must be within 1.5 m of the first contact.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const VIEWS = [
  { name: 'desktop', viewport: { width: 1280, height: 720 } },
  { name: 'phone', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
];
const COURSES = ['plaza', 'loading-dock'];
const INPUTS = { none: [], left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'] };
const COVERS = ['#bodymap', '#scorebox', '#air-panel', '#hint', '#touch-controls', '#feed'];

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const rows = [];
  try {
    for (const view of VIEWS) {
      const { name, ...options } = view;
      const context = await browser.newContext(options);
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(() => {
        if (location.protocol === 'file:') localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false }));
      });
      const url = pathToFileURL(path.resolve(__dirname, '../../index.html'));
      url.search = '?nointro&balanceSeed=landing-guide';
      await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
      await page.waitForFunction(() => window.FF, null, { timeout: 120000 });
      for (const course of COURSES) for (const [input, keys] of Object.entries(INPUTS)) {
        const r = await page.evaluate(([course, keys, covers]) => {
          for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
          document.querySelector('[data-mode=arcade]').click(); document.querySelector(`[data-course="${course}"]`).click();
          document.getElementById('startbtn').click(); FF.advance(0.3, 60, false);
          FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = 0.85; FF.key('Space', 'keyup');
          const cue = document.getElementById('huckCue');
          for (let i = 0; i < 900 && FF.G.state === 'rolling'; i++) {
            FF.advance(1 / 60, 60, false);
            if (!cue.hidden && !cue.classList.contains('bail-soon')) { FF.key('Space'); FF.advance(1 / 60, 60, false); FF.key('Space', 'keyup'); for (const k of keys) FF.key(k); break; }
          }
          // the bail locks in and goes at the lip (1.31.1): ride on until the rider leaves the cart
          for (let i = 0; i < 120 && FF.G.state === 'rolling'; i++) FF.advance(1 / 60, 60, false);
          const v = new FF.THREE.Vector3(), W = innerWidth, H = innerHeight;
          let frames = 0, good = 0, flown = 0, at03 = null, contact = null, wall = false, wasAir = false, lastT = FF.G.simT;
          for (let i = 0; i < 400 && FF.G.state === 'ragdoll'; i++) {
            FF.advance(1 / 60, 60, false);
            const air = FF.Aerial.airborne();
            if (!air) lastT = FF.G.simT;
            if (air) {
              wasAir = true; flown += FF.G.simT - lastT;
              const spot = FF.Aerial.landing();
              lastT = FF.G.simT;
              if (spot && at03 === null && flown >= 0.3) at03 = spot[0];
              frames++;
              if (spot) {
                FF.camera.updateMatrixWorld();
                v.set(spot[0], spot[1], spot[2]).project(FF.camera);
                const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H;
                const onScreen = v.z < 1 && x > 8 && x < W - 8 && y > 8 && y < H - 8;
                const covered = covers.some(sel => {
                  const el = document.querySelector(sel);
                  if (!el || el.hidden || getComputedStyle(el).visibility === 'hidden' || getComputedStyle(el).display === 'none') return false;
                  return [...el.querySelectorAll(':scope > *'), el].some(node => {
                    const b = node.getBoundingClientRect();
                    return b.width > 0 && b.height > 0 && x >= b.left && x <= b.right && y >= b.top && y <= b.bottom && (node === el ? !['touch-controls', 'feed'].includes(el.id) : true);
                  });
                });
                if (onScreen && !covered) good++;
              }
            } else if (wasAir && contact === null) { contact = FF.RB.chest.translation().x; wall = Object.hasOwn(FF.run.hits, 'Building'); break; }
          }
          for (const k of keys) FF.key(k, 'keyup');
          for (let i = 0; i < 1200 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
          return { huck: !!FF.run.huck, frames, visible: frames ? +(good / frames).toFixed(2) : 0, at03: at03 === null ? null : +at03.toFixed(2), contact: contact === null ? null : +contact.toFixed(2), wall, score: FF.run.score };
        }, [course, keys, COVERS]);
        // the ring predicts where you meet the ground; a flight steered into a building wall stops short of it
        rows.push({ view: name, course, input, ...r, error: r.at03 === null || r.contact === null || r.wall ? null : +Math.abs(r.at03 - r.contact).toFixed(2) });
      }
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally {
    await browser.close();
  }
  console.table(rows);
  const frames = rows.reduce((s, r) => s + r.frames, 0), seen = rows.reduce((s, r) => s + r.visible * r.frames, 0);
  console.log(`marker visible and clear of the HUD on ${(seen / frames * 100).toFixed(1)}% of ${frames} airborne frames`);
  assert.ok(seen / frames >= 0.9, 'marker hidden too often');
  for (const r of rows) {
    assert.ok(r.huck, `${r.view} ${r.course} ${r.input}: missed the perfect bail`);
    if (r.error !== null) assert.ok(r.error <= 1.5, `${r.view} ${r.course} ${r.input}: lateral error ${r.error} m`);
  }
  console.log('landing-guide: PASS');
})().catch(error => { console.error(error); process.exit(1); });
