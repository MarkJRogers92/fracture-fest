// Verify the 2.0 floor effects, glass, shutters and double caster. Set a
// cart's position and velocity, then let the game and Rapier handle the rest.
const assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const page=await browser.newPage({viewport:{width:960,height:540}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await page.addInitScript(()=>{
      localStorage.setItem('ff-settings-v1',JSON.stringify({quality:'performance',rider:'classic',motion:false}));
      localStorage.setItem('ff-tutorial-v1','done');
    });
    await page.goto(pathToFileURL(path.resolve(__dirname,'../../index.html')).href+'?nointro&balanceSeed=scenery',{timeout:180000});
    await page.waitForFunction(()=>window.FF && (FF.manualFrames=true),null,{timeout:180000});
    await page.evaluate(()=>{
      const click=id=>document.getElementById(id).click(),step=t=>FF.advance(t,60,false);
      const launch=(aim=0,power=.86)=>{
        click('startbtn');step(.28);
        FF.G.aimYaw=aim;FF.key('Space');step(.04);FF.G.charge=power;FF.key('Space','keyup');step(.3);
      };
      const finish=()=>{
        for(let i=0;i<90&&FF.G.state!=='report';i++)step(.5);
        if(FF.G.state!=='report')throw Error('Run failed to settle '+FF.G.state);
      };
      const cart=(x,y,z,vx,vz)=>{
        FF.cart.setRotation({x:0,y:0,z:0,w:1},true); FF.cart.setAngvel({x:0,y:0,z:0},true);
        FF.cart.setTranslation({x,y,z},true);
        FF.cart.setLinvel({x:vx,y:0,z:vz},true);
      };
      const choose=id=>{click('coursesbtn');document.querySelector('[data-course="'+id+'"]').click()};
      window.fixture={click,step,launch,finish,cart,choose};
    });
    for(const id of ['plaza','loading-dock','carwash']){
      const a=await page.evaluate(id=>{
        const {launch,step,click,finish,cart,choose}=fixture;
        if(id!=='plaza')choose(id);
        launch();
        const room=FF.Destruction.events.backlot;
        if(!room)throw Error('Missing shutter on '+id);
        const panel=FF.scene.children.find(o=>o.name.startsWith('Backlot /')&&o.visible).children[2];
        // Send the already empty cart down the side lane. A still-seated
        // rider would trigger the normal automatic bail on teleport.
        FF.key('Space');FF.key('Space','keyup');step(.4);
        cart(room.x,.035,room.z-1.6,0,13);step(1.2);
        const info=FF.run.backlot, pose=FF.cart.translation();
        const phones=FF.courseGroup.getObjectByName('crowd-recording')?.count;
        const damage=FF.run.property.items.filter(p=>p.name.endsWith('shutter')).length;
        finish();
        click('replaybtn');FF.Replay.seek(0);
        const first=panel.visible;
        FF.Replay.seek(FF.Replay.span[1]);const last=panel.visible;FF.Replay.close();
        return {info,damage,first,last,phones,pose};
      },id);
      console.log(id,a);
      assert.equal(a.info?.points,1900);
      assert.equal(a.damage,1);assert.equal(a.first,true);assert.equal(a.last,false);
      if(id==='plaza')assert.ok(a.phones>0);
    }
    const pool=await page.evaluate(()=>{
      const {launch,step,click,choose,cart}=fixture;
      choose('splash');launch();
      FF.key('Space');FF.key('Space','keyup');step(.4);
      cart(.1,.015,1,4.7,5);step(.34);FF.advance(0,60,true);
      const t=FF.G.simT;
      const count=()=>['skid-marks','foam-rings','foam-droplets'].map(id=>FF.scene.getObjectByName(id).count);
      const live=count();FF.Destruction.update(t-.45);const before=count();FF.Destruction.update(t);const again=count();
      FF.CrashKit.reset();FF.CrashKit.clang(12);step(1.1);FF.CrashKit.clang(14);FF.CrashKit.draw();
      const two=FF.scene.getObjectByName('lost-caster-left').visible;
      FF.key('KeyR');FF.key('KeyR','keyup');step(.15);
      return {live,before,again,two,reset:count()};
    });
    console.log('pool',pool);
    assert.ok(pool.live.every(x=>x>0));assert.deepEqual(pool.before,[0,0,0]);assert.deepEqual(pool.again,pool.live);
    assert.equal(pool.two,true);assert.deepEqual(pool.reset,[0,0,0]);
    const glass=await page.evaluate(()=>{
      const {step,click,cart}=fixture;
      click('settingsbtn');click('exit-run');document.querySelector('[data-course="mall"]').click();
      click('startbtn');step(.28);
      const key=FF.Glass.panes.find(k=>k.startsWith('esc-L')),pane=FF.Glass.info(key);
      FF.G.state='ragdoll';
      const test=speed=>{cart(pane.x+.9,pane.y,pane.z,-speed,0);step(.5);FF.Glass.update();
        return [FF.Glass.info(key).solid,FF.courseGroup.getObjectByName('stress-lines').visible]};
      const soft=test(2), time=FF.G.simT, hard=test(6);
      FF.Glass.update(time);
      return {soft,hard,seek:FF.courseGroup.getObjectByName('stress-lines').visible};
    });
    console.log('glass',glass);
    assert.deepEqual(glass,{soft:[true,true],hard:[false,false],seek:true});
    assert.deepEqual(errors,[]);
    console.log('PASS secret rooms, replay, wet tracks, two casters, glass and crowd');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
