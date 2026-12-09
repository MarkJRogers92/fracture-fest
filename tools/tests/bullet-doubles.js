// Acceptance test for Bullet Time doubles. On Drainpipe Skatepark, a perfect bail with Space + ↑, ↓ or ← held to
// touchdown (charges 0.6 / 0.85 / 1) must land a double (two full turns in the first trick) in at least 8 of 9 runs
// with Bullet Time on, and in none of the 9 with it off: Bullet Time is where doubles live, and the standard score
// scale is unchanged. The Trick Ticket contract must run with Bullet Time and say so in its brief.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const AXES = { front: ['ArrowUp'], back: ['ArrowDown'], roll: ['ArrowLeft'] };
const CHARGES = [0.6, 0.85, 1];

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const rows = [];
  try {
    const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      if (location.protocol === 'file:') localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false }));
    });
    const url = pathToFileURL(path.resolve(__dirname, '../../index.html'));
    url.search = '?nointro&balanceSeed=bullet';
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.FF, null, { timeout: 120000 });

    for (const bullet of [true, false]) for (const [axis, keys] of Object.entries(AXES)) for (const charge of CHARGES) {
      const r = await page.evaluate(([keys, charge, bullet]) => {
        for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
        document.querySelector('[data-mode=arcade]').click(); document.querySelector('[data-course="skatepark"]').click();
        document.getElementById('startbtn').click();
        FF.Mutators.force(bullet ? ['bullet'] : []);
        FF.advance(0.3, 60, false);
        FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = charge; FF.key('Space', 'keyup');
        const cue = document.getElementById('huckCue');
        for (let i = 0; i < 900 && FF.G.state === 'rolling'; i++) {
          FF.advance(1 / 60, 60, false);
          if (!cue.hidden && !cue.classList.contains('bail-soon')) { FF.key('Space'); for (const k of keys) FF.key(k); break; }
        }
        // the bail locks in and goes at the lip (1.31.1): ride on until the rider leaves the cart
        for (let i = 0; i < 120 && FF.G.state === 'rolling'; i++) FF.advance(1 / 60, 60, false);
        let peak = 0;
        for (let i = 0; i < 1200 && FF.G.state === 'ragdoll' && (FF.Aerial.airborne() || i < 6); i++) {
          FF.advance(1 / 60, 60, false);
          const p = FF.Tricks.progress(); if (p) peak = Math.max(peak, Math.abs(p.pitch), Math.abs(p.roll));
        }
        for (const k of keys) FF.key(k, 'keyup'); FF.key('Space', 'keyup');
        for (let i = 0; i < 1200 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
        const first = (FF.run.tricks || [])[0];
        FF.Mutators.force(null);
        return { huck: !!FF.run.huck, peak: +peak.toFixed(2), first: first?.turns ?? 0, name: first?.name ?? '' };
      }, [keys, charge, bullet]);
      rows.push({ bullet, axis, charge, ...r });
    }
    const contract = await page.evaluate(() => { const c = FF.Career.CONTRACTS.find(c => c.id === 'trick-ticket'); return { mutators: c.mutators, brief: c.brief }; });
    assert.deepEqual(contract.mutators, ['bullet'], 'Trick Ticket runs with Bullet Time');
    assert.match(contract.brief, /Bullet Time/);
    assert.deepEqual(errors, []);
  } finally {
    for (const r of rows) console.log(`${r.bullet ? 'bullet' : 'normal'} ${r.axis.padEnd(5)} ${r.charge} peak=${r.peak} first=${r.first} ${r.name}`);
    await browser.close();
  }
  const on = rows.filter(r => r.bullet), off = rows.filter(r => !r.bullet);
  const doublesOn = on.filter(r => r.first >= 2).length, peakOff = off.filter(r => r.peak >= 2).length;
  console.log(`doubles with Bullet Time: ${doublesOn}/${on.length}; two turns in the first flight without it: ${peakOff}/${off.length}`);
  assert.ok(doublesOn >= 8, 'Bullet Time lands doubles');
  assert.equal(peakOff, 0, 'no first-flight double without Bullet Time');
  console.log('bullet-doubles: ok');
})().catch(error => { console.error(error); process.exit(1); });
