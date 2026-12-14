// Acceptance test for the 1.47 achievement pop-up. Arcade puts earned achievements on the report; one an older
// save already proves pops up on the title with a Wear it button that puts the item on and opens the Wardrobe; two
// at once queue; above an open dialog the card is information only; reduced motion drops the slide. The Medical
// File's rows are no longer focus stops, an earned free item gets its own Wear it button, and a controller scrolls
// the file when nothing lies further in the pressed direction.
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
const IRON = { ...SETTINGS, 'ff-iron-v1': JSON.stringify({ best: 11 }) };
const DESKTOP = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 };

async function open(browser, storage, errors, options = DESKTOP, query = '') {
  const context = await browser.newContext(options);
  const page = await context.newPage();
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
// the colour of a 1×1 PNG screenshot: inflate its image data, skip the row's filter byte
function pixel(png) {
  const zlib = require('node:zlib');
  let at = 8; const data = [];
  while (at < png.length) {
    const length = png.readUInt32BE(at), type = png.toString('ascii', at + 4, at + 8);
    if (type === 'IDAT') data.push(png.subarray(at + 8, at + 8 + length));
    at += 12 + length;
  }
  const raw = zlib.inflateSync(Buffer.concat(data));
  return [raw[1], raw[2], raw[3]];
}
async function shot(page, name) { if (shots) await page.screenshot({ path: path.join(shots, name + '.png') }); }
const card = page => page.evaluate(() => {
  const el = document.querySelector('.ach-toast');
  if (!el || !el.matches(':popover-open')) return null;
  const wear = el.querySelector('.toast-wear');
  return { text: el.textContent.replace(/\s+/g, ' ').trim(), wear: wear && !wear.hidden && !wear.disabled ? wear.textContent.trim() : null };
});
const waitCard = (page, pattern) => page.waitForFunction(source => {
  const el = document.querySelector('.ach-toast');
  return el && el.matches(':popover-open') && new RegExp(source).test(el.textContent);
}, pattern.source, { timeout: 60000 });

async function playedRun(browser, errors) {
  const page = await open(browser, SETTINGS, errors, DESKTOP, '?balanceSeed=achievement-toast');
  await page.evaluate(() => {
    document.getElementById('startbtn').click();
    FF.key('Space'); FF.G.charge = 0.9; FF.key('Space', 'keyup');
    for (let i = 0; i < 3000 && FF.G.state !== 'settle'; i++) FF.advance(1 / 60, 60, false);
    if (FF.G.state !== 'settle') throw new Error('Missing settle');
    FF.advance(0.5, 60, false);
    FF.key('Space'); FF.advance(1 / 60, 60, false);
  });
  assert.equal(await page.evaluate(() => FF.G.state), 'report');
  const note = page.locator('#report .achievement-note').filter({hasText:'First Admission'});
  assert.match(await note.innerText(), /Achievement/i);
  assert.equal(await note.locator('[data-wear]').count(),0);
  await page.waitForTimeout(400);
  await shot(page, 'toast-report-desktop');
  await page.context().close();
  console.log('PASS Arcade reports First Admission inline');
}

// the report line's Wear it works on an Arcade report, with no Safety report shown first in the session
async function reportWear(browser, errors) {
  const seeded = { ...SETTINGS, 'ff-stats-v1': JSON.stringify({ v: 1, since: '2026-11-02', runs: { arcade: 3, safety: 0 }, score: 100, bill: 100, fractures: 3, bones: {}, maxAir: 1, combo: 1, courses: { plaza: 3 }, rides: { cart: 3 }, lastRun: 'x', got: { 'first-admission': '2026-11-02', 'bone-collector': '2026-11-03' } }) };
  const page = await open(browser, seeded, errors, DESKTOP, '?balanceSeed=achievement-toast');
  await page.evaluate(() => {
    document.getElementById('startbtn').click();
    FF.key('Space'); FF.G.charge = 0.9; FF.key('Space', 'keyup');
    for (let i = 0; i < 3000 && FF.G.state !== 'settle'; i++) FF.advance(1 / 60, 60, false);
    if (FF.G.state !== 'settle') throw new Error('Missing settle');
    FF.advance(0.5, 60, false);
    FF.key('Space'); FF.advance(1 / 60, 60, false);
  });
  assert.equal(await page.evaluate(() => FF.G.state), 'report');
  // the line a run that earns Bone Collector writes (achievementsHTML), placed on this Arcade report
  const after = await page.evaluate(() => {
    const host = document.querySelector('#report .achievement-note')?.parentElement ?? document.querySelector('#report > *') ?? document.getElementById('report');
    host.insertAdjacentHTML('beforeend', '<p class="trial-tip achievement-note"><strong>Achievement</strong> · Bone Collector · unlocks Head Bandage in the Wardrobe <button type="button" class="quiet report-wear" data-wear="bandage">Wear it</button></p>');
    document.querySelector('#report [data-wear="bandage"]').click();
    const slot = FF.Wardrobe.ITEMS.bandage.slot;
    return {
      worn: FF.Wardrobe.saved()[slot],
      shop: document.querySelector('dialog.gear-shop')?.open ?? false,
      tab: document.querySelector('[data-gear-tab][aria-selected="true"]')?.dataset.gearTab ?? null,
    };
  });
  assert.equal(after.worn, 'bandage', 'the report line\'s Wear it puts the bandage on');
  assert.equal(after.shop, true, 'and opens the Gear Shop');
  assert.equal(after.tab, 'wardrobe', 'on the Wardrobe tab');
  await page.context().close();
  console.log('PASS the report line\'s Wear it works on an Arcade report');
}

async function titleWear(browser, errors) {
  const page = await open(browser, IRON, errors);
  await waitCard(page, /Iron Patient/);
  await page.hover('.ach-toast');   // a person reaching for the button holds the card
  const c = await card(page);
  assert.match(c.text, /Ortho Halo/, 'the card names the item');
  assert.equal(c.wear, 'Wear it');
  await page.waitForTimeout(400);
  await shot(page, 'toast-title-desktop');
  await page.click('.ach-toast .toast-wear');
  const after = await page.evaluate(() => ({
    hat: FF.Wardrobe.saved().hat,
    shop: document.querySelector('dialog.gear-shop')?.open ?? false,
    tab: document.querySelector('[data-gear-tab][aria-selected="true"]')?.dataset.gearTab ?? null,
  }));
  assert.equal(after.hat, 'halo', 'Wear it puts the halo on');
  assert.equal(after.shop, true, 'Wear it opens the Gear Shop');
  assert.equal(after.tab, 'wardrobe', 'on the Wardrobe tab');
  await page.context().close();

  // already worn: no error, the shop still opens
  const worn = await open(browser, { ...IRON, 'ff-stats-v1': JSON.stringify({ v: 1, got: {} }), 'ff-wardrobe-v1': JSON.stringify({ owned: ['navy'], equipped: { hat: 'halo', back: null, film: 'navy' } }) }, errors);
  await waitCard(worn, /Iron Patient/);
  await worn.hover('.ach-toast');
  await worn.click('.ach-toast .toast-wear');
  assert.equal(await worn.evaluate(() => FF.Wardrobe.saved().hat), 'halo');
  assert.equal(await worn.evaluate(() => document.querySelector('dialog.gear-shop')?.open ?? false), true);
  await mixedInput(worn);
  await worn.context().close();
  console.log('PASS a title grant pops up with Wear it, which wears the item and opens the Wardrobe');
}

async function mixedInput(page) {
  // Hold the same card through two full lifetimes, changing one input at a time.
  await page.mouse.move(0, 0);
  await page.evaluate(() => {
    FF.manualFrames = true;
    document.querySelector('dialog.gear-shop').close();
  });
  await page.waitForFunction(() => !document.querySelector('.ach-toast').matches(':popover-open'));
  await page.evaluate(() => FF.Toast.achievements([{ name: 'Iron Patient', unlocks: 'halo' }, { name: 'Next award' }]));
  await waitCard(page, /Iron Patient/);
  await page.hover('.ach-toast');
  await page.focus('.toast-wear');
  await page.mouse.move(0, 0);
  await page.waitForTimeout(5100);
  assert.equal(await page.evaluate(() => document.activeElement.matches('.toast-wear')), true, 'moving off a focused reward keeps it available');
  await page.hover('.ach-toast');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.matches('.toast-wear')), false);
  await page.waitForTimeout(5100);
  assert.equal((await card(page))?.wear, 'Wear it', 'tabbing away while hovered keeps the same reward available');
  await page.mouse.move(0, 0);
  // Clear at the start of the exit, as when starting a run while another award is waiting.
  await page.waitForFunction(() => {
    const toast = document.querySelector('.ach-toast');
    if (!toast.getAnimations().some(a => a.effect.getKeyframes().at(-1).opacity === '0')) return false;
    FF.Toast.clear();
    return true;
  });
  await page.waitForTimeout(650);
  assert.equal(await card(page), null, 'a cleared queue cannot surface over a new run');
  console.log('PASS focus and hover hold independently, and clearing during exit cancels the next card');
}

