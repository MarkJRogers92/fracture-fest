// Real launch, articulated controls and shot-to-shot prop restoration.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.FF_CHROMIUM_PATH || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: {width:1024, height:600} });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      localStorage.setItem('ff-settings-v1', JSON.stringify({quality:'performance', motion:false, rider:'classic', volume:0}));
      localStorage.setItem('ff-tutorial-v1','done');
      localStorage.setItem('ff-course-records-v1', JSON.stringify({plaza:{best:1,cleared:Array.from({length:15}, (_,n)=>'test'+n)}}));
    });
    await page.goto(pathToFileURL(path.resolve(process.env.FF_TEST_HTML || path.join(__dirname,'../../index.html'))).href+
      '?nointro&balanceSeed=impact-27', { timeout:180000 });
    await page.waitForFunction(()=>window.FF && !FF.G.splash,null,{ timeout:150000 });
    const data = await page.evaluate(()=>{
      FF.manualFrames = true;
      const { G, RV, Vehicles, Destruction, Replay, THREE } = FF;
      const step = t => FF.advance(t,60,false);
      const click = id => document.getElementById(id).click();
      const quit = () => { click('settingsbtn'); click('exit-run'); };
      const start = (course='plaza', ride='cart') => {
        document.querySelector('[data-course="'+course+'"]').click();
        FF.chooseRide(ride,false);
        step(.1); click('startbtn'); step(.35);
      };
      const launch = () => { FF.key('Space'); step(.8); FF.key('Space','keyup'); };
      const finish = () => { for(let i=0; i<65 && G.state!=='report'; i++) step(.5); };
      const state = () => ({ pose: FF.RiderMotion.acting.toArray(), head:RV.head.g.position.toArray(),
        pivot: Vehicles.pivot()?.rotation.y, eye:FF.camera.position.toArray() });
      const grips = [], out = { grips };
      for (const ride of ['cart','gurney','wheelchair','wagon']) {
        start('plaza',ride);
        const idle=state();
        FF.key('Space'); step(.73);
        const hold=state();
        let error=0;
        function check() {
          for (const s of [-1,1]) {
            const forearm=RV[s>0?'forearmL':'forearmR'].g;
            const palm=new THREE.Vector3(0,-.15,0).applyQuaternion(forearm.quaternion).add(forearm.position);
            const anchor=Vehicles.handhold(s,new THREE.Vector3()).applyQuaternion(FF.cart.rotation()).add(FF.cart.translation());
            error=Math.max(error,palm.distanceTo(anchor));
          }
        }
        check();
        FF.key('Space','keyup'); step(.25); FF.key('ArrowLeft');
        for(let i=0;i<20;i++){step(1/60);check();}
        FF.key('ArrowLeft','keyup');
        const rolled=state();
        grips.push({ride:Vehicles.current.id,error,effort:hold.pose[0]-idle.pose[0],bank:rolled.pose[3],
          shift:new THREE.Vector3().fromArray(hold.head).distanceTo(new THREE.Vector3().fromArray(idle.head))});
        if (ride==='wagon') {
          finish();
          click('replaybtn'); Replay.seek(.52); const middle=state();
          Replay.seek(0); const beginning=state(); Replay.seek(.52);
          out.pivot={middle,beginning,again:state()};
          Replay.close(); click('againbtn'); step(.25);
        }
        quit();
      }
      // The launch must not inherit a physical crouch or a different
      // head offset based on how long the player stayed in aim.
      out.chair=[];
      for (const wait of [.5,2.5]) {
        start('putt','chair'); step(wait);
        const point=()=>['chest','head','upperArmL','forearmR'].flatMap(part=>{
          const body=FF.RB[part], p=body.translation(), q=body.rotation();
          return [p.x,p.y,p.z,q.x,q.y,q.z,q.w];
        });
        const idle=point(), visible=RV.head.g.position.clone();
        FF.key('Space'); step(.5);
        const charged=point(), movement=visible.distanceTo(RV.head.g.position);
        FF.key('Space','keyup');
        const cue=document.getElementById('huckCue');
        for(let i=0;i<250 && G.state==='rolling';i++) {
          if(!cue.hidden && !cue.classList.contains('bail-soon')) {
            FF.key('Space'); FF.key('Space','keyup');
          }
          step(1/60);
        }
        step(.25);
        out.chair.push({ride:Vehicles.current.id,idle,charged,movement,huck:FF.run.huck,air:point()});
        quit();
      }
      // The whole pile can be closer than a shoulder-width to the
      // chest. Check both the live camera and the saved chase view.
      start('midway','wagon');
      FF.key('Space'); step(.5); FF.key('Space','keyup');
      const cue=document.getElementById('huckCue');
      let nearest=Infinity, samples=0;
      for(let i=0; i<1800 && G.state!=='report'; i++){
        if(G.state==='rolling' && !cue.hidden && !cue.classList.contains('bail-soon')){
          FF.key('Space'); FF.key('Space','keyup');
        }
        step(1/60);
        if(G.state==='ragdoll'){
          nearest=Math.min(nearest,FF.camera.position.distanceTo(RV.chest.g.position));
          samples++;
        }
      }
      out.pile={nearest,samples,hit:FF.run.surfaces.has('Prize block'),finished:G.state==='report'};
      click('replaybtn'); click('replay-reel');
      out.pile.replay=Infinity;
      for(let i=0;i<=60;i++){
        Replay.seek(Replay.span[1]*i/60);
        out.pile.replay=Math.min(out.pile.replay,FF.camera.position.distanceTo(RV.chest.g.position));
      }
      Replay.close(); click('againbtn'); step(.25); quit();
      start('mall');
      const target = kind=>Destruction.info().targets.find(t=>t.kind===kind);
      function crash(kind,speed) {
        launch(); step(.15);
        const t=target(kind);
        if(!t)throw Error('Missing target '+kind);
        FF.cart.setTranslation({x:t.x,y:Math.max(.01,t.y-.52),z:t.z-1.66},true);
        FF.cart.setLinvel({x:0,y:0,z:speed},true);
        step(.48);
        const event=Destruction.events.find(e=>e.kind===kind && e.pieces);
        if(!event)throw Error('No break of '+kind+' '+JSON.stringify(target(kind)));
        return {impulse:event.impulse,position:event.position,delay:event.lastDelay,solid:target(kind).solid,
          fragments:event.pieces.map(p=>[p.delay,p.land,p.floor,p.from.y,p.type]),count:Destruction.info().count};
      }
      out.table=crash('table',18);
      FF.key('KeyR'); FF.key('KeyR','keyup'); step(.3);
      out.reset=target('table');
      out.display=crash('display',17);
      // Saturate the mesh pool with real fragments from this shelf. The
      // latest chip of stock must still be visible after a long chain.
      const spill=Destruction.events.find(e=>e.kind==='display' && e.pieces);
      const block=spill.pieces.find(p=>p.type==='block');
      const full=Array.from({length:Destruction.info().limit},()=>block);
      const last={...block, from:block.from.clone().set(5,3,2), delay:0};
      Destruction.update(spill.t+.01,[{...spill,pieces:full},{...spill,t:spill.t+.01,pieces:[last]}]);
      const heaps=FF.scene.children.filter(o=>o.name==='wreckage');
      out.saturation=heaps.some(m=>m.count===m.instanceMatrix.count &&
        Array.from({length:m.count},(_,i)=>m.instanceMatrix.array[16*i+12]).some(x=>x===last.from.x));
      Destruction.update();
      finish();
      const pose=()=>FF.scene.children.filter(o=>o.name==='wreckage').map(o=>Array.from(o.instanceMatrix.array.slice(0,o.count*16)));
      click('replaybtn');
      Replay.seek(0);out.clean=pose().every(a=>a.length===0) && target('display').visible;
      Replay.seek(.66);const snapshot=pose(); Replay.seek(Replay.span[1]);const after=pose();
      Replay.seek(.66);
      out.rewound=JSON.stringify(snapshot)===JSON.stringify(pose());
      out.moved=snapshot.some(a=>a.length>0)&&JSON.stringify(snapshot)!==JSON.stringify(after);
      Replay.close();
      out.venues = [];
      for (const [course,kind,mesh] of [['plaza','bin','bin-lid'],['cruise','buffet','buffet-covers'],['carwash','brush','wash-foam']]) {
        click('againbtn'); step(.3); quit();
        start(course); launch(); step(.15);
        const node=FF.courseGroup.getObjectByName(mesh), foam=kind==='brush';
        const t=foam ? {x:-1.36,y:.58,z:21.5} : node.parent.position;
        const before=foam ? node.count : node.visible;
        FF.cart.setTranslation({x:t.x,y:Math.max(.035,t.y-.54),z:t.z-(foam?2.14:1.66)},true);
        FF.cart.setLinvel({x:0,y:0,z:17},true);
        step(.30);
        const live=foam ? node.count : node.visible;
        const e=Destruction.events.find(e=>e.kind===kind && e.pieces);
        const pieces=e?.pieces.map(p=>p.type);
        finish();
        click('replaybtn');
        const state=()=>({
          matrices:foam ? Array.from(node.instanceMatrix.array.slice(0,node.count*16)) : pose().flat(),
          water:course==='cruise' ? FF.Backdrop.seaTime : null,
          ground:FF.course.groundAt(2,6), sim:Replay.sim
        });
        Replay.seek(0);
        const beginning=foam ? node.count : node.visible;
        Replay.seek(.34);
        const snap=state(), visible=foam ? node.count : node.visible;
        Replay.seek(Replay.span[1]);
        const end=state();
        Replay.seek(0); Replay.seek(.34);
        out.venues.push({kind,before,live,pieces,beginning,visible,
          finite:snap.matrices.length>0 && snap.matrices.every(Number.isFinite),
          changed:JSON.stringify(snap.matrices)!==JSON.stringify(end.matrices),
          repeat:JSON.stringify(snap)===JSON.stringify(state()),
          water:snap.water, endWater:end.water, ground:snap.ground,
          expected:course==='cruise' ? .82+2*Math.tan(.093*Math.sin(snap.sim*1.92)) : null});
        Replay.close();
      }
      return out;
    });
    console.log('Grip error and acting',JSON.stringify(data.grips));
    assert.deepEqual(data.grips.map(g=>g.ride),['cart','gurney','wheelchair','wagon']);
    for (const g of data.grips) {
      assert.ok(g.error<.045,g.ride+' loses the rail by '+g.error);
      assert.ok(g.effort>.25 && g.shift>.01 && Math.abs(g.bank)>.1,g.ride+' responds to charge and steering');
    }
    for (const chair of data.chair) {
      assert.equal(chair.ride,'chair');
      assert.ok(chair.movement>.005 && chair.huck,'office chair visibly winds up and bails');
      assert.deepEqual(chair.charged,chair.idle,'animated wind-up cannot reposition the physical rider');
    }
    assert.deepEqual(data.chair[0].air,data.chair[1].air,'waiting in aim cannot change the office chair launch');
    assert.ok(data.pile.finished && data.pile.hit && data.pile.samples>20,JSON.stringify(data.pile));
    assert.ok(data.pile.nearest>1.4 && data.pile.replay>1.4,'camera inside the prize pile '+JSON.stringify(data.pile));
    assert.deepEqual(data.pivot.middle,data.pivot.again);
    assert.ok(Math.abs(data.pivot.middle.pivot-data.pivot.beginning.pivot)>.005,'wagon pivot is recorded');
    for (const e of [data.table,data.display]) {
      assert.ok(!e.solid && e.impulse>0 && e.count>0);
      assert.ok(Object.values(e.position).every(Number.isFinite));
      assert.ok(e.fragments.every(p=>p.slice(0,4).every(Number.isFinite)));
      assert.equal(e.delay, Math.max(...e.fragments.map(p=>p[0]+p[1])));
    }
    assert.ok(data.table.fragments.some(p=>p[4]==='round'));
    assert.ok(data.reset.visible && data.reset.solid);
    assert.ok(new Set(data.display.fragments.map(p=>p[0])).size>2,'stock spills in stages');
    assert.ok(data.clean && data.rewound && data.moved,'seek restores the same moving pieces');
    assert.ok(data.saturation,'new fragments are visible when the pool is full');
    for (const v of data.venues) {
      assert.ok(v.finite && v.changed && v.repeat,v.kind+' must move and rewind consistently');
      if (v.kind==='brush') {
        assert.ok(v.live>v.before && v.visible>v.beginning,'the brush adds foam to the arch mist');
      } else {
        assert.ok(v.before && v.beginning && !v.live && !v.visible,v.kind+' cover detaches and rewinds');
        assert.ok(v.pieces.includes('sheet') && v.pieces.includes('round'));
        if (v.kind==='buffet') {
          assert.ok(v.endWater>v.water,'ocean clock moves');
          assert.ok(Math.abs(v.ground-v.expected)<.01,'shadow height follows the recorded deck');
        }
      }
    }
    assert.deepEqual(errors,[]);
    console.log('PASS five ride poses, launch parity, steering, pivot, furniture, debris pools, deck, foam and rewinds');
  } finally { await browser.close(); }
})().catch(error=>{ console.error(error); process.exitCode=1; });
