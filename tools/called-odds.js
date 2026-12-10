// Called Shot odds probe (a diagnostic, not a test): for each course and target, ten simple air strategies after a
// perfect bail at 0.85 charge, with the player rule "steer while the air card does not show the part, let go while it
// does". Prints hits out of ten per cell and writes every landing to a JSON file. Build index.html first.
// node tools/called-odds.js [seed] [out.json] · CHARGE=1 node tools/called-odds.js for full charge
const { createRequire } = require('node:module');
const { chromium } = createRequire(require('node:path').join(__dirname, 'tests/package.json'))('playwright');
const fs = require('node:fs');
const seed = process.argv[2] || 'odds-a', out = process.argv[3] || `called-odds-${seed}.json`, CHARGE = Number(process.env.CHARGE) || 0.85;
const COURSES = ['plaza', 'loading-dock', 'skatepark', 'garage', 'carwash', 'ramp'];
const TARGETS = ['feet', 'hands', 'tailbone', 'knees'];
const STRATS = [[], ['ArrowLeft'], ['ArrowRight'], ['ArrowUp'], ['ArrowDown'], ['Space', 'ArrowUp'], ['Space', 'ArrowDown'], ['Space', 'ArrowLeft'], ['Space', 'ArrowRight'], ['Space']];
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', '1'); localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: true, ghost: false })); });
  await page.goto(require('node:url').pathToFileURL(require('node:path').join(__dirname, '../index.html')).href + '?nointro&balanceSeed=' + seed, { timeout: 180000 });
  await page.waitForFunction(() => window.FF, null, { timeout: 180000 });
  await page.evaluate(async () => { FF.manualFrames = true; FF.advance(0.5, 60, false); document.querySelector('[data-mode=arcade]').click(); document.querySelector('[data-ride=cart]').click(); FF.advance(0.05, 60, false); });
  const results = {};
  for (const course of COURSES) {
    results[course] = {};
    for (const target of TARGETS) {
      const row = [];
      for (const keys of STRATS) {
        const r = await page.evaluate(([course, target, keys, charge]) => {
          if (FF.course.id !== course) {
            if (FF.G.state !== 'title') { document.getElementById('coursesbtn')?.click(); FF.advance(0.05, 60, false); }
            document.querySelector(`[data-course="${course}"]`).click(); FF.advance(0.05, 60, false);
          }
          if (FF.G.state === 'title') document.getElementById('startbtn').click(); else FF.key('KeyR');
          FF.advance(0.3, 60, false);
          FF.key('Space'); FF.advance(0.05, 60, false); FF.G.charge = charge; FF.key('Space', 'keyup');
          const cue = document.getElementById('huckCue');
          let t = 0, bailed = false, held = false, done = false;
          while (t < 30 && FF.G.state !== 'report') {
            FF.advance(1 / 60, 60, false); t += 1 / 60;
            if (!bailed && FF.G.state === 'rolling' && !cue.hidden && !cue.classList.contains('bail-soon') && !cue.classList.contains('bail-locked')) { FF.key('Space'); FF.key('Space', 'keyup'); bailed = true; }
            // read the air card as a player would: steer while it does not show the target, let go while it does
            if (keys.length && FF.G.state === 'ragdoll' && FF.Aerial.airborne()) {
              const m = /^Landing: (\w+)/.exec(document.getElementById('air-call').textContent || '');
              const on = m && m[1] === target;
              if (on && held) { for (const k of keys) FF.key(k, 'keyup'); held = false; done = true; }
              else if (!on && !held) { for (const k of keys) FF.key(k); held = true; }
            } else if (held) { for (const k of keys) FF.key(k, 'keyup'); held = false; }
            if (FF.run?.called?.landed) break;
          }
          if (held) for (const k of keys) FF.key(k, 'keyup');
          const c = FF.run?.called || {}; const landed = [c.landed || '', bailed, +(c.air||0).toFixed(2), c.surface, FF.run?.releaseCause, held || done].join('|');
          // finish the run so the next one starts from the report
          for (let i = 0; i < 40 && FF.G.state !== 'report'; i++) FF.advance(0.5, 60, false);
          return landed;
        }, [course, target, keys, CHARGE]);
        row.push(r);
      }
      results[course][target] = { hits: row.filter(x => x.split('|')[0] === target).length, landed: row };
      process.stdout.write(`${course} ${target} ${results[course][target].hits}/10\n`);
      fs.writeFileSync(out, JSON.stringify(results, null, 1));
    }
  }
  if (errors.length) console.log('errors', errors.slice(0, 5));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
