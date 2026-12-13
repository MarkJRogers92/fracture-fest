// Acceptance test for Called Shot. With a fixed seed, the player strategy "hold a move after the perfect bail, let
// go of everything once the air card shows ✓" must land the requested body part first in four known cases (one per
// target) and pay the advertised flat bonus. The chip, the air card and the report row
// must say so. One run that ignores the request must miss, say what it landed on instead, and pay nothing. Rare
// requests are marked LONG SHOT and pay ×2; a part that never comes down first on a course is never requested.
// Safety runs must not show a request.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const MOVES = {
  none: [[], false], backflip: [['ArrowDown'], true], frontflip: [['ArrowUp'], true],
  diagonal: [['ArrowDown', 'ArrowRight'], true],
};
const LONG = /×2 · LONG SHOT/;
const ODDS_TEXT = {
  plaza: { hands: LONG, tailbone: LONG, knees: LONG },
  'loading-dock': { feet: /×1\.25 · SAFE BET/, knees: LONG },
};
// Fixed input lines measured after 2.5 froze the aim clock and tucked the rider's knees.
const CASES = [
  { course: 'plaza', want: 'hands', move: 'diagonal', charge: 0.8, hit: true },
  { course: 'plaza', want: 'tailbone', move: 'backflip', charge: 0.6, hit: true },
  { course: 'loading-dock', want: 'feet', move: 'frontflip', hit: true },
  { course: 'loading-dock', want: 'knees', move: 'frontflip', charge: 0.7, hit: true },
  { course: 'plaza', want: 'knees', move: 'none', hit: false },
];

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const rows = [];
  try {
    const page = await browser.newPage({ viewport: { width: 640, height: 440 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      if (location.protocol === 'file:') localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false }));
    });
    const url = pathToFileURL(process.env.FF_BUILD || path.resolve(__dirname, '../../index.html'));
    url.search = '?nointro&balanceSeed=called';
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.FF, null, { timeout: 120000 });

    for (const c of CASES) {
      const [keys, hold] = MOVES[c.move];
      const r = await page.evaluate(([course, want, keys, hold, charge]) => {
        for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
        document.querySelector('[data-mode=arcade]').click(); document.querySelector(`[data-course="${course}"]`).click();
        document.getElementById('startbtn').click(); FF.advance(0.3, 60, false);
        const targets = FF.CalledShot.TARGETS;
        FF.CalledShot.start(() => (targets.indexOf(want) + 0.5) / targets.length);
        const chip = document.getElementById('called-chip');
        const aimChip = { hidden: chip.hidden, text: chip.textContent, state: chip.dataset.state };
        FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = charge; FF.key('Space', 'keyup');
        const cue = document.getElementById('huckCue');
        for (let i = 0; i < 900 && FF.G.state === 'rolling'; i++) {
          FF.advance(1 / 60, 60, false);
          if (!cue.hidden && !cue.classList.contains('bail-soon')) { FF.key('Space'); FF.advance(1 / 60, 60, false); if (!hold) FF.key('Space', 'keyup'); for (const k of keys) FF.key(k); break; }
        }
        // the bail locks in and goes at the lip (1.31.1): ride on until the rider leaves the cart
        for (let i = 0; i < 120 && FF.G.state === 'rolling'; i++) FF.advance(1 / 60, 60, false);
        const call = document.getElementById('air-call');
        let released = false, sawCall = '';
        for (let i = 0; i < 900 && FF.G.state === 'ragdoll'; i++) {
          FF.advance(1 / 60, 60, false);
          if (!call.hidden && call.dataset.k) sawCall ||= call.textContent;
          if (!released && !call.hidden && call.dataset.k === 'want') { released = true; for (const k of keys) FF.key(k, 'keyup'); FF.key('Space', 'keyup'); }
        }
        if (!released) { for (const k of keys) FF.key(k, 'keyup'); FF.key('Space', 'keyup'); }
        const endChip = { text: chip.textContent, state: chip.dataset.state };
        const called = { ...FF.run.called };
        for (let i = 0; i < 1200 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
        const row = document.querySelector('#report .row.called');
        return { aimChip, endChip, sawCall, called, row: row ? { text: row.textContent.replace(/\s+/g, ' ').trim(), hit: row.classList.contains('hit') } : null };
      }, [c.course, c.want, keys, hold, c.charge ?? 0.85]);
      rows.push({ ...c, ...r });

      const label = c.want.toUpperCase();
      assert.equal(r.aimChip.hidden, false, `${c.course}/${c.want}: chip shows while aiming`);
      assert.equal(r.aimChip.state, 'open');
      assert.match(r.aimChip.text, new RegExp(`${label} first`));
      // the advertised odds (1.43 measurements): rare parts pay ×2, the Freight Yard's natural feet-first landing ×1.25
      assert.match(r.aimChip.text, ODDS_TEXT[c.course][c.want], `${c.course}/${c.want}: advertised odds`);
      assert.equal(r.called.want, c.want);
      assert.equal(r.called.hit, c.hit, `${c.course}/${c.want} with ${c.move}: hit should be ${c.hit} (landed ${r.called.landed})`);
      assert.ok(r.row, 'report has a Called Shot row');
      assert.ok(r.called.air >= 0.35 && r.called.surface, 'qualified playfield contact');
      assert.ok(r.row.text.includes(`Landed ${r.called.landed} first on ${r.called.surface}`), 'report identifies the actual contact');
      if (c.hit) {
        assert.ok(r.called.bonus >= r.called.flatAward && r.called.flatAward >= r.called.flat);
        assert.equal(r.endChip.state, 'hit');
        assert.match(r.sawCall, /Landing: \w+/);
        assert.ok(r.row.hit);
        assert.match(r.row.text, new RegExp(`Called it · ${c.want} first`));
      } else {
        assert.equal(r.called.bonus, 0);
        assert.equal(r.endChip.state, 'miss');
        assert.notEqual(r.called.landed, c.want);
        assert.match(r.endChip.text, new RegExp(`landed ${r.called.landed}`));
        assert.ok(!r.row.hit);
      }
    }

    // Car Wash: knees never landed first in testing, so the ER never asks for them there; the rest pay the standard ×1.5
    const wash = await page.evaluate(() => {
      for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
      document.querySelector('[data-mode=arcade]').click(); document.querySelector('[data-course="carwash"]').click();
      document.getElementById('startbtn').click(); FF.advance(0.3, 60, false);
      const asked = new Set();
      for (let i = 0; i < 40; i++) { FF.CalledShot.start(() => (i + 0.5) / 40); asked.add(FF.CalledShot.want + ':' + FF.CalledShot.tier.mult); }
      return [...asked].sort();
    });
    assert.deepEqual(wash, ['feet:1.5', 'hands:1.5', 'tailbone:1.5'], 'car wash requests and odds');

    // Safety: no request, no chip, no report row
    const safety = await page.evaluate(() => {
      for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
      document.querySelector('[data-mode=safety]').click(); document.getElementById('startbtn').click(); FF.advance(0.3, 60, false);
      return { hidden: document.getElementById('called-chip').hidden, called: FF.run.called ?? null, state: FF.CalledShot.state };
    });
    assert.equal(safety.hidden, true, 'no chip in Safety');
    assert.equal(safety.called, null);
    assert.equal(safety.state, 'off');
    assert.deepEqual(errors, []);
  } finally {
    for (const r of rows) console.log(`${r.course.padEnd(13)} ${r.want.padEnd(9)} ${r.move.padEnd(10)} hit=${r.called?.hit} landed=${r.called?.landed} bonus=${r.called?.bonus} · ${r.row?.text ?? 'no row'}`);
    await browser.close();
  }
  console.log('called-shot: ok');
})().catch(error => { console.error(error); process.exit(1); });
