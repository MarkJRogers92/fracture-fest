import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {seededRandom} from '../../src/modules/seeded-random.mjs';
const source=file=>readFileSync(new URL('../../src/'+file+'.js',import.meta.url),'utf8');
const src=['59l-terminal','59l2-risk','59l3-championship','59l4-overdrive','59s-perks'].map(source).join('\n');
const SAVE='ff-overdrive-stop-v1';
const clone=value=>JSON.parse(JSON.stringify(value));
function game(ctx={}){
  const data=new Map();
  const localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  Object.assign(ctx,{seededRandom,localStorage,balanceSeed:'kit'});
  const [od,kit]=runInNewContext(src+'\n;[Overdrive,DriveKit]',ctx);
  return {od,data,kit};
}
const clear={
  maxAir:9.2,fractures:8,huck:true,style:{seen:new Set(['a','b','c','d','e']),poses:3,rebounds:2,mult:4,signature:'human'},
  peakCombo:9,tricks:[{pts:1000}],glass:new Set([1]),pinCount:10,barnShelves:3,barnGoods:18,wrecks:8,
  smashChain:{best:9},surfaces:new Set(['Grind rail','Cardboard box','Handrail']),alarms:new Set(['a']),
  hits:{'Wash brush':4},aftertouch:{hits:2,banks:1}
};
test('1.81 checkpoint replays the original shops, purchases and amounts',()=>{
  const {od,data}=game();
  // Captured using 8d8ddb3, the 1.81 release.
  const prev={seed:'CLASSIC',unlocked:[],actions:[[1000,true],'gymnast',0,[1000,true],'photo',0,[1000,true],'receipt',0,[1000,true],'stunt',0,[1000,true],'laugh']};
  data.set(SAVE,JSON.stringify(prev));
  const t=od.resume();
  assert.equal(t.rules,1);
  assert.deepEqual(clone(t.perks),['gymnast','photo','receipt','stunt','laugh']);
  assert.equal(t.cash,8);assert.equal(t.total,55500);
  assert.deepEqual(clone(t.hand.shop.map(k=>k.id)),['laugh','scrap','showtime']);
  assert.ok(od.choose(t,0));od.finish(t,clear,1000);
  assert.equal(od.resume().rules,1);
  assert.equal(od.begin('new').rules,5);
});
test('Deck has 104 permanent tour perks, 48 legendary pairs and working evolutions',()=>{
  const {od}=game();
  const cards=Object.keys(od.perks).filter(k=>!['coupon','life'].includes(k));
  assert.equal(cards.length,104);
  assert.equal(od.legendary.length,48);
  const seen=new Set();
  for(const [a,b,id,effect] of od.legendary){
    assert.ok(cards.includes(a)&&cards.includes(b)&&a!==b&&effect.length);
    assert.ok(!seen.has(id));seen.add(id);
    const t=od.begin('link');
    t.perks=[a,b];
    assert.ok(od.manifest(t).includes(id));
  }
  const evolved=new Set();
  for(let n=0;n<300;n++){
    const t=od.begin('hand'+n);
    od.finish(t,clear,100);
    const card=od.deal(t).shop.find(c=>c.evolution&&!c.disabled);
    if(!card)continue;
    assert.ok(od.buy(t,card.id));
    const others=od.legendary.filter(p=>p[0]===card.id||p[1]===card.id);
    assert.equal(od.stats(t)[card.id],1);
    for(let i=0;i<2;i++){
      assert.ok(od.choose(t,0));
      const result=od.finish(t,clear,100);
      assert.equal(result.evolved.includes(card.name),i===1);
      if(!i&&others.length)assert.ok(od.deal(t).shop.some(c=>others.some(other=>c.link.includes(other[2]))));
    }
    evolved.add(card.id);
    assert.equal(od.stats(t)[card.id],2);
    assert.equal(od.stats(od.resume())[card.id],2);
    if(evolved.size>=6)break;
  }
  assert.ok(evolved.size>=6);
});
test('Physical observations are bounded, restored and validated. Boss misses pay no loot.',()=>{
  const {od,data}=game();
  const t=od.begin('loot');od.finish(t,clear,50);
  const saved=JSON.parse(data.get(SAVE));
  assert.deepEqual(saved.actions[0],[50,true,3,5,5,7]);
  for(const bad of [[9,1,2,0],[1,1,-1,1],[1,'3',1,2],[2,0,1],[3,0,1,1,0]]){
    data.set(SAVE,JSON.stringify({...saved,actions:[[50,true,...bad]]}));
    assert.equal(od.resume(),null);
  }
  data.set(SAVE,JSON.stringify({...saved,rules:99}));
  assert.equal(od.resume(),null);
  assert.ok(od.choose(t,1));
  t.perks=['change','scrap','brittle','receipt','hustle'];
  const res=od.finish(t,clear,100);
  assert.equal(res.loot,3+6+5);
  assert.equal(res.gain,8+1+2+res.loot);
  assert.equal(od.pay(t,od.deal(t).dest[1]),8+1+2+4);
  for(const card of od.deal(t).shop)assert.equal(card.price,[4,6,9,3][card.tier]+2);
  t.perks.push('payroll');
  assert.ok(od.choose(t,0));od.finish(t,clear,50);
  for(const card of od.deal(t).shop)assert.equal(card.price,[4,6,9,3][card.tier]);
  assert.ok(od.choose(t,0));od.finish(t,clear,50);assert.ok(od.choose(t,0));
  const before=t.cash;
  const miss=od.finish(t,{...clear,pinCount:0},100);
  assert.ok(miss.retry);assert.equal(miss.loot,0);assert.equal(t.cash,before);
});
test('A shared route borrows eligibility only, rejects unknown values and preserves suspended play',()=>{
  const {od,data}=game();
  for(const input of [['<img>',[]],['OK',['house']],['OK',['hazard','hazard']],['OK',[['hazard']]],['OK',[],6],['OK',null]]){
    assert.ok(!od.shared(...input).ok);
  }
  const input=['hazard','chiro'];
  const {ok,trip}=od.shared('FREIGHT',input);
  assert.ok(ok);
  input.length=0;
  assert.equal(trip.unlocked.length,2);
  assert.equal(trip.stops.length,1);
  assert.equal(trip.cash,0);
  assert.equal(data.size,0);
  od.finish(trip,clear,10);
  assert.equal(od.record().unlocks.length,0);
  const before=data.get(SAVE);
  assert.equal(od.shared('OTHER',[]).ok,false);
  assert.equal(data.get(SAVE),before);
  assert.equal(od.resume().seed,'FREIGHT');
});
test('Financial tradeoffs, score bonuses and signature pairs apply to the intended stats',()=>{
  const {od}=game();
  const t=od.begin('od');
  t.perks=['crashloan','debt','payroll','jackpot','rails','pre','fraud','split','marquee'];
  const a=['mall','odAir',10000,0,5], b=['mall','odAir',20000,1,8];
  assert.equal(od.reward(t,a),2500);
  assert.equal(od.reward(t,b),40000);
  assert.equal(od.pay(t,b),11);
  t.cash=13;
  const rows=Object.fromEntries(od.bonuses(t,clear).map(([id,,n])=>[id,n]));
  assert.equal(rows.Payroll,9000);
  assert.equal(rows.Autograph,5000);
  assert.equal(rows['Third Rail'],7500);
  assert.equal(rows['Double billing'],6000);
  assert.equal(rows['Split Decision'],1950);
  assert.equal(rows.Marquee,8000);
});
test('Rebound, steering, power, launch, Style and meter pairs apply only to equipped stats',()=>{
  let meter=0;
  const {kit}=game({Aerial:{refill:n=>{meter+=n}},RUN:{sideBail:true},G:{releaseT:.2}});
  assert.equal(kit.taps({}),1);
  assert.equal(kit.taps({spring:1}),2);
  assert.equal(kit.taps({spring:1,slowhand:1}),3);
  assert.equal(kit.taps({crooked:1}),3);
  assert.equal(kit.windowTime({slowhand:2}),.9);
  assert.equal(kit.rebate({pre:2},50),200);
  assert.equal(kit.speed({miles:2,airSeconds:3}),1.24);
  assert.equal(kit.roll({roller:2}),1.5);
  assert.equal(kit.side({slingshot:2}),1.7);
  assert.equal(kit.steer({dizzy:1}),.7);
  assert.equal(kit.steer({dizzy:1,gymnast:1}),1);
  assert.ok(Math.abs(kit.steer({vector:1,slingshot:1})-1.8)<1e-9);
  assert.equal(kit.energy({jet:1,battery:1},false,false),.5);
  assert.equal(kit.energy({jet:1},true,true),.75);
  const style={seen:new Set(['star','rebound']),signature:'firework'};
  kit.credit({photo:1,model:1},style,true,true);assert.equal(meter,.4);
  assert.equal(kit.recharge({wind:1,pinball:1}),1.6);assert.equal(kit.recharge({}),.55);
  kit.credit({jackpot:1,showtime:1},style,true,false);assert.equal(style.mult,3);
  style.seen=new Set('abcdefg');
  kit.credit({rush:1,marquee:1,showtime:1},style,true,false);assert.equal(style.mult,8);
});
test('Real Rapier stage launches a second physical cart, frees luggage, inverts only the rider, and resets',async()=>{
  await RAPIER.init();
  const world=new RAPIER.World({x:0,y:-9.81,z:0});
  try{
    const create=(x,y,z)=>world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x,y,z));
    const box=(x,y,z)=>{
      const b=create(x,y,z);
      world.createCollider(RAPIER.ColliderDesc.cuboid(.2,.2,.2).setMass(2),b);
      return b;
    };
    const chest=box(0,6,1), cartBody=box(0,3,1),bag=box(1,3,1);
    cartBody.setLinvel({x:0,y:0,z:10},true);
    const propBodies=[{b:bag,pr:{fragile:{kind:'luggage'}}}];
    const RUN={odKit:{bogo:1,butterfingers:1,launchpad:1,miles:2,airSeconds:2,baggage:2,turbo:1,crooked:1},style:{rebounds:0}};
    const ctx={THREE,RAPIER,world,propBodies,cartBody,RUN,G:{state:'ragdoll',aimYaw:0,releaseT:1,simT:0},
      scene:new THREE.Scene(),std:()=>new THREE.MeshStandardMaterial(),cartGroup:{userData:{paint:{}}},
      Vehicles:{list:()=>[{id:'cart',show:[new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial())]}]},
      cartHandles:new Set(),surfByHandle:new Map(),SURF:{cart:{}},groups:(m,f)=>m*65536+f,GRP:{CART:4,WORLD:1,PROPS:8,RIDER:2},
      ORDER:['chest'],RB:{chest},HUD:{pop(){}},Mutators:{gravity:()=>-9.81},Aerial:{airborne:()=>true}};
    const {kit}=game(ctx);
    const k=RUN.odKit;
    kit.setup();
    assert.equal(propBodies.length,2);
    const spare=propBodies.at(-1);
    assert.ok(!spare.mesh.visible&&!spare.b.isEnabled());
    kit.bail(k,true);
    assert.ok(spare.mesh.visible&&spare.b.isEnabled());
    assert.ok(spare.b.linvel().z>15&&cartBody.linvel().z>15);
    assert.ok(Math.abs(chest.linvel().y-2)<1e-5);
    const h=1/120;world.timestep=h;ctx.G.h=h;
    assert.ok(!kit.protectedCargo(bag));
    kit.contact(bag.collider(0).handle,spare.b.collider(0).handle,12000);
    assert.ok(kit.protectedCargo(bag));
    k.invertUntil=.1;
    kit.step(k,h);
    assert.ok(bag.linvel().z>8);assert.ok(kit.protectedCargo(bag));
    const once=bag.linvel().z;
    kit.step(k,h);
    assert.equal(bag.linvel().z,once);
    world.step();
    assert.ok(chest.linvel().y>2&&cartBody.linvel().y<0);
    k.flyer=1;ctx.G.simT=.5;assert.ok(!kit.protectedCargo(bag));
    chest.setLinvel({x:0,y:0,z:0},true);
    kit.step(k,h);world.step();
    assert.ok(Math.abs(chest.linvel().y)<1e-5);
    assert.ok(k.hoverUntil>.8);
    delete RUN.odKit;propBodies.length=0;kit.setup();
    assert.equal(propBodies.length,0);
    assert.equal(spare.mesh.visible,false);
  }finally{world.free()}
});
test('Circuit API opens a real linked tour on Arcade title and refuses wrong modes and suspended play',()=>{
  const ui={addEventListener(){},close(){}};
  const ctx={document:{head:{append(){}},createElement:()=>({})},$:()=>ui,
    localStorage:{getItem:()=>null},seededRandom,activeCourse:{id:'barn'},COURSES:{plaza:{id:'plaza'}},
    G:{state:'title'},Career:{},Daily:{},Tutorial:{},StuntSchool:{},LaneParty:{},
    Home:{route(mode){assert.equal(mode,'arcade');ctx.routed=mode}},
    isSafety:()=>false,enableGameAudio(){},Vehicles:{current:{id:'cart'}},Mutators:{force(){}},showLayer(){},
    chooseRide(){},chooseCourse:id=>ctx.activeCourse.id=id,startRun:()=>ctx.G.state='aim',
    OverdriveUI:{clear(){}}};
  const api=runInNewContext(src+'\n'+source('59m-circuit')+'\nCircuit',ctx);
  assert.equal(api.overdriveRoute,null);
  ctx.G.splash=true;assert.ok(!api.startFromLink('DOG',[]).ok);ctx.G.splash=false;
  ctx.Daily.active=true;assert.ok(!api.startFromLink('DOG',[]).ok);ctx.Daily.active=false;
  ctx.localStorage.getItem=()=>'{saved}';
  assert.match(api.startFromLink('DOG',[]).error,/checkpoint/);
  ctx.localStorage.getItem=()=>null;
  assert.ok(api.startFromLink('DOG',['chiro']).ok);assert.equal(ctx.routed,'arcade');
  assert.equal(ctx.G.state,'aim');assert.equal(ctx.activeCourse.id,'plaza');
  const config=api.overdriveRoute;
  assert.deepEqual(clone(config),{seed:'DOG',unlocked:['chiro'],rules:2});
  config.unlocked.length=0;
  assert.equal(api.overdriveRoute.unlocked.length,1);
  assert.equal(api.has('chiro'),false);
  assert.equal(api.startFromLink('DOG',[]).ok,false);
  api.leave();
  assert.equal(api.overdriveRoute,null);
  assert.equal(ctx.activeCourse.id,'barn');
});
test('The pit names both halves of a legendary pair, shows progress, upgrade and legacy hints',()=>{
  const {od}=game();
  const ui=runInNewContext(source('59l5-overdrive-ui')+'\nOverdriveUI',{
    Overdrive:od,document:{createElement(){return{}},head:{append(){}}},fmt:n=>String(n),COURSES:new Proxy({},{get:()=>({name:'Stage'})})
  });
  const t=od.begin('DEMO');
  t.perks=['wind','pinball'];t.boughtAt={wind:0,pinball:0};
  assert.match(ui.intro(),/48 legendary pairs/);
  od.finish(t,clear,100);
  let html=ui.pit(t,()=>'',null);
  assert.match(html,/Build guide · 1 \/ 48 pairs/);
  assert.match(html,/Free play/);assert.match(html,/1 more clear/);
  assert.ok(od.choose(t,0));
  const result=od.finish(t,clear,100);
  assert.match(ui.report(t,result),/Level II · Second Wind/);
  html=ui.pit(t,()=>'',null);
  assert.match(html,/Second Wind II/);
  assert.match(html,/Active upgrade/);
  const old=od.begin('DEMO');old.rules=1;
  od.finish(old,clear,100);
  assert.match(ui.pit(old,()=>'',null),/Classic shop/);
});
test('1.90 tour keeps its original receipts, shops, routes and rule number',()=>{
  const {od,data}=game();
  // From 7655540. Both the saved purchases and next deal depend on the pool.
  const record={rules:2,seed:'IVY',unlocked:[],actions:[[5000,true,2,3,5,0],'model',0,[5000,true,2,3,5,0],'photo',0,[5000,true,2,3,5,0],'gymnast',0,[5000,true,2,3,5,0],'dizzy',0,[5000,true,2,3,5,0],'fraud']};
  data.set(SAVE,JSON.stringify(record));
  const t=od.resume();
  assert.deepEqual(clone(t.hand.shop.map(c=>c.id)),['fraud','baggage','roller']);
  assert.deepEqual(clone(t.stops.map(s=>s[0])),['plaza','carwash','loading-dock','garage','bowling']);
  assert.equal(t.cash,4);assert.equal(t.total,75500);
  assert.deepEqual(clone(t.hand.ults),[]);
  assert.ok(!od.buy(t,'!wild'));
  assert.equal(od.specialsFor(t).length,18);
  assert.ok(od.choose(t,0));od.finish(t,clear,5000);
  assert.equal(od.resume().rules,2);
});
test('All ten free ultimates can be drawn. Only one is equipped and restored. Forged picks are rejected.',()=>{
  const {od,data}=game(),seen=new Set();
  for(let n=1;n<=70;n++){
    const t=od.begin('draft'+n);
    for(let i=0;i<3;i++){
      if(i)assert.ok(od.choose(t,0));
      od.finish(t,clear,1000);
      if(i<2)assert.ok(!t.hand.ults.length);
    }
    const ids=clone(t.hand.ults);
    assert.equal(new Set(ids).size,3);
    assert.ok(!od.buy(t,'!__proto__'));
    const before=JSON.parse(data.get(SAVE)),money=t.cash;
    const missing=Object.keys(od.ultimates).find(id=>!ids.includes(id));
    data.set(SAVE,JSON.stringify({...before,actions:[...before.actions,'!'+missing]}));
    assert.equal(od.resume(),null);
    assert.ok(od.buy(t,'!'+ids[0]));seen.add(ids[0]);
    assert.ok(!od.buy(t,'!'+ids[1]));
    assert.equal(t.cash,money);
    const copy=od.resume();
    assert.equal(copy.ultimate,ids[0]);assert.equal(od.stats(copy)[copy.ultimate],1);
    assert.ok(od.manifest(copy).includes(od.ultimates[copy.ultimate][0]));
    assert.ok(od.choose(copy,1));od.finish(copy,clear,2000);assert.equal(copy.hand.ults.length,0);
  }
  assert.equal(seen.size,10);
});
test('Free rewinds preserve a single attempt, spend once, and never fund repeat misses',()=>{
  const {od}=game(),t=od.begin('rollback');
  t.ultimate='reset';t.perks=['rewind','bailout'];t.coupon=true;
  for(let i=0;i<3;i++){
    const miss=od.finish(t,{},15000);
    assert.ok(miss.rewind&&miss.retry);assert.equal(miss.sum,0);
    assert.equal(t.lives,3);assert.equal(t.cash,0);assert.ok(t.coupon);
    assert.ok(od.choose(t,0));assert.equal(t.stops.length,1);
  }
  const fail=od.finish(t,{},8000);
  assert.equal(fail.retry,false);assert.equal(t.lives,2);assert.equal(t.cash,1);
  assert.equal(t.total,8000);assert.ok(!t.coupon);
  for(let i=2;i<=5;i++){assert.ok(od.choose(t,0));od.finish(t,clear,0)}
  assert.ok(od.choose(t,0));assert.ok(od.finish(t,{},12345).rewind);
  assert.equal(t.lives,2);
});
test('Ultimates resolve after other bonuses and respect boss restrictions',()=>{
  const {od}=game();
  const t=od.begin('strong');t.ultimate='windfall';t.perks=['change','scrap','home','union','dividend','clutch','reserve'];
  t.cash=10;t.lives=1;
  assert.equal(od.pay(t,t.stops[0]),2*(5+4+2+6));
  const result=od.finish(t,clear,1000);
  assert.equal(result.gain,2*(5+4+2+6+3+6));
  const wild=od.begin('wild');wild.ultimate='wild';
  const stunt={huck:true,style:{signature:'ninja'}};
  assert.equal(od.achieved(wild,stunt),true);
  for(let i=1;i<5;i++){od.finish(wild,clear,1000);od.choose(wild,0)}
  assert.equal(od.achieved(wild,stunt),false);
  wild.ultimate='scoreRush';assert.equal(od.reward(wild,wild.stops.at(-1)),90000);
  wild.ultimate='rescue';wild.lives=2;assert.ok(od.finish(wild,clear,1000).healed);assert.equal(wild.lives,3);
});
test('Expanded workshop powers respond to the intended physical events and stack without duplicates',()=>{
  const {od,kit}=game({G:{releaseT:.2}});
  const t=od.begin('combo');
  t.perks=['photoFinish','specialist','flightPlan','training','slowBurn','returning','damage','dancer','lucky','extra','scrapheap','blackout','tumble','front','reverse','send','auction','bumper','precision','rocket','freight','redline','piston'];
  const run={...clear,throwDist:18.4,releaseCause:'bail',cartContact:true,injuries:Array(14),concussion:1,bill:210000,tricks:[{turns:2}],style:{...clear.style,moves:['front','front','back','dive','star','kick','roll'],seen:new Set(['front','back','dive','star','kick','roll'])}};
  const rows=od.bonuses(t,run);
  assert.equal(new Set(rows.map(([name])=>name)).size,rows.length);
  const score=Object.fromEntries(rows.map(([n,,x])=>[n,x]));
  for(const id of t.perks.filter(k=>k!=='piston'))assert.ok(score[od.perks[id][0]]>0,id);
  assert.equal(score['Auction House'],9000);assert.equal(score['Damage Deposit'],4000);
  assert.equal(score['Magazine cover'],5000);assert.equal(score['Wind tunnel'],7000);
  assert.equal(kit.roll({butter:1,roller:2}),2);
  assert.equal(kit.taps({springboard:1}),4);
  assert.equal(kit.windowTime({timer:1,snap:1}),1);
  assert.equal(kit.steer({swivel:1}),1.6);
  assert.equal(kit.energy({piston:1},true,true),.65);
  const chain={seen:new Set('abcdefgh')};
  kit.credit({superstar:1},chain,false,true);
  assert.equal(chain.mult,10);
});
test('Rapier setup cleans up the doubles and signs. New fields, launches and rebounds change real velocity.',async()=>{
  await RAPIER.init();
  const world=new RAPIER.World({x:0,y:-9.81,z:0});
  try{
    const block=(x,y,z)=>{
      const b=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x,y,z));
      world.createCollider(RAPIER.ColliderDesc.cuboid(.2,.2,.2).setMass(7),b);return b;
    };
    const chest=block(0,4,6),cartBody=block(0,1,4),bag=block(2,4,6);
    const propBodies=[{b:bag,pr:{}}],k={magnet:1,volatile:1,frequent:1,support:1,timeshare:1,butter:1,pogo:1,violation:1,thrust:1,springboard:1,zeroG:1,unlimited:1};
    const RUN={odKit:k,style:{seen:new Set(),rebounds:0},releaseCause:'bail',wrecks:0};
    let air=true,meter=0;
    const ctx={THREE,RAPIER,world,propBodies,cartBody,RUN,G:{state:'ragdoll',aimYaw:0,releaseT:.3,simT:1},
      scene:new THREE.Scene(),std:()=>new THREE.MeshStandardMaterial(),riderColliders:[chest.collider(0)],
      activeCourse:{lip:0},groundAt:()=>0,cartHandles:new Set(),surfByHandle:new Map(),SURF:{cart:{}},groups:(m,f)=>m*65536+f,GRP:{CART:4,WORLD:1,PROPS:8,RIDER:2},
      ORDER:['chest'],RB:{chest},HUD:{pop(){}},Mutators:{gravity:()=>-9.81},Aerial:{airborne:()=>air,refill:x=>meter+=x}};
    const {kit}=game(ctx);
    kit.setup();assert.equal(propBodies.length,6);
    assert.ok(chest.collider(0).friction()<.05);assert.equal(chest.collider(0).restitution(),.5);
    kit.bail(k,true);
    assert.equal(chest.linvel().z,2);
    assert.ok(propBodies[1].b.linvel().x<0&&propBodies[2].b.linvel().x>0);
    propBodies[3].b.setEnabled(false);
    kit.step(k,1/120);assert.equal(RUN.style.mult,2);
    assert.ok(chest.linvel().y>0);assert.ok(cartBody.linvel().z>0);assert.ok(meter>0);
    assert.ok(bag.linvel().x<0);
    RUN.wrecks=1;kit.step(k,1/120);
    assert.ok(bag.linvel().x>0);
    const style={seen:new Set(['rebound']),moves:['rebound'],rebounds:1};
    kit.credit(k,style,false,true);assert.ok(chest.linvel().y>.8);assert.ok(chest.linvel().z>4);
    k.orbit=1;air=false;kit.step(k,1/120);assert.ok(k.burst);assert.ok(bag.linvel().x>10);
    delete RUN.odKit;kit.setup();assert.ok(propBodies.slice(1).every(p=>!p.mesh.visible));
  }finally{world.free()}
});

