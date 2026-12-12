import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {seededRandom} from '../../src/modules/seeded-random.mjs';
const source=['59l-terminal','59l2-risk','59l3-championship'].map(id=>
  readFileSync(new URL('../../src/'+id+'.js',import.meta.url),'utf8')).join('\n');
const cup=runInNewContext(source+'\nChampionship',{balanceSeed:'crown',seededRandom});

test('Crash Crown covers eight cart courses and always offers three fresh cards, even on late redraws',()=>{
  const offered=new Set(), routes=new Set(), random=seededRandom('pilot');
  for(let n=0;n<256;n++){
    const t=cup.begin();
    const redrawAt=n%8+1;
    for(let i=1;i<=9;i++){
      const h=cup.deal(t), choices=[...h.offers], route=JSON.stringify(h.dest);
      assert.equal(h,cup.deal(t));
      assert.equal(h.dest.length,(i===6||i===9)?1:2);
      assert.equal(new Set(h.dest.map(s=>s[0])).size,h.dest.length);
      for(const [id] of h.dest)assert.ok(!t.stops.slice(i<7?0:6).some(s=>s[0]===id));
      if(h.dest.length===2){
        assert.equal(h.dest[1][3],25);
        assert.equal(h.dest[1][2],h.dest[0][2]*2);
      }
      assert.equal(new Set(choices).size,3);
      if(i===redrawAt||i===9){
        assert.ok(cup.reroll(t));
        assert.equal(cup.reroll(t),false);
        assert.equal(JSON.stringify(cup.deal(t).dest),route);
        assert.equal(new Set([...choices,...h.offers]).size,6);
      }
      for(const id of [...choices,...h.offers]){
        assert.ok(cup.perks[id]&&!t.perks.includes(id));
        offered.add(id);
      }
      assert.equal((cup.cards(t).match(/data-perk=/g)||[]).length,3);
      t.perks.push(h.offers[Math.floor(random()*3)]);
      t.stops.push(cup.preview(t,h.dest[Math.floor(random()*h.dest.length)]));
      t.hand=null;
    }
    assert.equal(t.rerolls,0);
    assert.equal(new Set(t.stops.slice(0,7).map(s=>s[0])).size,7);
    assert.equal(t.stops[9][0],'airport');
    assert.ok(t.stops.some(s=>s[0]==='bowling'&&['spare','splitPins'].includes(s[1])));
    routes.add(JSON.stringify(t.stops));
  }
  assert.deepEqual(offered,new Set(Object.keys(cup.perks)));
  assert.ok(routes.size>250);
});
test('Bad Bet changes only high stakes and never mutates a pending route',()=>{
  const t=cup.begin(), [base,risk]=cup.deal(t).dest;
  t.choice='house';
  assert.equal(cup.preview(t,base),base);
  const bet=cup.preview(t,risk);
  assert.equal(bet[2],base[2]*3);
  assert.equal(bet[3],50);
  t.choice=null;
  assert.equal(cup.preview(t,risk)[3],25);
  t.perks.push('house');
  assert.deepEqual(cup.preview(t,risk),bet);
});
test('Mixed payouts, lap challenges and the airport finale require the stated actions',()=>{
  const style={mult:2,poses:1,seen:new Set(['star','kick','reach','tuck'])};
  const run={style,glass:new Set(),fractures:2,tricks:[]};
  const score=(...perks)=>cup.bonuses({perks},run).reduce((sum,b)=>sum+b[2],0);
  assert.equal(score('photo','variety'),6000);
  assert.equal(score('variety','battery'),7000);
  assert.ok(cup.goals.doubleAct[1](run));
  assert.ok(!cup.goals.crown[1](run));
  run.glass.add('pane');
  assert.ok(cup.goals.crown[1](run));
  style.mult=1.5;
  assert.ok(!cup.goals.crown[1](run));
  style.signature='express';run.fractures=3;
  assert.equal(score('photo','fraud'),9000);
  assert.ok(cup.goals.spare[1]({pinCount:3}));
  assert.ok(!cup.goals.splitPins[1]({pinCount:6}));
  assert.ok(cup.goals.splitPins[1]({pinCount:7}));
});
