// 1.54: the mall fountain's streams and pool ripples run on Mall.clock. The physics clock (G.simT) stands still on the
// title and in Course Scout, so the water must keep its own time there: it flows on the title, in Scout and during a
// run, and holds still with reduced motion. (The splash drops and escalator treads stay on sim time for replays.)
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

const html = process.env.FF_TEST_HTML || path.resolve(__dirname, '../../index.html');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  try {
    const open = async motion => {
      const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(motion => {
        localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion }));
        localStorage.setItem('ff-tutorial-v1', 'done');
      }, motion);
      await page.goto(pathToFileURL(html).href + '?nointro&balanceSeed=water', { timeout: 180000 });
      await page.waitForFunction(() => window.FF && FF.G.state === 'title', null, { timeout: 180000 });
      await page.evaluate(() => { FF.manualFrames = true; document.querySelector('[data-course="mall"]').click(); FF.advance(0.1, 60, false); });
      return page;
    };
    // how far the water's clock moves over one second of frames
    const flow = page => page.evaluate(() => { const a = FF.Mall.clock.value; FF.advance(1, 30, false); return FF.Mall.clock.value - a; });

    const page = await open(false);
    assert.equal(await page.evaluate(() => FF.course.id), 'mall');
    const title = await flow(page);
    assert.ok(title > 0.9 && title < 1.1, `the fountain flows on the title (${title})`);
    await page.click('#practice-open');
    await page.click('#scout-open');
    const scout = await flow(page);
    assert.ok(scout > 0.9 && scout < 1.1, `and in Course Scout (${scout})`);
    await page.click('#scout-close');
    await page.click('#startbtn');
    await page.evaluate(() => FF.advance(0.2, 60, false));
    assert.equal(await page.evaluate(() => FF.G.state), 'aim');
    const aim = await flow(page);
    assert.ok(aim > 0.9 && aim < 1.1, `and while aiming (${aim})`);
    await page.close();

    const still = await open(true);
    assert.equal(await flow(still), 0, 'reduced motion holds the water still on the title');
    await still.click('#practice-open');
    await still.click('#scout-open');
    assert.equal(await flow(still), 0, 'and in Course Scout');
    await still.close();

    assert.deepEqual(errors, []);
    console.log('mall-water-motion: PASS', { title, scout, aim });
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
