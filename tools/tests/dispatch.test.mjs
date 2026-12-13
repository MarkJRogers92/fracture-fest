import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const src=readFileSync(new URL('../../src/59s-dispatch.js',import.meta.url),'utf8').split('const Dispatch =')[0];
function game(values={},blocked=false) {
  return runInNewContext(src+'\nDispatchRules',{localStorage:{
    getItem(k){if(blocked) throw Error('denied');return values[k]},
    setItem(k,v){if(blocked)throw Error('quota');values[k]=v}
  }});
}
test('The six dispatch objectives each have a winning and losing outcome',()=>{
  const g=game();
  const examples={
    catch:[{grade:'mat'},{grade:'miss',miss:.22}],
    cargo:[{integrity:19,crossed:true,seated:true},{integrity:0,crossed:true,seated:true}],
    mall:[{grade:'bull',hitSign:false},{grade:'bull',hitSign:true}],
    train:[{crossed:true,elapsed:1.95},{crossed:true,elapsed:3.9}],
    gurney:[{crossed:true,seated:true,speed:5.9},{crossed:true,seated:false,speed:5}],
    save:[{brace:'perfect'},{brace:'none'}]
  };
  assert.equal(g.calls.length,6);
  for(const c of g.calls){
    const [good,bad]=examples[c.id];
    assert.equal(g.verdict(c,good).ok,true,c.id);
    assert.ok(g.verdict(c,good).points>0,c.id);
    assert.equal(g.verdict(c,bad).points,0,c.id);
  }
});
test('Time window and speed limit include the boundary but require a real crossing',()=>{
  const {calls,verdict}=game();
  const rush=calls.find(c=>c.id==='train'), slow=calls.find(c=>c.id==='gurney');
  assert.ok(verdict(rush,{crossed:true,elapsed:rush.deadline}).ok);
  assert.ok(!verdict(rush,{crossed:false,elapsed:0}).ok);
  assert.ok(verdict(slow,{seated:true,crossed:true,speed:6}).ok);
  assert.ok(!verdict(slow,{seated:true,crossed:true,speed:6.01}).ok);
  assert.ok(!verdict(slow,{seated:true,crossed:false,speed:0}).ok);
});
test('Fragile Cargo wear depends on time over speed, not frame count',()=>{
  const {wear}=game();
  assert.equal(wear(100,3.4,1),100);
  assert.equal(wear(100,15,1),0);
  let x=100;
  for(let i=0;i<120;i++)x=wear(x,6.4,1/120);
  assert.ok(Math.abs(wear(100,6.4,1)-x)<.00001);
});
test('Dispatch keeps only validated high marks, isolated from the medal and ride stores',()=>{
  const values={'ff-dispatch-v1':'{"catch":70,"test":9,"gurney":101,"save":"1"}','ff-ride-v1':'wheelchair','ff-safety-records-v1':'{}'};
  const g=game(values);
  assert.equal(g.records().catch,70);
  assert.equal(g.records().gurney,0);
  assert.equal(g.records().save,0);
  assert.equal(g.bank('catch',60),false);
  assert.equal(g.bank('save',0),false);
  assert.equal(g.bank('test',95),false);
  assert.ok(g.bank('catch',80));
  assert.equal(game(values).records().catch,80);
  assert.equal(values['ff-ride-v1'],'wheelchair');
  assert.equal(values['ff-safety-records-v1'],'{}');
  const blocked=game({},true);
  assert.ok(blocked.bank('catch',100));
  assert.equal(blocked.records().catch,100);
});
