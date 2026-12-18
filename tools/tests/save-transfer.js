// Acceptance test for 1.43 save transfer (Settings → Your save). Two separate browser contexts stand in for two
// devices. Device A copies its save code; device B pastes it, sees what the save holds, replaces its own save and
// reloads into A's progress, keeping B's own settings. Damaged, foreign, newer and empty codes are refused and leave
// B's storage exactly as it was; a code wrapped in spaces and line breaks still loads.
// The page is served from a local http origin, as the published game is: under file:// headless Chromium now and then
// opened the reloaded page with an emptied localStorage (even keys the game never touches), which no player sees.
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
let url;
const SETTINGS_A = JSON.stringify({ quality: 'performance', rider: 'classic', motion: true, volume: 20 });
const SETTINGS_B = JSON.stringify({ quality: 'performance', rider: 'meshy', motion: false, volume: 80, banter: 'reports' });

async function device(browser, settings, errors) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(value => { if (!localStorage.getItem('ff-settings-v1')) localStorage.setItem('ff-settings-v1', value); }, settings);
  await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(() => window.FF && FF.G.state === 'title', null, { timeout: 180000 });
  return page;
}
const storage = page => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith('ff-')).sort().map(k => [k, localStorage.getItem(k)])));

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  url = new URL(`http://127.0.0.1:${server.address().port}/index.html?nointro`);
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  try {
    // ---- device A: some progress, then Copy save code ----
    const a = await device(browser, SETTINGS_A, errors);
    await a.evaluate(() => {
      const [first, second] = FF.Career.CONTRACTS;
      localStorage.setItem('ff-stunts-v1',JSON.stringify(['rebound']));
      localStorage.setItem('ff-stunt-mastery-v1',JSON.stringify({rebound:3}));
      localStorage.setItem('ff-trial-skills-v1',JSON.stringify({plaza:15,garage:3}));
      localStorage.setItem('ff-circuit-v1',JSON.stringify({champion:{best:82000,stars:9}}));
      localStorage.setItem('ff-career-v1', JSON.stringify({ stars: { [first.id]: 3, [second.id]: 1 } }));
      localStorage.setItem('ff-rank-v1', JSON.stringify({ xp: 980, trail: 'ember' }));
      localStorage.setItem('ff-safety-gear-v1', JSON.stringify({ credits: 1240, equipped: { helmet: 1 }, kit: 'balanced', milestoneClaims: [], careerPaid: {} }));
    });
    // Legacy recordings can fill more than the transfer ceiling. Test both
    // formats on a real origin without deleting anything from the source.
    const large = await a.evaluate(()=>{
      const key='ff-ghost-v1', frames=btoa('\0'.repeat(160*14*7*2)), records={};
      for(let i=0;i<105;i++) records['course'+i+':arcade']={
        v:1,course:'course'+i,mode:'arcade',rate:20,bodies:14,n:160,score:i+1,savedAt:i,frames
      };
      const raw=JSON.stringify(records), previous=localStorage.getItem(key);
      localStorage.setItem(key,raw);
      try {
        const file=FF.SaveFile.collect(), code=FF.SaveFile.encode(file);
        const old={...file,keys:{...file.keys,[key]:raw}};
        delete old.trimmedGhosts;
        const saves=[JSON.stringify(file),code,JSON.stringify(old),FF.SaveFile.encode(old)];
        return {oversize:raw.length>4*1024*1024,source:localStorage.getItem(key)===raw,
          valid:saves.every(text=>{
            const {save}=FF.SaveFile.decode(text);
            const kept=JSON.parse(save.keys[key]);
            return save.trimmedGhosts && save.keys[key].length<=1536*1024 && !kept['course0:arcade'] &&
              kept['course104:arcade'].frames===frames && JSON.parse(save.keys['ff-rank-v1']).xp===980;
          })};
      } finally { if(previous===null)localStorage.removeItem(key);else localStorage.setItem(key,previous); }
    });
    assert.deepEqual(large,{oversize:true,source:true,valid:true});
    const saveA = await storage(a);
    await a.click('#settingsbtn');
    await a.click('#save-copy');
    const code = await a.inputValue('#save-code');
    assert.ok(code.startsWith('FFSAVE1:'), 'the save code is shown');
    await a.waitForSelector('#save-msg:not([hidden])', { timeout: 5000 });
    assert.match(await a.textContent('#save-msg'), /paste it into Load save on your other device/i, 'it says what to do with the code');

    // ---- device B: its own (empty) progress and settings ----
    const b = await device(browser, SETTINGS_B, errors);
    const before = await storage(b);
    // One 8-second ghost in each mode on seven courses already exceeds the ordinary
    // 512 KiB key limit. Exercise both transfer formats without filling device B.
    const limits = await b.evaluate(() => {
      const frames = btoa('\0'.repeat(160 * 14 * 7 * 2)), ghosts = {};
      for (const course of ['plaza', 'loading-dock', 'skatepark', 'garage', 'carwash', 'mall', 'ramp']) {
        for (const mode of ['arcade', 'safety']) {
          const key = course + ':' + mode + (course === 'ramp' ? ':wheelchair' : '');
          ghosts[key] = { v: 1, course, mode, rate: 20, bodies: 14, n: 160, score: 99, frames };
        }
      }
      const bytes = JSON.stringify(ghosts), key = 'ff-ghost-v1';
      const save = { ...FF.SaveFile.collect(), keys: { [key]: bytes } };
      const intact = text => FF.SaveFile.decode(text).save?.keys[key] === bytes;
      const tooLarge = keys => FF.SaveFile.decode(JSON.stringify({ ...save, keys })).reason?.includes('too large');
      return { large: bytes.length > 512 * 1024, file: intact(JSON.stringify(save)), code: intact(FF.SaveFile.encode(save)),
        ordinaryLimit: tooLarge({ 'ff-rank-v1': bytes }), totalLimit: tooLarge({ [key]: '0'.repeat(4 * 1024 * 1024 - 100), 'ff-rank-v1': '0'.repeat(100) }) };
    });
    assert.deepEqual(limits, { large: true, file: true, code: true, ordinaryLimit: true, totalLimit: true });
    await b.click('#settingsbtn');
    await b.click('#save-load');
    const decode = text => b.evaluate(text => FF.SaveFile.decode(text), text);

    // refused codes, and storage untouched by them
    const refused = [
      [code.slice(0, code.length - 40), /damaged or cut short/],
      ['hello there', /isn't a Fracture Fest save code/],
      [JSON.stringify({ game: 'fracture-fest', version: 2, exported: '', keys: { 'ff-rank-v1': '{}' } }), /newer version/],
      [JSON.stringify({ game: 'fracture-fest', version: 1, exported: '', keys: { 'other-app': '1' } }), /data this game doesn't use/],
      [JSON.stringify({ game: 'fracture-fest', version: 1, exported: '', keys: { 'ff-settings-v1': '{}' } }), /data this game doesn't use/],
      [JSON.stringify({ game: 'fracture-fest', version: 1, exported: '', keys: {} }), /empty/],
    ];
    for (const [text, reason] of refused) {
      const result = await decode(text);
      assert.equal(result.ok, false, `refused: ${text.slice(0, 40)}`);
      assert.match(result.reason, reason);
    }
    await b.fill('#save-paste', code.slice(0, code.length - 40));
    assert.equal(await b.isDisabled('#save-replace'), true, 'a damaged code cannot be loaded');
    assert.match(await b.textContent('#save-msg'), /damaged or cut short/);
    assert.deepEqual(await storage(b), before, 'a refused code leaves the save as it was');

    // a fresh save summarises without NaN or undefined
    const fresh = await b.evaluate(() => FF.SaveFile.summary({ exported: 'not a date', keys: { 'ff-tutorial-v1': '1' } }));
    assert.equal(fresh, 'Career ★0 · Rank 1 · 0 credits');

    // the real code, wrapped the way a chat app or email might wrap it
    const wrapped = '\n  ' + code.replace(/(.{60})/g, '$1\n') + '  \n';
    await b.fill('#save-paste', wrapped);
    assert.equal(await b.isDisabled('#save-replace'), false, 'a good code can be loaded');
    const summary = await b.textContent('#save-summary');
    assert.match(summary, /^Career ★4 · Rank \d+ · 1,240 credits · saved \d{1,2} \w{3} \d{4}$/, summary);
    assert.match(await b.textContent('#save-msg'), /replaces the progress on this device/);

    await Promise.all([b.waitForEvent('load', { timeout: 180000 }), b.click('#save-replace')]);
    await b.waitForFunction(() => window.FF && FF.G.state === 'title', null, { timeout: 180000 });
    const after = await storage(b);
    // the game tidies some saves as it loads them (fills empty gear slots, settles Career pay), so compare meaning
    const parsed = (save, key) => JSON.parse(save[key]);
    assert.deepEqual(parsed(after, 'ff-career-v1').stars, parsed(saveA, 'ff-career-v1').stars, 'Career stars came across');
    assert.deepEqual(parsed(after, 'ff-rank-v1'), parsed(saveA, 'ff-rank-v1'), 'Rider Rank came across');
    assert.equal(parsed(after, 'ff-safety-gear-v1').credits, 1240, 'credits came across');
    assert.equal(parsed(after, 'ff-safety-gear-v1').equipped.helmet, 1, 'gear came across');
    assert.equal(parsed(after,'ff-circuit-v1').champion.stars,9);
    assert.equal(await b.evaluate(()=>FF.Style.progress().rebound),3);
    assert.equal(await b.evaluate(()=>FF.TrialSkills.records().plaza),15);
    assert.equal(await b.evaluate(()=>FF.TrialSkills.records().garage),3);
    assert.equal(after['ff-settings-v1'], SETTINGS_B, "device B's settings stayed");
    assert.deepEqual(Object.keys(after).filter(k => k !== 'ff-settings-v1').sort(), Object.keys(saveA).filter(k => k !== 'ff-settings-v1').sort(), 'only the imported keys remain');
    const live = await b.evaluate(() => ({ stars: FF.Career.stars(), credits: FF.Gear.balance(), xp: FF.Rank.xp() }));
    assert.deepEqual(live, { stars: 4, credits: 1240, xp: 980 }, 'the game runs on the imported save');
    assert.deepEqual(errors, []);
    console.log('save-transfer: PASS');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
