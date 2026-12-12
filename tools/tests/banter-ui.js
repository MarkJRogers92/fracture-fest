// Exercise the real settings, report, retry and subtitle flow. Stub only device
// speech, since the test browser may have no speakers or installed voices.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH, args: [
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required',
  ] });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      localStorage.setItem('ff-settings-v1', JSON.stringify({ volume: 40, quality: 'performance', motion: true, rider: 'classic', captions: true }));
      window.said = [];
      Object.defineProperty(window, 'speechSynthesis', { value: {
        getVoices: () => [{ localService: false, lang: 'en-US' }, { localService: true, lang: 'en-GB' }],
        speak: line => said.push([line.text, line.voice.lang, line.volume]),
        cancel: () => said.push('stop'),
      } });
      window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../../index.html')).href + '?nointro&balanceSeed=banter');
    await page.waitForFunction(() => window.FF, null, { timeout: 120000 });
    await page.evaluate(() => { FF.manualFrames = true; FF.AU.init(); FF.SFX.load(); });
    await page.waitForFunction(() => FF.SFX.loaded() >= 50, null, { timeout: 60000 });
    assert.equal(await page.locator('#banter').inputValue(), 'normal');
    const quotes = new Set();
    for (const choice of ['off', 'reports', 'normal', 'extra']) {
      const result = await page.evaluate(choice => {
        const el = id => document.getElementById(id);
        el('settingsbtn').click();
        if (!el('banter').getClientRects().length) throw Error('Banter is missing from Settings');
        el('banter').value = choice;
        el('banter').dispatchEvent(new Event('input', { bubbles: true }));
        el('settings-back').click();
        const stored = JSON.parse(localStorage.getItem('ff-settings-v1')).banter;
        el('startbtn').click();
        const heardPA = !!FF.SFX.announce(), subtitle = el('voice-caption').textContent;
        FF.key('Space'); FF.G.charge = 0.5; FF.key('Space', 'keyup');
        for (let i = 0; i < 3000 && FF.G.state !== 'settle'; i++) FF.advance(1 / 60, 60, false);
        FF.advance(0.5, 60, false);
        FF.key('Space'); FF.advance(1 / 60, 60, false); FF.key('Space', 'keyup');
        FF.advance(3, 30, false);
        const note = document.querySelector('#report .banter-note q');
        return { stored, heardPA, subtitle, after: el('voice-caption').textContent, state: FF.G.state,
          quote: note?.textContent, visible: note && note.getBoundingClientRect().bottom < innerHeight };
      }, choice);
      console.log(choice, result);
      assert.equal(result.stored, choice);
      assert.equal(result.state, 'report');
      assert.equal(result.after, '');
      const audible = choice === 'extra' || choice === 'normal';
      assert.equal(result.heardPA, audible);
      assert.equal(result.subtitle.startsWith('PA: '), audible);
      assert.equal(!!result.quote, choice !== 'off');
      if (result.quote) { assert.ok(result.visible); assert.ok(!quotes.has(result.quote)); quotes.add(result.quote); }
      await page.waitForTimeout(1550);
      assert.deepEqual(await page.evaluate(() => said), choice === 'extra' ? [[result.quote, 'en-GB', 0.4]] : []);
      await page.evaluate(() => document.getElementById('coursesbtn').click());
    }
    assert.equal(await page.evaluate(() => said.at(-1)), 'stop');
    assert.deepEqual(errors, []);
    console.log('PASS banter-ui');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
