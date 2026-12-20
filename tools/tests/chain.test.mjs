import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {chainSets,newChain,linkChain,chainCut} from '../../src/modules/chain.mjs';

test('Six distinct loads, no inherited or unsupported courses',()=>{
  assert.equal(new Set(Object.values(chainSets).map(set=>set.kind)).size,6);
  assert.equal(newChain('toString'),null);
  assert.equal(newChain('plaza'),null);
});

test('One award per component, capped multiplier, gap and retry reset',()=>{
  const run=newChain('museum'),position={x:0,y:2,z:7};
  const hit=(key,t)=>linkChain(run,key,key,100,t,position);
  for(let i=0;i<7;i++){
    assert.equal(hit('piece'+i,i).mult,Math.min(5,i+1));
    assert.equal(hit('piece'+i,i+.1),null);
  }
  assert.equal(run.best,7);
  assert.equal(run.points,2500);
  assert.equal(hit('late',7.41).mult,1);
  position.y=0;
  assert.equal(run.events[0].position.y,2);
  assert.equal(newChain('museum').points,0);
});

test('Replay finds the strongest chain on the recording clock and frames the ball hit',()=>{
  const run=newChain('lodge'),position={x:0,y:1,z:7};
  const frames=[0,1,4,5,6].map((sim,i)=>({sim,time:[0,1,6,10,11][i]}));
  const hit=(key,t)=>linkChain(run,key,key,100,t,position);
  hit('trip',1);
  assert.equal(chainCut(run,frames),null);
  hit('pier',4);hit('return:ball',4.5);hit('cargo',5.1);
  const clip=chainCut(run,frames);
  assert.equal(clip.peak.time,10);
  assert.equal(clip.low,5.48);
  assert.equal(clip.high,11);
  assert.deepEqual(clip.cues.map(e=>e.key),['pier','return:ball','cargo']);
});

test('Chain is exclusive to the event and ordinary preferences survive it',()=>{
  const source=readFileSync(new URL('../../src/37-mutators.js',import.meta.url),'utf8');
  const m=runInNewContext(source+'; Mutators',{localStorage:{getItem:()=>'["moon","chain"]'}});
  assert.equal(m.suffix(),'+moon');
  assert.equal(m.set(['chain']),false);
  m.toggle('chain');
  assert.equal(m.suffix(),'+moon');
  m.force(['chain']);
  assert.equal(m.suffix(),'+chain');
  m.force(null);
  assert.equal(m.suffix(),'+moon');
});
