import test from 'node:test';
import assert from 'node:assert/strict';
import {faceProfile, perform} from '../../src/modules/rider-performance.mjs';
const ids=['crew','zero','punk','gram','pops','disco','meshy','patient'];
const still={x:0,y:0}, idle={x:0,y:0,z:0,w:0};
const pose=(id,t,face,{act=idle,follow=still,line=new Float32Array(4),reduced=false}={})=>
  perform(new Float32Array(16),id,t,face,act,follow,line,reduced);
const close=(a,b)=>Math.abs(a-b)<1e-6;

test('acting stays within expression bounds and is deterministic',()=>{
  for(const id of ids)for(const face of ['happy','scared','pain','relief','ko'])
  for(const act of [idle,{x:1,y:0,z:0,w:1},{x:.5,y:1,z:0,w:-1}])
  for(const follow of [still,{x:1,y:-1}])for(const reduced of [false,true])
  for(let i=0;i<90;i++){
    const t=i*.137, v=pose(id,t,face,{act,follow,reduced});
    assert.ok(v.every(Number.isFinite));
    for(const n of [6,7,15])assert.ok(v[n]>=0&&v[n]<=1,id+' '+face+' '+n);
    for(const n of [4,12,13])assert.ok(v[n]>=-1&&v[n]<=1,id+' '+face+' '+n);
    assert.deepEqual(v,pose(id,t,face,{act,follow,reduced}));
  }
});

test('anticipation cocks one brow and narrows the eyes',()=>{
  for(const id of ids){
    const v=pose(id,1,'happy',{act:{x:1,y:0,z:0,w:0},reduced:true});
    assert.ok(Math.abs(v[12]-v[13])>.1,id);
    assert.ok(Math.min(v[6],v[7])>=.2,id);
  }
});

test('impact shock lowers both brows and never opens the lids',()=>{
  for(const id of ids)for(const t of [.4,1.7]){
    const base=pose(id,t,'happy'), hit=pose(id,t,'happy',{follow:{x:.2,y:-1}});
    assert.ok(hit[12]<base[12]&&hit[13]<base[13],id);
    assert.ok(hit[6]>=base[6]&&hit[7]>=base[7],id);
  }
});

test('post-run relief is asymmetric, softer-eyed, still when reduced and distinct per rider',()=>{
  const seen=new Set();
  for(const id of ids){
    const calm=pose(id,1,'relief',{reduced:true}), rest=pose(id,1,'happy',{reduced:true});
    assert.notEqual(calm[12],calm[13]);
    assert.ok(calm[2]>rest[2]);
    assert.ok(Math.min(calm[6],calm[7])>.2);
    assert.deepEqual(calm,pose(id,7,'relief',{reduced:true}));
    seen.add([...calm].map(v=>v.toFixed(4)).join());
  }
  assert.equal(seen.size,ids.length);
});

test('speech keeps ownership of mouth shapes and seals in every mood',()=>{
  const line=Float32Array.of(.7,.3,.2,1);
  for(const id of ids)for(const face of ['happy','scared','pain','relief']){
    const p=faceProfile(id), v=pose(id,.8,face,{line});
    assert.ok(close(v[1],line[1]),id+face);
    assert.ok(close(v[3],line[2]),id+face);
    assert.ok(close(v[2],-.24*line[1]),id+face);
    assert.ok(close(v[15],Math.max(p.seal??0,Math.pow(line[0],p.say??1))),id+face);
  }
});

test('KO stays a fixed pose regardless of time, motion and acting inputs',()=>{
  for(const id of ids){
    assert.deepEqual(pose(id,.3,'ko'),pose(id,5,'ko',{follow:{x:1,y:-1},act:{x:1,y:1,z:0,w:1}}));
  }
});
