import test from 'node:test';
import assert from 'node:assert/strict';
import {features, otherSets, stages, progress, result} from '../../src/modules/reactions.mjs';

test('All venues have three distinct stamps, including the four three-take sets',()=>{
  assert.equal(Object.keys(features).length,4);
  const ids=Object.keys(progress());
  assert.equal(ids.length,26);
  for(const id of ids){
    const entry=features[id]||otherSets[id];
    assert.equal(new Set(entry.slice(0,3)).size,3);
    assert.equal(entry.length,5);
  }
  assert.equal(stages.length,3);
});
test('Stamps and personal bests survive a save round trip while malformed records are ignored',()=>{
  for(const mask of [0,1,3,7]){
    const saved=progress({barn:{mask,best:42001}});
    assert.deepEqual(progress(JSON.parse(JSON.stringify(saved))).barn,{mask,best:42001});
  }
  for(const mask of [2,4,5,6,9,-1,'7',null]){
    const saved=progress({wedding:{mask,best:Infinity},madeUp:{}});
    assert.deepEqual(saved.wedding,{mask:0,best:0});
    assert.equal(saved.madeUp,undefined);
  }
});
test('All three objectives pay a combined 25,000 including exactly one clean sweep',()=>{
  const turns=[];
  for(let i=0;i<3;i++){
    const take=result(turns,2000,true,i);
    assert.equal(take.last,i===2);
    assert.equal(take.perfect,i===2);
    assert.equal(take.next,Math.min(i+1,2));
    turns.push(take);
  }
  assert.equal(turns[2].sum,31000);
});
test('A missed objective holds the same layout. Retry replaces it and an accepted miss forfeits the sweep',()=>{
  const wall=result([],2000,true,0);
  const miss=result([wall],1000,false,wall.next);
  assert.equal(miss.next,1);
  assert.equal(miss.bonus,0);
  const shelf=result([wall],3000,true,miss.next);
  assert.equal(shelf.sum,12500);
  const final=result([wall,miss],3000,true,miss.next);
  assert.equal(final.sum,13500);
  assert.ok(final.last&&!final.perfect);
});
