// Terminal A. Real straight launches exercise the belt, moving cases, gate
// wings and terminal glass; a replay and course switch must restore the scene.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.addInitScript(() => {
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality:'performance', rider:'classic' }));
      localStorage.setItem('ff-course-records-v1', JSON.stringify({ plaza:{ best:1, cleared:['a','b','c','d'] } }));
    });
    const url = pathToFileURL(path.resolve(process.env.FF_TEST_HTML || path.resolve(__dirname, '../../index.html')));
    url.search = '?nointro&balanceSeed=airport';
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout:120000 });
    await page.waitForFunction(() => window.FF, null, { timeout:120000 });
    const data = await page.evaluate(() => {
      FF.manualFrames = true;
      const step = (dt, fps = 60) => FF.advance(dt, fps, false);
      const click = id => document.getElementById(id).click();
      const select = id => document.querySelector('[data-course="'+id+'"]').click();
      select('airport'); step(0.1);
      const { Airport, Destruction } = FF, out = { course:FF.course.id, panes:Airport.glass.panes.length };
      const cases = FF.courseGroup.children.filter(mesh => mesh.name === 'tagged-suitcase');
      const before = cases.map(mesh => mesh.position.clone());
      step(0.4);
      out.circulating = cases.filter((mesh, i) => mesh.position.distanceTo(before[i]) > 0.35).length;
      function launch(charge, bail = false, belt = true) {
        Airport.belt = belt;
        click(FF.G.state === 'title' ? 'startbtn' : 'againbtn'); step(0.4);
        const ride = FF.Vehicles.current.id;
        FF.key('Space'); step(1/60); FF.G.charge = charge; FF.key('Space', 'keyup');
        let lip = null, pressed = false;
        for (let i=0; i<2200 && FF.G.state !== 'report'; i++) {
          const fps = FF.G.state === 'rolling' ? 120 : 40;
          step(1/fps,fps);
          const p = FF.cart.translation();
          if (p.z >= 0 && lip === null) {
            const v = FF.cart.linvel(); lip = Math.hypot(v.x, v.y, v.z);
          }
          if (bail && !pressed && FF.G.state === 'rolling' && p.z > -0.7) {
            FF.key('Space'); FF.key('Space','keyup'); pressed = true;
          }
        }
        const broken = Destruction.info().targets.filter(t => !t.solid && !t.visible).map(t => t.kind);
        return { ride, lip, broken, state:FF.G.state, surfaces:[...FF.run.surfaces], glass:[...FF.run.glass], score:FF.run.score };
      }
      out.off = launch(0.75, false, false);
      out.on = launch(0.75);
      out.full = launch(1);
      out.arrival = launch(0.55, true);
      const smashed = out.arrival.glass[0];
      if (smashed) {
        const pose = () => ({ pane:Airport.glass.info(smashed).visible, spray:Airport.glass.sprayCount });
        click('replaybtn');
        FF.Replay.seek(FF.Replay.span[1]); out.end = pose();
        FF.Replay.seek(0); out.start = pose();
        FF.Replay.close(); out.restored = pose();
      }
      click('coursesbtn'); step(0.1);
      select('mall'); step(0.1);
      out.mall = FF.Glass.panes.length;
      select('airport'); step(0.1);
      out.reset = Airport.glass.panes.every(key => {
        const p = Airport.glass.info(key); return p.solid && p.visible;
      }) && Destruction.info().targets.every(t => t.solid && t.visible);
      FF.chooseRide('wheelchair');
      out.chair = launch(0.5, true);
      click('coursesbtn'); step(0.1);
      out.transitions = [];
      for (const career of [false,true]) {
        select('airport'); FF.chooseRide('wagon');
        if (FF.Vehicles.current.id !== 'wagon') throw Error('Wagon fixture');
        if (career) document.querySelector('[data-mode=career]').click();
        document.querySelector('[data-mode=safety]').click(); step(0.1);
        out.transitions.push([FF.course.id, FF.Vehicles.current.id, document.querySelector('[data-course=airport]').hidden]);
        document.querySelector('[data-mode=arcade]').click();
      }
      return out;
    });
    console.log(JSON.stringify(data));
    assert.deepEqual(errors, []);
    assert.deepEqual(data.transitions,[['plaza','cart',true],['plaza','cart',true]],'switching to Safety directly and through Career');
    assert.equal(data.course,'airport');
    assert.equal(data.panes,5);
    assert.equal(data.circulating,22,'three circulating belts in the idle preview');
    for (const r of [data.off,data.on,data.full,data.arrival,data.chair]) {
      assert.equal(r.state,'report');
      assert.ok(r.lip > 5 && r.lip < 20 && Number.isFinite(r.score));
    }
    assert.ok(data.on.lip > data.off.lip+1,'the feed accelerates the ride');
    // With a frozen belt phase the 75% straight launch opens a suitcase.
    // At full speed the cart clears that row and breaks the gate instead.
    assert.ok(data.on.broken.includes('luggage'),'bag opens on hard contact');
    assert.ok(data.full.broken.includes('gate'),'full power reaches the security gate');
    assert.ok(data.arrival.broken.includes('gate'),'security gate breaks away');
    assert.ok(data.arrival.glass.length > 0 && data.end.spray > 0 && !data.end.pane,'smash at end of replay');
    assert.deepEqual(data.start,{ pane:true, spray:0 },'seeking to the start heals the glass');
    assert.deepEqual(data.restored,data.end,'closing replay restores all debris');
    assert.equal(data.mall,14,'mall has a separate pane registry');
    assert.ok(data.reset,'returning to the airport resets glass, luggage and gates');
    assert.equal(data.chair.ride,'wheelchair');
    assert.ok(data.chair.glass.length > 0,'wheelchair reaches the terminal window');
    console.log('PASS Airport Baggage Claim · belt, baggage, gates, glass, replay and course switching');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
