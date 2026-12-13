// Exercise the real gamepad poll and frame loop with standard controller events.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
(async () => {
  const b = await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH || undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const p = await b.newPage({viewport:{width:960,height:540}});
    const errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
    await p.addInitScript(()=>{
      localStorage.setItem('ff-tutorial-v1','done');
      localStorage.setItem('ff-settings-v1',JSON.stringify({quality:'performance',rider:'classic',motion:false,volume:0}));
      window.pad={mapping:'standard',buttons:Array.from({length:17},()=>({pressed:false,value:0})),axes:[0,0,0,0]};
      navigator.getGamepads=()=>[window.pad];
    });
    await p.goto(pathToFileURL(path.resolve(__dirname,'../../index.html')).href+'?nointro&balanceSeed=orbit',{timeout:160000});
    await p.waitForFunction(()=>window.FF&&!FF.G.splash,null,{timeout:150000});
    const shot=async key=>{if(process.env.FF_SHOTS)await p.screenshot({path:process.env.FF_SHOTS+'/'+key+'.jpg',quality:82})};
    const live=await p.evaluate(async()=>{
      window.tickPad=async (x=0,y=0,n=2,click=false,left=0)=>{
        pad.axes=[left,0,x,y];pad.buttons[11].pressed=click;
        FF.manualFrames=false;
        for(let i=0;i<n;i++)await new Promise(r=>requestAnimationFrame(r));
        FF.manualFrames=true;
      };
      window.clickId=id=>document.getElementById(id).click();
      window.eye=()=>FF.camera.position.toArray();
      const {G}=FF;
      await tickPad(1,.5);
      const title=!!G.cam.manualView;
      clickId('startbtn');
      await tickPad(.11,-.11);
      const drift=!!G.cam.manualView, start=eye();
      await tickPad(.85,.45,6);
      const angle={...G.cam.manualView}, moved=eye(), aim=G.aimYaw;
      await tickPad(-.7,.4,3,false,.72);
      const both={...G.cam.manualView,aim:G.aimYaw};
      await tickPad();
      clickId('settingsbtn');
      const before=G.cam.manualView?.yaw;
      await tickPad(1,.5,2,true);
      const paused=document.getElementById('pause').open && G.cam.manualView?.yaw===before;
      document.getElementById('pause').close();
      await tickPad();
      await tickPad(1,-1,3,true);
      await tickPad();
      FF.advance(.45,60,true);
      return {title,drift,start,moved,angle,aim,both,paused,center:G.cam.yaw-G.aimYaw,zoom:G.cam.zoom,pos:eye(),chest:FF.RB.chest.translation()};
    });
    console.log('live',JSON.stringify(live));
    await shot('center');
    assert.ok(!live.title && !live.drift && live.paused);
    assert.notDeepEqual(live.start,live.moved);
    assert.equal(live.aim,0);
    assert.ok(live.both.aim<0 && live.both.yaw>live.angle.yaw && live.both.pitch>live.angle.pitch);
    assert.ok(Math.abs(live.center-Math.PI)<.01 && live.zoom===1);
    assert.ok(live.pos[2]<live.chest.z);
    const air=await p.evaluate(async()=>{
      const {G}=FF;
      FF.key('Space');G.charge=.92;FF.key('Space','keyup');
      await tickPad(-1,0,3);
      const rolling=G.state, from=G.cam.manualView.yaw;
      for(let i=0;i<300 && G.state==='rolling' && FF.cart.translation().z<FF.course.lip-.85;i++) FF.advance(1/60,60,false);
      FF.key('Space');
      await tickPad(1,0,3,false,-.9);
      const result={rolling,from,to:G.cam.manualView.yaw,state:G.state,held:G.actionHeld,flail:G.wantsFlail};
      FF.key('Space','keyup'); await tickPad();
      return result;
    });
    console.log('air',air);
    assert.ok(air.rolling==='rolling' && air.state==='ragdoll' && air.held && air.flail && air.to<air.from);
    await shot('air');
    const replay=await p.evaluate(async()=>{
      const {G,Replay}=FF;
      for(let i=0;i<2000 && G.state!=='report';i++)FF.advance(1/30,30,false);
      window.reportEye=eye();
      clickId('replaybtn');
      const start=Replay.sim;
      await tickPad(.8,0,3);
      const playing=Replay.playing && Replay.sim>start;
      Replay.seek(Replay.span[1]*.45);
      const time=Replay.sim, before=eye(), rider=FF.RV.chest.g.position.toArray();
      await tickPad(-1,.35,6);
      const after=eye(), still=!Replay.playing&&Replay.sim===time, which=document.getElementById('replay-camera').value;
      const pausedRider=FF.RV.chest.g.position.toArray();
      Replay.seek(0); Replay.seek(Replay.span[1]*.45);
      return {playing,still,which,before,after,rider,pausedRider,seek:eye()};
    });
    console.log('replay',JSON.stringify(replay));
    await shot('paused');
    assert.ok(replay.playing&&replay.still&&replay.which==='orbit');
    assert.deepEqual(replay.rider,replay.pausedRider);
    assert.notDeepEqual(replay.before,replay.after);
    assert.deepEqual(replay.after,replay.seek);
    const end=await p.evaluate(async()=>{
      const {Replay,G}=FF;
      await tickPad(0,0,2,true);
      const behind=eye()[2]<FF.RV.chest.g.position.z;
      const select=document.getElementById('replay-camera');
      select.value='wide';select.dispatchEvent(new Event('change'));
      const wide=!Replay.orbiting && FF.camera.fov===54;
      select.value='director';select.dispatchEvent(new Event('change'));
      const director=!Replay.orbiting;
      clickId('replay-back');
      const restored=reportEye.every((v,i)=>v===eye()[i]);
      clickId('againbtn');
      return {behind,wide,director,restored,retry:!G.cam.manualView && G.state==='aim'};
    });
    console.log('end',end);
    assert.ok(Object.values(end).every(Boolean));
    assert.deepEqual(errors,[]);
    console.log('PASS right stick, R3, aim, flight, pause, replay and retry');
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
