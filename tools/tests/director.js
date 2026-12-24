// The edited reel must use the same crash as the full replay, including frame stepping,
// impact audio and the original pose on return. Run against the saved HTML or FF_TEST_HTML.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

// A landing can continue past a sign after the impact. Test the actual lens
// picker on a short recording with an obstruction only at the end of the shot.
async function checkSightlines() {
  const THREE = await import('three'), RAPIER = require('@dimforge/rapier3d-compat');
  await RAPIER.init();
  const V3 = (...args) => new THREE.Vector3(...args);
  const world = new RAPIER.World(V3()), courseGroup = new THREE.Group(), propBodies = [];
  const source = require('node:fs').readFileSync(path.join(__dirname, '../../src/57a-director.js'), 'utf8');
  // Breakaway fixtures are instanced outside courseGroup. They follow
  // simulation time, which can differ from the edit and replay clocks.
  const panel = new THREE.InstancedMesh(new THREE.BoxGeometry(.24,.24,.24), new THREE.MeshBasicMaterial(), 1);
  const Cascade = { occluders:[panel], play(record, sim) {
    const p = sim === record.crossing ? record.point : V3(12,12,12);
    panel.setMatrixAt(0,new THREE.Matrix4().makeTranslation(p));
    panel.boundingSphere=null;
  }};
  const rig=new THREE.Group();
  const lens = require('node:vm').runInNewContext(source + '\ncrashLens', {
    THREE, RAPIER, V3, world, courseGroup, Cascade, ChainReaction:{rig}, camera:new THREE.PerspectiveCamera(),
    Destruction:{occluders:[panel], update:(sim, events)=>Cascade.play(events[0],sim)},
    cartGroup:new THREE.Group(), propBodies, ORDER:['chest','head'],
    GRP:{WORLD:1}, groups:(a,b)=>(a<<16)|b, solidHit:()=>true, groundAt:()=>0
  });
  const poses = [-1,0,1].map(z=>({time:z, transforms:[
    0,0,0,0,0,0,1, 0,0,0,0,0,0,1, 0,1,z,0,0,0,1, 0,1.5,z,0,0,0,1
  ]}));
  const pick = () => lens(poses, {id:'after', at:0});
  try {
    const open = pick();
    const sign = new THREE.Mesh(new THREE.BoxGeometry(.14,.14,.14));
    sign.position.copy(open).lerp(V3(0,1.5,1),.5);
    courseGroup.add(sign);
    assert.ok(pick().distanceTo(open)>1, 'keep the head clear at the end of the shot');
    courseGroup.remove(sign);
    rig.add(sign);rig.updateMatrixWorld(true);
    assert.ok(pick().distanceTo(open)>1,'include a hoist outside the venue group');
    rig.visible=false;
    assert.ok(pick().distanceTo(open)<.001,'a parked hoist cannot obstruct another run');
    rig.remove(sign);
    // A pole can cross the rider between the quarter marks even when
    // the start, end and exact impact have clear lines of sight.
    const pass=Array.from({length:9},(_,i)=>{
      const z=i/4-1, transforms=poses[1].transforms.slice();
      transforms[16]=transforms[23]=z;
      return {time:z,transforms};
    });
    const point=open.clone().lerp(V3(0,1.5,.25),.6);
    const pole=world.createCollider(RAPIER.ColliderDesc.ball(.055).setTranslation(point.x,point.y,point.z));
    world.step();
    const clear=lens(pass,{id:'after',at:0});
    assert.ok(clear && clear.distanceTo(open)>1,'check the full rider path past a thin rail');
    world.removeCollider(pole,true);
    world.step();
    // A moving cart can also cross at an eighth mark, then be out of
    // frame by the end of the run. Its current transform is irrelevant.
    const cart=new THREE.Mesh(new THREE.BoxGeometry(.12,.12,.12));
    courseGroup.add(cart);
    propBodies.push({pr:{},mesh:cart});
    for(const frame of pass) {
      const pos=frame.time===.25 ? point : V3(12,12,12);
      frame.transforms.push(pos.x,pos.y,pos.z,0,0,0,1);
      frame.visibleProps=[true];
    }
    const other=lens(pass,{id:'after',at:0});
    assert.ok(other && other.distanceTo(open)>1,'avoid recorded trolley crossing between quarter marks');
    courseGroup.remove(cart); propBodies.length=0;
    for(const frame of pass) frame.sim=frame.time+5;
    const record={crossing:5.25,point};
    const fixture=lens(pass,{id:'after',at:0},{cascade:record});
    assert.ok(fixture && fixture.distanceTo(open)>1,'keep a breakaway panel out of the shot at its recorded pose');
    const wreckage=[{...record,pieces:[{}]}];
    const broken=lens(pass,{id:'after',at:0},{wreckage});
    assert.ok(broken && broken.distanceTo(open)>1,'avoid the tabletop after it breaks away from its collider');
    assert.ok(pick().distanceTo(open)<.001,'do not carry breakaways over to other venues');
    world.createCollider(RAPIER.ColliderDesc.cuboid(20,10,.03).setTranslation(0,0,open.z+.18));
    world.step();
    assert.ok(pick().z < open.z-.14, 'keep the tripod back from the window frame');
  } finally { world.free(); }
}

