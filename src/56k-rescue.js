import {inBand, cushion, rescueAward, landingPrompt} from './modules/rescue.mjs';

// Only ordinary Safety attempts can earn shields and streak bonuses.
const Rescue = (() => {
  const key = 'ff-rescue-v1';
  let best = 0, streak = 0, active = null;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Number.isSafeInteger(saved) && saved > 0 && saved < 1e7) best = saved;
  } catch {}
  function abandon() {
    if (active?.launched && !active.finished) streak = 0;
    active = null;
  }
  function start() {
    abandon();
    $('rescue-strip').hidden = true;
    if (!isSafety() || Dispatch.active || RUN.skillTrial || Circuit.active || Career.active || Iron.active ||
        Daily.active || drillOn() || Tutorial.active) return;
    RUN.rescue = active = {
      band: SafetyMat.power() ?? Safety.stage(activeCourse.id).power ?? [.55,.65],
      gold:false, trigger:null, launched:false, finished:false, center:null
    };
    $('rescue-strip').hidden = false;
    update();
  }
  function launch() {
    if (!active) return;
    active.launched = true;
    active.gold = inBand(G.charge, active.band);
    if (active.gold && AU.ctx) {
      AU.tone('triangle',523,659,.08,.11);
      AU.tone('triangle',784,1047,.07,.16,.08);
    }
    update();
  }
  function cross(x) {
    if (active && active.center === null) active.center = Math.abs(x-(Safety.stage(activeCourse.id).x ?? 0)) <= 1.5;
  }
  function guard(speed, at) {
    if (!active?.gold) return 1;
    const ready = active.trigger === null;
    const factor = cushion(active,speed,G.simT);
    if (ready && active.trigger != null) {
      if (!settings.motion) spawnRing(at,1.15,0x89ffdd);
      if (AU.ctx) AU.tone('sine',480,210,.09,.16);
    }
    return factor;
  }
  const label = {aim:'Gold push earns a shield',release:'Release now!',armed:'Shield ready',used:'Shield used',off:'No shield'};
  function update() {
    if (!active) return;
    const el = $('rescue-strip'), s = active;
    const phase = !s.launched ? (G.charging && inBand(G.charge,s.band) ? 'release':'aim') :
      !s.gold ? 'off' : s.trigger == null ? 'armed' : 'used';
    if (phase === s.phase) return;
    s.phase = el.dataset.phase = phase;
    el.querySelector('span').textContent = label[phase];
    el.querySelector('b').textContent = streak ? '×'+streak : '';
    if (phase === 'release' && AU.ctx) AU.tone('triangle',740,930,.045,.09);
  }
  function coach(id,s,result) {
    if (!s.launched) return '';
    const mat = SafetyMat.current;
    if (!mat && (!result.checkpointReached || (!result.passed && s.gold))) return Safety.retry(id);
    if (!s.gold && (!result.passed || mat && !Safety.onMat(RUN))) {
      const [lo,hi] = s.band.map(v=>Math.round(v*100));
      return `You pushed at ${Math.round(G.charge*100)}%. Try ${lo}–${hi}% for a shield.`;
    }
    if (mat && !Safety.onMat(RUN) && s.offset) {
      const {x,z} = s.offset;
      if (Math.abs(x)>SafetyMat.W/2) return `Steer ${x>0?'right':'left'} in the air. You landed ${Math.abs(x).toFixed(1)} m ${x>0?'left':'right'} of center.`;
      if (Math.abs(z)>SafetyMat.L/2) return z>0 ? 'Past the mat. Try the low end of the gold band.' : 'Short of the mat. Try the high end of the gold band.';
    }
    if (!result.passed && mat && ['early','none'].includes(RUN.safe?.brace)) return 'Wait for green, then hold '+braceKey()+' through impact.';
    if (!result.passed && mat && ['front','headDown'].includes(RUN.safe?.pose)) return 'Tip back with ↓ until your feet point down, then brace on green.';
    return '';
  }
  function finish(id,result) {
    const s = RUN.rescue;
    if (!s) return {credits:0, html:'', coach:''};
    if (s.finished) return s.outcome;
    const mat = SafetyMat.has(id), precise = mat ? Safety.onMat(RUN) : !!s.center;
    const before = streak, award = rescueAward(s.gold,precise,result.passed,before);
    streak = award.next;
    if (streak>best) {
      best = streak;
      try { localStorage.setItem(key,String(best)); } catch {}
    }
    const credits = Gear.grant(award.credits);
    const checks = [[s.gold,'Gold push'],[precise,mat?'On mat':'Center line'],[result.passed,'Medal']];
    const head = award.clean ? 'Rescue combo' : streak ? 'Rescue streak' : before ? 'Streak ended' : 'Rescue challenge';
    const html = `<div class="rescue-score"><div><strong>${head}${streak ? ' ×'+streak : ''}</strong>
    <span>${credits ? '+'+credits+' credits · ' : ''}Best streak ${best}</span></div>
    <div>${checks.map(([ok,name])=>`<span class="${ok?'lit':''}">${ok?'✓':'○'} ${name}</span>`).join('')}</div></div>`;
    s.finished = true;
    return s.outcome = {credits,html,coach:coach(id,s,result)};
  }
  return {start,abandon,launch,cross,guard,update,finish,get best(){return best;},get streak(){return streak;}};
})();
