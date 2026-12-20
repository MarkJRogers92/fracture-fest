import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import * as THREE from 'three';

const read=name=>readFileSync(new URL('../../src/'+name,import.meta.url),'utf8');
const rider=read('30-rider.js').split('const partType')[0];
const source=rider+read('59u-tv.js').replace('return {open,take,inset,insetClip,','return {deskCall,previousVisit,decode,order,library,deskArt,bumper,open,take,inset,insetClip,')+'\nBadTV';
function rig(){
  const storage=new Map(), clock={now:1770000000000};
  const elements={};
  const env={
    THREE, V3:(...args)=>new THREE.Vector3(...args),clamp:THREE.MathUtils.clamp,lerp:(a,b,t)=>a+(b-a)*t,
    Date:class extends Date {static now(){return clock.now;}},
    btoa,atob,fmt:String,COURSES:{plaza:{name:'Plaza'}},Vehicles:{current:{id:'cart',label:'Cart'}},
    Tutorial:{},LaneParty:{},StuntSchool:{},$:id=>elements[id],groundAt:()=>0,
    cartGroup:{position:new THREE.Vector3(),quaternion:new THREE.Quaternion(),visible:true},
    RV:{chest:{g:{position:new THREE.Vector3(.7,.12,3)}}},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}
  };
  const desk=runInNewContext(source,env);
  const run=(score=500,peak=6)=>{
    const frames=Array.from({length:121},(_,i)=>{
      const transforms=new Float32Array(15*7);
      for(let n=0;n<15;n++){
        const off=n*7;
        transforms[off]=n/10;
        transforms[off+1]=n/3+2*Math.sin(i/60);
        transforms[off+2]=i/10;
        transforms[off+6]=1;
      }
      return {transforms,time:i/30,score};
    });
    return {course:'plaza',safety:false,total:score,peak:{time:2,speed:peak},frames,impacts:[],injuries:[],end:4};
  };
  const entry=()=>JSON.parse(storage.get('ff-tv-v1'))[0];
  return {env,clock,elements,storage,desk,run,entry};
}
function canvas(){
  const calls=[];
  const ctx=new Proxy({},{get:(o,key)=>(...args)=>{
    assert.ok(args.filter(x=>typeof x==='number').every(Number.isFinite),key+' received an invalid number');
    calls.push([key,...args]);
  }});
  return {ctx,calls};
}

