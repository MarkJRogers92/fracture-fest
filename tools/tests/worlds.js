// Exercise each new course with a real launch, bail, report and replay.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.FF_CHROMIUM_PATH||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
 const p=await browser.newPage({viewport:{width:960,height:540}});
 const errors=[];p.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)});
 await p.addInitScript(()=>{
   localStorage.setItem('ff-settings-v1',JSON.stringify({rider:'classic',quality:'performance',motion:true}));
   localStorage.setItem('ff-tutorial-v1','done');
 });
 await p.goto(pathToFileURL(path.resolve(__dirname,'../../index.html')).href+'?nointro&balanceSeed=trip',{timeout:100000});
 await p.waitForFunction(()=>window.FF&&!FF.G.splash,null,{timeout:75000});
 await p.evaluate(()=>{FF.manualFrames=true;FF.advance(.25,60,false)});
 const ids=['superstore','court','cruise','wedding','studio','site','village','funeral','scrapyard','lodge','museum'];
 for (const id of ids){
  const state=await p.evaluate(([id,render])=>{
    const c=x=>document.querySelector(x).click(),step=t=>FF.advance(t,60,false);
    c('[data-course="'+id+'"]');if(FF.courseChallenges[id].length!==3||FF.Contracts.list(id).length!==3)throw Error('Missing goals at '+id);
    c('#scout-open');
    const names=new Set();
    for(let i=0;i<3;i++){
      names.add(document.getElementById('scout-name').textContent);
      c('#scout-next');
    }
    if(names.size!==3)throw Error('Scout duplicates at '+id);
    c('#scout-close');
    c('#startbtn');step(.24); if(FF.run.trip.seen.size!==0)throw Error("Scoring before the push");
    FF.key('Space');step(.65);FF.key('Space','keyup');
    for(let i=0;i<600 && FF.G.state==='rolling';i++){
      if(FF.cart.translation().z>FF.course.lip-.7){FF.key('Space');FF.key('Space','keyup');break}
      step(1/60)
    }
    step(.7);if(render)FF.advance(0,60,true);
    return [FF.course.id,FF.G.state,FF.renderer.getContext().getError(),FF.cart.translation().z]
  },[id,!!process.env.FF_SHOTS]);
  console.log(state);assert.equal(state[0],id);assert.equal(state[1],'ragdoll');assert.equal(state[2],0);
  if(process.env.FF_SHOTS)await p.screenshot({path:path.join(process.env.FF_SHOTS,id+'.jpg'),quality:86,timeout:60000});
  const r=await p.evaluate(()=>{
    const c=x=>document.querySelector(x).click();
    for(let i=0;i<72&&FF.G.state!=='report';i++)FF.advance(.5,60,false);
    const trip=FF.run.trip;
    const data={state:FF.G.state,score:FF.run.score,prizes:trip.seen.size,points:trip.score,huck:FF.run.huck,air:FF.run.maxAir};
    if(FF.G.state==='report'){
      c('#replaybtn');FF.advance(.5,60,false);data.replay=FF.Replay.active;
      const items=FF.courseGroup.children.filter(o=>o.userData.locationProp);
      const pose=t=>{
        FF.Replay.seek(t);
        return items.flatMap(o=>[...o.position.toArray(),...o.quaternion.toArray()]);
      };
      const [a,b]=FF.Replay.span;
      const first=pose(a),last=pose(b),rewind=pose(a);
      data.finite=first.length>0&&[...first,...last].every(Number.isFinite);
      data.rewind=first.every((x,i)=>Math.abs(x-rewind[i])<1e-6);
      data.changed=first.some((x,i)=>Math.abs(x-last[i])>.01);
      FF.Replay.close();c('#coursesbtn');
    }
    return data;
  });
  if(['scrapyard','lodge','museum'].includes(id))assert.ok(r.prizes>=3,id+' should reach its course goal with a well-timed launch');
  console.log(id,JSON.stringify(r));assert.equal(r.state,'report');assert.equal(r.huck,true,id+' missed the lip');assert.equal(r.replay,true);assert.ok(r.finite&&r.rewind&&r.changed,'3D replay failed for '+id);assert.ok(Number.isFinite(r.score));assert.equal(r.points,[...Array(r.prizes)].reduce((s,_,i)=>s+400+Math.min(5,i+1)*100,0));
 }
 assert.deepEqual(errors,[]);console.log('PASS production locations');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
