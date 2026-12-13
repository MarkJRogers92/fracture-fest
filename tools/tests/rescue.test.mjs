import test from 'node:test';
import assert from 'node:assert/strict';
import {inBand,cushion,rescueAward,landingPrompt} from '../../src/modules/rescue.mjs';

test('whole percentages include each displayed boundary',()=>{
  for (const p of [.0751,.08,.2,.3,.3049]) assert.ok(inBand(p,[.08,.3]));
  for (const p of [.07,.306]) assert.ok(!inBand(p,[.08,.3]));
});
test('shield covers one hard impact cluster only',()=>{
  const s={gold:true,trigger:null};
  assert.equal(cushion(s,2,1),1); assert.equal(s.trigger,null);
  assert.equal(cushion(s,8,3),.7);
  assert.equal(cushion(s,10,3.15),.7);
  assert.equal(cushion(s,10,3.17),1);
  assert.equal(cushion(s,12,5),1);
  assert.equal(cushion({gold:false},8,3),1);
});
test('streak payout caps, full combo needs precision and medal',()=>{
  assert.deepEqual(rescueAward(true,true,true,0),{clean:true,next:1,credits:5});
  assert.deepEqual(rescueAward(true,false,true,1),{clean:false,next:2,credits:2});
  assert.equal(rescueAward(true,true,true,15).credits,15);
  assert.equal(rescueAward(false,true,true,5).credits,10);
  assert.deepEqual(rescueAward(true,true,false,4),{clean:false,next:0,credits:0});
});
test('landing prompt adapts when the player releases a premature brace',()=>{
  const base={braced:true,reserve:1,ring:'early'};
  assert.equal(landingPrompt(base),'early');
  assert.equal(landingPrompt({...base,braced:false,ring:'wait'}),'move');
  assert.equal(landingPrompt({...base,braced:false,ring:'now'}),'brace');
  assert.equal(landingPrompt({...base,ring:'perfect'}),'hold');
  assert.equal(landingPrompt({...base,braced:false,reserve:0}),'spent');
});
