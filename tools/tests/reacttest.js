const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:8038/'); await p.waitForFunction(() => window.FF, null, { timeout: 120000 });
  for (const [run, course, charge] of [[0, 'plaza', 0.95], [1, 'loading-dock', 0.6], [2, 'skatepark', 0.9]]) {
    await p.evaluate(([course, charge]) => {
      document.querySelector(`[data-course="${course}"]`).click();
      document.getElementById('startbtn').click(); FF.advance(0.2, 30, false);
      FF.key('Space'); for (let i = 0; i < 90 && FF.G.charge < charge; i++) FF.advance(1/30, 30, false); FF.key('Space', 'keyup');
      for (let i = 0; i < 400 && FF.G.state === 'rolling'; i++) { FF.advance(1/30, 30, false); if (document.getElementById('huckCue') && !document.getElementById('huckCue').hidden && !document.getElementById('huckCue').classList.contains('bail-soon')) { FF.key('Space'); FF.advance(1/30, 30, false); FF.key('Space', 'keyup'); } }
      for (let i = 0; i < 900 && FF.G.state !== 'settle'; i++) FF.advance(1/30, 30, false);
    }, [course, charge]);
    const info = await p.evaluate(() => [FF.G.state, FF.G.react?.kind, FF.G.react?.part, FF.run.injuries.map(i => i.part + i.tier).join(' ')]);
    console.log(course, JSON.stringify(info));
    for (let f = 0; f < 4; f++) { await p.evaluate(() => FF.advance(0.55, 30, true)); await p.screenshot({ path: `re-${run}-${f}.png` }); }
    console.log('  after', await p.evaluate(() => [FF.G.state, FF.run.injuries.length]));
    await p.evaluate(() => { for (let i = 0; i < 60 && FF.G.state !== 'report'; i++) FF.advance(0.1, 30, false); document.querySelector('#report .report-actions button')?.blur(); });
    await p.evaluate(() => { const el = document.querySelector('[data-action=courses], #coursesbtn'); });
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  }
  console.log('errors', JSON.stringify(errs));
  await b.close();
})();