async function queued(browser, errors) {
  const page = await open(browser, { ...IRON, 'ff-rank-v1': JSON.stringify({ xp: 6000 }) }, errors);
  await page.waitForFunction(() => document.querySelector('.ach-toast')?.matches(':popover-open'), null, { timeout: 60000 });
  const first = await card(page);
  const waiting = await page.evaluate(() => FF.Toast.queue());
  assert.equal(waiting, 1, 'the second card waits its turn');
  const firstName = /Iron Patient/.test(first.text) ? /Iron Patient/ : /Chief of Crash/;
  const secondName = firstName.source === 'Iron Patient' ? /Chief of Crash/ : /Iron Patient/;
  await waitCard(page, secondName);
  assert.equal(await page.evaluate(() => FF.Toast.queue()), 0);
  assert.doesNotMatch((await card(page)).text, firstName);
  await page.context().close();
  console.log('PASS two grants at once queue and both show');
}

async function overDialog(browser, errors) {
  const page = await open(browser, SETTINGS, errors);
  // nothing to grant on the title; an Iron Patient best arrives, then the Medical File's sync grants it
  await page.waitForTimeout(1500);
  assert.equal(await card(page), null, 'an empty save pops up nothing');
  await page.evaluate(() => { localStorage.setItem('ff-iron-v1', JSON.stringify({ best: 11 })); FF.Stats.open(); });
  await waitCard(page, /Iron Patient/);
  // hold the card while it is measured (the open dialog makes it inert to the pointer, so no hover)
  await page.evaluate(() => { document.querySelector('.ach-toast').dataset.held = '1'; });
  await page.waitForFunction(() => document.querySelector('.ach-toast').getAnimations().every(a => a.playState === 'finished'));
  const box = await page.evaluate(() => {
    const t = document.querySelector('.ach-toast').getBoundingClientRect(), d = document.querySelector('dialog.medical-file').getBoundingClientRect();
    return { t: [t.left, t.right, t.top], d: [d.left, d.right, d.bottom], x: t.left + 1.5, y: t.top + t.height / 2, inside: t.left > d.left && t.right < d.right && t.top < d.bottom, file: document.querySelector('dialog.medical-file').open };
  });
  assert.equal(box.file, true);
  assert.equal(box.inside, true, `the card overlaps the open Medical File ${JSON.stringify(box)}`);
  // the card's mint left edge (#97e7bd) is what shows there, not the file underneath
  const [r, g, b] = pixel(await page.screenshot({ clip: { x: Math.floor(box.x), y: Math.floor(box.y), width: 1, height: 1 } }));
  assert.ok(g > 180 && r > 110 && r < 190 && b > 150, `the card sits above the open Medical File (saw rgb ${r},${g},${b})`);
  assert.equal((await card(page)).wear, null, 'over a dialog the card is information only');
  await page.context().close();
  console.log('PASS the card shows above an open dialog, information only');
}

