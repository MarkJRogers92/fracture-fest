// A rider thrown clear of a course lands on real ground, on every course, and the report still arrives.
// Riders used to sink through the grass around the small venues and end the run in the void,
// or come to rest on a floor that runs on underneath a hill, out of sight.
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const url = process.env.FF_TEST_URL || pathToFileURL(process.env.FF_TEST_HTML || path.resolve(__dirname, '../../index.html')).href;
(async () => {
  const browser = await chromium.launch({executablePath: process.env.FF_CHROMIUM_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage({viewport: {width: 640, height: 360}});
    page.setDefaultTimeout(180000);
    const errors = [], problems = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      localStorage.setItem('ff-settings-v1', JSON.stringify({quality: 'performance', rider: 'classic', motion: true}));
      localStorage.setItem('ff-tutorial-v1', 'done');
    });
    await page.goto(url + '?nointro&balanceSeed=outfield', {timeout: 180000});
    await page.waitForFunction(() => window.FF && !FF.G.splash && FF.G.state === 'title');
    const ids = await page.evaluate(() => { FF.manualFrames = true; return [...document.querySelectorAll('#course-picker [data-course]')].map(e => e.dataset.course); });
    assert.ok(ids.length > 20, 'found only ' + ids.length + ' courses');
    // Two spots just past the floor of a small venue, then two in the hills.
    const spots = [[21, 6], [0, 36], [-88, 10], [52, 118]];
    const drops = ids.map((id, n) => [id, spots[n % spots.length]]);
    // The floors of these three run on underneath the drawn hills.
    const hills = [['loading-dock', [0, 112]], ['plaza', [0, 85]], ['garage', [-50, 104]]];
    for (const [id, spot, hill] of [...drops, ...hills.map(h => [...h, true])]) {
      const row = await page.evaluate(([id, [x, z]]) => {
        const step = t => FF.advance(t, 60, false);
        document.querySelector('#course-picker [data-course="' + id + '"]').click();
        document.querySelector('#startbtn').click(); step(.2);
        FF.key('Space'); step(.5); FF.key('Space', 'keyup'); step(.3);
        FF.key('Space'); step(1 / 60); FF.key('Space', 'keyup'); step(.1);
        const chest = FF.RB.chest.translation(), from = {x: chest.x, y: chest.y, z: chest.z};
        for (const b of Object.values(FF.RB)) {
          const p = b.translation();
          b.setTranslation({x: p.x - from.x + x, y: p.y - from.y + 34, z: p.z - from.z + z}, true);
          b.setLinvel({x: Math.sign(x) * 6, y: -4, z: 6}, true);
        }
        let low = 99;
        for (let i = 0; i < 400 && FF.G.state !== 'report'; i++) { step(.1); low = Math.min(low, FF.RB.chest.translation().y); }
        const p = FF.RB.chest.translation();
        const land = FF.groundAt?.(p.x, p.z) ?? 0;
        const out = {id, low, above: p.y - land, at: [p.x, p.z].map(Math.round), outfield: FF.run.outfield, hit: [...FF.run.surfaces], state: FF.G.state, report: document.querySelector('#report').textContent};
        document.querySelector('#coursesbtn').click(); step(.1);
        return out;
      }, [id, spot]);
      const {report, ...short} = row;
      console.log(JSON.stringify(short));
      if (row.state !== 'report') problems.push(id + ': no report');
      if (row.low < -1) problems.push(`${id}: the rider fell to ${row.low.toFixed(1)} m`);
      // Three courses have floors wide enough to reach the spot used here.
      if (!row.outfield && (hill || !['plaza', 'loading-dock', 'carwash'].includes(id))) problems.push(id + ': landing outside was not noticed');
      if (row.outfield && !new RegExp(row.outfield, 'i').test(report)) problems.push(id + ': no bonus on the report');
      if (row.outfield && row.outfield !== 'Man Overboard' && Math.abs(row.above) > 1.2) problems.push(`${id}: the rider rests ${row.above.toFixed(2)} m from the drawn ground`);
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(problems, []);
    console.log('PASS out of bounds on', ids.length, 'courses');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
