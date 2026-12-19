// Exercise the same rider selection and recorded motion in both builds.
// Shaggy keeps his original save key and remains outside the voiced roster.
const roster = { meshy: {name:'Shaggy'}, ...require('../../src/tripo-riders.json') };
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      if (localStorage.getItem('ff-settings-v1')) return;
      localStorage.setItem('ff-settings-v1', JSON.stringify({ quality:'performance', rider:'classic', volume:0 }));
      localStorage.setItem('ff-tutorial-v1','done');
      localStorage.setItem('ff-course-records-v1', JSON.stringify({
        mall:{best:1, cleared:Array.from({length:16}, (_,i) => 'test'+i)}
      }));
    });
    // Serve the self-contained HTML on a stable origin when testing persistence across reloads.
    const url = process.env.FF_TEST_URL || await require('./game-origin.cjs')();
    await page.goto(url+'?nointro&balanceSeed=riders', { timeout:150000 });
    const ready = async () => {
      await page.waitForFunction(() => window.FF && !FF.G.splash, null, {timeout:120000});
      await page.evaluate(() => { FF.manualFrames = true; });
    };
    const waitForSkin = id => page.waitForFunction(id => FF.MeshyRider.skin === id, id, {timeout:120000});
    await ready();
    await page.locator('#ride-skin').selectOption('zero', {force:true});
    await waitForSkin('zero');
    assert.equal(await page.inputValue('#rider-style'), 'zero');
    const savedRider = () => page.evaluate(() => JSON.parse(localStorage.getItem('ff-settings-v1')).rider);
    assert.equal(await savedRider(), 'zero', 'selection saved before reload');
    await page.reload({ timeout:150000 });
    await ready();
    assert.equal(await savedRider(), 'zero', 'saved selection persisted after reload');
    await waitForSkin('zero');
    assert.equal(await page.inputValue('#rider-style'), 'zero', 'reload kept the selected rider');
    assert.equal(await page.inputValue('#ride-skin'), 'zero', 'picker and Settings agree');
    for (const [id, {name}] of Object.entries(roster)) {
      await page.locator('#ride-skin').selectOption(id, {force:true});
      await waitForSkin(id);
      assert.equal(await page.inputValue('#rider-style'), id);
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('ff-settings-v1')).rider), id);
      for (const ride of ['cart','chair','wheelchair','wagon','gurney','scooter']) {
        await page.evaluate(({ride, name}) => {
          const { G, Replay, scene, RV, THREE } = FF;
          const step = t => FF.advance(t,60,false);
          const click = id => document.getElementById(id).click();
          const model = scene.getObjectByName(name + ' rider');
          const mesh = model.getObjectByProperty('isSkinnedMesh', true);
          function check(stage) {
            const head = mesh.skeleton.getBoneByName('Head').getWorldPosition(new THREE.Vector3());
            if (!model.visible || !FF.MeshyRider.active || FF.Vehicles.current.id !== ride ||
                !(head.distanceTo(RV.head.g.position) < .35) ||
                mesh.skeleton.bones.some(b => !b.matrixWorld.elements.every(Number.isFinite)))
              throw Error([ride, stage, G.state, FF.Vehicles.current.id, model.visible, head.distanceTo(RV.head.g.position)].join(' '));
          }
          FF.chooseRide(ride,false);
          click('startbtn'); FF.advance(.4,60,true); check('aim');
          if (ride==='wagon') {
            // The bottom of the wagon is 18 cm above the wheel contact plane.
            const wagon = FF.Vehicles.current.show[0];
            const point = new THREE.Vector3();
            for (const side of ['Left','Right']) {
              const foot = mesh.skeleton.getBoneByName(side+'Foot');
              if (wagon.worldToLocal(foot.getWorldPosition(point)).y < .18)
                throw Error(name+' '+side+' foot below wagon floor');
            }
          }
          const material = mesh.material;
          FF.setXray(true);
          if (mesh.material === material) throw Error('Missing X-ray');
          FF.setXray(false);
          FF.key('Space'); step(.65); FF.key('Space','keyup');
          const cue = document.getElementById('huckCue');
          let crashed = false;
          for (let i=0; i<2100 && G.state!=='report'; i++) {
            if (G.state==='rolling' && !cue.hidden && !cue.classList.contains('bail-soon')) {
              FF.key('Space'); FF.key('Space','keyup');
            }
            step(1/60);
            if (G.state==='ragdoll' && !crashed) { check('crash'); crashed = true; }
          }
          if (!crashed || G.state!=='report') throw Error(ride+' incomplete run '+G.state);
          click('replaybtn'); click('replay-reel');
          for (const fraction of [.05,.5,.9]) {
            Replay.seek(Replay.span[1]*fraction);
            check('replay');
          }
          Replay.close(); click('againbtn'); step(.25);
          click('settingsbtn'); click('exit-run');
        }, {ride, name});
        console.log(name, ride, 'passed');
      }
    }
    await page.locator('#rider-style').selectOption('classic', {force:true});
    assert.equal(await page.evaluate(() => FF.MeshyRider.active), false);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
