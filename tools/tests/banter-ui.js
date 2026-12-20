// Exercise the real settings, report, retry and subtitle flow. Recorded reads play
// for real; device speech is stubbed, since the test browser may have no voices.
// Removing the recordings must never switch the rider to device speech.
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
      // Some Safari extensions expect every inserted item to be a DOM node.
      // Exercise the controls at boot and the text in a finished report.
      for (const op of ['append', 'prepend']) {
        const insert = Element.prototype[op];
        Element.prototype[op] = function (...items) {
          for (const item of items) if (!(item instanceof Node)) throw new TypeError('Expected a DOM node in ' + op);
          return insert.apply(this, items);
        };
      }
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
    assert.equal(await page.locator('#bind-grid button kbd').count(), 7);
    await page.evaluate(() => { FF.manualFrames = true; FF.AU.init(); FF.SFX.load(); });
    await page.waitForFunction(() => FF.SFX.loaded() >= 51, null, { timeout: 60000 });
    assert.equal(await page.locator('#banter').inputValue(), 'normal');
    const quotes = new Set();
    const keyOf = text => page.evaluate(async text => (await import('data:text/javascript,' + encodeURIComponent(
      'export const k=t=>{let h=0x811c9dc5;for(let i=0;i<t.length;i++)h=Math.imul(h^t.charCodeAt(i),0x01000193)>>>0;return h.toString(16).padStart(8,"0")}'))).k(text), text);
    const clips = require('node:fs').readdirSync(path.resolve(__dirname, '../../assets/voice'))
      .filter(file => file.endsWith('.mp3')).map(file => 'vo-' + path.basename(file, '.mp3')).sort();
    assert.equal(clips.length, 392, '260 original recordings, 108 cast lines and 24 launch reactions');
    assert.deepEqual(await page.locator('script[id^="vo-"]').evaluateAll(tags => tags.map(tag => tag.id).sort()), clips);
    for (const [pass, choice] of ['off', 'reports', 'normal', 'extra', 'extra'].entries()) {
      if (pass === 4) await page.evaluate(() => document.querySelectorAll('script[id^="vo-"]').forEach(el => el.remove()));
      const before = await page.evaluate(() => FF.Banter.voiced.length);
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
      const voiced = await page.evaluate(n => FF.Banter.voiced.slice(n), before);
      assert.deepEqual(voiced, pass === 2 || pass === 3 ? [await keyOf(result.quote)] : []);
      assert.deepEqual(await page.evaluate(() => said), []);
      await page.evaluate(() => { said.length = 0; });
      await page.evaluate(() => document.getElementById('coursesbtn').click());
    }
    assert.deepEqual(await page.evaluate(() => said), []);
    assert.deepEqual(errors, []);
    console.log('PASS banter-ui');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
