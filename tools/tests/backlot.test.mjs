import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import * as THREE from 'three';
import * as R from '../../src/modules/backlot.mjs';
import {features,otherSets} from '../../src/modules/reactions.mjs';

const ids=[...Object.keys(features),...Object.keys(otherSets)];
const fresh=()=>R.restore('',ids);
const revisit=d=>R.restore(JSON.stringify(d),ids);
const settle=(d,run={},score=0,id='mall')=>R.settle(d,id,run,score,1746123456789);

test('Each venue remembers its guest and eases the target after two losses',()=>{
  let d=fresh();
  const initial=R.challenger(d,'mall');
  const other=R.challenger(d,'plaza');
  assert.equal(initial.target,8000);
  settle(d);
  assert.equal(R.challenger(d,'mall').target,initial.target);
  settle(d);d=revisit(d);
  assert.equal(R.challenger(d,'mall').target,initial.target-1500);
  for(let i=0;i<18;i++)settle(d);
  const reduced=R.challenger(d,'mall');
  assert.equal(reduced.target,4500);
  assert.equal(reduced.name,initial.name);
  const names=new Set();
  for(let i=0;i<6;i++){
    const rival=R.challenger(d,'mall');
    const receipt=settle(d,{},rival.target);
    names.add(receipt.name);
    assert.equal(receipt.rivalPay,4);
    assert.equal(receipt.fresh.includes('retire'),i===5);
    d=revisit(d);
  }
  assert.equal(names.size,6);
  assert.equal(R.challenger(d,'mall').name,initial.name);
  assert.deepEqual(R.challenger(d,'plaza'),other);
});

test('Claims accrue only at the stated bill thresholds and close on two consecutive clean runs',()=>{
  const d=fresh();
  const clean={bill:75849,property:{total:9999}};
  assert.equal(settle(d,clean).claim,false);
  const before=R.premium(d);
  assert.equal(settle(d,{bill:75850}).claim,true);
  const open=R.premium(d);
  assert.ok(open>before);
  assert.equal(settle(d,clean).closed,false);
  assert.equal(d.open,1);
  assert.equal(settle(d,{property:{total:10000}}).claim,true);
  assert.equal(d.open,2);
  assert.ok(R.premium(d)>open);
  assert.equal(d.cases,1);
  settle(d,clean);
  const last=settle(d,clean,0,'plaza');
  assert.equal(last.closed,true);
  assert.ok(last.fresh.includes('suit'));
  assert.ok(R.premium(d)<open);
  assert.equal(d.open,0);
  assert.equal(settle(d,clean).closed,false);
});

test('Sponsor payouts and the 10 collector issues use measured criteria and survive headline churn',()=>{
  const d=fresh();
  const run={tricks:[{}],style:{rebounds:1},finales:['foo','bar'],reaction:{mask:7},property:{total:15000},maxAir:2,huck:true};
  assert.equal(settle(d,run,40000).sponsorPay,0);
  for(let i=0;i<3;i++){
    d.sponsor=i;
    assert.equal(settle(d,{}).sponsorPay,0);
    assert.equal(settle(d,run,50000).sponsorPay,[3,5,6][i]);
  }
  assert.deepEqual(d.payouts,[1,1,1]);
  for(let i=0;i<16;i++)settle(d,{},40000);
  for(const id of ids)settle(d,{},60000,id);
  assert.deepEqual(revisit(d),d);
  assert.equal(Object.keys(d.archives).length,R.covers.length);
  assert.equal(d.archives.jackpot.score,40000);
  assert.equal(d.archives.jackpot.course,'mall');
  assert.deepEqual(settle(d,run,60000).fresh,[]);
  assert.ok(JSON.stringify(d).length<6000);
});

test('Corrupt, oversized and forged save values cannot introduce markup or invalid sponsor indexes',()=>{
  assert.deepEqual(R.restore('?',ids),fresh());
  assert.deepEqual(R.restore(' '.repeat(24001),ids),fresh());
  const d=revisit({sponsor:99,payouts:[-2,'<svg>'],cases:'<svg>',open:1e30,
    venues:{fake:{visits:4},mall:{visits:3,wins:33,peak:'<svg>',losses:1e30}},
    archives:{double:{course:'mall',t:5,score:'<svg>'},retire:{course:'<svg>',t:81},unknown:{course:'plaza',t:1}}});
  assert.equal(d.sponsor,-1);
  assert.equal(d.venues.mall.wins,3);
  assert.deepEqual(Object.keys(d.archives),['double']);
  assert.doesNotMatch(JSON.stringify(d),/<svg>|fake/);
  assert.doesNotThrow(()=>settle(d,{},40000));
});

