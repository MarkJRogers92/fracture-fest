import test from 'node:test';
import assert from 'node:assert/strict';
import * as rules from '../../src/modules/party.mjs';
test('A shared race round-trips up to twenty seconds of signed path coordinates within a chat link',()=>{
  const pts=Array.from({length:160},(_,i)=>[Math.sin(i)*2-1,4-i/100,(i-55)/5]);
  const hash=rules.encodeRace('loading-dock',14500,pts);
  const race=rules.decodeRace(hash,['loading-dock']);
  assert.ok(hash.length<1350);
  assert.equal(race.course,'loading-dock');
  assert.equal(race.score,14500);
  assert.equal(race.points.length,pts.length);
  assert.ok(pts.every((p,i)=>p.every((n,j)=>Math.abs(n-race.points[i][j])<.051)));
  assert.equal(rules.decodeRace(hash,['mall']),null);
  for(const v of ['#ffghost=plaza.10000.','',hash+'.',hash.replace('14500','99999999999'),hash.slice(0,-2)]){
    assert.equal(rules.decodeRace(v,['plaza','loading-dock']),null);
  }
  for(const p of [NaN,Infinity,501])assert.equal(rules.encodeRace('plaza',0,[[0,0,0],[0,0,p]]),'');
});
test('A trick round sets the final Freestyle move, or a pose, perfect bail or score floor',()=>{
  const fs={style:{moves:['tuck']},freestyle:{moves:['wheelie','vault']}};
  assert.deepEqual(rules.challenge(fs,2000),['free','vault']);
  assert.equal(rules.matches(fs,0,['free','vault']),true);
  assert.equal(rules.matches({},0,['free','vault']),false);
  assert.deepEqual(rules.challenge({style:fs.style},5000),['style','tuck']);
  assert.deepEqual(rules.challenge({huck:true},1900),['huck']);
  assert.deepEqual(rules.challenge({},14500),['score',11600]);
  assert.ok(rules.matches({},11600,['score',11600]));
  assert.ok(!rules.matches({},11599,['score',11600]));
});
test('Cup rewards honor ties, missed bids and a successful H.O.R.S.E. challenge',()=>{
  assert.equal(rules.auctionPayout(18000,19000),0);
  assert.equal(rules.auctionPayout(19000,19000),19);
  assert.deepEqual(rules.settleHeat([19,19,12,5,2,0].map(value=>({value})),'auction'),[3,3,2,1,0,0]);
  assert.deepEqual(rules.settleHeat([true,false,true].map(success=>({success})),'horse'),[3,0,3]);
  assert.deepEqual(rules.settleHeat([true,true,true].map(success=>({success})),'horse'),[0,3,3]);
});
test('Every surviving rider gets exactly one turn. Knocked-out riders are skipped even at the start.',()=>{
  const seats=Array.from({length:8},(_,i)=>({letters:i%3?4:5}));
  assert.deepEqual(rules.order(seats,6,true),[7,1,2,4,5]);
  assert.deepEqual(rules.order(seats,6),[6,7,0,1,2,3,4,5]);
});