async function reducedMotion(browser, errors) {
  const page = await open(browser, { ...IRON, 'ff-settings-v1': JSON.stringify({ quality: 'performance', rider: 'classic', motion: true }) }, errors);
  await waitCard(page, /Iron Patient/);
  const moves = await page.evaluate(() => document.querySelector('.ach-toast').getAnimations().some(a => {
    const frames = a.effect?.getKeyframes?.() ?? [];
    return frames.some(f => f.transform && f.transform !== 'none');
  }));
  assert.equal(moves, false, 'reduced motion: the card fades, it does not slide');
  await page.context().close();
  console.log('PASS reduced motion drops the slide');
}

async function fileRows(browser, errors) {
  const seeded = { ...SETTINGS, 'ff-stats-v1': JSON.stringify({ v: 1, since: '2026-11-02', runs: { arcade: 3, safety: 0 }, score: 100, bill: 100, fractures: 3, bones: {}, maxAir: 1, combo: 1, courses: { plaza: 3 }, rides: { cart: 3 }, lastRun: 'x', got: { 'first-admission': '2026-11-02', 'bone-collector': '2026-11-03' } }) };
  const page = await open(browser, seeded, errors);
  await page.evaluate(() => FF.Stats.open());
  const rows = await page.evaluate(() => {
    const d = document.querySelector('dialog.medical-file');
    return {
      focusRows: d.querySelectorAll('[data-mf-ach][data-ui], [data-mf-ach][tabindex]').length,
      wear: d.querySelector('[data-mf-ach="bone-collector"] .mf-wear')?.textContent.trim() ?? null,
      lockedWear: d.querySelector('[data-mf-ach="iron-patient"] .mf-wear') !== null,
      plainWear: d.querySelector('[data-mf-ach="first-admission"] .mf-wear') !== null,
    };
  });
  assert.equal(rows.focusRows, 0, 'achievement rows are no longer focus stops');
  assert.equal(rows.wear, 'Wear it', 'an earned free item gets its own Wear it button');
  assert.equal(rows.lockedWear, false, 'a locked item has no button');
  assert.equal(rows.plainWear, false, 'an achievement without an item has no button');
  await shot(page, 'file-wear-desktop');

  // a controller reaches the whole list: from Done at the bottom, Up scrolls the file
  const scroll = await page.evaluate(() => {
    const d = document.querySelector('dialog.medical-file');
    d.scrollTop = d.scrollHeight; const done = d.querySelector('.mf-close'); done.focus();
    const bottom = d.scrollTop;
    for (let i = 0; i < 6; i++) FF.UI.move(0, -1);
    return { bottom, after: d.scrollTop };
  });
  assert.ok(scroll.after < scroll.bottom - 100, `Up scrolls the file (from ${scroll.bottom} to ${scroll.after})`);

  await page.click('[data-mf-ach="bone-collector"] .mf-wear');
  const after = await page.evaluate(() => ({
    hat: FF.Wardrobe.saved().hat, file: document.querySelector('dialog.medical-file').open,
    shop: document.querySelector('dialog.gear-shop')?.open ?? false, tab: document.querySelector('[data-gear-tab][aria-selected="true"]')?.dataset.gearTab ?? null,
  }));
  assert.deepEqual(after, { hat: 'bandage', file: false, shop: true, tab: 'wardrobe' }, 'Wear it wears the bandage and opens the Wardrobe');
  await page.evaluate(() => { document.querySelector('dialog.gear-shop').close(); FF.Stats.open(); });
  assert.equal(await page.evaluate(() => document.querySelector('[data-mf-ach="bone-collector"] .mf-wear').textContent.trim()), 'Wearing');
  await page.context().close();
  console.log('PASS Medical File rows: no dead focus stops, Wear it on earned items, a controller scrolls the list');
}

