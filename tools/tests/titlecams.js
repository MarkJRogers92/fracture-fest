const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:8038/'); await p.waitForFunction(() => window.FF, null, { timeout: 120000 });
  await p.waitForTimeout(800);
  for (const [ride, c] of [['cart','plaza'],['cart','loading-dock'],['cart','skatepark'],['cart','garage'],['cart','carwash'],['wheelchair','ramp']]) {
    await p.evaluate(([ride, c]) => { document.querySelector(`[data-ride="${ride}"]`).click(); document.querySelector(`[data-course="${c}"]`).click(); FF.advance(4, 30, true); }, [ride, c]);
    await p.waitForTimeout(200);
    await p.screenshot({ path: `tc-${c}.png` });
  }
  console.log('errors', JSON.stringify(errs));
  await b.close();
})();
