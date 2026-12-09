// ================= SAFETY AIR SKILLS =================
// Reading the fall in Safety Trials: a live call of which body part will land first, a call on the actual touchdown,
// a "perfect brace" for bracing in the last moment before impact, and a mid-air save for turning a head-first fall
// into a safe landing. Each skill pays a few Gear Shop credits on the report.
const SafetyAir = (() => {
  const PERFECT_WINDOW = 0.3, PERFECT_K = 0.4, BRACED_K = 0.51, OPEN_K = 0.9;
  const FORECAST = {
    head: ['Head first!', 'bad'], foot: ['Feet first', 'good'], back: ['Back', 'good'], shin: ['Knees', 'meh'], thigh: ['Knees', 'meh'],
    belly: ['Front', 'meh'], pelvis: ['Tailbone', 'meh'], upperArm: ['Hands', 'meh'], forearm: ['Hands', 'meh'],
  };
  const CALLS = {
    foot: ['STUCK THE LANDING', 'feet first', '#7dff9a'],
    back: ['BACK SLAP', 'spread the impact', '#9fe8ff'],
    shin: ['KNEE DROP', 'knees took it', '#ffd23f'], thigh: ['KNEE DROP', 'knees took it', '#ffd23f'],
    pelvis: ['TAILBONE', 'sat down hard', '#ffd23f'], belly: ['BELLY FLOP', 'face down', '#ffb84d'],
    upperArm: ['FOOSH', 'hands first', '#ff9f43'], forearm: ['FOOSH', 'hands first', '#ff9f43'],
    head: ['HEAD FIRST', 'protect the head', '#ff5a5a'],
  };
  const _fwd = new THREE.Vector3(), _rq = new THREE.Quaternion();
  let airT = 0, wasAir = false, sawHead = false, warned = false, braceStart = -9, braceWas = false, lastPerfect = -9;

  function reset() {
    airT = 0; wasAir = sawHead = warned = braceWas = false; braceStart = lastPerfect = -9;
  }
  const S = () => RUN.safe || (RUN.safe = { landing: null, perfect: 0, saves: 0, turnSec: 0, landings: 0 });

  // the body part that reaches the ground first if everything keeps moving as it is for `ahead` seconds
  function classify(ahead) {
    let best = 'chest', gap = Infinity;
    const g = Mutators.gravity();
    for (const k of ORDER) {
      const t = RB[k].translation(), v = RB[k].linvel();
      const x = t.x + v.x * ahead, z = t.z + v.z * ahead, y = t.y + v.y * ahead + 0.5 * g * ahead * ahead;
      const d = y - groundAt(x, z) - (PARTS[k].col.r || 0.1);
      if (d < gap) { gap = d; best = k; }
    }
    let type = partType(best);
    if (type === 'chest') {
      const r = RB.chest.rotation();
      type = _fwd.set(0, 0, 1).applyQuaternion(_rq.set(r.x, r.y, r.z, r.w)).y < 0 ? 'belly' : 'back';
    }
    return type;
  }

  function forecast(landIn) {
    if (!isSafety() || !RUN || !Aerial.airborne()) return null;
    const type = classify(clamp(Number.isFinite(landIn) ? landIn : 0.45, 0, 0.45));
    const [label, kind] = FORECAST[type] ?? ['Body', 'meh'];
    if (type === 'head' && airT > 0.12 && landIn < 1.4) {
      sawHead = true;
      if (!warned && AU.ctx) { warned = true; AU.tone('square', 880, 620, 0.05, 0.09); AU.tone('square', 880, 620, 0.05, 0.09, 0.12); }
    }
    return { type, label, kind };
  }

  function call(name, sub, color, big = false) {
    const c = RB.chest.translation();
    spawnText(V3(c.x, c.y + 0.7, c.z), name, sub, color, big);
    HUD.pop(name, sub);
  }

  function touchdown() {
    const s = S(), type = classify(0);
    s.landings++;
    if (type !== 'head' && sawHead && s.turnSec > 0.12) {
      s.saves++;
      call('MID-AIR SAVE', 'turned away from a head-first landing', '#7cf0ff', true);
      if (AU.ctx) { AU.tone('triangle', 520, 1040, 0.12, 0.22); AU.tone('triangle', 780, 1560, 0.08, 0.26, 0.07); }
      SFX.cheer?.(0.5, 0.1);
    } else if (!s.landing) {
      const [name, sub, color] = CALLS[type] ?? CALLS.back;
      call(name, sub, color);
    }
    if (!s.landing) s.landing = type;
    sawHead = warned = false;
  }

  // once per physics substep, after the world step
  function step(h) {
    if (!isSafety() || !RUN) return;
    if (G.braced && !braceWas) braceStart = G.simT;
    braceWas = G.braced;
    const air = G.state === 'ragdoll' && Aerial.airborne();
    if (air) { airT += h; if (Aerial.turning()) S().turnSec += h; }
    else {
      if (wasAir && airT > 0.3) touchdown();
      airT = 0;
    }
    wasAir = air;
  }

  // how much of an impact gets through. Bracing helps; bracing in the last moment before a real hit helps more.
  function braceFactor(v, at) {
    if (!G.braced) return OPEN_K;
    if (G.simT - braceStart > PERFECT_WINDOW || v < 4) return BRACED_K;
    if (G.simT - lastPerfect > 0.6) {
      lastPerfect = G.simT;
      S().perfect++;
      spawnText(at, 'PERFECT BRACE', 'timed it', '#90edc6', true);
      HUD.pop('PERFECT BRACE', 'braced at the last moment');
      if (AU.ctx) AU.tone('triangle', 660, 1320, 0.1, 0.18);
    }
    return PERFECT_K;
  }

  // skills shown on the report, with the credits each pays
  function skills(result) {
    const s = RUN.safe;
    if (!s) return [];
    const out = [];
    if (s.landing === 'foot') out.push(['Feet first', 'Landed on your feet', 6]);
    else if (s.landing === 'back') out.push(['Back slap', 'Landed flat on your back', 3]);
    if (s.perfect) out.push([`Perfect brace${s.perfect > 1 ? ` ×${Math.min(3, s.perfect)}` : ''}`, 'Braced in the last moment', 4 * Math.min(3, s.perfect)]);
    if (s.saves) out.push([`Mid-air save${s.saves > 1 ? ` ×${Math.min(2, s.saves)}` : ''}`, 'Turned a head-first fall around', 8 * Math.min(2, s.saves)]);
    if (result.checkpointReached && !RUN.headHits) out.push(['Head protected', 'No hits to the head', 5]);
    return out;
  }

  return { reset, forecast, classify, step, braceFactor, skills };
})();
{
  const style = document.createElement('style');
  style.textContent = `
    .safety-trial.skills ul { margin: 4px 0 0; padding: 0; list-style: none; font-size: 12px; }
    .safety-trial.skills li { display: flex; gap: 6px; align-items: baseline; padding: 2px 0; }
    .safety-trial.skills li span { opacity: .75; flex: 1; }
    .safety-trial.skills li em { font-style: normal; font-weight: 800; color: #2f9e6e; }
  `;
  document.head.append(style);
}