async function phone(browser, errors) {
  const page = await open(browser, IRON, errors, { ...devices['iPhone 13'] });
  await waitCard(page, /Iron Patient/);
  await page.hover('.ach-toast');
  const fit = await page.evaluate(() => {
    const r = document.querySelector('.ach-toast').getBoundingClientRect(), b = document.querySelector('.ach-toast .toast-wear').getBoundingClientRect();
    return { left: r.left, right: r.right, width: innerWidth, top: r.top, tap: b.height, settings: document.getElementById('settingsbtn').getBoundingClientRect().bottom };
  });
  assert.ok(fit.left >= 0 && fit.right <= fit.width, 'the card fits the phone width');
  assert.ok(fit.top >= 0, 'the card is on screen');
  assert.ok(fit.top >= fit.settings, `the card leaves the Settings button free (card top ${fit.top}, Settings bottom ${fit.settings})`);
  assert.ok(fit.tap >= 40, 'Wear it is a comfortable tap');
  await page.waitForTimeout(400);
  await shot(page, 'toast-title-phone');
  await page.context().close();
  console.log('PASS the card fits an iPhone 13');
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${server.address().port}/index.html`;
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  try {
    await playedRun(browser, errors);
    await reportWear(browser, errors);
    await titleWear(browser, errors);
    await queued(browser, errors);
    await overDialog(browser, errors);
    await reducedMotion(browser, errors);
    await fileRows(browser, errors);
    await phone(browser, errors);
    assert.deepEqual(errors, [], 'no page errors');
    console.log('achievement-toast: PASS');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
