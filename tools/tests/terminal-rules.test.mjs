// Exercise the production draft and payouts without rendering a game.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {seededRandom} from '../../src/modules/seeded-random.mjs';
const source=readFileSync(new URL('../../src/59l-terminal.js',import.meta.url),'utf8');
const rules=runInNewContext(source+'\nTerminal',{balanceSeed:'draft',seededRandom});
test('Five distinct venues, 3 fresh picks per stop, every perk reachable',()=>{
  const offered=new Set(), choices=seededRandom('player');
  for(let i=0;i<512;i++){
    const run=rules.begin();
    for(let j=1;j<=4;j++){
      const hand=rules.deal(run);
      assert.equal(hand,rules.deal(run));
      const {offers,dest}=hand;
      assert.equal(new Set(offers).size,3);
      assert.ok(offers.some(id=>rules.perks[id][2]>=1));
      if (j===4 && !run.perks.some(id=>rules.perks[id][2]===2)) assert.ok(offers.some(id=>rules.perks[id][2]===2));
      for(const id of offers){assert.ok(!run.perks.includes(id));offered.add(id);}
      assert.equal(dest.length,j===4?1:2);
      for(const [id] of dest) assert.ok(run.stops.every(s=>s[0]!==id));
      if(j<4){assert.notEqual(dest[0][0],dest[1][0]);assert.equal(dest[1][2],dest[0][2]*2);}
      run.stops.push(dest[Math.floor(choices()*dest.length)]);
      run.perks.push(offers[Math.floor(choices()*3)]);
      run.hand=null;
    }
    assert.equal(run.stops[4][0],'airport');
  }
  assert.deepEqual(offered,new Set(Object.keys(rules.perks)));
});
test('Pair bonuses require the cards and the stunt, and pay once',()=>{
  const sum=(perks,r)=>rules.bonuses({perks},{tricks:[],...r}).reduce((n,b)=>n+b[2],0);
  assert.equal(sum(['lead','flyer'],{maxAir:.99}),0);
  assert.equal(sum(['lead','flyer','cover'],{maxAir:1,huck:true}),7000);
  assert.equal(sum(['scrap','butterfingers'],{wrecks:2}),5200);
  assert.equal(sum(['fraud'],{fractures:4}),0);
  assert.equal(sum(['fraud','pinball'],{fractures:3}),6000);
  assert.equal(sum(['laugh','stunt','pinball'],{secondWind:true,tricks:[{pts:250}],bounces:2}),9250);
});