(async () => {
  await checkSightlines();
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => localStorage.setItem('ff-settings-v1', JSON.stringify({ quality: 'performance', rider: 'classic', motion: false })));
    const url = pathToFileURL(path.resolve(process.env.FF_TEST_HTML || path.join(__dirname, '../../index.html')));
    url.search = '?nointro&balanceSeed=bail-at-lip';
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await page.waitForFunction(() => window.FF, null, { timeout: 180000 });
    const cut = await page.evaluate(() => {
      FF.manualFrames = true;
      const el = id => document.getElementById(id), click = id => el(id).click();
      click('startbtn'); FF.advance(.4, 60, false);
      FF.key('Space'); FF.advance(.4, 60, false); FF.G.charge = .75; FF.key('Space', 'keyup');
      for (let i = 0; i < 900 && FF.G.state === 'rolling'; i++) {
        FF.advance(1 / 120, 120, false);
        if (!el('huckCue').hidden && !el('huckCue').classList.contains('bail-soon')) {
          FF.key('Space'); FF.key('Space', 'keyup'); break;
        }
      }
      for (let i = 0; i < 1800 && FF.G.state !== 'report'; i++) FF.advance(1 / 30, 30, false);
      const { Replay, camera, RV } = FF;
      const pose = () => ({ sim: Replay.sim, rider: RV.chest.g.position.toArray(), camera: camera.position.toArray(), fov: camera.fov });
      FF.Medic.root.visible = true;
      window.snapshotER = pose();
      click('replaybtn');
      if (FF.Medic.root.visible) throw new Error('Report-only responder visible in replay');
      if (!el('replay-reel')) throw new Error('No Crash reel control');
      const full = Replay.span[1];
      click('replay-peak');
      const original = pose(), originalT = +el('replay-time').value;
      Replay.seek(originalT - .25); const before = Replay.sim;
      click('replay-reel');
      const active = Replay.playing && el('replay-reel').getAttribute('aria-pressed') === 'true';
      const duration = Replay.span[1];
      const cues = [...document.querySelectorAll('[data-moment]')].map(b => b.dataset.moment);
      const hits = [], old = FF.AU.thud;
      FF.AU.thud = v => hits.push(v);
      Replay.update(duration + 1);
      FF.AU.thud = old;
      const stopped = !Replay.playing;
      const clock = el('replay-clock').textContent;
      const times = clock.match(/^([\d.]+) \/ ([\d.]+) s · Final /);
      if (!times || times[1] !== times[2]) throw Error('Reel final clock: '+clock);
      click('replay-play');
      document.querySelector('[data-moment]').click();
      if (Replay.playing) throw Error('Cue failed to pause playback');
      click('replay-peak');
      const impact = pose(), at = +el('replay-time').value;
      Replay.seek(at - .25); const ramp = Replay.sim;
      click('replay-peak'); click('replay-prev'); click('replay-next');
      const stepped = pose();
      Replay.seek(0); click('replay-peak');
      const repeated = pose();
      FF.key('KeyV');
      const normal = Replay.span[1]; click('replay-peak'); const back = pose();
      FF.key('KeyV');
      return { active, full, duration, cues, hits, stopped, original, impact, before, ramp, stepped, repeated, normal, back };
    });
    console.log('reel', cut.duration, 'from', cut.full, 'seconds', cut.cues);
    assert.ok(cut.active && cut.stopped && cut.duration > 1 && cut.duration < cut.full);
    assert.ok(cut.cues.includes('hit') && cut.cues.length >= 2 && cut.cues.length <= 4);
    assert.ok(cut.hits.length > 0, 'impact sound missing');
    assert.equal(cut.impact.sim, cut.original.sim);
    assert.deepEqual(cut.impact.rider, cut.original.rider);
    assert.ok(cut.impact.camera[1] < 1 && cut.impact.camera[1] > .15, 'ground angle on the plaza');
    assert.ok(cut.ramp > cut.before + .02, 'deceleration into impact');
    assert.deepEqual(cut.impact, cut.stepped);
    assert.deepEqual(cut.impact, cut.repeated);
    assert.deepEqual(cut.normal, cut.full);
    assert.deepEqual(cut.original, cut.back);
    for (const [width, height] of [[1280, 720], [390, 664], [320, 568], [844, 390]]) {
      await page.setViewportSize({ width, height });
      await page.waitForFunction(() => FF.camera.aspect === innerWidth / innerHeight);
      const result = await page.evaluate(() => {
        const { Replay, camera, RV } = FF;
        let x = 0, y = 0;
        for (let i = 0; i <= 100; i++) {
          Replay.seek(Replay.span[1] * i / 100);
          camera.updateMatrixWorld();
          const p = RV.chest.g.position.clone().project(camera);
          x = Math.max(x, Math.abs(p.x)); y = Math.max(y, Math.abs(p.y));
        }
        const header = document.querySelector('.replay-header'), consoleEl = document.querySelector('.replay-console');
        const fits = [header, consoleEl].every(e => e.scrollWidth <= e.clientWidth + 1);
        // A chapter can overlap its neighbour even when the console itself fits.
        const clipped = [];
        for (const button of document.querySelectorAll('#replay-moments button')) {
          const label = document.createRange();
          label.selectNodeContents(button.firstChild);
          const text = label.getBoundingClientRect(), box = button.getBoundingClientRect();
          if (text.left < box.left + 1 || text.right > box.right - 1) clipped.push(button.dataset.moment);
        }
        return { x, y, fits, clipped, space: consoleEl.getBoundingClientRect().top - header.getBoundingClientRect().bottom };
      });
      console.log(width, result);
      assert.ok(result.x < .76 && result.y < .56, 'rider in frame');
      assert.ok(result.fits && result.space > height * .32, 'room for the action');
      assert.deepEqual(result.clipped, [], 'chapter labels must fit their own buttons at ' + width + 'px');
    }
    const restored = await page.evaluate(() => {
      document.getElementById('replay-back').click();
      if (!FF.Medic.root.visible) throw new Error('Responder was not restored');
      const { Replay, camera, RV } = FF;
      return [window.snapshotER, { sim: Replay.sim, rider: RV.chest.g.position.toArray(), camera: camera.position.toArray(), fov: camera.fov }];
    });
    assert.deepEqual(restored[0], restored[1]);
    const reduced = await page.evaluate(() => {
      const el = id => document.getElementById(id);
      el('motion').checked = true; el('motion').dispatchEvent(new Event('input'));
      el('replaybtn').click(); el('replay-reel').click();
      const view = el('replay-camera').value, shots = document.querySelectorAll('[data-moment]').length;
      FF.Replay.seek(0);
      const start = FF.Replay.sim;
      FF.Replay.seek(FF.Replay.span[1]);
      const elapsed = FF.Replay.sim - start;
      el('replay-back').click();
      return { view, shots, elapsed };
    });
    assert.equal(reduced.view, 'wide');
    assert.ok(reduced.shots === 1 && reduced.elapsed > .2, 'single uninterrupted cut in reduced motion');
    assert.deepEqual(errors, []);
    console.log('PASS Crash Director • edit, timing, audio, camera, controls, restored pose');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
