// ================= AIR TRICKS (Crash Arcade) =================
// While the rider is airborne, the torso's spin is integrated about three axes taken from the launch heading:
//   pitch (lateral axis): front and back flips      roll (heading axis): barrel rolls      yaw (up): flat spins
// Each full turn, within a little slack, scores on the first touchdown. Trick points also feed the combo
// chain, so a flip before the crash multiplies the injuries that follow.
const Tricks = (() => {
  // NEAR_MISS: a jump whose best axis got this far round without landing a turn is called out as a near miss
  const TAU = Math.PI * 2, MIN_AIR = 0.35, LAND_GRACE = 0.12, NEAR_MISS = 0.75;
  const KINDS = {
    flip: { base: 650, color: '#7cf0ff' },
    roll: { base: 500, color: '#b7a2ff' },
    spin: { base: 300, color: '#9cffc8' },
  };
  // How the trick ended, judged by the body part closest to the ground on the first touchdown.
  const STYLES = {
    head: { name: 'SKULL LANDING', mult: 1.5, color: '#ff5a5a' },
    belly: { name: 'BELLY FLOP', mult: 1.3, color: '#ffb84d' },
    back: { name: 'FLAT ON YOUR BACK', mult: 1.2, color: '#ffb84d' },
    pelvis: { name: 'TAILBONE TOUCHDOWN', mult: 1.25, color: '#ffb84d' },
    upperArm: { name: 'FOOSH', mult: 1.25, color: '#ff9f43' },     // "fall on outstretched hand", as ER notes put it
    forearm: { name: 'FOOSH', mult: 1.25, color: '#ff9f43' },
    thigh: { name: 'KNEE DROP', mult: 1.2, color: '#ffd23f' },
    shin: { name: 'KNEE DROP', mult: 1.2, color: '#ffd23f' },
    foot: { name: 'STUCK IT', mult: 1.35, color: '#7dff9a' },
  };
  const _fwd = new THREE.Vector3(), _rq = new THREE.Quaternion();
  function touchdown() {
    let best = null, gap = Infinity;
    for (const k of ORDER) {
      const t = RB[k].translation(), g = t.y - groundAt(t.x, t.z);
      if (g < gap) { gap = g; best = k; }
    }
    return landingType(best);
  }
  function landingType(part) {
    let type = partType(part);
    if (type === 'chest') {
      const r = RB.chest.rotation();
      type = _fwd.set(0, 0, 1).applyQuaternion(_rq.set(r.x, r.y, r.z, r.w)).y < 0 ? 'belly' : 'back';
    }
    return type;
  }
  let acc = null, groundT = 0;

  function reset() { acc = null; groundT = 0; }

  const multi = n => n === 1 ? '' : n === 2 ? 'DOUBLE ' : n === 3 ? 'TRIPLE ' : `${n}× `;

  function describe(a) {
    const parts = [];
    const count = id => a.seq.moves.filter(move=>move===id).length;
    const front=count('front'), back=count('back');
    if(front)parts.push({kind:'flip',n:front,name:multi(front)+'FRONTFLIP'});
    if(back)parts.push({kind:'flip',n:back,name:multi(back)+'BACKFLIP'});
    const rolls=count('roll')+count('reverse'),spins=count('spin')+count('counter');
    if (rolls) parts.push({ kind: 'roll', n: rolls, name: multi(rolls) + 'BARREL ROLL' });
    if (spins) parts.push({ kind: 'spin', n: spins, name: `${spins * 360} SPIN` });
    return parts;
  }

  // The axis that went furthest round, as a fraction of a turn.
  function bestAxis(a) {
    return [['FLIP', a.pitch], ['ROLL', a.roll], ['SPIN', a.yaw]]
      .map(([name, angle]) => ({ name, frac: Math.abs(angle) / TAU })).sort((x, y) => y.frac - x.frac)[0];
  }

  function land(a) {
    if (a.t < MIN_AIR || !RUN) return;
    const parts = describe(a);
    if (!parts.length) {
      // so close: say how far round it got, so the next attempt knows to hold on a little longer
      const best = bestAxis(a);
      if (a.held && best.frac >= NEAR_MISS && best.name !== 'SPIN') {
        const pct = Math.min(99, Math.floor(best.frac * 100)), label = `${best.name} ${pct}%`;
        if (!RUN.nearMiss || pct > RUN.nearMiss.pct) RUN.nearMiss = { kind: best.name.toLowerCase(), pct, label };
        HUD.pop(`SO CLOSE · ${label}`, 'hold the flip a little longer');
      }
      return;
    }
    // multiple turns score more than linearly; mixing different tricks adds a quarter per extra kind
    const raw = parts.reduce((sum, p) => sum + KINDS[p.kind].base * p.n * (1 + 0.25 * (p.n - 1)), 0) * (1 + 0.25 * (parts.length - 1));
    const name = parts.map(p => p.name).join(' + ');
    const style = STYLES[a.landing] ?? null;
    const mult = comboMult();
    const pts = Math.round(raw * mult * (style?.mult ?? 1) * hypeMult() * CalledShot.mult());
    CalledShot.credit(pts);
    RUN.score += pts;
    RUN.chain += Math.min(4, parts.reduce((sum, p) => sum + p.n, 0)); RUN.comboT = 1.8;
    Replay.trick(name, pts, a.t);
    RUN.tricks.push({ name, pts, air: +a.t.toFixed(2), kinds: parts.map(p => p.kind), turns: parts.reduce((s, p) => s + p.n, 0), landing: style?.name ?? '' });
    HUD.card(name, style ? `${style.name} · ×${style.mult}` : `Air trick · ${a.t.toFixed(1)} s`, KINDS[parts[0].kind].color, pts, mult, true);
    HUD.pop(name, style ? `${style.name} · ${a.t.toFixed(1)} s of air` : `${a.t.toFixed(1)} s of air`);
    const c = RB.chest.translation();
    spawnText(V3(c.x, c.y + 0.7, c.z), parts.length > 1 ? 'COMBO!' : parts[0].kind === 'flip' ? 'FLIP!' : parts[0].kind === 'roll' ? 'ROLL!' : 'SPIN!', name.toLowerCase(), KINDS[parts[0].kind].color, true);
    if (AU.ctx) { AU.tone('triangle', 520, 1040, 0.12, 0.22); AU.tone('triangle', 780, 1560, 0.08, 0.26, 0.07); }
    Crowd.hype(Math.min(0.4, 0.07 * parts.reduce((s, p) => s + p.n, 0) + 0.05 * (parts.length - 1) + (style ? 0.04 : 0)));
    SFX.cheer(parts.length > 1 || parts[0].n > 1 ? 0.75 : 0.5, 0.12);
  }

  // Called once per physics substep, after the world step.
  function step(h) {
    if (isSafety() || G.state !== 'ragdoll') { acc = null; return; }
    if (Aerial.read().airborne) {
      if (!acc) acc = { pitch: 0, roll: 0, yaw: 0, t: 0, held: false, seq:Style.track() };
      groundT = 0;
      if (Aerial.read().flail) acc.held = true;
      const w1 = RB.chest.angvel(), w2 = RB.pelvis.angvel();
      const wx = (w1.x + w2.x) / 2, wy = (w1.y + w2.y) / 2, wz = (w1.z + w2.z) / 2;
      const c = Math.cos(G.aimYaw), s = Math.sin(G.aimYaw);
      // lateral axis l = (c, 0, -s): positive spin carries the head toward the launch heading (a front flip)
      acc.pitch += (wx * c - wz * s) * h;
      acc.roll += (wx * s + wz * c) * h;
      acc.yaw += wy * h;
      const t=acc.seq;
      Style.turn(t,'pitch',(wx*c-wz*s)*h);
      Style.turn(t,'roll',(wx*s+wz*c)*h);
      Style.turn(t,'yaw',wy*h);
      acc.t += h;
      if(RUN.style&&acc.t>=MIN_AIR&&(acc.held||RUN.style.launch==='side'||RUN.style.launch==='cannon')){
        acc.scored??=0;
        while(acc.scored<t.moves.length){
          const id=t.moves[acc.scored++];
          if(RUN.odKit?.wind)Aerial.refill(RUN.odKit.wind===2 ? .6 : .35);
          Style.credit(id==='reverse'?'roll':id==='counter'?'spin':id);
        }
      }
      // a whoosh every half turn, pitched by how fast the body is going round
      const half = Math.floor(Math.max(Math.abs(acc.pitch), Math.abs(acc.roll), Math.abs(acc.yaw)) / Math.PI);
      if (half > (acc.half ?? 0)) { acc.half = half; SFX.spin(0.75 + Math.hypot(wx, wy, wz) / 12); }
    } else if (acc && groundT === 0 && (groundT += h)) {
      acc.landing = touchdown();
    } else if (acc && (groundT += h) > LAND_GRACE) {
      land(acc); acc = null;
    }
  }

  // Live readout while airborne: the turns completed so far, or how far round the first one is.
  function pending() {
    if (!acc || acc.t < MIN_AIR * 0.5) return '';
    const done = describe(acc).map(p => p.name).join(' + ');
    if (done) return done;
    const axes = [['FLIP', acc.pitch], ['ROLL', acc.roll], ['SPIN', acc.yaw]].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    const frac = Math.abs(axes[0][1]) / TAU;
    return frac >= 0.35 ? `${axes[0][0]} ${Math.round(frac * 100)}%` : '';
  }

  // How far round the current flight is on the pitch and roll axes, in turns (signed like the input that drives them).
  function progress() {
    return acc ? { pitch: acc.pitch / TAU, roll: acc.roll / TAU } : null;
  }

  return { reset, step, pending, progress, landingType };
})();
