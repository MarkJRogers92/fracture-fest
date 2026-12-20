import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {seededRandom} from '../../src/modules/seeded-random.mjs';

const src=['59l-terminal','59l2-risk','59l3-championship','59l4-overdrive']
  .map(id=>readFileSync(new URL('../../src/'+id+'.js',import.meta.url),'utf8')).join('\n');
const snapshot=value=>JSON.parse(JSON.stringify(value));
function game(blocked=false){
  const values=new Map([['ff-circuit-v1','existing'],['ff-safety-gear-v1','untouched']]);
  const localStorage={
    getItem:k=>values.get(k)??null,
    setItem(k,v){if(blocked)throw Error('quota'); values.set(k,v)},
    removeItem(k){values.delete(k)},
  };
  const od=runInNewContext(src+'\nOverdrive',{seededRandom,localStorage,balanceSeed:'unit'});
  return {od,values};
}
const clear={
  maxAir:2.4,huck:true,peakCombo:8,fractures:5,pinCount:8,barnShelves:2,barnGoods:12,
  glass:new Set(['a']),tricks:[{pts:700}],cartHits:6,wrecks:3,
  style:{mult:3,poses:2,rebounds:2,seen:new Set(['A','B','C','D','E'])},
  surfaces:new Set(['Handrail','Cardboard box','Grind rail','Shuttle bus','Wash brush']),
  alarms:new Set(['a']),hits:{'Wash brush':4},
};
function advance(od,t,n,branch=1){
  for(let i=1;i<n;i++){
    assert.ok(od.finish(t,clear,10000).hit);
    assert.ok(od.choose(t,i%5===4?0:branch));
  }
}

test('2.13 shared tours retain the original branch order through a checkpoint',()=>{
  const {od}=game(),t=od.shared('CLASSIC',[],4).trip;
  advance(od,t,11);
  const expected=['plaza','loading-dock','skatepark','carwash','bowling','court','trampoline','putt','splash','barn','site'];
  assert.deepEqual(snapshot(t.stops.map(s=>s[0])),expected);
  od.finish(t,clear,10000);
  assert.equal(od.resume().rules,4);
  assert.deepEqual(snapshot(od.resume().stops),snapshot(t.stops));
});

test('Overdrive branches visit all 28 cart venues and have a mandatory boss every fifth stop, even in endless',()=>{
  const {od}=game();
  const places=new Set(),goals=new Set(),paths=new Set(),random=seededRandom('drivers');
  for(let i=0;i<100;i++){
    const t=od.begin('trip'+i);
    for(let n=1;n<=40;n++){
      const stop=t.stops.at(-1);
      assert.equal(t.route.length,n);
      assert.equal(t.hits.length,n-1);
      assert.ok(od.progress(t,{}));
      assert.ok(!od.goals[stop[1]][1]({}));
      const res=od.finish(t,clear,5000);
      assert.ok(res.hit,stop[1]);
      assert.equal(res.boss,n%5===0);
      assert.equal(res.won,n===10);
      const hand=od.deal(t),routes=hand.dest;
      assert.equal(od.deal(t),hand);
      assert.equal(routes.length,n%5===4?1:2);
      assert.equal(hand.boss,n%5===4);
      assert.equal(new Set(routes.map(s=>s[0])).size,routes.length);
      if(routes.length===2){
        assert.equal(routes[1][2],2*routes[0][2]);
        assert.ok(routes[1][4]>routes[0][4]);
        for(const row of routes)assert.ok(!t.stops.slice(-6).some(s=>s[0]===row[0]));
      }
      for(const [id,g] of routes){places.add(id);goals.add(g);assert.ok(od.goals[g])}
      assert.ok(od.choose(t,Math.floor(random()*routes.length)));
    }
    paths.add(JSON.stringify(t.stops));
  }
  assert.equal(paths.size,100);
  assert.deepEqual(places,new Set(['plaza','loading-dock','garage','skatepark','carwash','mall','airport','bowling','barn','trampoline','furniture','splash','midway','putt','royal','cinema','picnic','superstore','court','cruise','wedding','studio','site','village','funeral','scrapyard','lodge','museum']));
  assert.deepEqual(goals,new Set(Object.keys(od.goals)));
  assert.equal(od.record().wins,100);
});

