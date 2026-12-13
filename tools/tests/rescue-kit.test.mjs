import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
const rules=readFileSync(new URL('../../src/59s2-rescue-kit.js',import.meta.url),'utf8').split('  const menu=document')[0];
function game(values={},blocked=false){
  return runInNewContext(rules+'return {outcome,bank,records,list,BUDGET};})(); RescueKit;',{
    clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),fmt:String,COURSES:{plaza:{},garage:{}},
    localStorage:{
      getItem(k){if(blocked)throw Error('unavailable');return values[k]},
      setItem(k,v){if(blocked)throw Error('quota');values[k]=v}
    }
  });
}
test('A save must improve on the crash. A perfect save doubles the course points.',()=>{
  const {outcome}=game();
  assert.equal(outcome(12500,0,0).score,0);
  assert.equal(outcome(12500,100,101).score,0);
  assert.equal(outcome(12500,100,100).score,0);
  assert.equal(outcome(12500,100,99).stars,1);
  assert.equal(outcome(12500,100,60).stars,2);
  assert.equal(outcome(12500,100,25).stars,3);
  assert.equal(outcome(12500,100,25).score,21875);
  assert.equal(outcome(12500,100,0).score,25000);
  assert.equal(outcome(12500,100,50).bonus,6250);
  assert.equal(outcome(12500,1000,251).stars,2);
});
test('Best rescue and best combined score survive separately. Malformed storage cannot inflate them.',()=>{
  const values={'ff-crash-rescue-v1':'{"garage":{"score":-100,"stars":-1},"plaza":{"score":"9000","stars":"4"}}','ff-ride-v1':'wheelchair'};
  const g=game(values);
  assert.equal(g.records().garage.score,0);assert.equal(g.records().plaza.score,0);
  assert.equal(g.records().plaza.stars,0);
  g.bank('garage',g.outcome(100,100,0));
  g.bank('garage',g.outcome(1000,100,50));
  assert.equal(game(values).records().garage.stars,3);
  assert.equal(game(values).records().garage.score,1500);
  assert.equal(game(values).records().plaza.score,0);
  assert.equal(values['ff-ride-v1'],'wheelchair');
  const offline=game({},true);
  offline.bank('plaza',g.outcome(5000,50,5));
  assert.equal(offline.records().plaza.score,9500);
});
test('Six pieces of rescue gear work within the six-token budget',()=>{
  const {list,BUDGET}=game();
  assert.equal(BUDGET,6);
  assert.equal(new Set(list.map(k=>k.id)).size,6);
  for(const k of list){
    assert.ok(k.cost>0&&k.cost<=BUDGET);
    assert.ok(k.w>0&&k.d>0&&k.h>0);
    assert.ok(k.drag>0||k.rebound>0);
  }
  assert.equal(list.find(k=>k.id==='duck').cost+list.find(k=>k.id==='foam').cost,BUDGET);
});
