import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../../src/modules/studio.mjs';
function begin(seed=42){
 const state=R.fresh();R.begin(state,seed);return state;
}
const win={maxAir:2.4,huck:true,fractures:5,injuries:[{}],tricks:[{}],style:{rebounds:1,poses:2},property:{total:3000,hits:12},bill:100000};
const lose={maxAir:0,fractures:0,injuries:[],bill:300000};
const roundTrip=d=>R.restore(JSON.stringify(d));
test('Studio preserves a booking and pays a contract once, including the injury bill',()=>{
 const d=begin(),t=d.tour;
 assert.equal(R.book(d,0,0),true);
 assert.equal(R.hire(d,2),false);
 assert.equal(R.book(d,1,1),false);
 const restored=roundTrip(d);
 assert.deepEqual(d,restored);
 assert.deepEqual(R.bids(t).map(j=>j.label),R.bids(restored.tour).map(j=>j.label));
 const receipt=R.settle(d,win,50000);
 assert.equal(receipt.extra,3000);
 assert.equal(receipt.medical,5208);
 assert.equal(t.cash,22000+receipt.gross+3000-3500-5208);
 assert.equal(t.day,2);
 assert.equal(t.cast[0].wear,3);
 assert.equal(R.settle(d,win,50000),undefined);
 assert.equal(t.day,2);
 R.book(d,0,0);
 const second=R.settle(d,win,50000);
 assert.equal(second.medical,7811);assert.equal(second.streak,500);
 assert.equal(t.cast[0].wear,4);
 assert.equal(R.book(d,1,0),false);
 assert.ok(R.choose(d,0));assert.equal(R.choose(d,0),false);
 assert.equal(R.book(d,1,0),false);
 assert.equal(R.book(d,0,1),true);
 const third=R.settle(d,win,50000);assert.equal(third.medical,2604);
 assert.equal(t.cast[0].wear,2);
});
test('Studio has a playable eight-shoot arc, three distinct events, all contract types and persistent HQ',()=>{
 const goals=new Set();
 for(let seed=0;seed<128;seed++){
   let d=begin(seed);
   const events=new Set();
   for(let day=1;day<=R.DAYS;day++){
     d=roundTrip(d);
     const t=d.tour;
     if(t.event>=0){events.add(t.event);assert.ok(R.choose(d,seed%2))}
     const jobs=R.bids(t);jobs.forEach(j=>goals.add(j.id));
     assert.ok(jobs[1].fee>jobs[0].fee);
     assert.ok(R.book(d,day%2,day%2));
     assert.ok(R.settle(d,win,23000).hit);
   }
   assert.equal(d.tour.ending,'win');assert.equal(d.wins,1);assert.equal(d.reels,7);
   assert.equal(events.size,3);
   assert.ok(R.upgrade(d,0));assert.ok(R.upgrade(d,0));assert.ok(R.upgrade(d,0));assert.ok(!R.upgrade(d,0));
   R.begin(d,2);assert.equal(d.tour.cash,34000);assert.equal(d.reels,1);
 }
 assert.equal(goals.size,7);
});
test('Cast hires cannot overdraw, double bill, work while injured or escape a bad season',()=>{
 const d=begin();
 assert.equal(R.hire(d,3),true);
 assert.equal(R.hire(d,3),false);
 assert.ok(R.hire(d,5));assert.equal(R.hire(d,2),false);
 assert.equal(d.tour.cash,2200);
 assert.ok(R.book(d,0,3));
 const receipt=R.settle(d,lose,0);
 assert.equal(receipt.hit,false);assert.equal(d.tour.ending,'closed');
 assert.equal(d.tour.cast[3].wear,0);
 assert.equal(d.reels,0);
 assert.equal(R.book(d,1,1),false);
 assert.equal(R.hire(d,2),false);
 assert.equal(d.wins,0);assert.equal(d.films,1);
});
test('A finale needs both the reputation target and a successful take',()=>{
 for(const [rep,result] of [[0,win],[8,lose],[5,win]]){
   const d=begin();d.tour.day=8;d.tour.rep=rep;
   R.book(d,0,1);R.settle(d,result,result===win?40000:0);
   assert.equal(d.tour.ending,rep===5?'win':'flop');
 }
});
test('Damaged studio checkpoints never erase valid permanent earnings',()=>{
 const d=begin();d.levels[2]=2;d.reels=5;d.tour.booked={side:0,id:9};
 const safe=roundTrip(d);
 assert.equal(safe.tour,null);assert.equal(safe.levels[2],2);assert.equal(safe.reels,5);
 assert.deepEqual(R.restore('oops'),R.fresh());
});
