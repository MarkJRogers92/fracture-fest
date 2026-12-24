// Play the Parkade just from its prompts. Real key presses, normal power sweep, no physics overrides.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    for (const touch of [true, false]) {
      const page = await browser.newPage({ hasTouch: touch, viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 720 } });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(() => {
        localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: true }));
        const win = { medal: 'Gold', burden: 0 };
        localStorage.setItem('ff-safety-records-v1', JSON.stringify({ plaza: win, 'loading-dock': win, skatepark: win, garage: win, carwash: win }));
      });
      await page.goto(pathToFileURL(path.resolve(__dirname, '../../index.html')).href + '?nointro&balanceSeed=wayfinding', { timeout: 120000 });
      await page.waitForFunction(() => window.FF && FF.G.state === 'title', null, { timeout: 120000 });
      const shot = async name => {
        if (process.env.FF_GOAL_SHOTS) await page.screenshot({ path: path.join(process.env.FF_GOAL_SHOTS, (touch ? 'phone-' : 'desk-') + name + '.png') });
      };
      const advance = s => page.evaluate(s => FF.advance(s, 60, true), s);
      const hint = () => page.innerText('#hint');
      await page.evaluate(() => {
        FF.manualFrames = true;
        document.querySelector('[data-mode=safety]').click();
        document.querySelector('[data-course=garage]').click();
      });
      const brief = await page.innerText('#course-goals .safety-trial');
      assert.doesNotMatch(brief, /launch|stop at|bail|mat\b/i);
      assert.match(brief, /stay seated/i);
      assert.match(brief, /cross.*green line/i);
      await advance(.15);
      await shot('brief');
      await page.evaluate(() => document.querySelector('#learnbtn').click());
      await shot('controls');
      assert.match(await page.innerText('#pause-help'), /EXIT/);
      assert.doesNotMatch(await page.innerText('#pause-help'), /bail|launch|bounce|brace on green/i);
      if (!touch) assert.match(await page.innerText('#pause-help'), /Brake\s+Hold Shift\s+Hold LT/);
      await page.evaluate(() => document.querySelector('#help-back').click());
      await page.evaluate(() => document.querySelector('#startbtn').click());
      await advance(.4);
      await shot('aim');
      const frame = await page.evaluate(() => {
        FF.camera.updateMatrixWorld();
        const project = (x,y,z) => new FF.THREE.Vector3(x,y,z).project(FF.camera).x;
        const head = FF.RB.head.translation();
        return [project(-5.7, FF.course.start.y, -11.6), project(head.x,head.y,head.z)];
      });
      console.log('EXIT and rider in frame', frame);
      assert.ok(frame.every(x => Math.abs(x) < .85), JSON.stringify(frame));
      assert.match(await hint(), /release at 8–30% to roll the cart/i);
      // Captions must clear even the wrapped guide on a small screen.
      const clearance = await page.evaluate(async () => {
        const cap = document.querySelector('#voice-caption');
        cap.textContent = 'PA · Please do not ride the escalator in a shopping cart. Thank you.';
        cap.hidden = false;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const gap = document.querySelector('#hint').getBoundingClientRect().top - cap.getBoundingClientRect().bottom;
        cap.hidden = true;
        return gap;
      });
      assert.ok(clearance >= 8, 'Caption overlaps the Safety instructions');
      assert.doesNotMatch(await hint(), /launch|bail|brake|\bland\b/i);
      assert.match(await hint(), touch ? /Push/ : /Space/);
      if (touch) assert.match(await page.innerText('#touch-action'), /Push/);
      const press = async (key, down) => {
        if (!touch) return down ? page.keyboard.down(key) : page.keyboard.up(key);
        const b = await page.locator(`[data-drive="${key}"]`).boundingBox();
        assert.ok(b, 'Missing touch control ' + key);
        if (down) { await page.mouse.move(b.x+b.width/2, b.y+b.height/2); await page.mouse.down(); }
        else await page.mouse.up();
      };
      await press('ArrowRight', true); await advance(.8); await press('ArrowRight', false);
      assert.match(await hint(), /EXIT lined up/i);
      await press('Space', true); await advance(.18);
      await shot('push');
      assert.match(await hint(), /1[89]%/);
      await press('Space', false); await advance(.1);
      assert.deepEqual(await page.evaluate(() => [FF.G.state, FF.G.riderAttached]), ['rolling', true]);
      assert.match(await hint(), touch ? /Hold Brake/i : /Hold Shift/i);
      await shot('roll');
      await press('ShiftLeft', true); await advance(.3);
      assert.match(await hint(), /braking/i);
      const crossing = await page.evaluate(() => {
        for (let i=0; i<1000 && FF.G.furthestZ < 13 && FF.G.state !== 'report'; i++) FF.advance(1/60,60,false);
        return { seated: FF.G.riderAttached, speed: FF.cart.linvel().z, z: FF.G.furthestZ };
      });
      assert.ok(crossing.seated && crossing.z >= 13 && crossing.speed > 0, JSON.stringify(crossing));
      await advance(.03);
      assert.match(await hint(), /line crossed/i);
      await shot('cross');
      await press('ShiftLeft', false);
      await page.evaluate(() => { for(let i=0;i<1800 && FF.G.state!=='report';i++) FF.advance(1/60,60,false); });
      await shot('report');
      assert.doesNotMatch(await page.innerText('#report'), /more launch power/i);
      assert.match(await page.innerText('#report .safety-trial h3'), /(silver|gold) medal/i);
      if (!touch) {
        await page.evaluate(() => {
          document.querySelector('#againbtn').click();
          FF.key('Space'); FF.advance(.18,60,false); FF.key('Space','keyup');
          for(let i=0;i<1800 && FF.G.state!=='report';i++) FF.advance(1/60,60,false);
        });
        const miss = await page.innerText('#report .safety-trial');
        assert.match(miss, /aim all the way right/i);
        assert.doesNotMatch(miss, /more launch power/i);
        await shot('miss');
        // A controller should describe A for the push and LT for slowing down.
        const padHints = await page.evaluate(async () => {
          document.querySelector('#againbtn').click();
          const pad = {mapping:'standard', axes:[0,0,0,0], buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
          navigator.getGamepads = () => [pad];
          const step = async pressed => {
            pad.buttons[0] = {pressed, value: Number(pressed)};
            await new Promise(requestAnimationFrame);
            return document.querySelector('#hint').innerText;
          };
          FF.manualFrames = false;
          try { return [await step(true), await step(false)]; }
          finally { FF.manualFrames = true; delete navigator.getGamepads; }
        });
        assert.match(padHints[0], /Hold A/);
        assert.match(padHints[1], /Hold LT/);
      }
      assert.deepEqual(errors, []);
      console.log(touch ? 'phone' : 'desktop', crossing);
      await page.close();
    }
    console.log('PASS safety-route');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
