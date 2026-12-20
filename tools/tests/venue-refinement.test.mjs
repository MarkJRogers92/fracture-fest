import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

function extract(file,name,end,bindings={}) {
  const source=readFileSync(new URL('../../src/'+file+'.js', import.meta.url),'utf8');
  const start=source.indexOf('function '+name+'('), stop=source.indexOf(end,start);
  assert.ok(start>=0&&stop>start);
  return runInNewContext(source.slice(start,stop)+'\n'+name,bindings);
}

test('First clear XP respects previous rides, mutators, sets and session-only records',()=>{
  const count=extract('55-missions','firstCourseClears','function finishCourseRun');
  const parts=extract('55e-rank','arcadeParts','function safetyParts');
  const earned=['rail','score','huck'];
  const saved={'plaza:chair+moon':{cleared:['rail']},'plaza+dressed':{cleared:['score']},'plaza2':{cleared:['huck']}};
  assert.equal(count('plaza',earned,saved,{}),1);
  assert.equal(count('plaza',earned,saved,{plaza:{cleared:['huck']}}),0);
  assert.equal(count('garage',earned,saved,{}),3);
  const total=n=>parts(15000,true,n).reduce((s,[,xp])=>s+xp,0);
  assert.equal(total(3)-total(0),15);
  assert.equal(total(0),45);
});

test('Road trip shows the exact remaining score at each target',()=>{
  const goal=extract('55-missions','roadScoreGoal','const courseChallenges',{fmt:String});
  for(const [id,n] of [['midway',11000],['putt',13000],['royal',15000]]){
    assert.equal(goal(id).test({},n-1),false);
    assert.equal(goal(id).test({},n),true);
    assert.equal(goal(id).progress({},n-300),'300 to go');
  }
});

test('Replay masks share unchanged data without overwriting earlier samples',()=>{
  const mask=extract('57-replay','visibilityMask','function snapshot');
  const props=[{mesh:{visible:true}},{mesh:{visible:false}}];
  const first=mask(props);
  assert.equal(mask(props,first),first);
  props[1].mesh.visible=true;
  const second=mask(props,first);
  assert.equal(first[1],false);
  assert.equal(second[1],true);
  assert.notEqual(mask([],second),second);
});

test('Rewind reconstructs a recorded light and clears it outside its interval',()=>{
  const levels=[], state={flashT:0,flash:()=>true};
  state.updateAccents=()=>levels.push(state.flashT);
  const seek=extract('11-lighting','replayLight','const facades',state);
  const cues=[{time:2,duration:.28,position:'first'}];
  for(const t of [3,2.1,1.5,2.2])seek(cues,t);
  seek([],2.1);
  assert.deepEqual(levels.map(n=>Math.round(n*100)),[0,18,0,8,0]);
});
