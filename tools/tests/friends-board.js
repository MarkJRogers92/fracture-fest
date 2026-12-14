// Acceptance test for 1.44 Daily Shift friends board. Two browser instances stand in for two players. Player A shares a
// score code (choosing a nickname first, without the typed letters reaching the game); player B adds it, sees A on the
// board and who to beat, passes A, takes A's newer code as an update, and removes A. Damaged, own, save, impossible and
// newer-version codes are refused and leave B's friends list as it was.
// 1.57: two live WebGL titles in the same headless browser can starve the
// second player's shader compilation. Give each player a separate browser,
// like two devices. Pause the 3D title loops after boot so the two software
// renderers cannot starve the board's DOM events on a CI runner.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const html = process.env.FF_TEST_HTML || path.resolve(__dirname, '../../index.html');
const server = http.createServer((req, res) => {
  if (new URL(req.url, 'http://x').pathname !== '/index.html') { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  fs.createReadStream(html).pipe(res);
});
const SETTINGS = JSON.stringify({ quality: 'performance', rider: 'classic', motion: false });

// Keep both profiles on the same day even if their browser launches span midnight.
const boardDate = new Date();
// today's and earlier bests, keyed by local date, seeded before the game reads them
async function player(browser, bests, errors) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  await page.clock.setFixedTime(boardDate);
  if (process.env.CI) page.setDefaultTimeout(90000);
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(([settings, bests]) => {
    if (localStorage.getItem('ff-settings-v1')) return;
    localStorage.setItem('ff-settings-v1', settings);
    const key = back => { const d = new Date(); d.setDate(d.getDate() - back); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const days = Object.fromEntries(bests.map((best, back) => [key(back), { best, met: false }]).filter(([, day]) => day.best));
    localStorage.setItem('ff-daily-v1', JSON.stringify({ days, streak: 0, lastMet: '', retiredClears: 0, retiredThrough: '' }));
  }, [SETTINGS, bests]);
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(() => window.FF && FF.G.state === 'title', null, { timeout: 180000 });
  await page.evaluate(() => { FF.manualFrames = true; });
  await page.click('#more-modes');
  await page.click('#pick-day');
  const more = page.locator('.daily-shift [aria-controls="daily-more"]');
  if (await more.count() && await more.getAttribute('aria-expanded') === 'false') await more.click();
  return page;
}
let url;
const friends = page => page.evaluate(() => localStorage.getItem('ff-friends-v1'));
const card = page => page.textContent('#special-play .daily-shift');
async function paste(page, code) {
  if (!await page.isVisible('#fr-paste')) await page.click('[data-fr=add]');
  await page.fill('#fr-paste', code);
  await page.click('[data-fr=check]');
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${server.address().port}/index.html?nointro`;
  const launch = () => chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const browser = await launch();
  let second;
  const errors = [];
  try {
    // ---- player A: played today and yesterday; shares, choosing a nickname on the way ----
    const a = await player(browser, [30000, 25000], errors);
    assert.match(await card(a), /Share score/, 'a player who has played today can share');
    await a.click('[data-fr=share]');
    await a.click('#fr-nick');
    await a.keyboard.type('Sparky');
    assert.equal(await a.inputValue('#fr-nick'), 'Sparky');
    assert.equal(await a.evaluate(() => document.querySelector('#pause')?.open ?? false), false, 'typing p and r in the nickname box did not open Settings');
    assert.equal(await a.evaluate(() => FF.G.state), 'title', 'or start a run');
    await a.click('[data-fr=nick-ok]');
    const codeA = (await a.inputValue('#fr-code')).trim();
    assert.match(codeA, /^FFDAY1:[A-Za-z0-9+/=]+\.[0-9a-f]{8}$/, codeA);
    assert.equal(await a.evaluate(() => FF.Friends.nick()), 'Sparky');

    // ---- player B: played today with less; adds A ----
    second = await launch();
    const b = await player(second, [20000], errors);
    assert.doesNotMatch(await card(b), /Friends board/, 'no board until a friend is added');
    await paste(b, '  ' + codeA.slice(0, 30) + '\n' + codeA.slice(30) + '  ');
    assert.match(await b.textContent('#fr-msg'), /^Sparky · \d days? this week · today 30,000$/);
    await b.click('[data-fr=confirm]');
    assert.match(await card(b), /Next to beat: Sparky 30,000/);
    await b.click('.friends-board summary');
    const today = await b.$$eval('.fr-today li', items => items.map(li => li.textContent));
    assert.match(today[0], /Sparky/); assert.match(today[1], /You/);
    assert.match(await b.textContent('.friends-board summary'), /2nd of 2 today/);
    assert.match(await b.textContent('.fr-week'), /code from today/);

    // ---- refusals leave the list exactly as it was ----
    await b.click('[data-fr=share]');
    await b.fill('#fr-nick', 'Bea'); await b.click('[data-fr=nick-ok]');
    const codeB = (await b.inputValue('#fr-code')).trim();
    const kept = await friends(b);
    const forged = await b.evaluate(() => {
      const key = ahead => { const d = new Date(); d.setDate(d.getDate() + ahead); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
      const base = { v: 1, n: 'Zed', id: 'zzzzzzzzzz', t: key(0) };
      return {
        future: FF.Friends.encode({ ...base, d: { [key(3)]: 40000 } }),
        huge: FF.Friends.encode({ ...base, d: { [key(0)]: 20000000 } }),
        markup: FF.Friends.encode({ ...base, n: '<b>Zed</b>', d: { [key(0)]: 1000 } }),
        newer: FF.Friends.encode({ ...base, v: 2, d: { [key(0)]: 1000 } }),
        save: FF.SaveFile.encode(FF.SaveFile.collect()),
      };
    });
    for (const [code, reason] of [
      [codeA.slice(0, -12), /damaged or cut short/], [codeB, /your own/], [forged.save, /Your save/],
      [forged.future, /isn't valid/], [forged.huge, /isn't valid/], [forged.markup, /isn't valid/], [forged.newer, /newer version/],
      ['hello', /isn't a Fracture Fest score code/],
    ]) {
      await paste(b, code);
      assert.match(await b.textContent('#fr-msg'), reason, code.slice(0, 40));
      assert.equal(await b.isEnabled('[data-fr=confirm]'), false, 'confirm stays off for a refused code');
      assert.equal(await friends(b), kept, 'a refused code changes nothing');
    }
    await b.click('[data-fr=cancel]');

    // ---- B passes A ----
    const report = await b.evaluate(() => { FF.Daily.begin(); const html = FF.Daily.finish(31000); FF.Daily.end(); return html; });
    assert.match(report, /Passed Sparky \(30,000\)/);
    await b.evaluate(() => FF.refreshTitle());
    assert.match(await card(b), /Top of your board/);

    // ---- A's newer code updates A on B's board, no second entry ----
    await a.evaluate(() => { FF.Daily.begin(); FF.Daily.finish(35000); FF.Daily.end(); FF.refreshTitle(); });
    await a.click('[data-fr=share]');
    assert.equal(await a.isVisible('#fr-nick'), false, 'the nickname is remembered');
    const codeA2 = (await a.inputValue('#fr-code')).trim();
    assert.notEqual(codeA2, codeA);
    await paste(b, codeA2);
    assert.match(await b.textContent('#fr-msg'), /updates Sparky/);
    await b.click('[data-fr=confirm]');
    assert.equal(await b.evaluate(() => FF.Friends.list().length), 1);
    assert.match(await card(b), /Next to beat: Sparky 35,000/);

    // ---- remove ----
    if (!await b.isVisible('[data-fr=remove]')) await b.click('.friends-board summary');
    assert.equal(await b.evaluate(() => document.querySelector('.friends-board').open), true, 'the board stayed open across re-renders');
    await b.click('[data-fr=remove]');
    assert.equal(await b.evaluate(() => FF.Friends.list().length), 0);
    assert.doesNotMatch(await card(b), /Friends board|Next to beat/);

    assert.deepEqual(errors, []);
    console.log('friends-board: PASS');
  } finally { await Promise.all([browser.close(), second?.close()]); server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
