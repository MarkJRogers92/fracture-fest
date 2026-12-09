// Acceptance test for held tricks: on Drainpipe Skatepark, with a perfect bail and Space + ↑, Space + ↓ or
// Space + ← held to touchdown, at least 8 of 9 runs per axis (charges 0.55 / 0.8 / 1.0, three seeds) land a full
// turn. Each seed also bails at a different point in the window (0, 4 or 8 frames in). A run that gets 75% round or more without landing a turn must show a "So close" row in the report.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const AXES = { front: ['ArrowUp'], back: ['ArrowDown'], roll: ['ArrowLeft'] };
const CHARGES = [0.55, 0.8, 1];
const SEEDS = (process.env.FF_SEEDS || 'trick-a,trick-b,trick-c').split(',');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const tally = {}, rows = [];
  try {
    for (const seed of SEEDS) {
      const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(() => {
        if (location.protocol === 'file:') localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false }));
      });
      const url = pathToFileURL(path.resolve(__dirname, '../../index.html'));
      url.search = `?nointro&balanceSeed=${seed}`;
      await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
      await page.waitForFunction(() => window.FF, null, { timeout: 120000 });
      for (const [axis, keys] of Object.entries(AXES)) for (const charge of CHARGES) {
        const delay = SEEDS.indexOf(seed) * 4;
        const r = await page.evaluate(([keys, charge, delay]) => {
          for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
          document.querySelector('[data-mode=arcade]').click(); document.querySelector('[data-course="skatepark"]').click();
          document.getElementById('startbtn').click(); FF.advance(0.3, 60, false);
          FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = charge; FF.key('Space', 'keyup');
          const cue = document.getElementById('huckCue');
          let open = 0;
          for (let i = 0; i < 900 && FF.G.state === 'rolling'; i++) {
            FF.advance(1 / 60, 60, false);
            if (!cue.hidden && !cue.classList.contains('bail-soon') && open++ >= delay) { FF.key('Space'); for (const k of keys) FF.key(k); break; }
          }
          // a bail in the window locks in and goes at the lip: keep the keys held until then
          for (let i = 0; i < 120 && FF.G.state === 'rolling'; i++) FF.advance(1 / 60, 60, false);
          // hold the trick until the rider first touches down, as the air card asks
          let peak = 0;
          for (let i = 0; i < 400 && FF.G.state === 'ragdoll' && (FF.Aerial.airborne() || i < 6); i++) {
            FF.advance(1 / 60, 60, false);
            const p = FF.Tricks.progress(); if (p) peak = Math.max(peak, Math.abs(p.pitch), Math.abs(p.roll));
          }
          for (const k of keys) FF.key(k, 'keyup'); FF.key('Space', 'keyup');
          for (let i = 0; i < 1200 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
          const tricks = FF.run.tricks || [];
          const near = [...document.querySelectorAll('#report .near-miss')].map(n => n.textContent).join(' ');
          return { huck: !!FF.run.huck, peak: +peak.toFixed(2), turns: tricks.reduce((s, t) => s + t.turns, 0), tricks: tricks.map(t => t.name).join(', '), near };
        }, [keys, charge, delay]);
        rows.push({ seed, delay, axis, charge, ...r });
        (tally[axis] ??= []).push(r.turns > 0);
      }
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await browser.close();
  }
  console.table(rows);
  for (const [axis, landed] of Object.entries(tally)) {
    const n = landed.filter(Boolean).length;
    console.log(`${axis}: ${n} of ${landed.length} landed a full turn`);
    assert.ok(n >= Math.ceil(landed.length * 8 / 9), `${axis}: only ${n} of ${landed.length}`);
  }
  for (const row of rows) {
    assert.ok(row.huck, `${row.axis} ${row.charge} ${row.seed}: missed the perfect bail`);
    if (!row.turns && row.peak >= 0.75) assert.match(row.near, /(FLIP|ROLL) \d+%/, `${row.axis} ${row.charge}: near miss not reported`);
  }
  console.log('trick-finish: PASS');
})().catch(error => { console.error(error); process.exit(1); });
