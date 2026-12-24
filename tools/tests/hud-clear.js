// The HUD must not hide the crash it describes. On every airborne frame of a Crash Arcade
// flight, if the rider or either landing marker is behind the air card or the security-camera
// inset, that panel has stepped aside. It steps aside only for them: the card never fades
// while nothing has come near it. In a short landscape phone view the air card sits beside
// the action, clear of the Settings button and the arrows.
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const url = process.env.FF_TEST_URL || pathToFileURL(process.env.FF_TEST_HTML || path.resolve(__dirname, '../../index.html')).href;
const VIEWS = [
  {name: 'desktop', viewport: {width: 1280, height: 720}},
  {name: 'landscape-small', viewport: {width: 568, height: 320}, isMobile: true, hasTouch: true, deviceScaleFactor: 1},
  {name: 'landscape-short', viewport: {width: 640, height: 320}, isMobile: true, hasTouch: true, deviceScaleFactor: 1},
  {name: 'landscape', viewport: {width: 844, height: 390}, isMobile: true, hasTouch: true, deviceScaleFactor: 1},
];
const INPUTS = {none: [], left: ['ArrowLeft'], right: ['ArrowRight']};
// "near": within the card's 24 px dodge margin plus a little slack;
// "lately": the 0.45 s hold on the game clock, plus slack
const NEAR = 36, LATELY = 0.55;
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
      // Balanced keeps the security feed; the tutorial is done so the run starts at once.
      await page.addInitScript(() => {
        localStorage.setItem('ff-settings-v1', JSON.stringify({quality: 'balanced', rider: 'classic', motion: true}));
        localStorage.setItem('ff-tutorial-v1', 'done');
      });
      await page.goto(url + '?nointro&balanceSeed=hud-clear', {timeout: 180000});
      await page.waitForFunction(() => window.FF && !FF.G.splash && FF.G.state === 'title');
      // the guard (and his camera) join a run only if his model is in before the aim
      await page.waitForFunction(() => FF.Guard.loaded);
      for (const [input, keys] of Object.entries(name.startsWith('landscape-') ? {none: []} : INPUTS)) {
        const r = await page.evaluate(([keys, NEAR, LATELY]) => {
          for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
          document.querySelector('[data-mode=arcade]').click();
          document.querySelector('[data-course="plaza"]').click();
          document.getElementById('startbtn').click();
          FF.manualFrames = true;
          FF.advance(0.3, 30, false);
          FF.key('Space'); FF.advance(1 / 30, 30, false); FF.G.charge = 0.85; FF.key('Space', 'keyup');
          const cue = document.getElementById('huckCue');
          for (let i = 0; i < 400 && FF.G.state === 'rolling' && (cue.hidden || cue.classList.contains('bail-soon')); i++) FF.advance(1 / 30, 30, false);
          FF.key('Space'); FF.advance(1 / 30, 30, false); FF.key('Space', 'keyup');
          for (let i = 0; i < 200 && FF.G.state === 'rolling'; i++) FF.advance(1 / 30, 30, false);
          for (const k of keys) FF.key(k);
          const v = new FF.THREE.Vector3(), W = innerWidth, H = innerHeight;
          const screen = p => { v.copy(p).project(FF.camera); return v.z < 1 && {x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H}; };
          const under = (el, p, m = 0) => { const b = el.getBoundingClientRect(); return p && b.width > 0 && p.x >= b.left - m && p.x <= b.right + m && p.y >= b.top - m && p.y <= b.bottom + m; };
          const panel = document.getElementById('air-panel'), feed = document.getElementById('cctv');
          let insetProbed = false;
          const target = FF.scene.getObjectByName('Crashdown target');
          let drops = 0;
          let overflow = false, avoid, frames = 0, card = 0, inset = 0, cardCovers = 0, feedCovers = 0, place = null, marked = 0, faded = 0, needless = 0, near = -Infinity;
          for (let i = 0; i < 240 && FF.G.state === 'ragdoll'; i++) {
            FF.advance(1 / 30, 30, false);
            FF.Guard.drawFeed();
            if (!FF.Aerial.airborne()) continue;
            frames++;
            const points = [screen(FF.RV.pelvis.g.position), screen(FF.RV.head.g.position)];
            const spot = FF.Aerial.landing();
            if (spot) { marked++; points.push(screen({x: spot[0], y: spot[1], z: spot[2]})); }
            if (target.visible) { drops++; points.push(screen(target.position)); }
            if (!panel.hidden) {
              card++;
              if (!place) {
                place = panel.getBoundingClientRect().toJSON();
                const controls = document.querySelectorAll('#settingsbtn, #hint, #touch-controls button[data-drive^=Arrow]');
                avoid = [...controls].filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden').map(el => el.getBoundingClientRect().toJSON());
              }
              const keys = document.getElementById('air-keys');
              if (keys.scrollWidth > keys.clientWidth + 1) overflow = true;
              const dodged = panel.classList.contains('dodge') && +getComputedStyle(panel).opacity <= 0.2;
              if (points.some(p => under(panel, p)) && !dodged) cardCovers++;
              if (points.some(p => under(panel, p, NEAR))) near = FF.G.simT;
              if (dodged) { faded++; if (FF.G.simT - near > LATELY) needless++; }
            }
            if (feed.classList.contains('on')) {
              inset++;
              if (points.slice(0, 2).some(p => under(feed, p)) || (target.visible && under(feed, screen(target.position)))) feedCovers++;
              // A seeded flight may never cross the inset. Move just the rendered head
              // there once, then restore it before the next simulation tick.
              if (W === 1280 && !keys.length && !insetProbed) {
                insetProbed = true;
                const r = feed.getBoundingClientRect(), head = FF.RV.head.g.position, saved = head.clone();
                head.set((r.left+r.right)/W-1, 1-(r.top+r.bottom)/H, .5).unproject(FF.camera);
                FF.Guard.drawFeed();
                head.copy(saved);
                if (!feed.classList.contains('aside') || feed.classList.contains('on')) feedCovers++;
              }
            }
          }
          for (const k of keys) FF.key(k, 'keyup');
          const result = {frames, card, inset, cardCovers, feedCovers, marked, drops, faded, needless, place, W, H, avoid, overflow, insetProbed};
          for (let i = 0; i < 900 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
          FF.manualFrames = false;
          document.querySelector('#report [data-action=courses], #report .courses, #coursesbtn')?.click();
          return result;
        }, [keys, NEAR, LATELY]);
        console.log(name, input, JSON.stringify(r));
        if (name === 'desktop' && input === 'none' && (!r.insetProbed || r.inset < 2)) problems.push('The security camera must appear, clear the head and return');
        if (!r.frames) problems.push(`${name} ${input}: no airborne frames`);
        if (!r.marked) problems.push(`${name} ${input}: no landing marker to check`);
        if (!r.drops) problems.push(name + ' ' + input + ': no Crashdown target to check');
        if (r.needless) problems.push(`${name} ${input}: the air card faded with nothing behind it on ${r.needless} of ${r.faded} faded frames`);
        if (r.cardCovers) problems.push(`${name} ${input}: the air card covered the rider or the landing on ${r.cardCovers} of ${r.card} frames`);
        if (r.feedCovers) problems.push(`${name} ${input}: the security feed covered the rider or drop target on ${r.feedCovers} of ${r.inset} frames`);
        if (!r.card) problems.push(name + ' ' + input + ': no visible air card');
        if (r.overflow) problems.push(name + ' ' + input + ': flip keys overflow their card');
        if (name.startsWith('landscape') && r.place) {
          const p = r.place, centre = p.left + p.width / 2;
          if (centre > r.W * 0.35) problems.push(`${name} ${input}: the air card sits mid-screen (centre ${centre.toFixed(0)} of ${r.W})`);
          for (const a of r.avoid) if (p.left < a.right && p.right > a.left && p.top < a.bottom && p.bottom > a.top)
            problems.push(`${name} ${input}: the air card overlaps a control at ${a.left.toFixed(0)},${a.top.toFixed(0)}`);
          if (p.top < 0 || p.bottom > r.H) problems.push(`${name} ${input}: the air card is off screen`);
        }
      }
      assert.deepEqual(errors, [], name + ' page errors');
      await context.close();
    }
    assert.deepEqual(problems, []);
    console.log('PASS hud clear: air card and security feed step aside for the rider and the landing');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