test('Route, shop and events use independent, replayable seed streams',()=>{
  const {od}=game();
  const a=od.begin('new-seed'),b=od.begin('NEWSEED');
  assert.equal(a.seed,b.seed);
  assert.notEqual(od.begin().seed,od.begin().seed);
  for(let i=1;i<=15;i++){
    for(const t of [a,b])od.finish(t,clear,4000);
    assert.deepEqual(od.deal(a),od.deal(b));
    const before=JSON.stringify(a.hand.dest);
    const item=a.hand.shop.find(c=>!c.disabled);
    if(item){
      assert.ok(od.buy(a,item.id));
      assert.ok(!od.buy(a,item.id));
      assert.ok(od.buy(b,item.id));
      assert.equal(JSON.stringify(od.deal(a).dest),before);
    }
    assert.ok(!od.choose(a,-1));
    assert.ok(!od.choose(a,2));
    assert.ok(od.choose(a,0));
    assert.ok(!od.choose(a,0));
    assert.ok(od.choose(b,0));
  }
});

test('Miss spends one life, failed boss attempts cannot farm points and a retry cannot change the challenge',()=>{
  const {od}=game(),t=od.begin();
  advance(od,t,5);
  const stop=t.stops.at(-1),bank=t.total,cash=t.cash;
  assert.equal(stop[0],'bowling');
  let result=od.finish(t,{pinCount:10},80000);
  assert.ok(result.retry);
  assert.equal(result.sum,bank);
  assert.equal(t.cash,cash);
  assert.equal(od.finish(t,clear,99999),result);
  assert.equal(t.lives,2);
  assert.equal(od.deal(t),null);
  assert.ok(!od.choose(t,1));
  const loaded=od.resume();
  assert.ok(loaded.result.retry);
  assert.ok(od.choose(loaded,0));
  assert.deepEqual(loaded.stops.at(-1),stop);
  assert.equal(loaded.stops.length,5);
  assert.equal(od.resume(),null);
  result=od.finish(loaded,{pinCount:2,fractures:2},80000);
  assert.ok(result.retry);
  assert.equal(loaded.lives,1);
  assert.ok(od.choose(loaded,0));
  result=od.finish(loaded,{},80000);
  assert.ok(result.lost);
  assert.ok(!result.retry);
  assert.equal(result.sum,bank);
  assert.ok(!od.choose(loaded,0));
  assert.equal(od.resume(),null);
});

test('Automatic checkpoints restore purchases, trades and rematches without writing or replaying rewards',()=>{
  const {od,values}=game();
  let trades=0,buys=0;
  for(let i=0;i<20;i++){
    let t=od.begin('pit'+i);
    for(let n=1;n<=15;n++){
      const res=od.finish(t,n===1?{}:clear,9000);
      assert.equal(res.hit,n!==1);
      assert.equal(res.gain>0,n!==1);
      if(od.take(t)){
        trades++;
        assert.ok(!od.take(t));
        assert.ok(t.lives>=1&&t.lives<=3&&t.cash>=0&&t.total>=0);
      }
      assert.ok(!od.buy(t,'__proto__'));
      const item=od.deal(t).shop.find(item=>!item.disabled);
      if(item){
        const cash=t.cash,lives=t.lives;
        assert.ok(od.buy(t,item.id));
        assert.equal(t.cash,cash-item.price);
        assert.equal(t.lives,lives+Number(item.id==='life'));
        buys++;
      }
      const before=new Map(values),live=od.deal(t),loaded=od.resume();
      assert.ok(loaded?.saved);
      assert.deepEqual(od.deal(loaded),live);
      for(const k of ['lives','cash','total','stars','perks','unlocked','stops','hits','route','actions'])assert.deepEqual(loaded[k],t[k]);
      assert.deepEqual(values,before);
      assert.equal(loaded.result.won,n===10);
      assert.equal(od.finish(loaded,clear,100),loaded.result);
      assert.deepEqual(values,before);
      if(item)assert.ok(!od.buy(loaded,item.id));
      assert.ok(od.choose(loaded,0));
      assert.ok(!od.resume());
      t=loaded;
    }
  }
  assert.ok(trades>10&&buys>100);
  assert.equal(od.record().wins,20);
  assert.equal(values.get('ff-circuit-v1'),'existing');
  assert.equal(values.get('ff-safety-gear-v1'),'untouched');
});

