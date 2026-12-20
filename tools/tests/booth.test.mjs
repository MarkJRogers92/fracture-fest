import test from 'node:test';
import assert from 'node:assert/strict';
import {banter,banterKey} from '../../src/modules/banter.mjs';
import {boothKeys,boothLines,boothTopics,makeBoothDeck,voices} from '../../src/modules/booth.mjs';

const clean=()=>({injuries:[]});
const courses=['plaza','loading-dock','skatepark','garage','carwash','ramp','mall','airport',
  'bowling','barn','trampoline','furniture','splash','midway','putt','royal','cinema','picnic','superstore','court','cruise','wedding','studio','site','village','funeral','scrapyard','lodge','museum'];

test('All booth reads are bounded, unique, and distinct from the original recorded script',()=>{
  const calls=boothKeys.flatMap(boothLines);
  assert.equal(calls.length,1416);
  const all=[...calls,...Object.values(banter).flat()];
  assert.equal(new Set(all.map(q=>q.text)).size,all.length);
  assert.equal(new Set(all.map(q=>banterKey(q.text))).size,all.length);
  for(const q of calls){
    assert.ok(voices.includes(q.speaker));
    assert.ok(q.text.length<=80 && /^[^<>|]+[.!?]$/.test(q.text),q.text);
  }
  for(const id of courses){
    for(const name of voices)assert.equal(boothLines(id).filter(q=>q.speaker===name).length,12);
  }
  assert.deepEqual(boothLines('__proto__'),[]);
});

test('A repeated venue exhausts its eligible reads, including the repeat visit, before recycling',()=>{
  const draw=makeBoothDeck(()=>0.52), lines=[];
  for(let i=0;i<72;i++){
    const run=clean();
    const call=draw(run,'splash');
    assert.equal(call,draw(run,'splash'));
    assert.ok(['splash','rerun','clean'].includes(call.topic));
    assert.ok(i===0||call.speaker!==lines.at(-1).speaker);
    lines.push(call);
  }
  assert.equal(new Set(lines.map(q=>q.text)).size,72);
  const next=draw(clean(),'splash');
  assert.ok(!lines.slice(-12).some(q=>q.text===next.text));
});

test('Callbacks require a genuine preceding result on the same course and rules',()=>{
  const draw=makeBoothDeck(()=>0);
  assert.equal(draw({huck:true},'plaza',null,false),null);
  assert.equal(draw({huck:true},'plaza').topic,'repeat');
  assert.notEqual(draw({huck:true},'ramp').topic,'repeat');
  draw(clean(),'plaza',{passed:false},false);
  assert.equal(draw(clean(),'plaza',{passed:true,medal:'Gold'}).topic,'comeback');
  draw({property:{total:30}},'garage',null,false);
  assert.equal(draw({property:{total:72}},'garage').topic,'higher');
  assert.ok(!boothTopics(clean(),'garage',{passed:false},{course:'garage',safe:false}).includes('rerun'));
});

test('A prop, finisher, strike and medical outcome never borrow unrelated details',()=>{
  const r={...clean(),hits:{'Shopping cart':2},finales:['Self Checkout'],property:{best:3,total:10000},
    trip:{score:500,seen:new Set([1])},style:{rebounds:1},tricks:[{}],maxAir:2,strike:true};
  const topics=boothTopics(r,'garage',null);
  for (const k of ['payday','chain','finale','cargo','air','cart','boing','trick']) assert.ok(topics.includes(k),k);
  assert.ok(!topics.includes('strikeout'));
  assert.ok(boothTopics(r,'bowling',null).includes('strikeout'));
  assert.ok(!boothTopics({...r,trip:{score:1400,seen:new Set()}},'picnic',null).includes('cargo'));
  const trial=boothTopics({...clean(),safe:{target:{grade:'bull'}}},'plaza',{passed:false});
  assert.deepEqual(trial,['plaza','clean','missed','bull']);
});

test('special calls require the result on the chart, including close Safety passes',()=>{
  const run={injuries:[{tier:5,fracture:true}],fractures:1,tricks:[{}],beatRecord:true,trip:{seen:new Set([1,2,3])}};
  const calls=boothTopics(run,'museum');
  for(const k of ['compound','stuntCrash','hatTrick','personalBest'])assert.ok(calls.includes(k),k);
  const last={course:'museum',safe:false,fractures:1};
  assert.ok(boothTopics(clean(),'museum',null,last).includes('comebackClean'));
  assert.ok(!boothTopics(clean(),'lodge',null,last).includes('comebackClean'));
  assert.ok(!boothTopics({injuries:[{tier:5}]},'museum').includes('compound'));
  for(const [passed,burden,expected] of [[true,9,true],[false,11,false],[true,3,false]]){
    assert.equal(boothTopics(clean(),'plaza',{passed,budget:10,burden}).includes('closeCall'),expected);
  }
});
