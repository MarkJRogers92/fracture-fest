import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {BufferAttribute} from 'three';
import {riderLines, riderLaunches} from '../../src/modules/rider-lines.mjs';
import {banter, banterKey} from '../../src/modules/banter.mjs';
import {bindExpressions, FollowThrough, perform, speechAt} from '../../src/modules/rider-performance.mjs';
const read=path=>readFileSync(new URL('../../'+path,import.meta.url));
const cues=JSON.parse(read('src/rider-cues.json'));
const levels=JSON.parse(read('src/rider-levels.json'));
const ids=Object.keys(riderLines);
const bank=new Set(ids.flatMap(id=>[...Object.values(riderLines[id]).flat().map(text=>banterKey(text)),...riderLaunches[id].map(c=>c.key)]));
for (const {speaker,text} of Object.values(banter).flat()) {
  const key=banterKey(text);
  if(speaker==='Rider' && existsSync(new URL('../../assets/voice/'+key+'.mp3',import.meta.url))) bank.add(key);
}
test('every recorded cast line has a bounded time track and a matching loudness envelope',()=>{
  assert.deepEqual(new Set(Object.keys(cues)),bank);
  assert.deepEqual(new Set(Object.keys(levels)),bank);
  const pose=new Float32Array(4);
  for(const key of bank) {
    const track=cues[key],level=levels[key],duration=track.at(-1)/1000;
    assert.ok(read('assets/voice/'+key+'.mp3').length>1000);
    assert.ok(track[0]<10 && track.at(-1)%10===0 && duration>0,key);
    assert.ok(Math.abs(level.length/25-duration)<.055,key);
    assert.match(level,/^[0-9a-f]+$/);
    let highest=0;
    for(let i=0;i<track.length;i++){
      assert.ok(track[i]%10<9 && (!i||Math.floor(track[i]/10)>=Math.floor(track[i-1]/10)));
    }
    for(let j=0;j<duration*60;j++){
      speechAt(track,j/60,pose,level);
      assert.ok(pose.every(v=>Number.isFinite(v)&&v>=0&&v<=1),key);
      highest=Math.max(highest,pose[0]);
    }
    assert.ok(highest>.1,key);
    for(const t of [-1,duration,duration+1])assert.deepEqual([...speechAt(track,t,pose,level)],[0,0,0,0]);
  }
  assert.deepEqual([...speechAt(undefined,.1,pose)],[0,0,0,0]);
});
test('the real bind meshes have distinct moving jaw, brow and soft regions with static legs',()=>{
  for(const id of [...ids,'meshy','patient']){
    const buf=read('assets/'+(id==='meshy'?'rider':id)+'.glb');
    const end=20+buf.readUInt32LE(12), gltf=JSON.parse(buf.subarray(20,end));
    const acc=gltf.accessors[gltf.meshes[0].primitives[0].attributes.POSITION];
    const view=gltf.bufferViews[acc.bufferView];
    assert.equal(acc.componentType,5126);
    const pos=new BufferAttribute(new Float32Array(buf.buffer,buf.byteOffset+end+8+(view.byteOffset||0)+(acc.byteOffset||0),acc.count*3),3);
    const arrays={};
    bindExpressions(id,pos,(name,weights)=>arrays[name]=weights);
    for(const [name,w] of Object.entries(arrays)){
      assert.equal(w.length,pos.count*4);
      assert.ok(w.every(Number.isFinite));
      let moving=0;
      for(let i=0;i<pos.count;i++){
        if(Math.abs(w[4*i])>1e-4)moving++;
        if(pos.getY(i)<.80) assert.ok(!w[4*i]&&!w[4*i+1]&&!w[4*i+2]&&!w[4*i+3]);
      }
      assert.ok(moving>7,id+' '+name);
    }
  }
});
test('independent blink timing, deterministic poses and a still reduced-motion idle',()=>{
  const act={x:0,y:0,z:0,w:0},follow=new FollowThrough(),line=new Float32Array(4);
  for(const id of ids){
    const at=(t,reduced=false,f='happy')=>perform(new Float32Array(16),id,t,f,act,follow,line,reduced);
    assert.deepEqual(at(0,true),at(4,true));
    assert.notDeepEqual(at(.1),at(.55));
    assert.notDeepEqual(at(.1),at(.1,false,'scared'));
    const frozen=at(.63);at(2.2);assert.deepEqual(at(.63),frozen);
    const samples=Array.from({length:400},(_,i)=>at(i/60));
    assert.ok(samples.some(v=>v[6]>.91&&v[6]!==v[7]));
    assert.ok(samples.every(v=>v.every(Number.isFinite)));
  }
});
test('secondary movement is bounded, settles, and resets on retry',()=>{
  for(const hz of [24,60,120]){
    const spring=new FollowThrough();
    spring.kick(2,-1);
    spring.step(1/hz,0,0);
    assert.ok(spring.x>0&&spring.y<0);
    for(let i=0;i<hz*2;i++){
      spring.step(1/hz,0,0);
      assert.ok(Math.max(Math.abs(spring.x),Math.abs(spring.y))<=1);
    }
    assert.ok(Math.abs(spring.x)+Math.abs(spring.y)<.0001);
    spring.kick(1,1);spring.reset();assert.deepEqual(spring,new FollowThrough());
  }
});
test('Pops outer hair tips move with hair, Disco crash drift stays subtle, and speechAt avoids big pops',()=>{
  const buf=read('assets/pops.glb');
  const end=20+buf.readUInt32LE(12), gltf=JSON.parse(buf.subarray(20,end));
  const acc=gltf.accessors[gltf.meshes[0].primitives[0].attributes.POSITION];
  const view=gltf.bufferViews[acc.bufferView];
  const pos=new BufferAttribute(new Float32Array(buf.buffer,buf.byteOffset+end+8+(view.byteOffset||0)+(acc.byteOffset||0),acc.count*3),3);
  let flex; bindExpressions('pops',pos,(name,w)=>{if(name==='ffFlex')flex=w;});
  let tips=0;
  for(let i=0;i<pos.count;i++){
    if(pos.getX(i)>.365&&pos.getY(i)>1.65){
      tips++;
      assert.ok(flex[4*i]>0.5,'Pops outer hair tip should move with hair');
    }
  }
  assert.ok(tips>0);
  const act={x:0,y:0,z:0,w:0}, follow={x:1,y:1}, line=new Float32Array(4);
  for(const face of ['scared','pain']){
    const pose=perform(new Float32Array(16),'disco',1.2,face,act,follow,line,false);
    assert.ok(Math.hypot(pose[8],pose[9])<.55,'Disco crash drift should stay subtle');
  }
  const pose=new Float32Array(4), prev=new Float32Array(4);
  let jumps40=0, mbpTotal=0, mbpClean=0;
  for(const key of bank){
    const track=cues[key], level=levels[key], dur=track.at(-1)/1000;
    for(let f=0;f<=Math.floor(dur*60);f++){
      speechAt(track,f/60,pose,level);
      if(f>0&&Math.max(Math.abs(pose[0]-prev[0]),Math.abs(pose[1]-prev[1]),Math.abs(pose[2]-prev[2]))>.40)jumps40++;
      prev.set(pose);
    }
    for(let i=0;i<track.length-1;i++){
      if(track[i]%10!==1)continue;
      const t0=Math.floor(track[i]/10)/100, t1=Math.floor(track[i+1]/10)/100;
      if(t1-t0<.07)continue;
      mbpTotal++;
      let minO=1;
      for(let s=t0;s<=t1;s+=.01){speechAt(track,s,pose,level);minO=Math.min(minO,pose[0]);}
      if(minO<.04)mbpClean++;
    }
  }
  assert.equal(mbpClean,mbpTotal);
  assert.ok(jumps40<25,'expected <25 big viseme jumps, got '+jumps40);
});