test('Rules 3 keeps the original Timeshare receipt, draft, destinations, card descriptions and pairs',()=>{
  const {od,data,kit}=game();
  const receipt={seed:'SR204',rules:3,unlocked:[],actions:[[5000,true,2,3,5,0],1,[5000,true,2,3,5,0],'timeshare','violation',0,[5000,true,2,3,5,0]]};
  data.set(SAVE,JSON.stringify(receipt));
  const t=od.resume();
  assert.deepEqual(clone(t.hand.shop.map(c=>c.id)),['scrapheap','vector','bailout']);
  assert.deepEqual(clone(t.hand.ults),['springboard','orbit','windfall']);
  assert.deepEqual(clone(t.hand.dest),[['site','odAir',8000,0,5],['loading-dock','odBoxes',16000,1,8]]);
  assert.equal(od.specialsFor(t).length,40);
  assert.equal(od.perk(t,'frequent')[4],undefined);
  assert.equal(kit.taps({...od.stats(t),frequent:1}),1);
  assert.equal(od.buy(t,'jackpad'),false);
  assert.deepEqual(JSON.parse(data.get(SAVE)),receipt);
});

test('All six featured codes guarantee an affordable starter, a compatible second card and a restorable upgrade',()=>{
  const {od}=game();
  assert.equal(Object.keys(od.presets).length,6);
  for(const [seed,id] of Object.entries(od.presets)){
    const first=od.begin(seed),copy=od.shared(seed,[],first.rules).trip;
    for(const t of [first,copy]){
      const gain=od.finish(t,clear,50).gain;
      const starter=od.deal(t).shop[0];
      assert.equal(starter.id,id);
      assert.ok(starter.evolution&&starter.price<=gain);
      assert.ok(od.buy(t,id));
      assert.ok(od.choose(t,0));
      od.finish(t,clear,10);
      const partner=od.deal(t).shop.find(c=>c.link&&!c.disabled);
      assert.ok(partner,seed);
      assert.ok(od.buy(t,partner.id));
      assert.ok(od.choose(t,0));
      assert.equal(od.stats(t)[id],1);
      assert.ok(od.finish(t,clear,10).evolved.includes(starter.name));
      assert.equal(od.stats(od.resume())[id],2);
    }
    assert.deepEqual(copy,first);
  }
});

