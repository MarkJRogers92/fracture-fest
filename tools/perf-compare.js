// Frame-time comparison of two builds: iPhone 13 emulation, Performance setting, mid-crash. Usage:
//   NODE_PATH=$(npm root -g) node tools/perf-compare.js OLD.html NEW.html [course ...]
// Prints one JSON line per run: mean, 95th-percentile and median frame time (ms) and how many of the 120 frames
// took over 33 ms. Drop round 0 (warm-up) and average rounds 1-3; compare means. Software rendering is noisy (about ±20%).
// Each frame waits for the browser's next paint, as in play: drawing many frames in one go stalls the software
// renderer and reads as slow frames the game never has.
const { chromium, devices } = require('playwright'); const http = require('http'), fs = require('fs');
const [oldB, newB, ...courseArgs] = process.argv.slice(2);
const courses = courseArgs.length ? courseArgs : ['plaza', 'mall'];
let html;
const server = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); fs.createReadStream(html).pipe(r); });
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const runs = courses.flatMap(c => [[newB, c], [oldB, c]]);
  for (let round = 0; round < 4; round++) for (const [file, course] of runs) {
    html = file;
    const ctx = await b.newContext({ ...devices['iPhone 13'] }); const p = await ctx.newPage();
    await p.addInitScript(() => { if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', 1);
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false })); });
    await p.goto(`http://127.0.0.1:${server.address().port}/index.html?nointro&balanceSeed=perf`);
    await p.waitForFunction(() => window.FF && FF.G.state === 'title', null, { timeout: 180000 });
    const r = await p.evaluate(async course => {
      FF.manualFrames = true;
      document.querySelector('[data-mode=arcade]').click();
      document.querySelector(`[data-course="${course}"]`).click(); FF.advance(0.05, 60, false);
      document.getElementById('startbtn').click(); FF.advance(0.4, 30, true);
      FF.key('Space'); for (let i = 0; i < 90 && FF.G.charge < 0.9; i++) FF.advance(1 / 30, 30, false); FF.key('Space', 'keyup');
      for (let i = 0; i < 900 && FF.G.state !== 'ragdoll'; i++) FF.advance(1 / 60, 60, false);
      const paint = () => new Promise(r => requestAnimationFrame(() => r()));
      for (let i = 0; i < 12; i++) { FF.advance(1 / 60, 60, true); await paint(); }
      const info = FF.renderer.info; info.autoReset = false;
      const times = []; let calls = 0, tris = 0;
      for (let i = 0; i < 120; i++) { info.reset(); const t = performance.now(); FF.advance(1 / 60, 60, true); FF.renderer.getContext().finish(); times.push(performance.now() - t); calls = info.render.calls; tris = info.render.triangles; await paint(); }
      const slow = times.filter(t => t > 33).length, mean = times.reduce((a, t) => a + t, 0) / times.length;
      times.sort((a, b) => a - b);
      return { course: FF.course.id, state: FF.G.state, mean: +mean.toFixed(1), p95: +times[113].toFixed(1), median: +times[60].toFixed(1), slow, calls, tris };
    }, course);
    console.log(JSON.stringify({ round, build: file === oldB ? 'old' : 'new', ...r }));
    await ctx.close();
  }
  await b.close(); server.close();
})();
