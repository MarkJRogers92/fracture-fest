import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { seededRandom } from '../../src/modules/seeded-random.mjs';
const load = (file,id) => runInNewContext(readFileSync(new URL('../../src/'+file, import.meta.url),'utf8')+'\n'+id,{seededRandom,balanceSeed:'spec'});
const risk=load('59l2-risk.js','Risk');
test('two five-stop routes, stable choices, unique hands and venues',()=>{
  for (const kind of ['care','stunt']) {
    const seen=new Set();
    for(let n=0;n<200;n++){
      const t=risk.begin(kind);
      for(let i=0;i<4;i++){
        const h=risk.deal(t);
        assert.equal(h,risk.deal(t));
        assert.equal(new Set(h.offers).size,3);
        assert.equal(h.dest.length,i===3?1:2);
        for(const p of h.offers){assert.ok(!t.perks.includes(p));seen.add(p)}
        t.perks.push(h.offers[n%3]); t.stops.push(h.dest[n%h.dest.length]); t.hand=null;
      }
      assert.equal(t.stops[4][0],'airport');
      assert.equal(new Set(t.stops.map(s=>s[0])).size,5);
    }
    assert.ok(seen.size>=8);
  }
});
test('health cannot underflow, heal above 100, or consume a rescue on a preview',()=>{
  const t=risk.begin('care'),bad={burden:20,severe:true,checkpointReached:false},r={safe:{}};
  t.hp=8;assert.equal(risk.health(t,bad,r).hp,0);
  t.perks=['miracle'];assert.equal(risk.health(t,bad,r).hp,10);assert.equal(t.hp,8);assert.equal(risk.health(t,bad,r).revived,true);
  t.used=true;assert.equal(risk.health(t,bad,r).hp,0);
  t.hp=100;assert.equal(risk.health(t,{burden:0,checkpointReached:true,medal:'Gold'},r).hp,100);
});
test('opposite completed rotations are retained and a shimmy cannot farm turns',()=>{
  const style=load('59a-style.js','Style');
  const t=style.track();
  for(const d of [1,-1])for(let n=0;n<100;n++)style.turn(t,'pitch',d*Math.PI/50);
  assert.equal(t.moves.join(','),'front,back');
  const z=style.track();
  for(let i=0;i<300;i++) style.turn(z,'pitch',i%2?.08:-.08);
  assert.equal(z.moves.length,0);
});

test('impact perks use their own timer and respect the hit location',()=>{
  const run={firstHit:'footL'},G={simT:2};
  const m=runInNewContext(readFileSync(new URL('../../src/59l2-risk.js', import.meta.url),'utf8')+'\nRisk.mitigation',
    {RUN:run,G,Circuit:{has:id=>['wrap','helmet'].includes(id)}});
  assert.equal(m('footL',5),.65);
  G.simT+=.18; assert.equal(m('head',5),.65*.7);
  G.simT+=.1; assert.equal(m('head',5),.7);assert.equal(run.firstHit,'footL');
});
test('style rewards distinct inputs and one signature, caps repeats and multiplier',()=>{
  const RUN={},ctx={RUN,Daily:{},Tutorial:{},Career:{},Circuit:{has:id=>id==='showtime'},isSafety:()=>false,
    HUD:{pop(){}},SFX:{cheer(){}},AU:{},localStorage:{getItem(){},setItem(){}}};
  const s=runInNewContext(readFileSync(new URL('../../src/59a-style.js',import.meta.url),'utf8')+'\nStyle',ctx);
  s.reset();
  for(let n=0;n<50;n++)s.credit('cannon');
  assert.equal(RUN.style.moves.length,2);assert.equal(RUN.style.mult,1);
  s.credit('tuck');assert.equal(RUN.style.signature,'human');
  for(const id of ['front','back','roll','kick','rebound'])s.credit(id);
  assert.equal(RUN.style.signature,'human');assert.equal(RUN.style.mult,6);
  assert.equal(s.finish(),RUN.style.raw*6);
});
