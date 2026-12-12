// Acceptance test for the Safety landing loop (1.19).
// - Safety on the plaza shows a crash mat and its beacon on the title screen; the stage card asks for the mat,
//   and the aim hint says where the mat is. A run commits to that mat, and the next run gets a different lane.
// - The skatepark has no mat (its green runoff is the target) and keeps its own tip.
// - On the Freight Yard with the mat in the centre lane, three runs with the same launch differ only in the brace:
//   pressed as the ring turns green (perfect), pressed early (too early) and never (none). The brace ring shows
//   while falling, reads NOW! inside the perfect window, and the grades land on the report's landing card.
//   A perfect brace takes no more damage than no brace.
// - A mat landing records foam hits, counts as reaching the landing, and pays a mat skill on the report.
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
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false }));
      localStorage.setItem('ff-safety-records-v1', JSON.stringify({ plaza: { medal: 'Gold', burden: 0 }, 'loading-dock': { medal: 'Gold', burden: 0 } }));
    });
    const url = pathToFileURL(path.resolve(__dirname, '../../index.html'));
    url.search = '?nointro&balanceSeed=safety-landing';
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.FF, null, { timeout: 120000 });

    const toTitle = course => page.evaluate(course => {
      for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
      document.querySelector('[data-mode=safety]').click();
      document.querySelector(`[data-course="${course}"]`).click();
      FF.advance(0.05, 60, false);
    }, course);

    // the title screen previews the mat; starting commits to it; the next run moves it
    await toTitle('plaza');
    const title = await page.evaluate(() => ({
      mat: FF.SafetyMat.current && { ...FF.SafetyMat.current },
      card: document.getElementById('course-goals').innerText,
    }));
    assert.ok(title.mat, 'no crash mat on the plaza title screen');
    assert.match(title.card, /Mat or green line counts/);
    assert.match(title.card, /hold brace as the ring turns green/i);
    assert.match(title.card, /feet down/);
    assert.match(title.card, /Just ride, press nothing/);
    assert.match(title.card, /Goal\s*Land on the crash mat/i);
    const lanes = await page.evaluate(() => {
      document.getElementById('startbtn').click(); FF.advance(0.2, 60, false);
      const first = { ...FF.SafetyMat.current }, hint = document.getElementById('hint').innerText;
      FF.SafetyMat.next();   // what a retry does
      const second = { ...FF.SafetyMat.current };
      // play the run out so the courses button is there again
      FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = 0.6; FF.key('Space', 'keyup');
      for (let i = 0; i < 2400 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
      return { first, second, hint };
    });
    assert.equal(lanes.first.lane, title.mat.lane, 'the run did not use the previewed mat');
    assert.notEqual(lanes.second.lane, lanes.first.lane, 'the next attempt reused the lane');
    assert.match(lanes.hint, /crash mat (close in|mid-way|further down)/i);
    log.push(['plaza lanes', lanes.first.lane, lanes.second.lane, lanes.hint.split('\n')[0]]);

    await toTitle('skatepark');
    const park = await page.evaluate(() => ({ mat: FF.SafetyMat.current, card: document.getElementById('course-goals').innerText }));
    assert.equal(park.mat, null, 'the skatepark should have no crash mat');
    assert.match(park.card, /Carry speed through the bowl/);

    await page.waitForFunction(() => FF.Medic.loaded, null, { timeout: 30000 });
    // the same launch three times on the Freight Yard, with the mat in the centre lane
    const run = how => page.evaluate(how => {
      for (let i = 0; i < 4 && FF.G.state !== 'title'; i++) { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
      document.querySelector('[data-mode=safety]').click(); document.querySelector('[data-course="loading-dock"]').click();
      document.getElementById('startbtn').click(); FF.advance(0.3, 60, false);
      FF.SafetyMat.place(0);
      FF.key('Space'); FF.advance(1 / 60, 60, false); FF.G.charge = 0.6; FF.key('Space', 'keyup');
      const ring = document.getElementById('brace-ring');
      let pressed = false, sawRing = false, sawNow = false;
      const medic = new Set();
      for (let i = 0; i < 2400 && ['rolling', 'ragdoll'].includes(FF.G.state); i++) {
        FF.advance(1 / 60, 60, false); medic.add(FF.Medic.playing);
        const air = FF.G.state === 'ragdoll' && FF.Aerial.airborne(), t = FF.Aerial.landIn();
        if (air && !ring.hidden) sawRing = true;
        if (air && !pressed && ring.dataset.state === 'now') sawNow = true;
        if (!pressed && air && ((how === 'perfect' && t < 0.2) || (how === 'early' && t < 1.0))) { FF.key('Space'); pressed = true; }
      }
      FF.key('Space', 'keyup');
      for (let i = 0; i < 1200 && FF.G.state !== 'report'; i++) { FF.advance(1 / 30, 30, false); medic.add(FF.Medic.playing); }
      FF.advance(0.5, 30, false);
      const a = FF.Safety.assess('loading-dock', FF.run, FF.G.furthestZ);
      return {
        objective: document.querySelector('#report .safety-trial dl dt')?.textContent,
        status: document.getElementById('safety-distance').textContent,
        how, brace: FF.run.safe?.brace, target: FF.run.safe?.target?.grade, foam: FF.run.hits['Crash mat'] || 0,
        burden: a.burden, reached: a.checkpointReached, sawRing, sawNow, medic: [...medic], medicShown: FF.Medic.loaded && FF.Medic.visible,
        grades: [...document.querySelectorAll('.landing-grades li')].map(li => li.innerText.replace(/\s+/g, ' ').trim()),
        skills: document.querySelector('.landing-skills')?.innerText || '',
      };
    }, how);
    const results = {};
    for (const how of ['perfect', 'early', 'none']) {
      const r = results[how] = await run(how);
      log.push(['dock', how, r.brace, r.target, `burden ${r.burden}`, `foam ${r.foam}`, r.grades.join(' | '), r.medic.join('/')]);
      assert.ok(r.medicShown, `${how}: the medic is not standing by the mat`);
      assert.equal(r.brace, how, `${how}: graded ${r.brace}`);
      assert.ok(r.sawRing, `${how}: the brace ring never showed`);
      assert.equal(r.grades.length, 4, `${how}: landing card has ${r.grades.length} grades`);
      assert.match(r.grades[0], /^MAT /i);
      assert.match(r.grades[1], /^BRACE /i);
      assert.match(r.grades[2], /^LANDED /i);
      assert.match(r.grades[3], /^JUDGES \d+(\.5)? \/ 30/i);
    }
    assert.ok(results.none.sawNow, 'the ring never read NOW! inside the perfect window');
    assert.match(results.perfect.grades[1], /Perfect/);
    assert.match(results.early.grades[1], /Too early/);
    assert.match(results.none.grades[1], /None/);
    assert.ok(results.perfect.burden <= results.none.burden, `perfect brace took more damage (${results.perfect.burden}) than none (${results.none.burden})`);
    const onMat = Object.values(results).find(r => ['bull', 'mat'].includes(r.target));
    assert.ok(onMat, 'no run landed on the centre-lane mat');
    assert.ok(onMat.foam > 0, 'a mat landing recorded no foam hits');
    assert.equal(onMat.objective, 'Mat');
    assert.equal(onMat.status, 'Mat reached');
    assert.ok(onMat.reached, 'a mat landing did not count as reaching the landing');
    assert.match(onMat.skills, /Bullseye|On the mat/);
    // the medic reacts to the landing: a cheer for the bullseye, a thumbs up on the mat, a shrug for a miss
    for (const r of Object.values(results)) assert.ok(r.medic.includes({ bull: 'cheer', mat: 'thumbs', miss: 'shrug' }[r.target]), `${r.how}: medic did ${r.medic} after a ${r.target} landing`);
    assert.deepEqual(errors, []);
    console.log(JSON.stringify(log));
    console.log('safety-landing: pass');
  } catch (error) {
    console.log(JSON.stringify(log));
    throw error;
  } finally {
    await browser.close();
  }
})();
