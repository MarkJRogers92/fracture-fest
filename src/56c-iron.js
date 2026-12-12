// ================= IRON PATIENT =================
// A Safety Trials gauntlet: the five circuit stages back to back, looping, on one shared health pool. Damage carries
// over from stage to stage. Missing a landing costs health and you go again; a Silver or Gold run patches you up a little.
// From the second lap a crosswind pushes you around in the air, and it gets stronger every lap.
const Iron = (() => {
  const STAGES = ['plaza', 'loading-dock', 'skatepark', 'garage', 'carwash'];
  const POOL = 40, MISS_COST = 8, SEVERE_COST = 5, MAX_STAGE_COST = 18, STAGE_CREDITS = 4;
  const HEAL = { Gold: 4, Silver: 1 };
  const KEY = 'ff-iron-v1';
  let active = false, cleared = 0, used = 0, pending = false, wind = 0, last = null;

  const lap = () => Math.floor(cleared / STAGES.length) + 1;
  const course = () => STAGES[cleared % STAGES.length];
  const health = () => Math.max(0, Math.round(100 * (1 - used / POOL)));
  function saved() { try { return JSON.parse(localStorage.getItem(KEY)) || { best: 0 }; } catch { return { best: 0 }; } }
  // open once the first stage has a medal
  const unlocked = () => Safety.isUnlocked('loading-dock');

  function rollWind() {
    const l = lap();
    wind = l < 2 ? 0 : (runRandom() < 0.5 ? -1 : 1) * Math.min(4.2, 1.5 + (l - 2) * 0.9 + runRandom() * 0.8);
  }
  function begin() { active = true; cleared = 0; used = 0; pending = false; last = null; rollWind(); }
  function end() { active = false; pending = false; wind = 0; }

  // a run is starting. Restarting a stage you have not finished counts as starting the gauntlet again.
  function onStart() {
    if (!active) return;
    if (pending) begin();
    pending = true;
    last = null;
  }

  // crosswind on the rider in the air (world x is across every circuit course)
  function applyWind(h) {
    if (!active || !wind || G.state !== 'ragdoll' || !Aerial.airborne()) return;
    for (const k of ORDER) { const b = RB[k]; b.applyImpulse({ x: wind * Gear.windResist() * b.mass() * h, y: 0, z: 0 }, true); }
  }

  function finish(result) {
    if (!active || !pending) return null;
    pending = false;
    const before = health();
    // one disaster takes a big bite, never the whole bar
    const cost = Math.min(MAX_STAGE_COST, result.burden + (result.severe ? SEVERE_COST : 0) + (result.checkpointReached ? 0 : MISS_COST));
    const heal = HEAL[result.medal] ?? 0;
    used = Math.max(0, used + cost - heal);
    const stageName = COURSES[course()].name;
    if (result.checkpointReached) cleared++;
    const over = used >= POOL;
    const record = saved();
    const newBest = over && cleared > (record.best || 0);
    let credits = 0;
    if (over) {
      credits = Gear.grant(cleared * STAGE_CREDITS);
      if (newBest) try { localStorage.setItem(KEY, JSON.stringify({ best: cleared })); } catch {}
      active = false;
    } else rollWind();
    last = { stageName, cleared: result.checkpointReached, before, after: health(), cost, heal, over, total: cleared, newBest, best: Math.max(record.best || 0, over ? cleared : 0), credits, nextLap: lap(), wind };
    return last;
  }

  function hud() {
    const el = $('iron-hud');
    const drill = !active && isSafety() && Drill.active?.course === activeCourse.id;
    el.hidden = !(active || drill) || !isSafety();
    if (el.hidden) return;
    if (drill) { el.innerHTML = Drill.hudHTML(); return; }
    const w = wind ? ` · <span class="wind">WIND ${wind > 0 ? '←' : '→'} ${Math.abs(wind).toFixed(1)}</span>` : '';
    el.innerHTML = `IRON PATIENT · STAGE ${cleared + 1} · LAP ${lap()}${w}<span class="hp"><i style="transform:scaleX(${health() / 100})"></i></span>`;
  }

  function cardHTML() {
    if (!unlocked()) return `<section class="safety-trial iron-card"><h3>Iron Patient · Locked</h3><p>Medal at ${COURSES.plaza.name} to open the gauntlet.</p></section>`;
    const best = saved().best || 0;
    return `<section class="safety-trial iron-card"><div class="iron-row"><div><h3>Iron Patient · Gauntlet</h3>
      <p>Reach each target to advance. Miss and retry on the same health bar.${best ? ` · best ${best}` : ''}</p></div>
      <button class="btn iron-start" id="ironbtn" type="button">Start</button></div></section>`;
  }

  function reportHTML(r) {
    if (!r) return '';
    const head = r.over ? `Iron Patient over · ${r.total} stage${r.total === 1 ? '' : 's'}${r.newBest ? ' · New best' : ''}` :
      r.cleared ? `Iron Patient · stage ${r.total} cleared` : 'Iron Patient · target missed, go again';
    const lines = [`Health ${r.before}% → <b>${r.after}%</b>${r.heal ? ` · clean run healed ${Math.round(r.heal / POOL * 100)}%` : ''}`];
    if (r.over) lines.push(`Best ${r.best} stages · +${r.credits} credits for stages cleared`);
    else lines.push(`Next: ${COURSES[course()].name} · lap ${r.nextLap}${r.wind ? ` · crosswind ${Math.abs(r.wind).toFixed(1)}` : ''}`);
    return `<section class="safety-trial iron-card"><h3>${head}</h3>${lines.map(l => `<p>${l}</p>`).join('')}
      <span class="iron-hp"><i style="transform:scaleX(${r.after / 100})"></i></span></section>`;
  }

  const style = document.createElement('style');
  style.textContent = `
    .iron-card { border-left-color: #ff8a5c; background: rgba(255,120,80,.12); }
    .iron-card .iron-start { padding: 7px 14px; font-size: 12px; flex: none; }
    .iron-card .iron-row { display: flex; gap: 10px; align-items: center; justify-content: space-between; }
    .iron-card .iron-row h3 { margin-bottom: 2px; }
    .iron-hp { display: block; height: 7px; margin-top: 6px; background: rgba(0,0,0,.25); border-radius: 4px; overflow: hidden; }
    .iron-hp i { display: block; height: 100%; background: linear-gradient(90deg,#ff5a4a,#ffd45d 45%,#4fcf8f); transform-origin: left; }
  `;
  document.head.append(style);

  return {
    get active() { return active; }, get wind() { return wind; }, get cleared() { return cleared; }, health, lap,
    unlocked, begin, end, onStart, course, applyWind, finish, hud, cardHTML, reportHTML, best: () => saved().best || 0,
  };
})();
