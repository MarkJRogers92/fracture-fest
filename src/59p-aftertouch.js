// Ground control in free Arcade and Overdrive. The only thing that starts a
// roll is a new directional tap after a hit, never a held steering/trick key.
const Aftertouch = (() => {
  const STOCK = 2, DRIVE = .15, RECOVER = .45;
  const hud = $('hud'), cue = document.createElement('div'), css = document.createElement('style');
  cue.hidden = true;
  cue.id = 'aftertouch';
  cue.innerHTML = `<strong>Aftertouch</strong><span></span><b aria-hidden="true"><i></i><i></i></b>`;
  hud.append(cue);
  const action = cue.querySelector('span'), pips = cue.querySelectorAll('i');
  css.textContent = `
    #hud.roll-open{--roll-y:23px;--roll-stack:42px}
    #hud.roll-open.bounce-open{--roll-stack:103px}
    #hud.roll-open :is(#hint,#air-panel){visibility:hidden}
    #hud.roll-open #bounce-coach{bottom:calc(var(--roll-y) + 39px)}
    #hud.roll-open #voice-caption{bottom:max(15vh,calc(var(--roll-y) + var(--roll-stack) + 6px))}
    #hud.roll-open #xtag{bottom:calc(var(--roll-y) + var(--roll-stack))}
    #hud.roll-open #voice-caption:not([hidden]) ~ #xtag{visibility:hidden}
    #aftertouch:not([hidden]){position:absolute;left:50%;bottom:var(--roll-y);transform:translateX(-50%);z-index:5;
      display:flex;align-items:center;gap:9px;width:max-content;max-width:calc(100vw - 12px);min-height:33px;
      background:#09212df7;color:#fff;box-shadow:0 3px 10px #02152b77;border:1px solid #85ffce;border-radius:9px;
      padding:4px 10px;font:800 13px/1.1 Inter,sans-serif}
    #aftertouch strong{font:13px/1 Bungee,sans-serif;color:#85ffce}
    #aftertouch b{display:flex;gap:3px;transform:skewX(-15deg)}
    #aftertouch i{background:#85ffce;border-radius:2px;width:9px;height:14px;box-shadow:inset 0 0 0 1px #9cfedd88}
    #aftertouch i.spent{background:#233642}
    #touch-steering.roll-ready button{border-color:#85ffce;color:#85ffce;box-shadow:0 0 0 2px #0c2939}
    #touch-steering.roll-ready button:active{color:#0c2939;background:#85ffce}
    @media(pointer:coarse) and (min-height:521px){#hud.roll-open{--roll-y:max(128px,calc(env(safe-area-inset-bottom) + 110px))}}
    @media(max-height:520px){#hud.roll-open{--roll-y:14px}#hud.roll-open.bounce-open{--roll-stack:92px}}
    @media(max-width:380px),(max-height:520px){#aftertouch:not([hidden]){gap:6px;padding-inline:7px;font-size:12px}#aftertouch strong{font-size:11px}}
    @media(pointer:coarse) and (max-height:520px) and (max-width:690px){
      #hud.roll-open.bounce-open{--roll-stack:117px}
      #hud.roll-open #bounce-coach{bottom:78px}
      #aftertouch:not([hidden]){left:46%}
      #aftertouch strong{display:none}
    }
  `;
  document.head.append(css);

  let pending = null, padDown = false;
  function cancel() { pending = null; padDown = true; }
  function reset() {
    cancel();
    // Style already excludes Safety, Daily, Career and the guided tutorial.
    if (!RUN.style || StuntSchool.current || LaneParty.active || (Circuit.active && !Circuit.overdrive && !Circuit.wreck)) return;
    RUN.aftertouch = { left: STOCK, hits: 0, banks: 0, points: 0, surface: '', roll: null };
  }
  function impact(dv, surf) {
    const t = RUN.aftertouch;
    if (!t || G.state !== 'ragdoll' || G.releaseT < .09) return;
    t.surface = surf.name;
    const roll = t.roll;
    // The solver can report several limbs in one contact. Require a distinct
    // hit, travel in the chosen direction and at most one payout per roll.
    if (!roll || roll.points || dv < 2.4 || G.simT - roll.start < .10 || G.simT - roll.start > 1) return;
    const p = RB.pelvis.translation();
    if ((p.x - roll.x) * roll.dx + (p.z - roll.z) * roll.dz < .35) return;
    const bank = surf.name !== roll.from;
    roll.points = bank ? 500 : 250;
    t.points += roll.points;
    t.hits++;
    if (bank) t.banks++;
    RUN.score += roll.points;
    HUD.card(bank ? 'BANK SHOT' : 'FOLLOW-UP', surf.name, '#85ffce', roll.points, 1);
    if (AU.ctx) AU.tone('triangle', 500, bank ? 1320 : 930, .13, .14);
  }

  // Bridge short skips over steps. A real leap or a Shift rebound gives the
  // air controls back. Quiet sleeping colliders can stop reporting forces.
  function nearGround(t) {
    return t.surface && !(RUN.style.cool > G.simT) &&
      (G.simT - RUN.lastContact < .55 || G.stillT > 0);
  }
  function ready(t) {
    return t && t.left && G.state === 'ragdoll' && nearGround(t) &&
      (!t.roll || G.simT - t.roll.start >= RECOVER);
  }
  function queue(side, lean) {
    if (!ready(RUN?.aftertouch) || Replay.active || pending) return;
    // Take the ground projection of the camera at the tap. Halfway through
    // a roll the crash director may cut to the opposite side of the rider.
    const facing = camera.getWorldDirection(V3());
    const norm = Math.hypot(facing.x, facing.z) * Math.hypot(side, lean);
    if (norm < .001) return;
    pending = {
      dx: (facing.x * lean - facing.z * side) / norm,
      dz: (facing.z * lean + facing.x * side) / norm,
      label: Math.abs(side) > Math.abs(lean) ? (side > 0 ? 'right' : 'left') : (lean > 0 ? 'forward' : 'back'),
    };
  }
  // Capture even a sub-frame tap, without inheriting a held air-trick key.
  function press(code) {
    switch (code) {
      case 'ArrowUp': case 'KeyW': queue(0, 1); break;
      case 'ArrowDown': case 'KeyS': queue(0, -1); break;
      case 'ArrowLeft': case 'KeyA': queue(-1, 0); break;
      case 'ArrowRight': case 'KeyD': queue(1, 0); break;
    }
  }
  function step(h) {
    const t = RUN.aftertouch;
    if (!t || G.state !== 'ragdoll') return;
    const tilt = Math.hypot(padSteer, padForward);
    if (tilt < .3) padDown = false;
    if (!padDown && tilt > .6) { padDown = true; queue(padSteer, padForward); }
    if (pending) {
      // Style.step runs first. A simultaneous rebound keeps both roll charges.
      if (ready(t)) {
        const p = RB.pelvis.translation(), v = RB.pelvis.linvel();
        const along = v.x * pending.dx + v.z * pending.dz;
        t.roll = { ...pending, x: p.x, z: p.z, start: G.simT, from: t.surface,
          push: clamp(6.7 - .45 * along, 1.5, 8.5) * (RUN.odKit ? DriveKit.roll(RUN.odKit) : 1),
          lift: clamp(2.25 - v.y, 0, 2.65) + (RUN.odKit?.roller && RUN.odKit.rails ? 1.45 : 0), points: 0 };
        t.left--;
        if (AU.ctx) AU.tone('triangle', 310, 130, .10, .15);
      }
      pending = null;
    }
    const r = t.roll;
    if (!r || G.simT - r.start >= DRIVE || RUN.style.cool > G.simT) return;
    // Front-loaded impulse with an exact integral at every time scale. Move
    // the centre of mass as a unit and curl around it, leaving the joints and
    // all prop collisions to Rapier. No direct pose or position changes.
    const a = 1 - (G.simT - r.start) / DRIVE, b = Math.max(0, a - h / DRIVE);
    const weight = a * a - b * b;
    Aerial.spinWhole(7.8 * r.dz, -7.8 * r.dx, 1 - Math.exp(-2.7 * weight));
    for (const k of ORDER) {
      const body = RB[k], impulse = body.mass() * weight;
      body.applyImpulse({ x: r.dx * r.push * impulse, y: r.lift * impulse, z: r.dz * r.push * impulse }, true);
    }
  }

  function hide() {
    if (cue.hidden) return;
    cue.hidden = true;
    hud.classList.remove('roll-open');
    $('touch-steering').classList.remove('roll-ready');
  }
  function draw() {
    const t = RUN.aftertouch;
    if (!t || G.state !== 'ragdoll' || !nearGround(t)) { hide(); return; }
    const canRoll = ready(t);
    if (!canRoll && (!t.roll || G.simT - t.roll.start > .75)) { hide(); return; }
    if (cue.hidden) { cue.hidden = false; hud.classList.add('roll-open'); }
    $('touch-steering').classList.toggle('roll-ready', !!canRoll);
    pips.forEach((pip, i) => pip.classList.toggle('spent', i >= t.left));
    const r = t.roll;
    const hint = G.padSeen ? 'Flick left stick to roll' : 'Tap an arrow to roll';
    setHudText(action, canRoll ? hint : r.points ? (r.points === 500 ? 'Bank shot +500' : 'Follow-up +250') : 'Rolling ' + r.label);
  }
  function report() {
    const t = RUN.aftertouch;
    if (!t || t.left === STOCK) return '';
    const n = STOCK - t.left;
    const hits = t.hits - t.banks;
    const result = t.points ? [
      hits && hits + ' follow-up' + (hits === 1 ? '' : 's'),
      t.banks && t.banks + ' bank shot' + (t.banks === 1 ? '' : 's'),
      '+' + fmt(t.points) + ' pts',
    ].filter(Boolean).join(' · ') : 'Roll into another hit for bonus points';
    return `<p class="lane-score"><b>Aftertouch · ${n} roll${n === 1 ? '' : 's'}</b> · ${result}</p>`;
  }
  return { reset, cancel, impact, step, press, draw, hide, report };
})();