test('FF TV samples the actual 3D path and draws repeatably on a rewind',()=>{
  const {desk,run,entry}=rig();
  desk.take(run());
  const r=entry(),data=desk.decode(r);
  assert.equal(data.length,55*46);
  assert.equal(data[0],10);
  assert.equal(data[7],20);
  assert.equal(data[6],32767);
  assert.equal(data[46*54+2],1200);
  const art=t=>{
    const {ctx,calls}=canvas();
    desk.deskArt(ctx,r,data,t,0,2,false);
    return calls;
  };
  const first=art(.4),second=art(3.2);
  assert.ok(first.some(([name,label])=>name==='fillText'&&label==='500 pts'));
  assert.notDeepEqual(first,second);
  assert.deepEqual(first,art(.4));
  const {ctx,calls}=canvas();
  desk.bumper(ctx,1);
  assert.ok(calls.some(([name,label])=>name==='fillText'&&label==='FLEXI CAST'));
});
test('Weekly highlights retain high scores and bloopers, limit size and expire after seven days',()=>{
  const {desk,clock,run,storage}=rig();
  desk.take(run(9013));
  desk.take(run(14,45));
  for(let i=0;i<22;i++){clock.now+=10;desk.take(run(55+i));}
  const list=desk.library();
  assert.equal(list.length,12);
  assert.equal(desk.order(list,false)[0].score,9013);
  assert.equal(desk.order(list,true)[0].score,14);
  assert.ok(storage.get('ff-tv-v1').length<90000);
  clock.now+=7*86400000;
  assert.equal(desk.library().length,0);
});
test('Bad imported clips, a blocked save, and practice runs never break the report',()=>{
  const {desk,env,run,storage,entry}=rig();
  env.StuntSchool.current='tuck';desk.take(run());
  assert.equal(storage.size,0);
  env.StuntSchool.current=null;desk.take(run());
  const r=entry();
  storage.set('ff-tv-v1',JSON.stringify([{...r,course:'__proto__'},{...r,data:'X'},null,{...r,length:30}]));
  assert.equal(desk.library().length,0);
  storage.set('ff-tv-v1','?');
  env.localStorage.setItem=()=>{throw Error('quota')};
  desk.take(run(7345));
  assert.equal(desk.library()[0].score,7345);
});
test('The inset appears after separation only and stays within the portrait crop',()=>{
  const {desk,elements}=rig();
  const {calls,ctx}=canvas();
  elements['tv-cart']={getContext:()=>ctx};
  desk.inset(true,true);desk.insetClip(ctx,{width:720,height:1280});
  assert.equal(calls.length,0);
  desk.inset(true,false);desk.insetClip(ctx,{width:720,height:1280});
  const [op,,x,y,w,h]=calls.at(-1);
  assert.equal(op,'drawImage');
  assert.ok(x>.68*720&&x+w<720&&y>0&&y+h<1280);
  desk.inset(false,false);
  assert.equal(elements['tv-cart'].hidden,true);
});
test('A missed Safety gate cannot outrank a successful rescue despite 100% condition',()=>{
  const {desk,run}=rig();
  desk.take({...run(0),safety:true,frames:run(100).frames});
  desk.take({...run(61),safety:true,frames:run(60).frames});
  assert.equal(desk.order(desk.library(),false)[0].score,60);
  assert.equal(desk.order(desk.library(),true)[0].missed,true);
});
test('Director pairs a near finisher with a hit and cuts separately for a late finisher',()=>{
  const source=read('57a-director.js').split('function crashLens')[0];
  const settings={motion:false};
  const edit=runInNewContext(source+'\nmakeCrashReel',{settings,THREE,lerp:THREE.MathUtils.lerp,crashLens:()=>null});
  const {run}=rig(),r=run();
  for(const f of r.frames)f.sim=f.time;
  const finale={name:'Self Checkout',time:2.05};
  Object.assign(r,{finale,highlight:2,moments:[{id:'release',label:'Bail',time:.25},{id:'hit',label:'Hit',time:2,description:'Hit'}]});
  const merged=edit(r);
  assert.equal(merged.moments.length,2);
  const hit=merged.moments.find(s=>s.id==='hit');
  assert.ok(hit.finale);assert.equal(hit.kind,finale.name);
  assert.equal(merged.frames.find(f=>f.time===hit.time).originalTime,2);
  r.finale.time=3.2;
  const late=edit(r);
  assert.equal(late.moments.length,3);
  assert.equal(late.moments.find(s=>s.id==='finale').detail,finale.name);
  settings.motion=true;
  const steady=edit(r);
  assert.equal(steady.moments.length,1);assert.equal(steady.moments[0].kind,'Steady');
});
test('Earned Arcade spots follow the recorded run when sponsors change, old clips still load',async()=>{
  const {sponsors}=await import('../../src/modules/backlot.mjs');
  const {desk,env,run,storage,clock}=rig();
  desk.take(run());
  env.PressClub={spot:i=>sponsors[i].spot};
  for(let i=0;i<sponsors.length;i++){
    clock.now++;
    env.RUN={pressReceipt:{brand:i,sponsorPay:sponsors[i].pay}};
    desk.take(run(1500+i));
    const spot=desk.library()[0].spot;
    const {ctx,calls}=canvas();
    desk.bumper(ctx,spot);
    assert.ok(calls.some(([method,s])=>method==='fillText'&&s===sponsors[i].name.toUpperCase()));
  }
  const clips=desk.library();
  assert.equal(clips.length,4);
  assert.deepEqual(Array.from(clips,r=>r.spot),[4,1,5,undefined]);
  storage.set('ff-tv-v1',JSON.stringify([{...clips[0],spot:'constructor'}]));
  assert.equal(desk.library()[0].spot,undefined);
});

test('FF TV fits a nearby fracture into its clip while Impact Lab keeps the actual peak',()=>{
  const {desk,run,entry,storage}=rig();
  const take=run();
  // Extend the original four-second recording to eight seconds.
  take.frames=take.frames.concat(take.frames.slice(1).map(f=>({...f,time:f.time+4})));
  take.end=8;
  take.peak.time=3;
  take.fracture={time:6.2,injury:{tier:5}};
  take.rider='gram';take.targets=4;take.bestTrick={time:1};
  desk.take(take);
  const clip=desk.library()[0];
  assert.ok(clip.at>=.29 && clip.length-clip.at>=3.2);
  assert.equal(clip.rider,'gram');
  assert.equal(clip.tier,5);assert.equal(clip.targets,4);assert.equal(clip.trick,true);
  storage.set('ff-tv-v1',JSON.stringify([{...entry(),rider:'__proto__',tier:42,targets:-8}]));
  const bad=desk.library()[0];
  assert.equal(bad.rider,undefined);assert.equal(bad.tier,0);assert.equal(bad.targets,0);
});

test('FF TV compares against the most recent matching visit in a score-sorted library',()=>{
  const {desk}=rig(),r={course:'plaza',date:50,safe:false,hits:0};
  const older={...r,date:1,tier:5},last={...r,date:4};
  const past=desk.previousVisit(r,[older,{...r,date:60},{...r,safe:true,date:45},last,{...r,course:'lodge',date:40}]);
  assert.equal(past,last);
  assert.equal(desk.deskCall(r,past),undefined);
  assert.match(desk.deskCall(r,older)[0],/injury free/);
  assert.match(desk.deskCall({...r,targets:5})[0],/5 targets/);
});
