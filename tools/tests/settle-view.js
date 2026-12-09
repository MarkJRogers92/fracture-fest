// Acceptance test for the settle camera: seeded Crash Arcade runs on three courses with four inputs, at
// 1280×720 (keyboard) and 390×844 (touch). While the rider reacts after coming to rest, the camera must see all
// of head, chest and pelvis: on screen, clear of the HUD panels, with no collider and no drawn,
// solid mesh other than the rider's own between the camera and the part. At least 80% of all settle samples must pass.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const VIEWS = [
  { name: 'desktop', viewport: { width: 1280, height: 720 } },
  { name: 'phone', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
];
const COURSES = ['plaza', 'loading-dock', 'skatepark'];
const INPUTS = { none: [], left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'] };
const COVERS = ['#bodymap', '#scorebox', '#air-panel', '#touch-controls', '#feed'];
const PASS = 0.8;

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
      url.search = '?nointro&balanceSeed=settle-view';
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
          for (let i = 0; i < 1200 && FF.G.state === 'ragdoll'; i++) FF.advance(1 / 60, 60, false);
          for (const k of keys) FF.key(k, 'keyup');
          const hint = document.getElementById('hint'), hintGone = hint.classList.contains('fade-out') || !hint.textContent.trim();
          const rider = new Set(Object.values(FF.RB).map(b => b.handle));
          const v = new FF.THREE.Vector3(), W = innerWidth, H = innerHeight;
          let samples = 0, good = 0, drawnBy = null; const ray = new FF.THREE.Raycaster(); ray.camera = FF.camera;
          // let the camera arrive, then sample until the report would open
          FF.advance(0.5, 60, false);
          for (let i = 0; i < 12 && FF.G.state === 'settle'; i++) {
            FF.advance(0.1, 60, false);
            FF.camera.updateMatrixWorld();
            const cam = FF.camera.position;
            let seen = 0;
            const parts = Object.values(FF.RB).map(b => b.translation());
            for (const k of ['head', 'chest', 'pelvis']) {
              const p = FF.RB[k].translation();
              v.set(p.x, p.y, p.z);
              const d = v.clone().sub(cam), len = d.length(); d.normalize();
              const hit = FF.world.castRay({ origin: { x: cam.x, y: cam.y, z: cam.z }, dir: { x: d.x, y: d.y, z: d.z } }, len - 0.12, true, undefined, undefined, undefined, undefined,
                c => !rider.has(c.parent()?.handle));
              // what is drawn: the first visible, solid mesh along the line, ignoring anything on the rider
              ray.set(cam, d); ray.far = len;
              const blocker = ray.intersectObject(FF.scene, true).find(h => {
                let o = h.object; for (; o; o = o.parent) if (!o.visible) return false;
                const m = h.object.material; if (!h.object.isMesh || (m && (m.transparent && m.opacity < 0.6 || m.depthWrite === false))) return false;
                return !parts.some(q => Math.hypot(h.point.x - q.x, h.point.y - q.y, h.point.z - q.z) < 0.4);
              });
              v.project(FF.camera);
              const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H;
              const onScreen = v.z < 1 && x > 8 && x < W - 8 && y > 8 && y < H - 8;
              const covered = covers.some(sel => {
                const el = document.querySelector(sel);
                if (!el || el.hidden || getComputedStyle(el).display === 'none' || getComputedStyle(el).visibility === 'hidden') return false;
                return [...el.querySelectorAll(':scope > *'), el].some(node => {
                  const b = node.getBoundingClientRect();
                  return b.width > 0 && b.height > 0 && x >= b.left && x <= b.right && y >= b.top && y <= b.bottom && (node === el ? !['touch-controls', 'feed'].includes(el.id) : true);
                });
              });
              if (!hit && !blocker && onScreen && !covered) seen++;
              if (blocker && !drawnBy) drawnBy = `${blocker.object.parent?.name || 'scene'} ${blocker.object.geometry?.type} at ${blocker.distance.toFixed(1)} m`;
            }
            samples++; if (seen === 3) good++;
          }
          for (let i = 0; i < 1200 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
          return { samples, good, hintGone, drawnBy, ms: +(FF.G.settleView?.ms ?? -1).toFixed(1) };
        }, [course, keys, COVERS]);
        rows.push({ view: name, course, input, ...r });
      }
      assert.deepEqual(errors, [], `${name}: page errors`);
      await context.close();
    }
  } finally { await browser.close(); }
  console.table(rows);
  const samples = rows.reduce((a, r) => a + r.samples, 0), good = rows.reduce((a, r) => a + r.good, 0);
  console.log(`rider visible on ${(100 * good / samples).toFixed(1)}% of ${samples} settle samples`);
  assert.ok(rows.every(r => r.hintGone), 'the flight hint must be gone by the settle');
  assert.ok(good / samples >= PASS, `rider visible on at least ${PASS * 100}% of settle samples`);
  console.log('settle-view: PASS');
})().catch(error => { console.error(error); process.exit(1); });