test('Both boss variants require both conditions and give a recovery tip',()=>{
  const {od}=game();
  for(const [id,first,second] of [
    ['odSplit',{pinCount:3},{style:{poses:1}}],
    ['odRestock',{barnGoods:4},{style:{rebounds:1}}],
    ['odEscalation',{glass:new Set([1])},{style:{seen:new Set('abc')}}],
    ['odRedEye',{glass:new Set([1])},{huck:true}],
  ]){
    assert.ok(!od.goals[id][1](first));
    assert.ok(!od.goals[id][1](second));
    assert.ok(od.goals[id][1]({...first,...second}));
    assert.ok(od.tip(['',id],first));
  }
});

test('The two new curses really trade rebound time and repeat injury points for a benefit',()=>{
  const {od,kit}=game(),t=od.begin('clock');
  t.perks=['deadline'];t.boughtAt.deadline=0;
  const start=t.stops[0];
  assert.equal(od.pay(t,start),8);
  assert.equal(kit.windowTime(od.stats(t)),.33);
  t.stars=2;
  assert.equal(od.pay(t,start),10);
  assert.equal(kit.windowTime({...od.stats(t),timer:1}),kit.windowTime({timer:1}));
  assert.equal(kit.taps({...od.stats(t),frequent:1}),4);
  assert.equal(kit.claim({claims:1},1),2);
  assert.equal(kit.claim({claims:1},2),0);
  assert.equal(kit.claim({claims:2,damage:1},2),3);
  assert.equal(kit.claim({claims:2,damage:1},3),0);
  const injury=source('50-injury');
  const ctx={DriveKit:kit,HUD:{bodymap(){},card(){}},CalledShot:{mult:()=>1,credit(){}},isSafety:()=>false,
    pick:a=>a[0],partType:()=> 'thigh',partSide:()=> 'L',runRandom:()=>0};
  const {injure,r}=runInNewContext(injury.slice(injury.indexOf('const TIER ='),injury.indexOf('// bone highlight'))+
    '\nnewRun(); RUN.odKit={claims:1}; ({injure,r:RUN});',ctx);
  assert.equal(injure('thighL',6,'L'),1);
  assert.equal(r.score,60);
  injure('thighL',6,'L');
  assert.equal(r.score,60);
  injure('thighL',10,'L');
  assert.equal(r.injuries.at(-1).pts,0);
  assert.ok(r.injuries.at(-1).detail.includes('Repeat denied'));
  injure('thighR',6,'R');
  assert.ok(r.score>60);
});

