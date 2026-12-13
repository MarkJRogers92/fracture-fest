// ================= SAFETY AIR SKILLS =================
// Reading the fall in Safety Trials: a live call of which body part will land first, a graded brace, a call on the
// actual touchdown, and a mid-air save for tipping a head-first fall (with ↑ ↓) into a safe landing.
// The brace is graded by how long it was held when the first big hit landed: in the last 0.3 s is perfect, up to
// 0.7 s is good, and longer than that the arms tire and let more through. A ring on screen closes as the ground
// comes up, so the timing can be read rather than guessed. Each landing gets one pop that sums it up: the crash mat,
// the brace and the body part that hit first. On a crash-mat stage three judges then score that first landing out of 10:
// the mat (4 points), how the body was turned (3) and the brace (3), each judge leaning on one part of it.
const SafetyAir = (() => {
  const PERFECT_WINDOW = 0.3, GOOD_WINDOW = 0.7, PERFECT_K = 0.4, GOOD_K = 0.5, TIRED_MAX = 0.74, OPEN_K = 0.9;
  const BRACES = {
    perfect: ['Perfect brace', '#90edc6'], good: ['Good brace', '#c5f2a6'], early: ['Braced too early', '#ffd27a'], none: ['No brace', '#ff9f80'],
  };
  const FORECAST = {
    head: ['Head first!', 'bad'], foot: ['Feet first', 'good'], back: ['Back', 'good'], shin: ['Knees', 'meh'], thigh: ['Knees', 'meh'],
    belly: ['Front', 'meh'], pelvis: ['Tailbone', 'meh'], upperArm: ['Hands', 'meh'], forearm: ['Hands', 'meh'],
  };
  const CALLS = {
    foot: ['STUCK THE LANDING', 'feet first', '#7dff9a'],
    back: ['BACK SLAP', 'flat on your back', '#9fe8ff'],
    shin: ['KNEE DROP', 'knees first', '#ffd23f'], thigh: ['KNEE DROP', 'knees first', '#ffd23f'],
    pelvis: ['TAILBONE', 'sat down hard', '#ffd23f'], belly: ['BELLY FLOP', 'face down', '#ffb84d'],
    upperArm: ['FOOSH', 'hands first', '#ff9f43'], forearm: ['FOOSH', 'hands first', '#ff9f43'],
    head: ['HEAD FIRST', 'protect the head', '#ff5a5a'],
  };
  const _fwd = new THREE.Vector3(), _rq = new THREE.Quaternion();
  let airT = 0, wasAir = false, sawHead = false, warned = false, braceStart = -9, braceWas = false;
  let graded = false, pendingBrace = null, popAt = Infinity, popInfo = null, poseK = 1, poseUntil = -1;
  // how you land scales the hit, for the first moment of a landing: feet or back soak it up, hands and face don't
  // read from how the body is turned, not from whichever hand or foot brushes the ground first
  const POSE_K = { upright: 0.6, back: 0.7, front: 1.25, headDown: 1.6 };
  function pose() {
    const h = RB.head.translation(), p = RB.pelvis.translation();
    const uy = (h.y - p.y) / (Math.hypot(h.x - p.x, h.y - p.y, h.z - p.z) || 1);
    if (uy > 0.55) return 'upright';
    if (uy < -0.35) return 'headDown';
    const r = RB.chest.rotation();
    return _fwd.set(0, 0, 1).applyQuaternion(_rq.set(r.x, r.y, r.z, r.w)).y < 0 ? 'front' : 'back';
  }

  // Landing judges: one base score from the landing, each judge nudging it by what they care about.
  const JUDGE_KEY = 'ff-safety-judges-v1';
  const MAT_PTS = t => !t ? 0 : t.grade === 'bull' ? 4 : t.grade === 'mat' ? 3 : Math.max(0, 2 - t.miss);
  const POSE_PTS = { upright: 3, back: 2.2, front: 0.8, headDown: 0 };
  const BRACE_PTS = { perfect: 3, good: 2, early: 1, none: 0, soft: 3 };
  const JUDGES = [
    { name: 'Dr. Okafor', role: 'Bones', lean: j => (j.pose - 2) * 0.5 },
    { name: 'Nurse Pat', role: 'Brace', lean: j => (j.brace - 2) * 0.5 },
    { name: 'The Intern', role: 'Vibes', lean: j => ((j.seed * 7919) % 1) * 1.5 - 0.75 },
  ];
  const half = v => Math.round(clamp(v, 0, 10) * 2) / 2;
  function judgeBests() { try { return JSON.parse(localStorage.getItem(JUDGE_KEY)) || {}; } catch { return {}; } }
  const judgesBest = id => judgeBests()[id] ?? null;
  function judge(target, bodyPose, brace) {
    const parts = { mat: MAT_PTS(target), pose: POSE_PTS[bodyPose] ?? 1.5, brace: BRACE_PTS[brace] ?? 0, seed: G.simT };
    const base = parts.mat + parts.pose + parts.brace;
    const scores = JUDGES.map(j => base >= 9.9 ? 10 : half(base + j.lean(parts)));
    const total = scores.reduce((a, b) => a + b, 0);
    const bests = judgeBests(), id = activeCourse.id, previous = bests[id] ?? null;
    const newBest = !Circuit.care && !Replay.active && (previous == null || total > previous);
    if (newBest) { try { localStorage.setItem(JUDGE_KEY, JSON.stringify({ ...bests, [id]: total })); } catch {} }
    return { scores, total, perfect: scores.every(v => v === 10), previous, newBest, parts };
  }
  // the judges' cards on the HUD, held up one at a time a moment after the landing call
  const panel = (() => {
    const el = document.createElement('div');
    el.id = 'judges'; el.hidden = true; el.setAttribute('aria-live', 'polite');
    $('hud').append(el);
    return el;
  })();
  let judgesAt = Infinity, judgesShown = 0, judgesDue = Infinity;
  function showJudges() {
    const j = S().judges;
    if (!j) return;
    panel.innerHTML = JUDGES.map((judge, i) => `<div class="jc" data-i="${i}"><small>${judge.name}</small><b>${j.scores[i].toFixed(1).replace('.0', '')}</b></div>`).join('') +
      `<p>${j.perfect ? 'PERFECT 10s' : `${j.total.toFixed(1).replace('.0', '')} / 30`}${j.newBest && j.previous != null ? ' · best yet' : ''}</p>`;
    $('pop').classList.remove('show');   // the landing call has had its moment; the cards take its place
    panel.hidden = false; panel.dataset.shown = '0';
    judgesShown = 0; judgesAt = G.simT;
  }
  function tickJudges() {
    if (G.simT >= judgesDue) { judgesDue = Infinity; showJudges(); }
    if (panel.hidden || !Number.isFinite(judgesAt)) return;
    const n = Math.min(4, Math.floor((G.simT - judgesAt) / 0.28) + 1);
    if (n > judgesShown) {
      judgesShown = n; panel.dataset.shown = String(n);
      const j = S().judges;
      if (AU.ctx && j) {
        if (n <= 3) { const v = j.scores[n - 1]; AU.tone('triangle', 300 + v * 60, 320 + v * 70, 0.07, 0.12); }
        else if (j.perfect) { AU.tone('triangle', 784, 1568, 0.12, 0.3); SFX.cheer?.(0.6, 0.05); }
      }
    }
    if (G.simT - judgesAt > 4.2) { panel.hidden = true; judgesAt = Infinity; }
  }

  function reset() {
    airT = 0; wasAir = sawHead = warned = braceWas = graded = false; braceStart = -9; poseK = 1; poseUntil = -1;
    pendingBrace = popInfo = null; popAt = Infinity;
    ring.el.hidden = true; panel.hidden = true; judgesAt = judgesDue = Infinity;
  }
  const S = () => RUN.safe || (RUN.safe = { landing: null, perfect: 0, saves: 0, tipSec: 0, landings: 0, brace: null, target: null });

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

  // the call shown and scored for a landing: the body's pose first (the same read that scales the hit), and only when
  // upright the part that reaches the ground first (feet, knees or tailbone)
  function bodyCall(ahead) {
    const p = pose();
    return p === 'headDown' ? 'head' : p === 'front' ? 'belly' : p === 'back' ? 'back' : classify(ahead);
  }

  function forecast(landIn) {
    if (!isSafety() || !RUN || !Aerial.airborne()) return null;
    const type = bodyCall(clamp(Number.isFinite(landIn) ? landIn : 0.45, 0, 0.45));
    const [label, kind] = FORECAST[type] ?? ['Body', 'meh'];
    if (type === 'head' && airT > 0.12 && landIn < 1.4) {
      sawHead = true;
      if (!warned && AU.ctx) { warned = true; AU.tone('square', 880, 620, 0.05, 0.09); AU.tone('square', 880, 620, 0.05, 0.09, 0.12); }
    }
    return { type, label, kind };
  }

  function touchdown() {
    const s = S(), type = bodyCall(0), p = RB.pelvis.translation();
    s.landings++;
    const save = type !== 'head' && sawHead && s.tipSec > 0.12;
    if (save) s.saves++;
    const first = !s.landing;
    if (first) s.landing = type;
    // the first touchdown is graded against the crash mat
    const target = first ? SafetyMat.landed(p.x, p.z) : null;
    if (target) {
      s.target = target;
      if (RUN.rescue) RUN.rescue.offset = {x:p.x-SafetyMat.current.x, z:p.z-SafetyMat.current.z};
    }
    if (save || first) { popInfo = { type, save, target, pose: pose() }; popAt = G.simT + 0.12; }
    sawHead = warned = false;
  }

  // one pop per landing: what you landed on in big letters, the brace and the body part underneath
  function landingPop() {
    const { type, save, target, pose: bodyPose } = popInfo;
    popInfo = null; popAt = Infinity;
    if (RUN.dispatch) { pendingBrace = null; return; }
    if (target && !S().judges) { S().judges = judge(target, bodyPose, pendingBrace?.grade ?? 'soft'); judgesDue = G.simT + 1.35; }
    const [call, sub] = CALLS[type] ?? CALLS.back;
    const brace = pendingBrace ? BRACES[pendingBrace.grade][0].toLowerCase() : 'soft landing';
    pendingBrace = null;
    const c = RB.chest.translation(), at = V3(c.x, c.y + 0.7, c.z);
    if (save) {
      HUD.pop('MID-AIR SAVE', `${brace} · ${sub}`);
      spawnText(at, 'MID-AIR SAVE', 'tipped it around', '#7cf0ff', true);
      if (AU.ctx) { AU.tone('triangle', 520, 1040, 0.12, 0.22); AU.tone('triangle', 780, 1560, 0.08, 0.26, 0.07); }
      SFX.cheer?.(0.5, 0.1);
      if (target) Medic.react(target.grade);
      return;
    }
    if (target) {
      Medic.react(target.grade);
      HUD.pop(target.label.toUpperCase(), `${brace} · ${sub}${target.grade === 'miss' ? ` · ${target.miss.toFixed(1)} m off` : ''}`);
      if (target.grade === 'bull') {
        spawnText(at, 'BULLSEYE', sub, '#ffd23f', true);
        const m = SafetyMat.current; if (m) spawnRing(V3(m.x, groundAt(m.x, m.z) + 0.1, m.z), 1.6, 0xffd23f);
        if (AU.ctx) { AU.tone('triangle', 660, 990, 0.1, 0.2); AU.tone('triangle', 990, 1320, 0.08, 0.24, 0.08); }
        SFX.cheer?.(0.45, 0.1);
      }
      return;
    }
    HUD.pop(call, `${brace} · ${sub}`);
  }

  // once per physics substep, after the world step
  function step(h) {
    if (!isSafety() || !RUN) return;
    if (G.braced && !braceWas) braceStart = G.simT;
    braceWas = G.braced;
    const air = G.state === 'ragdoll' && Aerial.airborne();
    if (air) {
      // Do not let a short bounce undo the actual touchdown grade.
      if (!wasAir && !RUN.rescue) graded = false;
      if (RUN.rescue && airT <= 0.3 && airT + h > 0.3) graded = false;
      airT += h; if (Aerial.tipping()) S().tipSec += h;
    } else {
      if (wasAir && airT > 0.3) touchdown();
      airT = 0;
    }
    wasAir = air;
    if (G.simT >= popAt && popInfo) landingPop();
    // a graded hit with no flight to sum up (a seated crash, a short hop) still says how the brace went
    else if (pendingBrace && !popInfo && G.simT - pendingBrace.t > 0.3) {
      const [name] = BRACES[pendingBrace.grade];
      // only for the run's first graded hit; later bounces stay quiet so they don't contradict the landing card
      if (S().landings || G.state !== 'ragdoll' || pendingBrace.grade !== S().brace) { pendingBrace = null; return; }
      // The foam wall can end an EXIT run without any airborne brace ring.
      if (activeCourse.id === 'garage' && Safety.reached('garage', RUN, G.furthestZ)) {
        HUD.pop('EXIT LINE CROSSED', 'checking rider damage');
      } else HUD.pop(name.toUpperCase(), pendingBrace.grade === 'early' ? 'hold it later, when the ring turns green' : pendingBrace.grade === 'none' ? 'brace when the ring turns green' : 'timed it');
      pendingBrace = null;
    }
  }

  // how much of an impact gets through, graded by how long the brace had been held
  function braceFactor(v, at) {
    if (v < 4) return G.braced ? GOOD_K : OPEN_K;
    const held = G.braced ? G.simT - braceStart : Infinity;
    const grade = !G.braced ? 'none' : held <= PERFECT_WINDOW ? 'perfect' : held <= GOOD_WINDOW ? 'good' : 'early';
    if (!graded) {
      graded = true;
      const impactPose = pose(); S().pose ??= impactPose; poseK = POSE_K[impactPose]; poseUntil = G.simT + 1.0;
      const s = S();
      s.brace ??= grade;
      if (grade === 'perfect') {
        s.perfect++;
        if (AU.ctx) AU.tone('triangle', 660, 1320, 0.1, 0.18);
      }
      pendingBrace = { grade, t: G.simT };
    }
    void at;
    const landK = G.simT <= poseUntil ? poseK : 1;
    return landK * (grade === 'none' ? OPEN_K : grade === 'perfect' ? PERFECT_K : grade === 'good' ? GOOD_K : Math.min(TIRED_MAX, GOOD_K + (held - GOOD_WINDOW) * 0.3));
  }

  // The brace ring: closes on the inner circle as the ground comes up, green once a brace now would be perfect.
  const ring = (() => {
    const el = document.createElement('div');
    el.id = 'brace-ring'; el.hidden = true; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<i></i><u></u><b>WAIT</b>';
    $('hud').append(el);
    return { el, outer: el.firstElementChild, label: el.lastElementChild, state: '', scale: -1, text: '', x: -1, y: -1 };
  })();
  const _ringAt = new THREE.Vector3(), airCard = $('air-panel');
  function drawRing(xray) {
    if (isSafety() && RUN) tickJudges();
    const live = isSafety() && RUN && !(RUN.rescue && RUN.safe?.target) && G.state === 'ragdoll' && Aerial.airborne() && !xray;
    const t = live ? Aerial.landIn() : Infinity;
    const show = live && t < 1.15 && (G.braceTime > 0 || G.braced);
    if (ring.el.hidden === show) ring.el.hidden = !show;
    if (!show) { ring.state = ''; return; }
    const scale = 1 + clamp((t - PERFECT_WINDOW) / 0.85, 0, 1) * 1.7;
    const held = G.braced ? G.simT - braceStart : 0;
    // with the brace already on, say what it will grade at the predicted touchdown
    const atImpact = held + t;
    // Suppress cue flicker as a predicted landing crosses a stair riser.
    const now = t <= PERFECT_WINDOW || (ring.state === 'now' && t < PERFECT_WINDOW + .065);
    const state = G.braced ? (atImpact <= PERFECT_WINDOW ? 'perfect' : atImpact <= GOOD_WINDOW ? 'good' : 'early') : now ? 'now' : 'wait';
    const text = { wait: 'WAIT', now: 'NOW!', perfect: 'PERFECT', good: 'BRACED', early: 'TOO EARLY' }[state];
    if (Math.abs(scale - ring.scale) > 0.01) { ring.scale = scale; ring.outer.style.transform = `scale(${scale.toFixed(3)})`; }
    // centred on the landing marker, so the ring closes on the spot you are steering for
    const spot = Aerial.landing();
    let x = innerWidth / 2, y = innerHeight * 0.56;
    if (spot) {
      _ringAt.set(spot[0], spot[1], spot[2]).project(camera);
      if (Math.abs(_ringAt.x) < 0.92 && Math.abs(_ringAt.y) < 0.85 && _ringAt.z < 1) { x = (_ringAt.x + 1) / 2 * innerWidth; y = (1 - _ringAt.y) / 2 * innerHeight; }
    }
    // keep the ring and its label clear of the air card under it
    const card = airCard.hidden ? null : airCard.getBoundingClientRect();
    if(G.flightHint){
      const hint=$('hint');
      if(hint.getClientRects().length)y=Math.min(y,hint.getBoundingClientRect().top-65);
    }
    if (card && x > card.left - 40 && x < card.right + 40) y = Math.min(y, card.top - 66);
    if (Math.abs(x - ring.x) > 0.5 || Math.abs(y - ring.y) > 0.5) { ring.x = x; ring.y = y; ring.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; }
    if (state !== ring.state) { ring.state = state; ring.el.dataset.state = state; }
    if (text !== ring.text) { ring.text = text; ring.label.textContent = text; }
  }

  // skills shown on the report, with the credits each pays
  function skills(result) {
    const s = RUN.safe;
    if (!s) return [];
    const out = [];
    const mat = SafetyMat.skill(s.target);
    if (mat) out.push(mat);
    if (s.landing === 'foot') out.push(['Feet first', 6]);
    else if (s.landing === 'back') out.push(['Back slap', 3]);
    if (s.perfect) out.push([`Perfect brace${s.perfect > 1 ? ` ×${Math.min(3, s.perfect)}` : ''}`, 4 * Math.min(3, s.perfect)]);
    if (s.saves) out.push([`Mid-air save${s.saves > 1 ? ` ×${Math.min(2, s.saves)}` : ''}`, 8 * Math.min(2, s.saves)]);
    if (result.checkpointReached && !RUN.headHits) out.push(['Head protected', 5]);
    if (s.judges?.perfect) out.push(['Perfect 10s', 15]);
    return out;
  }

  // the landing card on the report: the mat, the brace and the body part, each with a tone
  function grades() {
    const s = RUN.safe || {};
    const out = [];
    if (SafetyMat.has(activeCourse.id)) {
      const t = s.target;
      out.push(['Mat', t ? (t.grade === 'miss' ? `Missed · ${t.miss.toFixed(1)} m` : t.label) : 'No landing', t?.grade === 'bull' ? 'great' : t?.grade === 'mat' ? 'good' : 'poor']);
    }
    out.push(['Brace', s.brace ? { perfect: 'Perfect', good: 'Good', early: 'Too early', none: 'None' }[s.brace] : 'Not needed', s.brace === 'perfect' ? 'great' : s.brace === 'good' || !s.brace ? 'good' : s.brace === 'early' ? 'meh' : 'poor']);
    const landed = s.landing ? FORECAST[s.landing]?.[0].replace('!', '') ?? 'Body' : 'No fall';
    out.push(['Landed', landed, s.landing === 'foot' || s.landing === 'back' ? 'great' : s.landing === 'head' ? 'poor' : s.landing ? 'meh' : 'good']);
    if (s.judges) {
      const t = s.judges.total;
      out.push(['Judges', `${t.toFixed(1).replace('.0', '')} / 30${s.judges.newBest && s.judges.previous != null ? ' · best' : ''}`, t >= 27 ? 'great' : t >= 20 ? 'good' : t >= 12 ? 'meh' : 'poor']);
    }
    return out;
  }

  // the ring's call while it shows ('wait', 'now', 'perfect', 'good', 'early'), or '' when it is hidden
  const ringState = () => ring.el.hidden ? '' : ring.state;

  return { ringState, judge, judgesBest, JUDGES, reset, forecast, classify, step, braceFactor, skills, grades, drawRing, PERFECT_WINDOW, GOOD_WINDOW };
})();
{
  const style = document.createElement('style');
  style.textContent = `
    .landing-grades { display: grid; grid-template-columns: repeat(auto-fit, minmax(90px, 1fr)); gap: 6px; margin: 4px 0 0; padding: 0; list-style: none; }
    .landing-grades li { padding: 6px 8px; border-radius: 6px; background: rgba(40,60,70,.08); border-left: 4px solid #8a9aa6; }
    .landing-grades li span { display: block; font-size: 10px; letter-spacing: .1em; text-transform: uppercase; opacity: .7; }
    .landing-grades li b { display: block; font-size: 14px; line-height: 1.2; margin-top: 1px; }
    .landing-grades li[data-tone=great] { border-color: #e2b100; background: rgba(255,210,63,.18); }
    .landing-grades li[data-tone=good] { border-color: #2f9e6e; background: rgba(47,158,110,.12); }
    .landing-grades li[data-tone=meh] { border-color: #c98a1c; }
    .landing-grades li[data-tone=poor] { border-color: #d0573f; background: rgba(208,87,63,.1); }
    .landing-skills { display: flex; flex-wrap: wrap; gap: 4px 12px; margin: 7px 0 0 !important; font-size: 12px; }
    .landing-skills em { font-style: normal; font-weight: 800; color: #2f9e6e; }
    #brace-ring { position: absolute; left: 0; top: 0; width: 0; height: 0; pointer-events: none; z-index: 6; }
    #brace-ring i, #brace-ring u { position: absolute; left: -30px; top: -30px; width: 60px; height: 60px; box-sizing: border-box; border-radius: 50%; }
    #brace-ring i { border: 4px solid #ffffffe0; box-shadow: 0 0 0 2px #0b142288, inset 0 0 0 2px #0b142266; transition: border-color .08s; }
    #brace-ring u { border: 2px dashed #ffffffa8; }
    #brace-ring b { position: absolute; left: 0; top: 40px; transform: translateX(-50%); padding: 3px 9px; border-radius: 999px; background: #142135e8; color: #fff; white-space: nowrap;
      font: 900 12px/1.1 Inter, system-ui, sans-serif; letter-spacing: .07em; box-shadow: 0 1px 4px #0006; transition: background .08s, color .08s; }
    #brace-ring[data-state=now] i, #brace-ring[data-state=perfect] i { border-color: #7dffb4; }
    #brace-ring[data-state=now] u, #brace-ring[data-state=perfect] u { border-style: solid; border-color: #7dffb4; }
    #brace-ring[data-state=now] b { background: #2f9e6e; font-size: 14px; }
    #brace-ring[data-state=perfect] b { background: #e2b100; color: #1b1200; }
    #brace-ring[data-state=good] i { border-color: #c5f2a6; }
    #brace-ring[data-state=good] b { background: #2f7f5e; }
    #brace-ring[data-state=early] i { border-color: #ffc46b; }
    #brace-ring[data-state=early] b { background: #a8651a; }
    #judges { position: absolute; left: 50%; top: 21%; transform: translateX(-50%); display: grid; grid-template-columns: repeat(3, 78px); gap: 8px;
      justify-items: center; pointer-events: none; z-index: 7; font-family: Inter, system-ui, sans-serif; }
    #judges .jc { width: 78px; padding: 6px 0 7px; border-radius: 8px; background: #f7f3e8; color: #142135; text-align: center; box-shadow: 0 3px 10px #0007;
      opacity: 0; transform: translateY(14px) rotateX(70deg); transition: opacity .18s, transform .28s cubic-bezier(.2,1.6,.4,1); }
    #judges .jc small { display: block; font-size: 9.5px; font-weight: 700; letter-spacing: .04em; opacity: .65; white-space: nowrap; }
    #judges .jc b { display: block; font: 900 30px/1 Inter, system-ui, sans-serif; margin-top: 2px; }
    #judges p { grid-column: 1 / -1; margin: 2px 0 0; padding: 3px 12px; border-radius: 999px; background: #142135e8; color: #ffd23f;
      font-weight: 900; font-size: 13px; letter-spacing: .06em; opacity: 0; transition: opacity .2s; }
    #judges[data-shown="1"] .jc[data-i="0"], #judges[data-shown="2"] .jc[data-i="0"], #judges[data-shown="2"] .jc[data-i="1"],
    #judges[data-shown="3"] .jc, #judges[data-shown="4"] .jc { opacity: 1; transform: none; }
    #judges[data-shown="4"] p { opacity: 1; }
    @media (max-width: 520px) { #judges { top: 16%; grid-template-columns: repeat(3, 66px); } #judges .jc { width: 66px; } #judges .jc b { font-size: 25px; } }
    @media (prefers-reduced-motion: reduce) { #brace-ring i, #brace-ring b, #judges .jc, #judges p { transition: none; } }
  `;
  document.head.append(style);
}
