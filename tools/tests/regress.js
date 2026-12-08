const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('http://127.0.0.1:8038/'); await p.evaluate(() => { const e = { medal: 'Bronze', burden: 5 }; localStorage.setItem('ff-safety-records-v1', JSON.stringify({ plaza: e, 'loading-dock': e, skatepark: e, garage: e })); }); await p.reload();
  await p.waitForFunction(() => window.FF, null, { timeout: 120000 });
  for (const mode of ['arcade', 'safety']) for (const ride of ['cart', 'wheelchair']) for (const c of ['plaza', 'loading-dock', 'skatepark', 'garage', 'carwash', 'ramp']) {
    if (c === 'ramp' && ride === 'cart') continue;
    if (ride === 'wheelchair' && mode === 'safety' && !['garage', 'ramp'].includes(c)) continue;
    const r = await p.evaluate(([mode, ride, c]) => {
      const back = document.getElementById('coursesbtn') || document.getElementById('exit-run'); 
      if (FF.G.state !== 'title') { document.querySelector('#report button[data-act="courses"], #coursesbtn')?.click(); }
      document.querySelector(`[data-mode="${mode}"]`)?.click();
      document.querySelector(`[data-ride="${ride}"]`)?.click();
      document.querySelector(`[data-course="${c}"]`)?.click();
      document.getElementById('startbtn').click(); FF.advance(0.4, 60, true);
      FF.key('Space'); FF.advance(0.05, 60, false); FF.G.charge = 0.75; FF.key('Space', 'keyup');
      FF.advance(1.6, 60, true); FF.key('Space'); FF.advance(0.05, 60, false); FF.key('Space', 'keyup');
      for (let i = 0; i < 50 && FF.G.state !== 'report'; i++) FF.advance(0.5, 60, true);
      return { state: FF.G.state, course: FF.course.id, score: Math.round(FF.run?.score || 0), hype: +(FF.run?.hype || 0).toFixed(2), bon: [...document.querySelectorAll('#report *')].map(e => e.childElementCount ? '' : e.textContent).filter(t => /Crowd|Ovation/.test(t)).slice(0, 2) };
    }, [mode, ride, c]);
    console.log(mode, ride, c, JSON.stringify(r), errs.length);
    // back to title
    await p.evaluate(() => { const btns = [...document.querySelectorAll('#report button')]; (btns.find(b => /course/i.test(b.textContent)) || btns[btns.length - 1])?.click(); FF.advance(0.3, 30, true); });
  }
  // a Daily Shift run, to check the weekly board on the report
  const d = await p.evaluate(() => {
    document.querySelector('[data-mode="arcade"]')?.click();
    document.getElementById('dailybtn').click(); FF.advance(0.4, 60, true);
    FF.key('Space'); FF.advance(0.05, 60, false); FF.G.charge = 0.8; FF.key('Space', 'keyup');
    for (let i = 0; i < 50 && FF.G.state !== 'report'; i++) FF.advance(0.5, 60, true);
    const rep = document.getElementById('report');
    return { state: FF.G.state, course: FF.course.id, daily: !!rep.querySelector('.daily-report'), week: !!rep.querySelector('.daily-report .daily-week'), text: rep.querySelector('.daily-report')?.innerText.slice(0, 200) };
  });
  console.log('daily', JSON.stringify(d));
  console.log('ERRORS', JSON.stringify(errs.slice(0, 10)));
  await b.close();
})();