test('Rapier applies distinct airborne boosts, single-use pad launches, magnetic fallback cargo and cart assists',async()=>{
  await RAPIER.init();
  const {mergeGeometries}=await import('three/addons/utils/BufferGeometryUtils.js');
  const world=new RAPIER.World({x:0,y:-9.81,z:0});
  try{
    const block=(x,y,z)=>{
      const b=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x,y,z));
      world.createCollider(RAPIER.ColliderDesc.cuboid(.2,.2,.2).setMass(10),b);
      return b;
    };
    const chest=block(0,.8,0),cartBody=block(1,.5,6);
    const k={rules:4,kickstart:2,wind:1,frequent:1,jackpad:2,support:2,magnet:2};
    const RUN={odKit:k,style:{seen:new Set()},releaseCause:'bail',wrecks:0};
    const propBodies=[],events=[],G={state:'ragdoll',aimYaw:0,releaseT:.3,simT:2};
    const scene=new THREE.Scene();
    let meter=0,air=false;
    const ctx={THREE,RAPIER,world,cartBody,propBodies,RUN,G,scene,mergeGeometries,Destruction:{events},
      std:()=>new THREE.MeshStandardMaterial(),activeCourse:{lip:-3},groundAt:()=>0,surfByHandle:new Map(),
      groups:(m,f)=>m*65536+f,GRP:{CART:4,WORLD:1,PROPS:8,RIDER:2},ORDER:['chest'],RB:{chest},
      settings:{motion:false},HUD:{pop(){}},SFX:{},Aerial:{airborne:()=>air,refill:x=>meter+=x}};
    const {kit}=game(ctx);
    const step=()=>kit.step(k,1/120);
    kit.setup();kit.bail(k,true);
    assert.equal(propBodies.filter(p=>p.pr.surf.name==='Soda can'&&p.b.isEnabled()).length,4);
    assert.equal(kit.taps(k),2);
    kit.pad(chest.translation());
    kit.pad(chest.translation());
    assert.equal(events.pads.length,1);
    assert.equal(events.pads[0].end,6);
    G.simT=2.1;step();
    assert.equal(k.bounced,1);
    assert.ok(chest.linvel().y>7);
    assert.ok(propBodies[0].b.linvel().x<3);
    kit.drawPads(events,2.05);
    const disc=scene.getObjectByName('OSHA springboard');
    assert.ok(disc.visible);
    kit.drawPads(events,2.44);assert.ok(!disc.visible);
    kit.drawPads(events,1);assert.ok(!disc.visible);
    kit.drawPads(events,2.05);assert.ok(disc.visible);
    assert.equal(k.bounced,1);
    kit.drawPads([],2.05);assert.ok(!disc.visible);
    G.simT=2.6;
    kit.pad(cartBody.translation());step();
    assert.ok(cartBody.linvel().y>7);
    assert.equal(k.bounced,2);
    const before=meter;
    RUN.style.seen=new Set(['front','back','spin']);
    step();assert.equal(k.launchCount,undefined);
    air=true;step();assert.equal(k.launchCount,1);
    assert.equal(kit.taps(k),3);
    const z=chest.linvel().z;
    step();assert.equal(chest.linvel().z,z);
    RUN.style.seen.add('tuck');RUN.style.seen.add('kick');step();
    assert.equal(chest.linvel().z,z+2);
    assert.ok(Math.abs(meter-before-3.2)<1e-5);
    assert.equal(kit.taps(k),4);
    const y=chest.linvel().y;
    kit.rebound(k,4);
    assert.ok(Math.abs(chest.linvel().y-y-3.4)<1e-5);
    delete RUN.odKit;kit.setup();
    assert.ok(propBodies.every(p=>!p.mesh.visible));
  }finally{world.free()}
});