test('Boss feedback identifies the missing action and changes a missed launch suggestion',()=>{
  const {od}=game(),barn=['barn','odCheckout'],lanes=['bowling','odStrike'];
  assert.match(od.tip(barn,{barnShelves:1},.75,'LT'),/Shelf down.*hold LT/);
  assert.match(od.tip(barn,{style:{poses:1}},.709),/Pose counted.*75%/);
  assert.match(od.tip(barn,{style:{poses:1}},.757),/82%/);
  assert.match(od.tip(lanes,{pinCount:5},.9,'Pose','Bounce'),/Pins cleared.*Bounce/);
  assert.match(od.tip(lanes,{fractures:1}),/Fracture counted.*90%/);
});

test('Unlocks expand future shops only. Two-part bosses require both actions.',()=>{
  const {od}=game(),t=od.begin();
  advance(od,t,10);
  assert.equal(t.stops.at(-1)[0],'barn');
  assert.ok(!od.goals.odCheckout[1]({barnShelves:3}));
  assert.ok(!od.goals.odCheckout[1]({style:clear.style}));
  const won=od.finish(t,clear,3000);
  assert.ok(won.won);
  assert.ok(od.resume().result.won);
  assert.equal(od.record().wins,1);
  for(let n=11;n<=15;n++){
    assert.ok(od.choose(t,0));
    assert.ok(od.finish(t,clear,3000).hit);
    for(const item of od.deal(t).shop)assert.ok(!(item.id in od.unlocks));
  }
  assert.deepEqual(new Set(od.record().unlocks),new Set(Object.keys(od.unlocks)));
  const seen=new Set();
  for(let n=0;n<150;n++){
    const next=od.begin();
    od.finish(next,clear,1000);
    for(const item of od.deal(next).shop)if(item.id in od.unlocks)seen.add(item.id);
  }
  assert.deepEqual(seen,new Set(Object.keys(od.unlocks)));
});

test('Bonus rows cap cart hits, stack with existing pairs and do not double count on settlement',()=>{
  const {od}=game(),t=od.begin();
  t.perks=['cartage','scrap','spring','chiro','receipt','hazard','stunt'];
  const rows=od.bonuses(t,clear),sum=rows.reduce((n,row)=>n+row[2],0);
  assert.equal(sum,6000+4000+1800+4000+7000+700);
  t.lives=1;
  const result=od.finish(t,clear,sum);
  assert.equal(result.sum,sum+5000);
  assert.equal(result.gain,6);
  assert.match(od.manifest(t),/Repeat customer/);
});

test('Malformed or unavailable saves cannot inject menu text, mutate other saves or end a live game',()=>{
  const {od,values}=game(),t=od.begin('safe');
  od.finish(t,clear,5000);
  const key='ff-overdrive-stop-v1',valid=JSON.parse(values.get(key));
  for(const patch of [
    {seed:'<img>'},{unlocked:['__proto__']},{actions:[[-1,true]]},{actions:[[5000,'yes']]},
    {actions:[[5000,true],2]},{actions:[[5000,true],0]},{actions:[[5000,true],'unknown']},
    {actions:[[0,false],0,[0,false],0,[0,false]]},
  ]){
    values.set(key,JSON.stringify({...valid,...patch}));
    assert.equal(od.resume(),null);
  }
  values.set(key,'{');
  values.set('ff-overdrive-v1',JSON.stringify({best:'x',wins:-1,depth:1.2,unlocks:['<script>']}));
  assert.deepEqual(snapshot(od.record()),{best:0,depth:0,wins:0,unlocks:[]});
  assert.equal(od.resume(),null);
  const blocked=game(true).od,run=blocked.begin();
  advance(blocked,run,10);
  assert.ok(blocked.finish(run,clear,1000).won);
  assert.equal(run.saved,false);
  assert.equal(blocked.resume(),null);
});

test('All six encounters have legal tradeoffs. The same legendary cannot be sold and traded twice.',()=>{
  const {od}=game(),events=new Set();
  for(let i=0;i<200;i++){
    const t=od.begin('odd'+i);
    for(let n=1;n<=5;n++){
      od.finish(t,n===1?{}:clear,15000);
      const e=od.deal(t).event;
      if(e){
        events.add(e.title);
        assert.ok(!e.disabled);
        const before=[t.cash,t.total,t.lives,t.perks.length];
        if(e.item){
          const copy=od.resume();
          if(od.buy(copy,e.item))assert.ok(!od.take(copy));
        }
        assert.ok(od.take(t));
        assert.ok(!od.take(t));
        assert.equal(t.result.sum,t.total);
        assert.ok(od.record().best>=t.total);
        const delta=[t.cash,t.total,t.lives,t.perks.length].map((v,i)=>v-before[i]);
        assert.ok(delta.some(v=>v>0)&&delta.some(v=>v<0));
        if(e.item){
          assert.ok(t.perks.includes(e.item));
          assert.ok(!od.buy(t,e.item));
        }
      }
      assert.ok(od.choose(t,0));
    }
  }
  assert.equal(events.size,6);
});

