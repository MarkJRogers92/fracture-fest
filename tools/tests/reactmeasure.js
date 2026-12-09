const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:8038/'); await p.waitForFunction(() => window.FF, null, { timeout: 120000 });
  for (const [course, charge, kind] of [['plaza', 0.95, 'crawl'], ['skatepark', 0.9, 'crawl']]) {
    const r = await p.evaluate(([course, charge, kind]) => {
      document.querySelector(`[data-course="${course}"]`).click();
      document.getElementById('startbtn').click(); FF.advance(0.2, 30, false);
      FF.key('Space'); for (let i = 0; i < 90 && FF.G.charge < charge; i++) FF.advance(1/30, 30, false); FF.key('Space', 'keyup');
      for (let i = 0; i < 400 && FF.G.state === 'rolling'; i++) { FF.advance(1/30, 30, false); if (!document.getElementById('huckCue').hidden && !document.getElementById('huckCue').classList.contains('bail-soon')) { FF.key('Space'); FF.advance(1/30, 30, false); FF.key('Space', 'keyup'); } }
      for (let i = 0; i < 900 && FF.G.state !== 'settle'; i++) FF.advance(1/30, 30, false);
      FF.G.react.kind = kind;  // force each reaction for measurement
      const pos = k => { const t = FF.RB[k].translation(); return [t.x, t.y, t.z]; };
      const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      const part = FF.G.react.part, inj0 = FF.run.injuries.length;
      const s = { hand: d(pos('forearmL'), pos(part)), chest: pos('chest'), head: pos('head') };
      const trace = [];
      for (let i = 0; i < 60; i++) { FF.G.endT = 0; FF.advance(1/30, 30, false); if (i % 15 === 14) trace.push(d(pos('forearmL'), pos(part)).toFixed(2)); }
      return { part, hand0: s.hand.toFixed(2), handTrace: trace, chestMoved: d(s.chest, pos('chest')).toFixed(2), headMoved: d(s.head, pos('head')).toFixed(2), newInjuries: FF.run.injuries.length - inj0, state: FF.G.state };
    }, [course, charge, kind]);
    console.log(kind, JSON.stringify(r));
    await p.evaluate(() => { for (let i = 0; i < 60 && FF.G.state !== 'report'; i++) FF.advance(0.1, 30, false); });
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  }
  console.log('errors', JSON.stringify(errs));
  await b.close();
})();
