import {test} from 'node:test';
import assert from 'node:assert/strict';
import {finales,edition,parseDare,encodeDare} from '../../src/modules/headlines.mjs';
const parse=s=>parseDare(s,['wheelchair','cart'],['plaza','ramp'],['moon','rocket'],c=>c==='plaza'?3:0);
test('A challenge shares settings and targets, with no extra data',()=>{
  const fields=['bill','plaza','cart',['rocket'],[0,3,1],1,17200];
  assert.deepEqual(parse(encodeDare(fields)),{kind:'bill',c:'plaza',ride:'cart',mods:['rocket'],dress:[0,3,1],theme:1,goal:17200});
  assert.equal(parse(encodeDare(['tour','ABC9',['chiro'],2,5,0,12000])).seed,'ABC9');
  assert.equal(parse(encodeDare(['tour','LIFTOFF',[],4,5,0,12000])).rules,4);
  assert.equal(parse(encodeDare(['tour','LIFTOFF',[],5,5,0,12000])).rules,5);
  assert.equal(parse(encodeDare(['tour','LIFTOFF',[],6,5,0,12000])),null);
});
test('Unrecognized courses, inputs, prices and unsafe seeds are rejected',()=>{
 const fields=['score','plaza','cart',[],[0,0,1],0,123];
 for(const [i,val] of [[0,'gift'],[1,'constructor'],[1,'ramp'],[2,'racer'],[3,['moon','moon']],[3,['fake']],[4,[0,0,4]],[4,[1]],[5,3],[6,-1],[6,1e23],[6,0],[6,'20'],[7,200]]){const f=fields.slice();f[i]=val;assert.equal(parse(encodeDare(f)),null)}
 for(const s of ['','#ff190=!!!','#ff190='+'a'.repeat(2000),encodeDare(['tour','<script>',['chiro'],2,5,0,1]),encodeDare(['tour','ABC',['flyer'],2,5,0,1])])assert.equal(parse(s),null);
});
test('Finisher thresholds and Gazette headlines use the completed run',()=>{
 const run={injuries:[],huck:true,maxAir:1,tricks:[],glass:new Set(),style:{poses:0,rebounds:0},property:{total:9999,best:4}};
 const matches=()=>finales.filter(f=>f[2](run)).map(f=>f[0]);
 assert.deepEqual(matches(),['Nothing to See Here','All Sales Final']);
 run.property.total++;run.injuries.push({});run.finales=matches();
 assert.deepEqual(run.finales,['The 401(k)','All Sales Final']);assert.match(edition(run,1300),/401/);
});

test('Challenge links accept only the props offered by the game, including springboards and barrels',()=>{
  const share=dress=>parseDare(encodeDare(['score','plaza','cart',[],dress,0,1500]),['cart'],['plaza'],[],()=>3,6);
  assert.deepEqual(share([4,5,0]).dress,[4,5,0]);
  assert.equal(share([4,6,0]),null);
});
