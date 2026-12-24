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
  // Separate arrow-tap ground rolls are now merged into the Space Impact Bounce.
  function trackBounce(dx, dz, label) {
    const t = RUN?.aftertouch;
    if (!t || G.state !== 'ragdoll') return;
    const p = RB.pelvis.translation();
    t.roll = { dx, dz, label, x: p.x, z: p.z, start: G.simT, from: t.surface || '', points: 0 };
    if (t.left > 0) t.left--;
  }
  function press() {}
  function step() {}
  function draw() { hide(); }
  function hide() {
    if (cue.hidden) return;
    cue.hidden = true;
    hud.classList.remove('roll-open');
    $('touch-steering').classList.remove('roll-ready');
  }
  function report() {
    const t = RUN.aftertouch;
    if (!t || (!t.hits && !t.banks)) return '';
    const hits = t.hits - t.banks;
    const result = [
      hits && hits + ' follow-up' + (hits === 1 ? '' : 's'),
      t.banks && t.banks + ' bank shot' + (t.banks === 1 ? '' : 's'),
      '+' + fmt(t.points) + ' pts',
    ].filter(Boolean).join(' · ');
    return `<p class="lane-score"><b>Impact bounce</b> · ${result}</p>`;
  }
  return { reset, cancel, impact, step, press, trackBounce, draw, hide, report };
})();
