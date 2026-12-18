// A retake is practice. Rebuild from the launch and play back only the original
// approach. This keeps Rapier handles, moving scenery and scripts in one world.
const Retake = (() => {
  let take = null, matching = null, practice = false, input = null, grace = 0;
  const free = () => !isSafety() && !Circuit.active && !Wreck.active && !Career.active && !Daily.active &&
    !Dispatch.active && !LaneParty.active && !Party.active && !Studio.active &&
    !DoubleTake.dedicated && !Tutorial.active && !Hall.challenge && !StuntSchool.current;
  const clear = () => { take = matching = input = null; practice = false; grace = 0; };
  function remember() {
    matching = null;
    if (practice || !free()) return;
    take = { yaw:G.aimYaw, charge:G.charge, rotation:cartBody.rotation(), rider:settings.rider,
      key:recordKey(activeCourse.id), ticks:[], stop:false };
  }
  function tick(dt) {
    if (!take || practice || take.stop || G.state !== 'rolling') return;
    if (G.bailQueued || canHuck() || take.ticks.length >= 720) { take.stop = true; return; }
    take.ticks.push({ t:G.simT, dt, steer:steerInput(), fore:foreAftInput(), load:!!brakeInput() });
  }
  function offer() {
    if (!take || !free() || take.key !== recordKey(activeCourse.id)) return '';
    return '<div class="second-take"><button type="button" id="match-launch">Match launch <b>'+Math.round(take.charge*100)+'%</b></button>'+
      '<button type="button" id="retake-bail">Retake bail <b>Practice</b></button></div>';
  }
  function bind() {
    if (!$('match-launch')) return;
    $('match-launch').onclick = () => begin(false);
    $('retake-bail').onclick = () => begin(true);
  }
  function begin(rewind) {
    const old = take;
    if (!old || G.state !== 'report' || Replay.active || !free() || old.key !== recordKey(activeCourse.id)) return;
    startRun(rewind);
    if (G.state !== 'aim') return;
    G.aimYaw = old.yaw; G.charge = old.charge;
    cartBody.setRotation(old.rotation, true);
    cartBody.setTranslation({x:activeCourse.start.x,y:activeCourse.start.y+.002,z:activeCourse.start.z},true);
    poseRiderInCart();
    if (!rewind) {
      matching = old;
      HUD.charge(G.charge);
      const tip = $('hint').querySelector('.key-hint');
      if (tip) tip.textContent = 'Tap '+safetyKey('Space','A','Charge')+' for '+Math.round(old.charge*100)+'% · Hold to adjust power';
      return;
    }
    practice = true; take = old;
    $('scorelbl').textContent = 'PRACTICE';
    // Re-simulate with recorded substeps and analog input. Stop half a second
    // ahead of the earlier of the first press and the orange window.
    launch();
    const end = (old.ticks.at(-1)?.t ?? 0) - .55;
    try {
      for (const frame of old.ticks) {
        if (frame.t >= end || G.state !== 'rolling') break;
        input = frame;
        physicsStep(frame.dt);
        G.releaseT += frame.dt;
      }
    } finally { input = null; }
    syncBodies(true); G.cam.snap = true; updateCamera(1/60); updateBailCue();
    if (G.state === 'rolling') showRollHint();
    updateTouchControls();
  }
  function report() {
    const points = RUN.score + (RUN.style ? Math.round(RUN.style.raw * RUN.style.mult) : 0)
      + arcadeBonuses(RUN,activeCourse.lipName).reduce((n,b)=>n+b[2],0);
    const timing = RUN.bailTiming;
    const verdict = RUN.huck ? 'Perfect bail' : timing ? timing.s.toFixed(2)+' s '+(timing.early?'early':'late') : RUN.releaseCause==='bail'?'Bailed off target':'No manual bail';
    $('report').innerHTML = '<div class="board case-file practice-receipt"><div class="paper" tabindex="-1">'+
      '<header class="case-head"><div><div class="case-brand">Practice · Instant retake</div><h2>'+verdict+'</h2></div></header>'+
      '<div class="practice-result"><strong>'+fmt(points)+'</strong> practice points · '+RUN.maxAir.toFixed(2)+' s airborne'+
      '<p>Your original result stands. No records or rewards change in practice.</p></div>'+
      offer()+'<div class="report-actions"><button id="againbtn" class="btn">New scored run</button>'+
      '<button id="coursesbtn" class="quiet">Courses</button></div></div></div>';
    showLayer('report',true);
    bind();
    $('againbtn').onclick = startRun;
    $('coursesbtn').onclick = () => openCoursePicker(true);
    $('hud').classList.add('hidden'); $('settingsbtn').hidden = true;
    updateTouchControls(); quietBeds();
    $('retake-bail')?.focus({preventScroll:true});
  }
  return { remember, clear, tick, offer, bind, report, get input(){return input;},
    get practice(){return practice;}, get rider(){return take?.rider;},
    charge(){ grace = matching ? .28 : 0; return matching?.charge ?? 0; },
    delay(dt){ if(grace<=0)return false; grace-=dt; return true; } };
})();
