import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Coach decides which trick prompts a run shows. It reads finished runs from the
// Medical File and trick ranks from the Stunt Book, and never writes a save.
function fixture({runs=0, ranks={}, school=null, tour=false}={}){
  const ctx={
    RUN:{},
    Stats:{runs:()=>runs},
    Style:{progress:()=>({eject:0,dive:0,cannon:0,side:0,star:0,tuck:0,reach:0,kick:0,front:0,back:0,roll:0,spin:0,rebound:0,...ranks})},
    StuntSchool:{current:school},
    Circuit:{active:tour},
  };
  const coach=runInNewContext(readFileSync(new URL('../../src/58f-coach.js',import.meta.url),'utf8')+'\nCoach',ctx);
  return {coach,ctx};
}
const all=['load','flip','pose','rebound'];
const shown=coach=>all.filter(k=>coach.show(k));

test('A new player gets only the basics for the first few finished runs',()=>{
  for(let runs=0;runs<3;runs++) assert.deepEqual(shown(fixture({runs}).coach),[],'run '+(runs+1));
  assert.deepEqual(shown(fixture({runs:3}).coach),all);
});

test('Each trick prompt retires once that move reaches Silver',()=>{
  assert.deepEqual(shown(fixture({runs:9,ranks:{side:3}}).coach),['flip','pose','rebound']);
  assert.deepEqual(shown(fixture({runs:9,ranks:{back:5,kick:2}}).coach),['load','pose','rebound']);
  assert.deepEqual(shown(fixture({runs:9,ranks:{tuck:3,rebound:3}}).coach),['load','flip']);
  assert.deepEqual(shown(fixture({runs:9,ranks:{eject:3,front:3,star:4,rebound:5}}).coach),[]);
  // Bronze is a first try, not a learned move
  assert.deepEqual(shown(fixture({runs:9,ranks:{eject:2,front:2,star:2,rebound:2}}).coach),all);
});

test('Stunt School always teaches, and trick tours skip the new-player wait',()=>{
  assert.deepEqual(shown(fixture({runs:0,school:'cannon'}).coach),all);
  assert.deepEqual(shown(fixture({runs:50,school:'cannon',ranks:{cannon:5,front:5,star:5,rebound:5}}).coach),all);
  assert.deepEqual(shown(fixture({runs:0,tour:true}).coach),all);
  assert.deepEqual(shown(fixture({runs:0,tour:true,ranks:{dive:3}}).coach),['flip','pose','rebound']);
});

test('The plan is fixed when the run starts, so a prompt never vanishes mid-run',()=>{
  const ranks={};
  const {coach,ctx}=fixture({runs:5});
  ctx.Style.progress=()=>ranks;
  assert.equal(coach.show('load'),true);
  ranks.dive=5;
  assert.equal(coach.show('load'),true);
  ctx.RUN={};
  assert.equal(coach.show('load'),false);
});
