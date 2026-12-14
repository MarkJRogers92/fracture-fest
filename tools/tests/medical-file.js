// Acceptance test for the 1.46 Medical File. The title's button opens it in Arcade and in Safety, a seeded save shows its
// totals, bone heatmap, most-broken list and dated achievement, an empty save shows the empty text, a played run is
// counted and its first achievement named on the report, and the save export carries the stats key.
// FF_SHOTS=<dir> saves desktop and iPhone 13 screenshots for a person to look at.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium, devices } = require('playwright');

const html = process.env.FF_TEST_HTML || path.resolve(__dirname, '../../index.html');
const shots = process.env.FF_SHOTS || '';
const server = http.createServer((req, res) => {
  if (new URL(req.url, 'http://x').pathname !== '/index.html') { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  fs.createReadStream(html).pipe(res);
});
let url;

const SETTINGS = { 'ff-settings-v1': JSON.stringify({ quality: 'performance', rider: 'classic', motion: false }) };
const SEEDED = {
  ...SETTINGS,
  'ff-stats-v1': JSON.stringify({
    v: 1, since: '2026-11-02', runs: { arcade: 9, safety: 3 }, score: 84000, bill: 1234567, fractures: 31,
    bones: { 'femur-L': 5, skull: 1 }, maxAir: 2.43, combo: 4.5, courses: { plaza: 9 }, rides: { cart: 12 }, lastRun: 'x',
    got: { 'first-admission': '2026-11-02' },
  }),
};

async function open(browser, storage, errors, options = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }, query = '') {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  if (process.env.CI) page.setDefaultTimeout(90000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.addInitScript(storage => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, storage);
  await page.goto(url + query, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(() => window.FF && FF.G.state === 'title', null, { timeout: 180000 });
  return page;
}
async function shot(page, name) { if (shots) await page.screenshot({ path: path.join(shots, name + '.png') }); }
const file = page => page.evaluate(() => {
  const d = document.querySelector('dialog.medical-file');
  if (!d) return null;
  const text = sel => d.querySelector(sel)?.textContent.trim() ?? null;
  return {
    open: d.open, empty: text('.mf-empty'), title: text('h2'), since: text('.mf-since'),
    totals: Object.fromEntries([...d.querySelectorAll('[data-mf-total]')].map(el => [el.dataset.mfTotal, el.querySelector('strong').textContent.trim()])),
    femur: d.querySelector('[data-bone="femur-L"]')?.getAttribute('stroke') ?? null,
    skull: d.querySelector('[data-bone="skull"]')?.getAttribute('stroke') ?? null,
    tibia: d.querySelector('[data-bone="tibia-L"]')?.getAttribute('stroke') ?? null,
    broken: [...d.querySelectorAll('.mf-broken li')].map(li => li.textContent.trim()),
    first: text('[data-mf-ach="first-admission"]'), firstGot: d.querySelector('[data-mf-ach="first-admission"]')?.classList.contains('got') ?? null,
    bandage: text('[data-mf-ach="bone-collector"]'), bandageGot: d.querySelector('[data-mf-ach="bone-collector"]')?.classList.contains('got') ?? null,
  };
});

async function titleButton(browser, errors) {
  for (const safety of [false, true]) {
    const page = await open(browser, SETTINGS, errors);
    if (safety) await page.evaluate(() => { document.querySelector('[data-course="plaza"]').click(); document.querySelector('[data-mode=safety]').click(); });
    assert.equal(await page.evaluate(() => FF.mode), safety ? 'safety' : 'arcade');
    assert.equal(await page.isVisible('#statsbtn'), true, `the Medical File button shows ${safety ? 'in Safety' : 'in Arcade'}`);
    await page.click('#statsbtn');
    assert.equal((await file(page))?.open, true, 'the button opens the Medical File');
    await page.context().close();
  }
  console.log('PASS the title button opens the Medical File in Arcade and in Safety');
}

async function seeded(browser, errors) {
  const page = await open(browser, SEEDED, errors);
  await page.click('#statsbtn');
  await page.waitForFunction(() => document.querySelector('dialog.medical-file').getAnimations().every(a => a.playState === 'finished'));
  const f = await file(page);
  assert.equal(f.totals.runs, '12');
  assert.equal(f.totals.fractures, '31');
  assert.equal(f.totals.bill, '$1,234,567');
  assert.equal(f.totals.air, '2.4 s');
  assert.equal(f.totals.combo, '×4.5');
  assert.match(f.title, /^Medical File · Patient #[0-9A-F]{6}$/);
  assert.equal(f.since, 'Since 2 Nov 2026');
  assert.equal(f.femur, '#c4001a', 'the most-broken bone is the darkest red');
  assert.equal(f.skull, '#ffb3a8', 'a bone broken once is the palest red');
  assert.notEqual(f.tibia, '#c4001a'); assert.notEqual(f.tibia, '#ffb3a8');
  assert.match(f.broken[0], /femur/i, 'the femur heads the most-broken list');
  assert.match(f.broken[0], /×5$/);
  assert.equal(f.broken.length, 2);
  assert.equal(f.firstGot, true); assert.match(f.first, /2 Nov 2026/, 'an earned achievement shows its date');
  assert.equal(f.bandageGot, false); assert.match(f.bandage, /Head Bandage/, 'a locked achievement names the item it unlocks');
  assert.equal(f.empty, null);
  // the game's keys stay out while the file is open: P does not open Settings, R does not start a run
  await page.keyboard.press('KeyP'); await page.keyboard.press('KeyR');
  assert.deepEqual(await page.evaluate(() => [FF.G.state, document.getElementById('pause').open, document.querySelector('dialog.medical-file').open]), ['title', false, true], 'keys stay in the Medical File');
  await shot(page, 'medical-file-desktop');
  await page.keyboard.press('Escape');
  assert.equal((await file(page)).open, false, 'Escape closes the Medical File');
  await page.click('#statsbtn');
  await page.click('dialog.medical-file .mf-close');
  assert.equal((await file(page)).open, false, 'Done closes the Medical File');
  // the save export carries the stats
  const round = await page.evaluate(() => { const r = FF.SaveFile.decode(FF.SaveFile.encode(FF.SaveFile.collect())); return r.ok && r.save.keys['ff-stats-v1']; });
  assert.equal(JSON.parse(round).runs.arcade, 9, 'a save export round trip keeps ff-stats-v1');
  await page.context().close();
  console.log('PASS seeded stats show totals, heatmap, most broken and achievements; Escape and Done close; export keeps them');
}

async function empty(browser, errors) {
  const page = await open(browser, SETTINGS, errors);
  await page.click('#statsbtn');
  const f = await file(page);
  assert.equal(f.empty, 'No admissions yet. Crash something.');
  assert.equal(f.firstGot, false);
  await page.context().close();
  console.log('PASS an empty file shows the empty text');
}

async function played(browser, errors) {
  const page = await open(browser, SETTINGS, errors, undefined, '?balanceSeed=medical-file');
  const report = await page.evaluate(() => {
    document.getElementById('startbtn').click();
    FF.key('Space'); FF.G.charge = 0.9; FF.key('Space', 'keyup');
    for (let i = 0; i < 3000 && FF.G.state !== 'settle'; i++) FF.advance(1 / 60, 60, false);
    if (FF.G.state !== 'settle') throw new Error('Missing settle');
    FF.advance(0.5, 60, false);
    FF.key('Space'); FF.advance(1 / 60, 60, false);
    return { state: FF.G.state, note: document.querySelector('#report .achievement-note')?.textContent.replace(/\s+/g, ' ').trim() ?? '' };
  });
  assert.equal(report.state, 'report');
  assert.match(report.note, /Achievement · First Admission/);
  await page.evaluate(() => FF.Stats.sync());
  const runs = await page.evaluate(() => { FF.Stats.open(); return document.querySelector('dialog.medical-file [data-mf-total="runs"] strong').textContent; });
  assert.equal(runs, '1', 'the played run is counted');
  await page.context().close();
  console.log('PASS a played run names its achievement on the report and counts in the file');
}

// the file opens on a portrait of your rider in the outfit you wear: redrawn when the outfit changes, kept when not
async function portrait(browser, errors) {
  const page = await open(browser, { ...SEEDED, 'ff-wardrobe-v1': JSON.stringify({ owned: ['navy', 'cone'], equipped: {} }) }, errors);
  const look = async () => {
    await page.click('#statsbtn');
    await page.waitForFunction(() => { const img = document.querySelector('dialog.medical-file img.mf-portrait'); return !img || (img.complete && img.naturalWidth > 0); });
    await page.waitForFunction(() => document.querySelector('dialog.medical-file').getAnimations().every(a => a.playState === 'finished'));
    const pic = await page.evaluate(() => {
      const img = document.querySelector('dialog.medical-file img.mf-portrait');
      return img && { src: img.src, w: img.naturalWidth, h: img.naturalHeight, css: img.getBoundingClientRect().width, alt: img.alt };
    });
    await page.click('dialog.medical-file .mf-close');
    return pic;
  };
  const first = await look();
  assert.ok(first, 'the file has no portrait');
  assert.deepEqual([first.w, first.h, first.css, first.alt], [160, 160, 80, 'Your rider']);
  assert.match(first.src, /^data:image\/jpeg;base64,/);
  await page.evaluate(() => FF.Wardrobe.wear('cone', 'hat'));
  const coned = await look();
  assert.notEqual(coned.src, first.src, 'wearing the cone does not change the portrait');
  const again = await look();
  assert.equal(again.src, coned.src, 'the portrait is drawn again with nothing changed');
  await page.click('#statsbtn');
  await page.waitForFunction(() => document.querySelector('dialog.medical-file').getAnimations().every(a => a.playState === 'finished'));
  await shot(page, 'medical-file-portrait');
  await page.context().close();
  console.log('PASS the file shows your rider in their outfit, cached until it changes');
}

async function phone(browser, errors) {
  const page = await open(browser, SEEDED, errors, { ...devices['iPhone 13'] });
  await page.click('#statsbtn');
  // measure once the dialog's pop-in (a scale animation) has finished
  await page.waitForFunction(() => document.querySelector('dialog.medical-file').getAnimations().every(a => a.playState === 'finished'));
  const fit = await page.evaluate(() => {
    const d = document.querySelector('dialog.medical-file'), r = d.getBoundingClientRect();
    const h2 = d.querySelector('h2'), lh = parseFloat(getComputedStyle(h2).lineHeight);
    return { left: r.left, right: r.right, width: innerWidth, scroll: d.scrollWidth <= d.clientWidth + 1, close: d.querySelector('.mf-close').getBoundingClientRect().height, lines: Math.round(h2.getBoundingClientRect().height / lh), portrait: !!d.querySelector('img.mf-portrait') };
  });
  assert.ok(fit.left >= 0 && fit.right <= fit.width, 'the file fits the phone width');
  assert.ok(fit.scroll, 'no sideways scrolling');
  assert.ok(fit.close >= 40, 'Done is a comfortable tap');
  assert.equal(fit.portrait, true, 'the phone file shows the portrait');
  assert.equal(fit.lines, 1, `the title wraps onto ${fit.lines} lines on the phone`);
  await shot(page, 'medical-file-phone');
  await page.evaluate(() => { const d = document.querySelector('dialog.medical-file'); d.scrollTop = d.scrollHeight; });
  await shot(page, 'medical-file-phone-end');
  await page.context().close();
  console.log('PASS the file fits an iPhone 13');
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${server.address().port}/index.html`;
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  try {
    await titleButton(browser, errors);
    await seeded(browser, errors);
    await empty(browser, errors);
    await played(browser, errors);
    await portrait(browser, errors);
    await phone(browser, errors);
    assert.deepEqual(errors, [], 'no page errors');
    console.log('PASS medical file');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
