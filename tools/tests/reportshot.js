const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:8038/'); await p.waitForFunction(() => window.FF, null, { timeout: 120000 });
  const run = (charge, bail) => p.evaluate(([charge, bail]) => {
    document.getElementById('startbtn')?.click(); FF.advance(0.2, 30, false);
    FF.key('Space'); for (let i = 0; i < 90 && FF.G.charge < charge; i++) FF.advance(1/30, 30, false); FF.key('Space', 'keyup');
    for (let i = 0; i < 400 && FF.G.state === 'rolling'; i++) { FF.advance(1/30, 30, false); if (bail && !document.getElementById('huckCue').hidden && !document.getElementById('huckCue').classList.contains('bail-soon')) { FF.key('Space'); FF.advance(1/30, 30, false); FF.key('Space', 'keyup'); } }
    for (let i = 0; i < 900 && FF.G.state !== 'report'; i++) FF.advance(1/30, 30, false);
    FF.advance(0.1, 30, true);
  }, [charge, bail]);
  await run(0.3, false);
  await p.waitForTimeout(250); await p.screenshot({ path: 'rp-a0.png' });
  await p.waitForTimeout(2600); await p.screenshot({ path: 'rp-a1.png' });
  await p.keyboard.press('KeyR'); await p.waitForTimeout(200);
  await run(0.95, true);
  await p.waitForTimeout(2900); await p.screenshot({ path: 'rp-a2.png' });
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.click('[data-mode="safety"]'); await p.waitForTimeout(200);
  await run(0.45, false);
  await p.waitForTimeout(2900); await p.screenshot({ path: 'rp-s0.png' });
  console.log('errors', JSON.stringify(errs));
  await b.close();
})();