const source=readFileSync(new URL('../../src/59y-world.js',import.meta.url),'utf8').replace(/^import .*$/m,'');
function setup(){
  const saves=new Map(),awards=[],labels=[];
  const ctx=new Proxy({},{get:(_,k)=>k==='fillText'?(s=>labels.push(s)):()=>{}});
  const courses=Object.fromEntries(ids.map(id=>[id,{name:id,id,start:new THREE.Vector3(0,4,-17)}]));
  const env={PressRules:R,THREE,activeCourse:courses.mall,COURSES:courses,scene:new THREE.Scene(),camera:{aspect:1.5},
    document:{createElement:()=>({}),head:{append(){}}},fmt:String,
    localStorage:{getItem:k=>saves.get(k),setItem:(k,v)=>saves.set(k,v)},
    Gear:{grant:c=>awards.push(c)},makeTex:()=>({image:{getContext:()=>ctx}}),
    RUN:{aftertouch:{},huck:true},Circuit:{},Studio:{},Party:{},Hall:{},DoubleTake:{},Wreck:{},StuntSchool:{},LaneParty:{}};
  const club=runInNewContext(source+'\nPressClub',env);
  return {club,env,saves,awards,labels};
}

test('A result settles once. Its sponsor is locked at aim and cannot be changed by another tab',()=>{
  const {club,env,awards,saves}=setup();
  const key='ff-press-v1';
  saves.set(key,JSON.stringify({sponsor:0}));
  club.aim();
  saves.set(key,JSON.stringify({sponsor:2}));
  assert.match(club.finish(15000),/Uncle Al/);
  assert.equal(club.finish(15000),'');
  assert.deepEqual(awards,[7]);
  assert.equal(club.read().sponsor,2);
  assert.equal(env.RUN.pressReceipt.sponsorPay,3);
});

test('Modes, challenges, practiced runs and replays cannot award credits',()=>{
  const {club,env,saves,awards}=setup();
  for(const [name,k] of [['Studio','active'],['Circuit','active'],['Party','active'],['Hall','challenge'],['DoubleTake','dedicated'],['Wreck','active'],['StuntSchool','current'],['LaneParty','active']]){
    env[name][k]=true;club.aim();
    assert.equal(club.finish(50000),'');
    env[name][k]=false;
  }
  env.RUN={};club.aim();club.finish(50000);
  assert.equal(saves.size,0);assert.deepEqual(awards,[]);
});

test('A blocked save keeps progress in this tab. Sign is pooled across retries and hidden on narrow displays',()=>{
  const {club,env,labels}=setup();
  env.localStorage.setItem=()=>{throw Error('quota')};
  club.aim();club.finish(9000);
  assert.equal(club.read().venues.mall.visits,1);
  for(let i=0;i<12;i++){
    env.RUN={aftertouch:{}};
    club.aim();assert.equal(env.scene.children.length,1);
    assert.equal(env.scene.children[0].visible,true);
    club.hide();assert.equal(env.scene.children[0].visible,false);
    club.finish(9000);
  }
  assert.ok(labels.includes('ESPECIALLY YOU'));
  assert.ok(labels.includes('VISIT 4'));
  env.camera.aspect=.48;club.aim();
  assert.equal(env.scene.children[0].visible,false);
});

test('Every venue has its own second-stage headline and a recent discovery can lead with a secret',()=>{
  const wire=ids.map(id=>R.headline({reaction:{id,mask:3,fresh:2}},0));
  assert.equal(new Set(wire).size,ids.length);
  assert.ok(wire.every(Boolean));
  assert.equal(R.headline({reaction:{id:'mall',mask:1,fresh:1}},1),'');
  assert.equal(R.headline({reaction:{id:'wedding',mask:3,fresh:0}},2),'');
  assert.match(R.headline({reaction:{id:'wedding',mask:7,fresh:4}},1),/expert/);
});

test('Gazette controls apply a next-run sponsor, list the active case and show engraved first-run details',()=>{
  const {club,env}=setup();
  env.Studio.portrait=slot=>'<svg>'+slot+'</svg>';
  env.G={state:'report'};env.settings={};
  env.RUN.bill=80000;
  club.aim();club.finish(47000);
  const sections=['paper','offers','covers'].map(press=>({dataset:{press}}));
  const brands=[0,1,2,-1].map(brand=>({dataset:{brand}}));
  let insert='';
  const main={
    innerHTML:'<article>First edition</article>',
    querySelector:()=>({focus(){},insertAdjacentHTML:(_,s)=>{insert=s}}),
    querySelectorAll:q=>q.includes('data-brand')?brands:sections
  };
  club.news(main);
  assert.match(insert,/mall v. Rider/);
  assert.match(insert,/ESPECIALLY YOU/);
  assert.match(insert,/Premium \$840/);
  assert.match(club.rivals(),/4 credits/);
  sections[1].onclick();brands[2].onclick();
  assert.equal(club.read().sponsor,2);
  assert.match(main.innerHTML,/Zipper Pants will sponsor/);
  brands[3].onclick();assert.equal(club.read().sponsor,-1);
  sections[2].onclick();assert.match(main.innerHTML,/mall · 47000 pts/);
  sections[0].onclick();assert.match(main.innerHTML,/First edition/);
});
