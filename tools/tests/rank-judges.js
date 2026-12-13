// Acceptance test for landing judges and Rider Rank (1.31).
// - A fresh save shows Rank 1 · Intern on the title screen, with only the Classic trail open.
// - A Safety run on the Freight Yard mat: three judges' cards come up on the HUD after the landing, each 0-10 in
//   halves, then the total. The report's landing card has a Judges row, and the Rider Rank card shows the XP.
//   The stage card then shows the judges' best.
// - A perfect landing (bullseye, upright, perfect brace) scores 10 from every judge and pays Perfect 10s.
// - A Crash Arcade run pays XP too. Crossing a rank pays Gear credits and unlocks its trail colour.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const log = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false }));
      localStorage.setItem('ff-safety-records-v1', JSON.stringify({ plaza: { medal: 'Gold', burden: 0 }, 'loading-dock': { medal: 'Gold', burden: 0 } }));
    });
    const url = pathToFileURL(path.resolve(__dirname, '../../index.html'));
    url.search = '?nointro&balanceSeed=rank-judges';
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.FF, null, { timeout: 120000 });

    await page.evaluate(() => { FF.manualFrames = true; });
    const toTitle = (mode, course) => page.evaluate(([mode, course]) => {
      for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
      document.querySelector(`[data-mode=${mode}]`).click();
      document.querySelector(`[data-course="${course}"]`).click();
      FF.advance(0.05, 60, false);
    }, [mode, course]);

    await toTitle('safety', 'loading-dock');
    await page.evaluate(() => document.querySelector('.rider-options summary').click());
    const fresh = await page.evaluate(() => ({
      badge: document.getElementById('rank-badge').innerText.replace(/\s+/g, ' '),
      open: [...document.querySelectorAll('[data-trail]')].filter(b => !b.disabled).map(b => b.dataset.trail),
      xp: FF.Rank.xp(),
    }));
    log.push(['fresh', fresh.badge, fresh.open.join(',')]);
    assert.match(fresh.badge, /1\s*Intern/);
    assert.match(fresh.badge, /120 XP to Orderly/);
    assert.deepEqual(fresh.open, ['classic']);
    assert.equal(fresh.xp, 0);

    // a perfect-brace run onto the centre-lane mat
    const safety = await page.evaluate(() => {
      document.getElementById('startbtn').click(); FF.advance(0.3, 60, false);
      FF.SafetyMat.place(0);
      FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = 0.6; FF.key('Space', 'keyup');
      let pressed = false, maxShown = 0, cards = null;
      const panel = document.getElementById('judges');
      for (let i = 0; i < 2400 && FF.G.state !== 'report'; i++) {
        FF.advance(1 / 60, 60, false);
        const air = FF.G.state === 'ragdoll' && FF.Aerial.airborne();
        if (!pressed && air && FF.Aerial.landIn() < 0.2) { FF.key('Space'); pressed = true; }
        // The report hides the entire HUD. Preserve the last visible scorecards.
        if (!panel.hidden && getComputedStyle(panel).visibility === 'visible') {
          maxShown = Math.max(maxShown, Number(panel.dataset.shown));
          cards = [...panel.querySelectorAll('.jc')].map(c => c.innerText.replace(/\s+/g, ' ').trim());
          if (maxShown === 4) cards.push(panel.querySelector('p').innerText);
        }
      }
      FF.key('Space', 'keyup');
      FF.advance(0.3, 30, false);
      return {
        judges: FF.run.safe?.judges, maxShown, cards,
        grades: [...document.querySelectorAll('.landing-grades li')].map(li => li.innerText.replace(/\s+/g, ' ').trim()),
        rank: document.querySelector('.rank-card')?.innerText.replace(/\s+/g, ' ') || '',
        xp: FF.Rank.xp(),
      };
    });
    log.push(['safety', JSON.stringify(safety.judges?.scores), safety.judges?.total, safety.cards?.join(' | '), safety.grades.join(' | '), safety.rank, safety.xp]);
    assert.ok(safety.judges, 'the landing was not judged');
    assert.equal(safety.judges.scores.length, 3);
    for (const v of safety.judges.scores) assert.ok(v >= 0 && v <= 10 && Number.isInteger(v * 2), `bad judge score ${v}`);
    assert.equal(safety.maxShown, 4, `the judges' cards never all came up (shown ${safety.maxShown})`);
    assert.match(safety.cards[0], /Dr\. Okafor \d/);
    assert.match(safety.cards[3], /\/ 30|PERFECT 10s/);
    assert.match(safety.grades.at(-1), /^JUDGES \d+(\.5)? \/ 30/i);
    assert.match(safety.rank, /Rider Rank \d/i);
    assert.match(safety.rank, /\+\d+ XP/);
    assert.ok(safety.xp > 0, 'the Safety run paid no XP');

    await toTitle('safety', 'loading-dock');
    const card = await page.evaluate(() => document.getElementById('course-goals').innerText);
    const best = String(safety.judges.total).replace('.0', '');
    assert.match(card, new RegExp(`Judges ${best.replace('.', '\\.')} / 30`), `stage card lacks the judges' best: ${card}`);

    // a perfect landing scores straight tens
    const perfect = await page.evaluate(() => FF.SafetyAir.judge({ grade: 'bull', miss: 0 }, 'upright', 'perfect'));
    const poor = await page.evaluate(() => FF.SafetyAir.judge({ grade: 'miss', miss: 3 }, 'headDown', 'none'));
    log.push(['perfect', JSON.stringify(perfect.scores), 'poor', JSON.stringify(poor.scores)]);
    assert.deepEqual(perfect.scores, [10, 10, 10]);
    assert.ok(perfect.perfect);
    assert.ok(poor.scores.every(v => v <= 1), `a missed head-first landing scored ${poor.scores}`);

    // Crash Arcade pays XP
    await toTitle('arcade', 'plaza');
    const arcade = await page.evaluate(() => {
      const before = FF.Rank.xp();
      document.getElementById('startbtn').click(); FF.advance(0.3, 60, false);
      FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = 0.8; FF.key('Space', 'keyup');
      for (let i = 0; i < 2400 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
      FF.advance(0.3, 30, false);
      return { before, after: FF.Rank.xp(), rank: document.querySelector('.rank-card')?.innerText.replace(/\s+/g, ' ') || '' };
    });
    log.push(['arcade', arcade.before, arcade.after, arcade.rank]);
    assert.ok(arcade.after > arcade.before, 'the Arcade run paid no XP');
    assert.match(arcade.rank, /Rider Rank/i);

    // crossing into Porter pays credits and opens the Ember trail
    const up = await page.evaluate(() => {
      const wallet = () => JSON.parse(localStorage.getItem('ff-gear-v1') || '{}').credits ?? null;
      const need = FF.Rank.RANKS[2][1] - FF.Rank.xp();
      const r = FF.Rank.award([['Test', Math.max(1, need)]]);
      const chose = FF.Rank.chooseTrail('ember');
      return { ups: r.ups, html: r.html, chose, trail: FF.Rank.trail().id, index: FF.Rank.index(), lockedSiren: FF.Rank.chooseTrail('siren') };
    });
    log.push(['rank up', JSON.stringify(up.ups), up.trail]);
    assert.ok(up.index >= 2);
    assert.ok(up.ups.some(u => u.trail === 'Ember' && u.credits > 0), 'reaching Porter did not pay credits and the Ember trail');
    assert.match(up.html, /Rank up!/);
    assert.ok(up.chose && up.trail === 'ember');
    assert.equal(up.lockedSiren, false);

    assert.deepEqual(errors, []);
    console.log(JSON.stringify(log));
    console.log('rank-judges: pass');
  } catch (error) {
    console.log(JSON.stringify(log));
    throw error;
  } finally {
    await browser.close();
  }
})();
