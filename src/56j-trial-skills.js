// Optional Safety challenges. Start trial keeps the original routes and medal rules.
// Only a medal banks badges. Each badge and each three-in-one sweep pays once per course.
const TrialSkills = (() => {
  const key = 'ff-trial-skills-v1', local = {}, badgePay = 5, sweepPay = 10;
  const courses = {
    plaza:          { name: 'Stair saver',  goals: ['band', 'tip', 'mat'] },
    'loading-dock': { name: 'Dead center',  goals: ['mat', 'brace', 'bull'] },
    skatepark:      { name: 'Bowl patrol',  goals: ['band', 'center', 'clean'] },
    garage:         { name: 'Late brake',   goals: ['brake', 'hold', 'lane'], gate: [-11, -6] },
    carwash:        { name: 'Spin cycle',   goals: ['band', 'perfect', 'mat'] },
    mall:           { name: 'Splash judge', goals: ['mat', 'brace', 'style'] },
    ramp:           { name: 'Split shift',  goals: ['lift', 'brake', 'hold'], lift: [7, 11], gate: [14, 18] },
  };
  // Short labels stay readable on the in-run card. Longer cues double as retry coaching.
  const goals = {
    band:    ['Gold push', 'Release your push inside the gold band.'],
    tip:     ['Hold ↓ in air', 'Hold ↓ in the air to tip back before landing.'],
    mat:     ['Hit the mat', 'Aim at the ✚ and steer over the mat in the air.'],
    brace:   ['Good or perfect brace', 'Hold brace as the ring turns green for a good or perfect brace.'],
    perfect: ['Perfect brace', 'Start your brace when the ring turns green.'],
    bull:    ['Bullseye', 'Steer toward the small gold center of the mat.'],
    center:  ['Center entry', 'Aim straight down the middle and coast into the bowl.'],
    clean:   ['≤ 5 damage', 'Cross the line with 5 damage or less. Brace on green.'],
    brake:   ['Brake on cue', 'Wait for the brake cue before holding the brake.'],
    lift:    ['Release on cue', 'Brake down the first ramp. Let go on the release cue.'],
    hold:    ['Hold to line', 'Stay seated and keep holding the brake across the line.'],
    lane:    ['Center of EXIT', 'Aim all the way right and release the steering to cross near the center of EXIT.'],
    style:   ['Judges 20+', 'Score 20 out of 30. Land on the mat, tip feet down and brace on green.'],
  };
  let selected = null;
  const open = document.createElement('button');
  open.id = 'ts-open';
  open.type = 'button';
  open.hidden = true;
  $('startbtn').after(open);
  const card = document.createElement('div');
  card.id = 'ts-card';
  card.hidden = true;
  $('safety-dashboard').append(card);

  // Sanitize imported saves and keep new badges in memory if storage is blocked.
  function records() {
    let saved;
    try { saved = JSON.parse(readCourseStorage(key)); } catch {}
    const out = {};
    for (const id of Object.keys(courses)) {
      const v = saved?.[id];
      out[id] = (Number.isInteger(v) && v >= 0 && v <= 7 ? v : v === 15 ? 15 : 0) | (local[id] || 0);
    }
    return out;
  }
  const count = mask => (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1);
  const available = id => !!courses[id] && isSafety() && Safety.isUnlocked(id) && !Career.viewing && !Career.active &&
    !Circuit.active && !Iron.active && !Daily.active && !drillOn() && !Tutorial.active;
  function pick() {
    const id = activeCourse.id;
    open.hidden = !available(id);
    if (open.hidden) return;
    const mask = records()[id];
    open.innerHTML = 'Skill run<small>' + (mask === 15 ? '✓ Swept' : count(mask) + ' / 3') + '</small>';
    open.title = courses[id].name + ' · ' + courses[id].goals.map(k => goals[k][0]).join(' · ');
    open.setAttribute('aria-label', 'Start skill run at ' + activeCourse.name + '. ' + open.title);
  }
  open.onclick = () => {
    if (!available(activeCourse.id) || G.state !== 'title') return;
    selected = activeCourse.id;
    enableGameAudio();
    showLayer('title', false);
    startRun();
  };
  function leave() {
    selected = null;
    card.hidden = true;
  }
  function preview(id) {
    if (!available(id)) return '';
    const c = courses[id], saved = records(), mask = saved[id];
    const ride = id === 'garage' ? 'Coast first. Brake on cue and hold through EXIT.' :
      id === 'ramp' ? 'Brake down the first ramp. Release on cue, then brake again on cue.' : '';
    const total = Object.values(saved).reduce((sum, v) => sum + count(v), 0);
    return `<div class="ts-strip"><strong>Optional skill run · ${c.name} ${mask === 15 ? '✓ Swept' : ''}</strong>
      ${ride ? `<p>${ride}</p>` : ''}
      ${checklist(c, mask)}<p>Earn a medal to bank badges · ${total}/21 collected. +${badgePay} credits per new badge, +${sweepPay} for your first three in one run here.</p></div>`;
  }
  function checklist(c, mask) {
    return `<ul class="ts-list">${c.goals.map((k, i) => `<li>${mask & (1 << i) ? '✓' : '◇'} ${goals[k][0]}</li>`).join('')}</ul>`;
  }
  function start() {
    const id = activeCourse.id;
    if (selected !== id || !available(id)) { leave(); return; }
    const c = courses[id];
    RUN.skillTrial = {
      id, z: activeCourse.start.z, wasHeld: false, tip: 0, phase: c.lift ? 'down' : 'coast',
      lift: null, brake: null, hold: null, lane: null, center: null, band: null, cue: '', mask: -1,
    };
    card.innerHTML = `<div><strong>Skill run</strong><span id="ts-count"></span></div>
      <div id="ts-tasks">${c.goals.map(k => `<div>${goals[k][0]}</div>`).join('')}</div>
      ${c.gate ? '<div id="ts-meter"><i></i><b></b></div><div id="ts-call"></div>' : ''}`;
    card.classList.add('ts-aim');
    card.hidden = false;
  }

  // Gate edges are sampled with the physics clock, from the player's actual brake input.
  // The wheels can leave the ground briefly, so G.braking alone cannot grade a hold.
  function step(h) {
    const s = RUN.skillTrial, course = courses[s.id];
    if (G.state === 'ragdoll' && s.id === 'plaza' && !RUN.safe?.landing && Aerial.airborne() && foreAftInput() < -0.25) s.tip += h;
    if (G.state !== 'rolling' || !G.riderAttached) return;
    if (s.band === null) {
      const [lo, hi] = SafetyMat.power() ?? Safety.stage(s.id).power ?? [0.55, 0.65];
      const pct = Math.round(G.charge * 100);
      s.band = pct >= Math.round(lo * 100) && pct <= Math.round(hi * 100);
    }
    if (!course.gate && s.id !== 'skatepark') return;
    const { x, z } = cartBody.translation();
    s.z = z;
    if (s.id === 'skatepark') {
      if (s.center === null && z >= -6) s.center = Math.abs(x) <= 0.85;
      return;
    }
    const held = !!brakeInput(), stage = Safety.stage(s.id);
    if (s.phase === 'down') {
      // Mercy: establish a hold on the first slope, release in the first window.
      if (held && z < course.lift[0]) s.firstHold = (s.firstHold || 0) + h;
      if (s.wasHeld && !held && s.firstHold >= 0.5) {
        s.lift = z >= course.lift[0] && z <= course.lift[1];
        s.phase = 'coast';
      } else if (z > course.lift[1]) {
        s.lift = false;
        s.phase = 'coast';
      }
    }
    if (s.phase === 'coast') {
      if (held && !s.wasHeld) {
        s.brake = z >= course.gate[0] && z <= course.gate[1];
        s.phase = 'hold';
      } else if (z > course.gate[1]) {
        s.brake = false;
        s.phase = 'hold';
      }
    }
    if (s.phase === 'hold') {
      if (!held) s.hold = false;
      if (z >= stage.checkpoint) {
        s.hold = s.hold !== false && held && Math.abs(x - (stage.x ?? 0)) <= stage.width / 2;
        s.lane = Math.abs(x - (stage.x ?? 0)) <= 1.4;
        s.phase = 'done';
      }
    }
    s.wasHeld = held;
  }
  function progress(s, run, result) {
    const safe = run.safe || {}, perfect = safe.brace === 'perfect';
    const pass = {
      band: s.band, center: s.center, clean: result?.passed && result.burden <= 5, tip: s.tip >= 0.12,
      mat: Safety.onMat(run), bull: safe.target?.grade === 'bull', brace: perfect || safe.brace === 'good', perfect,
      style: safe.judges?.total >= 20, lift: s.lift, brake: s.brake, hold: s.hold, lane: s.lane,
    };
    return courses[s.id].goals.reduce((mask, k, i) => mask | (pass[k] ? 1 << i : 0), 0);
  }

  function help() {
    if (card.hidden || !RUN?.skillTrial) return '';
    switch (RUN.skillTrial.id) {
      case 'garage': return `Stay seated. Coast until the brake cue, then hold ${brakeKey()} to the line.`;
      case 'ramp': return `Hold ${brakeKey()}. Release on the first cue, then hold again on the next cue.`;
      default: return '';
    }
  }
  function guide() {
    const s = RUN.skillTrial;
    if (!s || !courses[s.id].gate) return false;
    const c = courses[s.id], down = s.phase === 'down', waiting = down || s.phase === 'coast';
    const now = waiting && s.z >= (down ? c.lift : c.gate)[0];
    const held = !!brakeInput(), key = brakeKey(), crossed = Safety.reached(s.id, RUN, G.furthestZ);
    const cue = `${s.phase}/${held}/${now}/${key}/${crossed}`;
    if (s.cue === cue) return true;
    s.cue = cue;
    let action, detail;
    if (waiting) {
      action = down ? (now ? `Let go of ${key} now` : `Hold ${key} down the first ramp`) :
        now ? `Hold ${key} now` : held ? `Release ${key}` : 'Coast · Brake off';
      detail = now ? (down ? 'Coast until the next cue' : 'Keep holding across the green line') :
        (down ? 'Wait for the release cue' : `Stay seated · Wait for the ${key} cue`);
    } else {
      action = held ? `Keep holding ${key}` : `Hold ${key} to slow down`;
      detail = crossed ? '✓ Line crossed' : `${s.brake ? '✓ Timed' : 'Missed cue'} · Roll through the green line`;
    }
    HUD.hint(safetyGuide(crossed ? 2 : 1,
      `<div class="${now ? 'sg-now go' : ''}">${action}</div><small class="sg-detail">${detail}</small>`));
    return true;
  }
  function draw() {
    const s = RUN.skillTrial;
    if (!s) return;
    const c = courses[s.id];
    if (G.state !== 'aim' && card.classList.contains('ts-aim')) card.classList.remove('ts-aim');
    const mask = progress(s, RUN, s.id === 'skatepark' ? Safety.assess(s.id, RUN, G.furthestZ) : null);
    if (mask !== s.mask) {
      s.mask = mask;
      setHudText($('ts-count'), `${count(mask)} / 3`);
      const rows = $('ts-tasks').children;
      for (let i = 0; i < rows.length; i++) rows[i].classList.toggle('ts-met', !!(mask & (1 << i)));
    }
    if (!c.gate) return;
    const down = s.phase === 'down', waiting = down || s.phase === 'coast';
    const [lo, hi] = down ? c.lift : c.gate;
    const now = waiting && s.z >= lo, wait = Math.max(0, Math.ceil(lo - s.z));
    const label = down ? 'Release' : 'Brake';
    const plan = down ? 'Brake → Coast → Brake' : 'Coast → Brake on cue';
    setHudText($('ts-call'), G.state === 'aim' ? plan : waiting ? now ? label + ' now' : label + ' in ' + wait + ' m' :
      s.phase === 'done' ? 'At the line' : 'Hold to line');
    const meter = $('ts-meter');
    if (meter.hidden === waiting) meter.hidden = !waiting;
    if (!waiting) return;
    const start = down || !c.lift ? activeCourse.start.z : c.lift[0];
    const pos = Math.round(clamp((s.z - start) / (hi - start), 0, 1) * 100);
    if (s.pos !== pos || s.meterPhase !== s.phase) {
      if (s.meterPhase !== s.phase) meter.firstElementChild.style.left = (lo - start) / (hi - start) * 100 + '%';
      meter.lastElementChild.style.left = pos + '%';
      s.pos = pos;
      s.meterPhase = s.phase;
    }
  }
  function finish(run, result) {
    const s = run.skillTrial;
    if (!s) return { credits: 0, html: '' };
    if (s.summary) return s.summary;
    const c = courses[s.id], mask = progress(s, run, result);
    const saved = records(), prev = saved[s.id];
    const banked = result.passed ? mask | (mask === 7 ? 8 : 0) : 0;
    const fresh = banked & ~prev;
    const credits = Gear.grant(count(fresh) * badgePay + ((fresh & 8) ? sweepPay : 0));
    if (fresh) {
      local[s.id] = saved[s.id] = prev | banked;
      try { localStorage.setItem(key, JSON.stringify(saved)); } catch {}
    }
    const missed = c.goals.find((k, i) => !(mask & (1 << i)));
    const coach = !result.passed ? help() || (!result.checkpointReached ? Safety.retry(s.id) : 'Time your brace as the ring turns green to reduce damage.') :
      missed ? goals[missed][1] : 'All three badges in one run!';
    const note = !result.passed ? 'Medal needed to bank badges' : fresh & 8 ? 'First sweep!' :
      mask === 7 ? 'Sweep!' : `${count(saved[s.id])}/3 banked · Get all three together for a sweep`;
    const html = `<div class="ts-strip" id="ts-result"><strong>Skill run · ${c.name} · ${count(mask)}/3</strong>
      ${checklist(c, mask)}<p>${note}${credits ? ' · +' + credits + ' credits' : ''}</p></div>`;
    return s.summary = { credits, coach, html };
  }

  const style = document.createElement('style');
  style.textContent = `
    #title .menu-actions:has(#ts-open:not([hidden])) {display:grid;grid-template-columns:1.18fr 1fr 1fr 1fr 1.08fr;gap:5px}
    #title .menu-actions:has(#ts-open:not([hidden])) button {min-width:0;padding-inline:3px;line-height:1.16;white-space:normal;overflow-wrap:anywhere}
    @media(min-width:621px){#title .menu-actions:has(#ts-open:not([hidden])) #startbtn {font-size:14px}}
    #ts-open {font:800 13px/1.1 Inter,system-ui,sans-serif;min-height:44px;border:1px solid #85efd2;background:#123637;color:#c1ffed;border-radius:8px;cursor:pointer}
    #ts-open small {display:block;font-size:10px;color:#ffdf80}
    #ts-open:hover {background:#1a4948}
    #ts-open:focus-visible {outline:3px solid #ffdf80;outline-offset:2px}
    .ts-strip {margin:8px 0;padding:6px 8px;border:1px solid #64d9be66;border-radius:7px;background:#337b741e;font-size:12px}
    .ts-list {list-style:none;display:flex;flex-wrap:wrap;gap:3px 13px;margin:4px 0 0;padding:0;font-weight:700}
    .ts-strip strong {color:#ffdf80}
    .paper .ts-strip strong {color:#235953}
    #ts-card {margin-top:5px;padding-top:4px;border-top:1px solid #78ddbb66;font:700 11px/1.3 Inter,system-ui,sans-serif;color:#e0f2fa}
    #ts-card>div:first-child {display:flex;justify-content:space-between;text-transform:uppercase;letter-spacing:.04em;color:#ffdf80}
    #ts-tasks>div::before {content:'◇';display:inline-block;width:1.4em}
    #ts-tasks .ts-met {color:#95ffd5}
    #ts-tasks .ts-met::before {content:'✓'}
    #ts-meter {position:relative;margin:7px 2px;height:6px;background:#4b6c7b;border-radius:2px}
    #ts-meter i {position:absolute;inset:0 0 0 auto;background:#ffdb5a;border-radius:2px}
    #ts-meter b {position:absolute;top:-3px;margin-left:-2px;height:12px;width:4px;border-radius:2px;background:#fff;box-shadow:0 0 0 1px #142637}
    #ts-call {margin-top:2px;color:#ffe699}
    @media(max-width:620px){
      #title .menu-actions:has(#ts-open:not([hidden])) {grid-template-columns:1fr .95fr 1.1fr .95fr 1.1fr;gap:3px}
      #title .menu-actions:has(#ts-open:not([hidden])) button {padding-inline:1px;font-size:11px}
    }
    @media(max-height:500px){
      #ts-card {font-size:10px}
      #ts-card:not(.ts-aim) #ts-tasks {display:none}
    }
  `;
  document.head.append(style);
  return { start, leave, pick, preview, help, step, draw, guide, finish, records };
})();
