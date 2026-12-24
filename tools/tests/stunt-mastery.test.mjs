import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

function fixture(){
  const save=new Map(), RUN={}, Circuit={has:()=>false};
  const localStorage={getItem:k=>save.get(k),setItem:(k,v)=>save.set(k,v)};
  const ctx={RUN,Circuit,Daily:{},Career:{},Tutorial:{},isSafety:()=>false,
    HUD:{pop(){}},SFX:{cheer(){}},AU:{},localStorage};
  const s=runInNewContext(readFileSync(new URL('../../src/59a-style.js',import.meta.url),'utf8')+'\nStyle',ctx);
  return {s,ctx,save};
}
const unlocked='ff-stunts-v1', counts='ff-stunt-mastery-v1';
test('Stunt Book preserves legacy discoveries and validates imported ranks',()=>{
  const {s,save}=fixture();
  save.set(unlocked,'["eject","side","kick","unknown","kick"]');
  save.set(counts,'{"side":-3,"kick":"5","tuck":3,"unknown":5}');
  // The two new stamps join the original 19 without granting either to an old save.
  assert.equal(Object.keys(s.progress()).length,21);
  assert.equal(s.progress().crashdown,0);
  assert.equal(s.progress().aftershock,0);
  assert.equal(s.progress().eject,1);
  assert.equal(s.progress().side,1);
  assert.equal(s.progress().kick,1);
  assert.equal(s.progress().tuck,0);
  assert.equal(s.progress().unknown,undefined);
  save.set(counts,'{bad');
  assert.equal(s.rank(s.progress().eject),'Bronze');
});
test('A completed run awards one mark per move, including only its first signature',()=>{
  const {s,ctx,save}=fixture();
  s.reset();s.credit('star');
  assert.equal(save.size,0);
  for(let i=1;i<=6;i++){
    s.reset();
    for(const id of ['dive','dive','reach','cannon','tuck'])s.credit(id);
    const pts=s.finish();
    assert.equal(pts,Math.round((350+88+300+1000+350+300)*2.5));
    assert.equal(s.finish(),pts);
    const p=s.progress();
    assert.equal(p.star,0);
    assert.equal(p.dive,Math.min(i,5));
    assert.equal(p.express,p.dive);
    assert.equal(p.human,0);
    assert.equal(s.rank(p.dive),i>=5?'Gold':i>=3?'Silver':'Bronze');
    assert.equal(ctx.RUN.style.fresh,i===1?5:0);
    assert.equal(ctx.RUN.style.promotions.length,i===3||i===5?5:0);
  }
});
test('Mastery requires an eligible run and storage errors do not corrupt scores',()=>{
  const {s,ctx}=fixture();
  ctx.Circuit.active=true;
  s.reset();assert.equal(ctx.RUN.style,undefined);
  ctx.Circuit.championship=true;s.reset();assert.ok(ctx.RUN.style);
  delete ctx.RUN.style;
  ctx.isSafety=()=>true;s.reset();assert.equal(ctx.RUN.style,undefined);
  ctx.isSafety=()=>false;
  for(const mode of [ctx.Tutorial,ctx.Daily,ctx.Career]){
    mode.active=true;s.reset();assert.equal(ctx.RUN.style,undefined);mode.active=false;
  }
  ctx.localStorage.setItem=()=>{throw Error('quota')};
  s.reset();s.credit('rebound');
  assert.equal(s.finish(),500);
  assert.equal(s.progress().rebound,0);
  assert.ok(!ctx.RUN.style.fresh);
});

test('Crashdown and Aftershock use the existing style, mastery and single-signature rules',()=>{
  const {s,ctx}=fixture();
  s.reset();s.credit('eject');s.credit('crashdown');
  assert.equal(s.progress().crashdown,0);
  s.credit('rebound');
  assert.equal(ctx.RUN.style.signature,'aftershock');
  assert.equal(s.finish(),(300+450+500+1000)*2);
  assert.equal(s.progress().crashdown,1);
  assert.equal(s.progress().aftershock,1);
  s.reset();
  for(const id of ['dive','reach','crashdown','rebound'])s.credit(id);
  s.finish();
  assert.equal(ctx.RUN.style.signature,'express');
  assert.equal(s.progress().crashdown,2);
  assert.equal(s.progress().aftershock,1);
});
