import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=file=>readFileSync(new URL('../../src/'+file,import.meta.url),'utf8');
function roster(saved,write=()=>{}) {
  const context={
    $:()=>({}),localStorage:{getItem:()=>saved,setItem:(_,s)=>write(s)},
    activeCourse:{id:'plaza'},Vehicles:{current:{id:'cart'}},G:{charge:.58},
    RUN:{tricks:[],surfaces:new Set(),maxAir:0}
  };
  context.goals=runInNewContext(source('59r15-mastery.js')+'\nRiderGoals',context);
  return context;
}

test('a spin alone does not earn the classic flip badge and repeats pay once',()=>{
  let saved;
  const {goals,RUN}=roster(null,s=>saved=s);
  RUN.huck=true;
  RUN.tricks.push({kinds:['spin']});
  assert.match(goals.finish('classic',10000),/Headliner/);
  assert.equal(goals.rank('classic'),2);
  assert.equal(goals.finish('classic',10000),'');
  RUN.tricks.push({kinds:['roll','flip']});
  assert.match(goals.finish('classic',9500),/Legend/);
  const reloaded=roster(saved).goals;
  assert.equal(reloaded.rank('classic'),3);
  assert.equal(reloaded.rank('zero'),0);
});

test('all nine rider paths have three earnable badges and handle storage denial',()=>{
  const {goals,RUN,activeCourse,Vehicles}=roster('{"zero":45,"gram":-1,"crew":"7"}',()=>{throw Error('No storage')});
  Object.assign(RUN,{
    maxAir:1.2,releaseCause:'bail',huck:true,sideBail:true,tricks:[{kinds:['flip']}],
    aftertouch:{banks:1},freestyle:{moves:['wheelie']},style:{seen:new Set(['star','kick','tuck']),poses:3,signature:'human',rebounds:1},
    surfaces:new Set(['Handrail']),rideMove:{},property:{hits:3},trip:{bells:1,seen:new Set([1,2,3])}
  });
  for(const [id,course='plaza',ride='cart'] of [['classic'],['meshy'],['patient','plaza','wheelchair'],['zero','midway'],['punk'],['crew'],['gram','village','scooter'],['pops','plaza','wagon'],['disco']]){
    activeCourse.id=course; Vehicles.current.id=ride;
    assert.equal(goals.rank(id),0,id);
    assert.match(goals.finish(id,15000),/Session only/);
    assert.equal(goals.rank(id),3,id);
  }
  assert.equal(goals.finish('unknown',20000),'');
});

test('the session replay cache preserves higher scores, refreshes recency and drops retired venues',()=>{
  const js=source('57-replay.js');
  const cache=runInNewContext(js.slice(js.indexOf('const bestRuns ='),js.indexOf('const nextRotation ='))+
    '\n({bestRuns,rememberBest,retire})');
  const {bestRuns,rememberBest,retire}=cache;
  const remember=(key,total=100)=>rememberBest({key,total,course:key%2?'plaza':'mall'});
  for(let i=0;i<8;i++)remember(i);
  remember(0,50); remember(8); remember(2,150);
  assert.equal(bestRuns.size,8);
  assert.equal(bestRuns.has(1),false);
  assert.equal(bestRuns.get(0).total,100);
  assert.equal(bestRuns.get(2).total,150);
  retire('mall');
  assert.deepEqual([...bestRuns.keys()],[3,5,7]);
});
