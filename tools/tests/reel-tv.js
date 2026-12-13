// Play a real skatepark stunt. Verify cut choice, rewinding, manual camera,
// reduced motion and the shared TV artwork on screen and in portrait clips.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({executablePath: process.env.FF_CHROMIUM_PATH || undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage({viewport:{width:1280,height:720}});
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.addInitScript(() => {
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality:'performance', rider:'classic', motion:false }));
      localStorage.setItem('ff-tutorial-v1', 'done');
    });
    const url = pathToFileURL(path.resolve(process.env.FF_TEST_HTML || path.join(__dirname, '../../index.html')));
    url.search = '?nointro&balanceSeed=trick-a';
    await page.goto(url.href, { timeout:180000 });
    await page.waitForFunction(() => window.FF && FF.G.state === 'title', null, {timeout:180000});
    const result = await page.evaluate(async () => {
      FF.manualFrames = true;
      await document.fonts.ready;
      const get = id => document.getElementById(id), step = () => FF.advance(1/60, 60, false);
      document.querySelector('[data-mode=arcade]').click();
      document.querySelector('[data-course=skatepark]').click();
      get('startbtn').click(); FF.advance(.3,60,false);
      FF.key('Space'); step(); FF.G.charge = 1; FF.key('Space','keyup');
      const cue = get('huckCue');
      for (let i = 0; i < 900 && FF.G.state === 'rolling'; i++) {
        step();
        if (!cue.hidden && !cue.classList.contains('bail-soon')) {
          FF.key('Space'); FF.key('ArrowUp'); break;
        }
      }
      for (let i = 0; i < 120 && FF.G.state === 'rolling'; i++) step();
      for (let i = 0; i < 400 && FF.G.state === 'ragdoll' && (FF.Aerial.airborne() || i < 6); i++) step();
      FF.key('ArrowUp','keyup'); FF.key('Space','keyup');
      for (let i = 0; i < 1800 && FF.G.state !== 'report'; i++) {
        if (!get('bounce-coach').hidden && !FF.run.style.rebounds) { FF.key('ShiftLeft'); FF.key('ShiftLeft','keyup'); }
        step();
      }
      const view = () => [FF.Replay.sim,...FF.camera.position.toArray(),...FF.camera.quaternion.toArray(),FF.camera.fov];
      get('replaybtn').click(); get('replay-trick').click();
      const orbit = view(), camera = get('replay-camera');
      camera.value = 'wide'; camera.dispatchEvent(new Event('change'));
      const wide = view();
      get('replay-full').click(); get('replay-trick').click();
      const manual = view();
      camera.value = 'director'; camera.dispatchEvent(new Event('change'));
      const again = view();
      get('replay-reel').click();
      const cues = [...document.querySelectorAll('[data-moment]')].map(el => [el.dataset.moment,el.title]);
      return { cues, tricks: FF.run.tricks, orbit, manual, wide, again, rebounds: FF.run.style.rebounds };
    });
    console.log(result.cues, result.tricks, 'rebounds', result.rebounds);
    assert.ok(result.tricks.length);
    // When the flip peaks within 0.8s of impact, the director folds the
    // named trick and points into the hit instead of cutting away twice.
    const stuntId = result.cues.some(([id]) => id === 'stunt') ? 'stunt' : 'hit';
    const cue = result.cues.find(([id]) => id === stuntId);
    assert.ok(cue && cue[1].includes(result.tricks[0].name) && /pts/.test(cue[1]), 'trick credited on the reel');
    assert.notDeepEqual(result.orbit, result.wide);
    assert.deepEqual(result.manual, result.wide);
    assert.deepEqual(result.again, result.orbit);
    for (const [width,height] of [[1280,720],[320,568],[844,390]]) {
      await page.setViewportSize({width,height});
      await page.waitForFunction(() => FF.camera.aspect === innerWidth / innerHeight);
      const display = await page.evaluate(stuntId => {
        const get = id => document.getElementById(id), bug = get('replay-bug');
        const stunt = document.querySelector('[data-moment=' + stuntId + ']');
        stunt.click();
        const title = bug.getAttribute('aria-label'), pixels = bug.toDataURL();
        const r = bug.getBoundingClientRect();
        document.querySelector('[data-moment=release]').click();
        const changes = pixels !== bug.toDataURL();
        stunt.click();
        const rewinds = pixels === bug.toDataURL();
        FF.key('KeyG'); const off = bug.hidden; FF.key('KeyG');
        return { off, changes, rewinds, title, on: !bug.hidden && r.width > 0 && r.x >= 0 && r.right <= innerWidth &&
          r.top >= document.querySelector('.replay-header').getBoundingClientRect().bottom &&
          r.bottom < document.querySelector('.replay-console').getBoundingClientRect().top };
      }, stuntId);
      assert.ok(display.off && display.on && display.changes && display.rewinds, JSON.stringify(display));
      assert.match(display.title, /FLIP.*pts/i);
      if (process.env.FF_SHOTS) {
        for (const id of [stuntId,'release']) {
          await page.evaluate(id => { document.querySelector('[data-moment=' + id + ']').click(); FF.advance(0,60,true); }, id);
          await page.screenshot({path:path.join(process.env.FF_SHOTS,'reel-' + width + '-' + id + '.jpg'),quality:94,timeout:90000});
          if (width === 1280 && id === stuntId) {
            await page.evaluate(() => FF.key('KeyH'));
            await page.screenshot({path:path.join(process.env.FF_SHOTS,'reel-cinema.jpg'),quality:94,timeout:90000});
            await page.evaluate(() => FF.key('KeyH'));
          }
        }
      }
    }
    const full = await page.evaluate(stuntId => {
      const click = id => document.getElementById(id).click();
      const visible = () => document.querySelector('.replay-console').offsetHeight > 0;
      document.querySelector('[data-moment=' + stuntId + ']').click();
      const before = FF.Replay.sim;
      FF.key('KeyH');
      const hidden = !visible() && !document.getElementById('replay-bug').hidden;
      FF.key('Escape');
      const restored = visible() && FF.Replay.active && FF.Replay.sim === before;
      click('replay-cinema'); click('replay-play'); FF.Replay.update(FF.Replay.span[1] + 1);
      return { hidden, restored, finished: visible() && !FF.Replay.playing };
    }, stuntId);
    assert.ok(full.hidden && full.restored && full.finished);
    const media = await page.evaluate(() => {
      const get = id => document.getElementById(id), click = id => get(id).click();
      const original = CanvasRenderingContext2D.prototype.drawImage, copies = [];
      CanvasRenderingContext2D.prototype.drawImage = function(source, ...args) {
        if (source === get('replay-bug')) copies.push([this.canvas.width,this.canvas.height,...args]);
        return original.call(this,source,...args);
      };
      // Clip preparation composes the first frame before yielding for compression.
      try {
        FF.Replay.postcardCanvas();
        get('replay-format').value = 'portrait';
        click('replay-clip'); click('replay-clip');
        click('replay-tv');
        click('replay-clip'); click('replay-clip');
        click('replay-tv');
      } finally { CanvasRenderingContext2D.prototype.drawImage = original; }
      click('replay-full');
      const clean = get('replay-bug').hidden && get('replay-tv').hidden;
      click('replay-back'); get('motion').checked = true; get('motion').dispatchEvent(new Event('input'));
      click('replaybtn'); click('replay-reel');
      return { copies, clean, steady: get('replay-bug').hidden && get('replay-tv').hidden };
    });
    assert.ok(media.clean && media.steady);
    assert.equal(media.copies.length,1);
    const [w,h,x,y,cw,ch] = media.copies[0];
    assert.ok(w === 720 && h === 1280 && x > 0 && y > 0 && x+cw < w && y+ch < h);
    assert.deepEqual(errors,[]);
    console.log('PASS stunt reel, manual camera, TV graphics, rewind, postcard and portrait clip');
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
