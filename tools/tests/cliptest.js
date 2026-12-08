const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 640, height: 360 }, acceptDownloads: true });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://127.0.0.1:8038/'); await p.waitForFunction(() => window.FF, null, { timeout: 120000 });
  await p.evaluate(() => {
    document.getElementById('startbtn').click(); FF.advance(0.2, 30, false);
    FF.key('Space'); for (let i = 0; i < 90 && FF.G.charge < 0.9; i++) FF.advance(1/30, 30, false); FF.key('Space', 'keyup');
    for (let i = 0; i < 400 && FF.G.state === 'rolling'; i++) { FF.advance(1/30, 30, false); if (!document.getElementById('huckCue').hidden) { FF.key('Space'); FF.advance(1/30, 30, false); FF.key('Space', 'keyup'); } }
    for (let i = 0; i < 900 && FF.G.state !== 'report'; i++) FF.advance(1/30, 30, false);
  });
  await p.waitForTimeout(500);
  await p.click('#replaybtn'); await p.waitForTimeout(300);
  await p.click('#replay-highlight'); await p.waitForTimeout(200);
  await p.selectOption('#replay-speed', '1');
  const dl = p.waitForEvent('download', { timeout: 100000 });
  await p.click('#replay-clip');
  console.log('recording', await p.evaluate(() => FF.Replay.recording), await p.textContent('#replay-mode'));
  const d = await dl;
  const path = 'clip.' + d.suggestedFilename().split('.').pop();
  await d.saveAs(path);
  console.log('saved', d.suggestedFilename(), await p.textContent('#replay-mode'));
  console.log('errors', JSON.stringify(errs));
  await b.close();
})();
