// Place the cart in front of each display and let Rapier produce the contact.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const origin = require('./game-origin.cjs');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const page=await browser.newPage(), errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))});
    await page.addInitScript(()=>{
      localStorage.setItem('ff-settings-v1',JSON.stringify({quality:'performance',rider:'classic',volume:0,motion:false}));
      localStorage.setItem('ff-tutorial-v1','done');
    });
    await page.goto(await origin()+'?nointro&balanceSeed=spills',{timeout:150000});
    await page.waitForFunction(()=>window.FF&&!FF.G.splash,null,{timeout:150000});
    for(const [id,kind] of [['superstore','screen'],['court','files'],['site','hardware'],
      ['scrapyard','hubcap'],['lodge','snow'],['museum','atoms'],['furniture','books'],['splash','bands'],['site','gate']]){
      const out=await page.evaluate(({id,kind})=>{
        FF.manualFrames=true;
        const step=t=>FF.advance(t,60,false);
        const click=id=>document.getElementById(id).click();
        document.querySelector('[data-course='+id+']').click();
        step(.1);click('startbtn');step(.2);
        const D=FF.Destruction, covers=[];
        FF.scene.traverseVisible(o=>{if(o.name===kind+'-cover')covers.push(o)});
        const pos=o=>o.getWorldPosition(new FF.THREE.Vector3());
        const target=covers.map(pos).sort((a,b)=>a.z-b.z||a.y-b.y||Math.abs(a.x)-Math.abs(b.x))[0];
        if(!target)throw Error(id+' display missing');
        FF.key('Space');step(.58);FF.key('Space','keyup');step(.1);
        FF.cart.setTranslation({x:target.x,y:target.y,z:target.z-1.45},true);
        FF.cart.setLinvel({x:0,y:0,z:21},true);
        step(.32);
        const hits=D.events.filter(e=>e.kind===kind), event=hits[0];
        if(!event)throw Error(id+' missed '+JSON.stringify([target,FF.cart.translation(),FF.G.state,D.events.map(e=>e.kind)]));
        const hidden=!event.mesh.visible, count=event.pieces.length;
        D.update(event.t-.01);const rewound=event.mesh.visible;
        D.update(22);
        const seen=D.occluders.filter(m=>m.count);
        const versions=()=>seen.map(m=>m.instanceMatrix.version);
        const before=versions();
        D.update(23);
        const settled=seen.length>0&&seen.every(m=>m.instanceMatrix.array.slice(0,16*m.count).every(Number.isFinite));
        const replayed=!event.mesh.visible,after=versions();
        FF.key('KeyR');FF.key('KeyR','keyup');step(.1);
        const ready=covers.every(m=>m.visible)&&FF.G.state==='aim';
        click('settingsbtn');click('exit-run');step(.1);
        return {count,hidden,rewound,replayed,settled,before,after,ready,unique:hits.length===new Set(hits.map(e=>e.mesh)).size};
      },{id,kind});
      console.log(kind,out);
      assert.ok(out.count>1&&out.hidden&&out.rewound&&out.replayed&&out.settled&&out.ready&&out.unique);
      assert.deepEqual(out.after,out.before,'stationary debris should not be re-uploaded');
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