test('Bad Debt changes both routes but spares bosses, even with a Double Coupon and a rematch',()=>{
  const {od}=game(),t=od.begin('WIND');
  assert.ok(!od.hasSave());
  t.perks.push('debt');
  od.finish(t,clear,5000);
  assert.ok(od.hasSave());
  const [a,b]=od.deal(t).dest;
  assert.equal(od.reward(t,a),a[2]/2);
  assert.equal(od.reward(t,b),b[2]*2);
  assert.ok(od.choose(t,0));
  assert.ok(!od.hasSave());
  t.perks=Object.keys(od.perks).filter(k=>!['coupon','life'].includes(k));
  for(let n=2;n<=14;n++){
    od.finish(t,clear,5000);
    if(n<14)assert.ok(od.choose(t,0));
  }
  const boss=od.deal(t).dest[0];
  assert.ok(od.tip(boss));
  assert.equal(od.reward(t,boss),boss[2]);
  assert.ok(od.buy(t,'coupon'));
  assert.ok(!od.buy(t,'coupon'));
  assert.equal(od.reward(t,boss),boss[2]*2);
  assert.match(od.manifest(t),/Double Coupon/);
  assert.ok(od.choose(t,0));
  assert.ok(od.finish(t,{},8000).retry);
  assert.ok(od.choose(t,0));
  assert.equal(od.finish(t,clear,8000).bonus,boss[2]*2);
  assert.ok(!t.coupon);
  assert.ok(!t.perks.includes('coupon'));
});

test('A paid rental survives the pit stop, covers one stage and consumes no shop or route rolls',()=>{
  const {od,values}=game(),t=od.begin('RENTAL');
  assert.equal(od.rentRide(t),false);
  od.finish(t,clear,1000);
  assert.equal(od.rentalOffer(t),null);
  od.choose(t,0);
  od.finish(t,clear,2000);
  const before=snapshot(od.deal(t)), cash=t.cash;
  const offer=od.rentalOffer(t);
  assert.equal(od.rentRide(t),offer.ride);
  assert.equal(od.rentRide(t),false);
  assert.equal(t.cash,cash-offer.price);
  const restored=od.resume();
  assert.equal(restored.rentalRide,offer.ride);
  assert.equal(restored.cash,t.cash);
  assert.deepEqual(snapshot(od.deal(restored).dest),before.dest);
  assert.deepEqual(snapshot(od.deal(restored).shop.map(c=>c.id)),before.shop.map(c=>c.id));
  assert.ok(od.choose(restored,0));
  assert.equal(restored.rentalRide,offer.ride);
  assert.equal(od.rentRide(restored),false);
  od.finish(restored,clear,3000);
  assert.ok(!restored.rentalRide);
  assert.ok(!od.resume().rentalRide);
  const key='ff-overdrive-stop-v1',record=JSON.parse(values.get(key));
  record.actions.splice(0,0,'@rent');
  values.set(key,JSON.stringify(record));
  assert.equal(od.resume(),null);
});

test('Boss retries keep their modifier and paid ride through save and resume',()=>{
  const {od}=game(),t=od.begin('BOSS');
  advance(od,t,4);
  od.finish(t,clear,1000);
  const expected=od.bossFx(t,5);
  const ride=od.rentRide(t);
  assert.ok(ride);
  od.choose(t,0);
  assert.deepEqual(od.bossFx(t),expected);
  assert.ok(od.finish(t,{},0).retry);
  const replay=od.resume();
  assert.equal(od.rentalOffer(replay),null);
  assert.equal(od.rentRide(replay),false);
  assert.ok(od.choose(replay,0));
  assert.equal(replay.rentalRide,ride);
  assert.deepEqual(od.bossFx(replay),expected);
  od.finish(replay,clear,1000);
  assert.ok(!replay.rentalRide);
});
