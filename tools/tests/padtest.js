const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => {
    window.__pad = { mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [window.__pad];
  });
  await p.goto('http://127.0.0.1:8038/'); await p.waitForFunction(() => window.FF, null, { timeout: 120000 });
  await p.waitForTimeout(600);
  const tap = async i => { await p.evaluate(i => { __pad.buttons[i].pressed = true; }, i); await p.waitForTimeout(120); await p.evaluate(i => { __pad.buttons[i].pressed = false; }, i); await p.waitForTimeout(120); };
  const focus = () => p.evaluate(() => { const a = document.activeElement; return (a.id || a.dataset.course || a.dataset.mode || a.dataset.ride || a.dataset.mutator || a.tagName) + (document.body.classList.contains('pad-nav') ? ' [pad]' : ''); });
  await tap(13); console.log('first move', await focus());
  for (const [b, n] of [[12, 'up'], [12, 'up'], [12, 'up'], [15, 'right'], [13, 'down'], [15, 'right']]) { await tap(b); console.log(n, await focus()); }
  await tap(0); console.log('A ->', await p.evaluate(() => FF.course.id));
  await tap(3); console.log('Y settings open', await p.evaluate(() => document.getElementById('pause').open), await focus());
  await tap(12); console.log('up', await focus());
  await tap(12); await tap(12); console.log('up up', await focus());
  await p.screenshot({ path: 'pad-settings.png' });
  await tap(1); console.log('B closes', await p.evaluate(() => document.getElementById('pause').open));
  await tap(9); await p.waitForTimeout(300); console.log('Start begins', await p.evaluate(() => FF.G.state));
  await tap(9); console.log('Start pauses', await p.evaluate(() => [document.getElementById('pause').open, document.getElementById('pause-title').textContent]), await focus());
  await tap(13); await tap(13); console.log('down down', await focus());
  await tap(0); console.log('A on settings ->', await p.evaluate(() => document.getElementById('pause-title').textContent), await focus());
  await tap(1); console.log('B back ->', await p.evaluate(() => document.getElementById('pause-title').textContent), await focus());
  await p.screenshot({ path: 'pad-pause.png' });
  await tap(13); await tap(13); await tap(13); await tap(0); console.log('controls ->', await p.evaluate(() => document.getElementById('pause-title').textContent));
  await p.screenshot({ path: 'pad-help.png' });
  await tap(1); await tap(9); console.log('Start resumes', await p.evaluate(() => document.getElementById('pause').open, FF.G.state));
  console.log('errors', JSON.stringify(errs));
  await b.close();
})();
