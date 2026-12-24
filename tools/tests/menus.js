// Acceptance test for the 1.49 menus. Sections (pick with argv, default all):
//   title   the icon set; a lighter title screen that keeps every name for screen readers, fits a 720p desktop
//           without scrolling and an iPhone 13 down to "Crash now"; the challenges chip by keyboard and controller
//   shop    the Wardrobe shows one row's joke line at a time, Safety Gear keeps what each item protects; prices show the coin, names keep "credits"
//   report  one merged note, the achievement inside the rank card, challenges as chips with progress, fewer words
//   (FF_RECORD=1 prints the visible word counts, for WORDS_148 and REPORT_WORDS_148, from a 1.48 build)
const assert = require('node:assert/strict');
const legacyMode = require('./legacy-modes.cjs');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium, devices } = require('playwright');

const html = process.env.FF_TEST_HTML || path.resolve(__dirname, '../../index.html');
const server = http.createServer((req, res) => {
  if (new URL(req.url, 'http://x').pathname !== '/index.html') { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  fs.createReadStream(html).pipe(res);
});
let url;

// visible words on the title screen of 1.48 with this seed (measured once with FF_RECORD=1 on the 1.48 build)
const WORDS_148 = Number(process.env.FF_WORDS_148 || 203);
// visible words between the report's totals and its diagnoses (notes, rank, challenges, contract) after the seeded run
const REPORT_WORDS_148 = Number(process.env.FF_REPORT_WORDS_148 || 74);
const ICONS = ['coin', 'lock', 'star', 'check', 'cross', 'trophy', 'info', 'calendar', 'flame',
  'ride-cart', 'ride-wheelchair', 'ride-wagon', 'ride-chair', 'ride-gurney', 'ride-scooter',
  'course-plaza', 'course-loading-dock', 'course-skatepark', 'course-garage', 'course-carwash', 'course-mall', 'course-airport', 'course-bowling', 'course-barn', 'course-trampoline', 'course-furniture', 'course-ramp'];
// a played save: two stars (so the wagon is locked at 4), a Daily Shift best, credits to show
const SEED = {
  'ff-settings-v1': JSON.stringify({ quality: 'performance', rider: 'classic', motion: true }),
  'ff-rank-v1': JSON.stringify({ xp: 1200, trail: 'classic' }),
  'ff-course-records-v1': JSON.stringify({ plaza: { best: 18000, cleared: ['huck', 'rail'] } }),
  'ff-tutorial-v1': 'done',
};

async function open(browser, errors, options = { viewport: { width: 1280, height: 720 } }, pad = false) {
  const context = await browser.newContext({ deviceScaleFactor: 1, ...options });
  const page = await context.newPage();
  if (process.env.CI) page.setDefaultTimeout(90000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.addInitScript(([seed, pad]) => {
    if (pad) {
      window.__pad = { mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), connected: true, index: 0, id: 'test pad' };
      navigator.getGamepads = () => [window.__pad];
    }
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    for (const [key, value] of Object.entries(seed)) localStorage.setItem(key, value);
  }, [SEED, pad]);
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(() => window.FF && FF.G.state === 'title' && !document.getElementById('title').inert, null, { timeout: 180000 });
  await page.waitForTimeout(400);
  return page;
}
// visible words only: text kept for screen readers (.vh) is set aside while counting
const words = page => page.evaluate(() => {
  const style = document.head.appendChild(Object.assign(document.createElement('style'), { textContent: '.vh{display:none!important}' }));
  const n = document.getElementById('title').innerText.split(/\s+/).filter(Boolean).length;
  style.remove(); return n;
});

async function title(browser, errors) {
  const page = await open(browser, errors);
  if (process.env.FF_RECORD) { console.log(`  WORDS_148 = ${await words(page)}`); await page.context().close(); return; }
  assert.ok(WORDS_148, 'set FF_WORDS_148 (FF_RECORD=1 on the 1.48 build)');

  // the icon set: every symbol exists and draws something
  const icons = await page.evaluate(names => names.map(name => {
    const symbol = document.getElementById('i-' + name);
    if (!symbol) return { name, missing: true };
    const holder = document.createElement('div'); holder.innerHTML = FF.icon(name); document.body.append(holder);
    const box = holder.querySelector('svg').getBoundingClientRect(), use = holder.querySelector('use').getBBox();
    holder.remove();
    return { name, w: box.width, h: box.height, drawn: use.width * use.height };
  }), ICONS);
  for (const i of icons) {
    assert.ok(!i.missing, `icon ${i.name} missing`);
    assert.ok(i.w > 0 && i.h > 0 && i.drawn > 0, `icon ${i.name} renders (${JSON.stringify(i)})`);
  }
  const labelled = await page.evaluate(() => FF.icon('coin', { label: '240 credits' }));
  assert.match(labelled, /aria-hidden="true"/); assert.match(labelled, /240 credits/);

  // fewer words, no names lost
  const count = await words(page);
  assert.ok(count <= WORDS_148 * 0.6, `title words ${count} vs 1.48's ${WORDS_148} (need <= ${Math.floor(WORDS_148 * 0.6)})`);
  const names = await page.evaluate(() => [...document.querySelectorAll('#course-picker .course')].map(b => ({ id: b.dataset.course, name: b.textContent, label: b.getAttribute('aria-label') || '', hidden: b.hidden })));
  const FULL = { plaza: 'Civic Center Steps', 'loading-dock': 'Freight Yard', skatepark: 'Drainpipe Skatepark', garage: 'Skyline Parkade', carwash: 'Suds City Car Wash', mall: 'Final Sale Mall', airport: 'Airport Baggage Claim', bowling: 'Gutterball Lanes', barn: 'Bulk Barn Superstore', trampoline: 'Orbit Trampoline Park', furniture: 'Flat Pack Furniture', splash: 'Undertow Waterpark', midway: 'Tilt County Fair', putt: 'Last Putt Mini Golf', royal: 'Lucky Break Casino', cinema: 'Roxy Cinema', picnic: 'Briar Lane BBQ', ramp: 'Mercy General Ramp', superstore:'Black Friday Superstore', court:'County Courthouse', cruise:'Cruise Ship', wedding:'Wedding Reception', studio:'Movie Studio', site:'Construction Site', village:'Retirement Community', funeral:'Funeral Home', scrapyard:'Copperhead Scrapyard', lodge:'Avalanche Ski Lodge', museum:'Kepler Science Museum' };
  assert.deepEqual(names.map(n=>n.id).sort(),Object.keys(FULL).sort());
  assert.equal(names.filter(n=>!n.hidden).length,28);
  for (const n of names) assert.ok((n.label || n.name).includes(FULL[n.id]), `${n.id} keeps its full name (${n.label || n.name})`);
  assert.equal((await page.textContent('#course-detail')).trim(), '24 steps · Rails · Planters', 'the plaza detail line');
  await page.click('#venue-change'); await page.click('[data-course="garage"]');
  assert.equal((await page.textContent('#course-detail')).trim(), 'Ramps · Pillars · Car alarms', 'the detail follows the selected course');
  await page.click('#venue-change'); await page.click('[data-course="plaza"]');

  // a locked ride: lock icon, star cost, full words for screen readers
  const wagon = await page.evaluate(() => { const b = document.querySelector('[data-ride="wagon"]'); return { label: b.getAttribute('aria-label'), lock: !!b.querySelector('use[href="#i-lock"]'), ride: !!b.querySelector('use[href="#i-ride-wagon"]'), text: b.innerText }; });
  assert.match(wagon.label, /wagon.*unlocks at ★ 4/i, 'locked ride name');
  assert.ok(wagon.lock, 'locked ride shows the lock icon');
  assert.match(wagon.text, /4/, 'and its star cost');
  assert.match(wagon.text, /Wagon/, `a locked ride shows its name (${wagon.text})`);
  const cart = await page.evaluate(() => { const b = document.querySelector('[data-ride="cart"]'); return { ride: !!b.querySelector('use[href="#i-ride-cart"]'), name: b.getAttribute('aria-label') || b.textContent }; });
  assert.ok(cart.ride, 'open ride shows its icon'); assert.match(cart.name, /cart/i);

  // the bottom buttons keep their full names for screen readers
  const actions = await page.evaluate(() => ({ gear: document.getElementById('gearbtn').getAttribute('aria-label') || document.getElementById('gearbtn').textContent, learn: document.getElementById('learnbtn').getAttribute('aria-label') || document.getElementById('learnbtn').textContent, coin: !!document.querySelector('#gearbtn use[href="#i-coin"]') }));
  assert.match(actions.gear, /Shop/); assert.match(actions.gear, /credits/); assert.ok(actions.coin, 'coin icon on the Gear Shop');
  assert.match(actions.learn, /Learn the controls/);

  // the Daily Shift row: Start in the row, the rest behind More
  await page.click('.chip[data-chip="challenges"]');
  assert.ok(await page.isVisible('#daily-home #dailybtn'));
  const daily = await page.evaluate(() => { const row = document.querySelector('.daily-row'), more = document.querySelector('.daily-more'), toggle = document.querySelector('.daily-shift [aria-controls="daily-more"]');
    return { row: !!row, start: !!row?.querySelector('#dailybtn'), moreHidden: more?.hidden, toggle: toggle?.getAttribute('aria-expanded') }; });
  assert.deepEqual(daily, { row: true, start: true, moreHidden: true, toggle: 'false' });
  // Keep the row compact. Opening Details must reveal the actual rules and today's set.
  const dailyPlan = await page.evaluate(() => {
    const p = FF.Daily.plan();
    return { set: FF.Dressing.describe(p.date,p.course), rules: p.mutators.map(id=>FF.Mutators.LIST[id].detail) };
  });
  await page.click('.daily-shift [aria-controls="daily-more"]');
  const details = await page.innerText('#daily-more');
  for (const rule of dailyPlan.rules) assert.ok(details.includes(rule), 'missing Daily Shift rule: ' + rule);
  if (dailyPlan.set) assert.ok(details.includes(dailyPlan.set), 'missing Daily Shift set: ' + dailyPlan.set);
  assert.equal(await page.isVisible('[data-fr=add]'), true, 'the friend-code action opens on tap');
  // Escape inside the Daily details closes them only: not Settings, not an open Challenges list
  await page.focus('[data-fr=add]'); await page.keyboard.press('Escape');
  const esc = await page.evaluate(() => ({ more: document.getElementById('daily-more').hidden, pause: document.getElementById('pause').open,
    challenges: document.querySelector('.chip[data-chip="challenges"]').getAttribute('aria-expanded'), focus: document.activeElement?.classList.contains('daily-toggle') }));
  assert.deepEqual(esc, { more: true, pause: false, challenges: 'true', focus: true }, 'Escape in the Daily details');
  assert.equal(await page.isVisible('#mode-brief'),false);
  assert.equal(await page.isVisible('#mode-drawer'), false);
  await page.click('.chip[data-chip="challenges"]');

  // fits: no scrolling at 720p
  const fit = await page.evaluate(() => { const c = document.querySelector('#title .menu-content'); return { s: c.scrollHeight, c: c.clientHeight }; });
  assert.ok(fit.s <= fit.c, `720p menu column scrolls (${fit.s} > ${fit.c})`);

  // challenges chip: Enter opens, Escape closes and returns focus
  const chip = '.chip[data-chip="challenges"]';
  assert.match(await page.textContent(chip), /Challenges\s*2\/3/);
  assert.equal(await page.getAttribute(chip, 'aria-expanded'), 'false');
  assert.equal(await page.isVisible('#course-goals-list'), false);
  await page.focus(chip); await page.keyboard.press('Enter');
  assert.equal(await page.getAttribute(chip, 'aria-expanded'), 'true');
  assert.equal(await page.isVisible('#course-goals-list'), true, 'Enter opens the list');
  assert.equal(await page.isVisible('#stunt-contract-picker'), true, 'the contract picker is inside');
  await page.focus('#stunt-contract-picker'); await page.keyboard.press('Escape');
  assert.equal(await page.isVisible('#course-goals-list'), false, 'Escape closes the list');
  assert.equal(await page.evaluate(() => document.activeElement?.dataset.chip), 'challenges', 'focus returns to the chip');
  assert.equal(await page.evaluate(() => document.getElementById('pause').open), false, 'Escape did not open Settings');
  assert.equal(await page.locator('#overdrivebtn').count(), 1);
  assert.equal(await page.locator('#boot-tip, .splash-bar').count(), 0, 'the splash is fully dismissed');
  await legacyMode(page, 'lanes');
  assert.deepEqual(await page.evaluate(() => [FF.course.id, document.activeElement.dataset.bowlers]), ['bowling', '2']);
  await page.click('#venue-change'); await page.click('[data-course="barn"]');
  assert.equal(await page.textContent('#tv-venue-name'), 'Bulk Barn Superstore');
  assert.equal(await page.isVisible('#lane-party'), false);
  await page.context().close();

  // controller: A on the chip opens it
  const padPage = await open(browser, errors, { viewport: { width: 1280, height: 720 } }, true);
  await padPage.evaluate(() => document.querySelector('.chip[data-chip="challenges"]').focus());
  const tap = async i => { await padPage.evaluate(i => { __pad.buttons[i].pressed = true; __pad.buttons[i].value = 1; }, i); await padPage.waitForTimeout(150); await padPage.evaluate(i => { __pad.buttons[i].pressed = false; __pad.buttons[i].value = 0; }, i); await padPage.waitForTimeout(150); };
  // the shoulder buttons change the stunt contract only while the challenges are open
  const contract = () => padPage.evaluate(() => FF.Contracts.selected(FF.course.id) || '');
  await padPage.evaluate(() => document.querySelector('.chip[data-chip="challenges"]').blur());
  const before = await contract(); await tap(5);
  assert.equal(await contract(), before, 'a shoulder press with the challenges closed leaves the contract alone');
  await padPage.evaluate(() => document.querySelector('.chip[data-chip="challenges"]').focus());
  await tap(0);
  assert.equal(await padPage.getAttribute(chip, 'aria-expanded'), 'true', 'A opens the challenges');
  await tap(5);
  assert.notEqual(await contract(), before, 'a shoulder press with the challenges open changes the contract');
  await tap(4);
  await padPage.context().close();

  // iPhone 13: everything down to Crash now fits in one screen
  const phone = await open(browser, errors, { ...devices['iPhone 13'] });
  const start = await phone.evaluate(() => { scrollTo(0, 0); document.querySelector('#title .menu-content').scrollTop = 0; const r = document.getElementById('startbtn').getBoundingClientRect(); return { bottom: r.bottom, h: innerHeight }; });
  assert.ok(start.bottom <= start.h, `Crash now at ${start.bottom} of ${start.h}`);
  console.log(`  ${count} words (1.48: ${WORDS_148}), 720p column ${fit.s}/${fit.c}, phone Crash now at ${Math.round(start.bottom)}/${start.h}`);
  await phone.context().close();
}

async function shop(browser, errors) {
  const page = await open(browser, errors);
  const shown = () => page.evaluate(() => [...document.querySelectorAll('.gear-shop .desc')].filter(d => d.getClientRects().length).map(d => d.closest('[data-gear-card],[data-ward]')?.dataset.gearCard || d.closest('[data-ward]')?.dataset.ward));
  await page.click('#gearbtn');
  assert.equal(await page.isVisible('#gear-tab-safety'), false);
  await page.evaluate(() => document.getElementById('gear-tab-safety').click());
  await page.waitForSelector('.gear-shop [data-gear-card]', { state: 'visible' });
  // Safety Gear keeps every coverage line: it says what the item protects, and an unaffordable item's button cannot take focus
  const coverage = await page.evaluate(() => [...document.querySelectorAll('.gear-shop [data-gear-card] h3 + p')].filter(p => p.getClientRects().length && p.textContent.trim()).length);
  const cards = await page.evaluate(() => document.querySelectorAll('.gear-shop [data-gear-card]').length);
  assert.equal(coverage, cards, 'every Safety Gear card says what it protects');
  const prices = await page.evaluate(() => [...document.querySelectorAll('.gear-shop [data-gear-card] button')].map(b => ({ coin: !!b.querySelector('use[href="#i-coin"]'), label: b.getAttribute('aria-label'), text: b.innerText })));
  for (const p of prices.filter(p => /Buy|Upgrade/.test(p.label))) {
    assert.ok(p.coin, `price shows the coin (${p.text})`);
    assert.match(p.label, /for \d+ credits$/, 'the name keeps the word credits');
  }
  await page.evaluate(() => document.getElementById('gear-tab-wardrobe').click());
  await page.waitForSelector('[data-ward="cap"] .ward-act', { state: 'visible' });
  assert.ok((await shown()).length <= 1, `one line at a time in the Wardrobe (${await shown()})`);
  await page.hover('[data-ward="cone"]');
  assert.deepEqual(await shown(), ['cone'], 'the row under the pointer shows its line');
  await page.focus('[data-ward="cone"] .ward-try');
  assert.deepEqual(await shown(), ['cone'], 'the focused row shows its line');
  const cap = await page.evaluate(() => { const b = document.querySelector('[data-ward="cap"] .ward-act'); return { coin: !!b.querySelector('use[href="#i-coin"]'), label: b.getAttribute('aria-label'), text: b.innerText.trim() }; });
  assert.ok(cap.coin, 'wardrobe price shows the coin'); assert.match(cap.label, /60 credits/); assert.match(cap.text, /60/);
  const locked = await page.evaluate(() => { const b = document.querySelector('[data-ward="crown"] .ward-act'); return { lock: !!b.querySelector('use[href="#i-lock"]'), label: b.getAttribute('aria-label') }; });
  assert.ok(locked.lock, 'a locked item shows the lock'); assert.match(locked.label, /locked/);
  console.log(`  shop: ${cards} gear cards keep their coverage, ${prices.length} gear prices with the coin; Wardrobe one line at a time`);
  await page.context().close();
}

// the notes, rank, challenges and contract: the part of the report between the totals and the diagnoses
const reportWords = page => page.evaluate(() => {
  const style = document.head.appendChild(Object.assign(document.createElement('style'), { textContent: '.vh{display:none!important}' })), paper = document.querySelector('#report .paper'), kids = [...paper.children];
  const visible = [paper.querySelector('.report-note'), ...kids.filter(k => !k.matches('header,.case-main,details,.case-links'))].filter(Boolean);
  const n = visible.map(k => k.innerText).join(' ').split(/\s+/).filter(Boolean).length;
  style.remove(); return n;
});
const crashToReport = page => page.evaluate(() => {
    document.getElementById('startbtn').click();
    FF.key('Space'); FF.G.charge = 0.5; FF.key('Space', 'keyup');
    for (let i = 0; i < 3000 && FF.G.state !== 'settle'; i++) FF.advance(1 / 60, 60, false);
    FF.advance(0.5, 60, false);
    FF.key('Space'); FF.advance(1 / 60, 60, false);
    FF.advance(3, 30, false);
  });
async function report(browser, errors) {
  const page = await open(browser, errors);
  await page.evaluate(() => {
    document.getElementById('startbtn').click();
    FF.key('Space'); FF.G.charge = 0.5; FF.key('Space', 'keyup');
    for (let i = 0; i < 3000 && FF.G.state !== 'settle'; i++) FF.advance(1 / 60, 60, false);
    FF.advance(0.5, 60, false);
    FF.key('Space'); FF.advance(1 / 60, 60, false);
    FF.advance(3, 30, false);
  });
  await page.waitForFunction(() => FF.G.state === 'report');
  if (process.env.FF_RECORD) { console.log(`  REPORT_WORDS_148 = ${await reportWords(page)}`); await page.context().close(); return; }
  assert.ok(REPORT_WORDS_148, 'set FF_REPORT_WORDS_148 (FF_RECORD=1 on the 1.48 build)');
  const r = await page.evaluate(() => ({
    notes: [...document.querySelectorAll('#report .report-note')].map(n => n.innerText.trim()),
    loose: [...document.querySelectorAll('#report .achievement-note')].filter(n => !n.closest('.rank-card')).length,
    inCard: document.querySelector('#report .rank-card .achievement-note')?.innerText.replace(/\s+/g, ' ').trim() ?? '',
    chips: [...document.querySelectorAll('#report .challenge-chips > .chip')].map(c => ({ done: c.dataset.done, text: c.innerText.replace(/\s+/g, ' ').trim(), icon: !!c.querySelector('svg.ico') })),
  }));
  assert.equal(r.notes.length, 1, `one report note (${JSON.stringify(r.notes)})`);
  assert.equal(r.loose, 0, 'no achievement line outside the rank card');
  assert.match(r.inCard, /Achievement · First Admission/, 'the achievement sits in the rank card');
  assert.equal(r.chips.length, 3, 'three challenge chips');
  for (const c of r.chips) { assert.ok(c.done === 'true' || c.done === 'false', 'each chip says done or not'); assert.ok(c.icon, 'each chip has its icon'); }
  const ward = r.chips.find(c => /Trauma Ward/.test(c.text));
  assert.ok(ward, 'Trauma Ward chip');
  if (ward.done === 'false') assert.match(ward.text, /[\d,]+ \/ 20,000/, `Trauma Ward shows progress (${ward.text})`);
  const count = await reportWords(page);
  assert.ok(count <= REPORT_WORDS_148 * 0.75, `report words ${count} vs 1.48's ${REPORT_WORDS_148} (need <= ${Math.floor(REPORT_WORDS_148 * 0.75)})`);
  // a chip is a button: a tap shows what the challenge asks for, a second tap hides it
  const tapChip = async () => { await page.click('#report .challenge-chips .chip >> nth=0'); return page.evaluate(() => {
    const c = document.querySelector('#report .challenge-chips .chip'), d = document.getElementById(c.getAttribute('aria-controls') || '-');
    return { tag: c.tagName, expanded: c.getAttribute('aria-expanded'), shown: !!d && !d.hidden && d.getClientRects().length > 0, text: d?.innerText.trim() || '', want: c.dataset.detail || '' };
  }); };
  const one = await tapChip();
  assert.equal(one.tag, 'BUTTON', 'challenge chips are buttons');
  assert.equal(one.expanded, 'true', 'a tapped chip is expanded');
  assert.ok(one.shown && one.want && one.text.includes(one.want), `the tapped chip shows its instruction (${JSON.stringify(one)})`);
  const two = await tapChip();
  assert.deepEqual([two.expanded, two.shown], ['false', false], 'a second tap hides it');
  console.log(`  report: ${count} words (1.48: ${REPORT_WORDS_148}); note "${r.notes[0]}"; chips ${r.chips.map(c => c.text).join(' | ')}; chip shows "${one.text}"`);
  await page.context().close();
  // iPhone 13: the achievement shows in the rank card, with no pop-up over the report's header
  const phone = await open(browser, errors, { ...devices['iPhone 13'] });
  await crashToReport(phone);
  await phone.waitForFunction(() => FF.G.state === 'report');
  await phone.waitForTimeout(1500);
  const ph = await phone.evaluate(() => ({ card: document.querySelector('#report .rank-card .achievement-note')?.innerText || '', toast: FF.Toast.visible(), queue: FF.Toast.queue() }));
  assert.match(ph.card, /First Admission/, 'phone: the achievement is in the rank card');
  assert.equal(ph.toast, null, 'phone: no achievement pop-up over the report');
  assert.equal(ph.queue, 0, 'phone: none waiting either');
  await phone.context().close();
}

const SECTIONS = { title, shop, report };
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${server.address().port}/index.html?nointro&balanceSeed=menus`;
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [];
  const pick = process.argv.slice(2);
  try {
    for (const [name, fn] of Object.entries(SECTIONS)) {
      if (pick.length && !pick.includes(name)) continue;
      console.log(name);
      await fn(browser, errors);
    }
    assert.deepEqual(errors, [], 'page errors');
    console.log('menus: PASS');
  } finally {
    await browser.close(); server.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
