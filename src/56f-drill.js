// ================= DAILY DRILL (Safety Trials) =================
// One crash-mat stage per calendar day, with a fixed mat lane and sometimes a crosswind, all picked from the date,
// so everyone gets the same drill. The drill score is the rider's condition plus a bonus for the mat and the brace;
// beat the day's target to keep a streak going. If today's stage is still locked for you, the drill runs at
// Civic Center Steps with the same lane and wind.
const Drill = (() => {
  const KEY = 'ff-drill-v1', STAGES = ['plaza', 'loading-dock', 'carwash'];
  const NAMES = ['Morning Drill', 'Fire Drill', 'Rush Hour', 'Inspection Day', 'Open Day', 'Night Drill', 'Refresher Course'];
  const MAT = { bull: 25, mat: 10 }, BRACE = { perfect: 15, good: 6 };

  function plan(date = Daily.dateKey()) {
    const r = seededRandom('fracture-fest:drill:' + date);
    const stage = STAGES[Math.floor(r() * STAGES.length)], lane = Math.floor(r() * 3) - 1;
    const wind = r() < 0.45 ? 0 : Math.round((r() < 0.5 ? -1 : 1) * (1.4 + r() * 1.4) * 10) / 10;
    const target = 120 + 5 * Math.floor(r() * 3) - (wind ? 10 : 0);
    return { date, stage, lane, wind, target, name: NAMES[Math.floor(r() * NAMES.length)] };
  }
  const courseFor = p => Safety.isUnlocked(p.stage) ? p.stage : 'plaza';

  const store = { days: {}, streak: 0, lastMet: '', patient: false };
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && typeof s === 'object') {
      store.streak = Number.isSafeInteger(s.streak) && s.streak > 0 ? s.streak : 0;
      store.lastMet = typeof s.lastMet === 'string' ? s.lastMet : '';
      store.patient = s.patient === true || !!store.lastMet;
      for (const [date, day] of Object.entries(s.days || {})) if (/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(day?.best)) store.days[date] = { best: day.best, met: !!day.met };
    }
  } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {} };
  const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return Daily.dateKey(d); };
  const streak = () => store.lastMet === Daily.dateKey() || store.lastMet === yesterday() ? store.streak : 0;
  const best = (date = Daily.dateKey()) => store.days[date]?.best ?? 0;

  // this week, Monday to Sunday: which drills you met, tried or have still to come
  function week(d = new Date()) {
    const m = new Date(d.getFullYear(), d.getMonth(), d.getDate()); m.setDate(m.getDate() - (m.getDay() + 6) % 7);
    const today = Daily.dateKey();
    return [...Array(7)].map((_, i) => {
      const x = new Date(m); x.setDate(m.getDate() + i);
      const date = Daily.dateKey(x), day = store.days[date];
      return { date, best: day?.best ?? 0, met: day?.met === true, today: date === today, future: date > today };
    });
  }
  function weekHTML() {
    const days = week(), letters = 'MTWTFSS';
    const cells = days.map((x, i) => {
      const p = plan(x.date), tip = `${Safety.stage(courseFor(p)).name} · target ${p.target}${x.best ? ` · best ${x.best}` : ''}`;
      return `<i class="${x.met ? 'met' : x.best ? 'tried' : x.future ? 'future' : ''}${x.today ? ' today' : ''}" title="${tip}">${letters[i]}${x.best ? `<b>${x.best}</b>` : ''}</i>`;
    }).join('');
    return `<div class="daily-week drill-week" aria-label="This week's drills"><div>${cells}</div></div>`;
  }
  const metThisWeek = () => week().filter(x => x.met).length;

  let active = null;
  // world +x is screen-left from the start deck
  const windText = w => w ? `crosswind ${w > 0 ? '←' : '→'} ${Math.abs(w).toFixed(1)}` : 'no wind';

  function previewHTML() {
    const p = plan(), course = courseFor(p), b = best(), met = store.days[p.date]?.met, s = streak();
    return `<section class="daily-shift drill${met ? ' met' : ''}" aria-label="Daily drill">
      <div><span class="daily-kicker">Daily drill · ${p.name}</span>
      <strong>${Safety.stage(course).name} · mat ${SafetyMat.laneName(course, p.lane)}</strong>
      <small>Earn a medal to score · Condition + mat + brace</small>
      ${weekHTML()}
      <small>${p.wind ? `Wind ${p.wind > 0 ? '←' : '→'} ${Math.abs(p.wind).toFixed(1)} · ` : ''}Target ${p.target}${met ? '' : ` for +${reward(store.lastMet === yesterday() ? store.streak + 1 : 1)} credits`}${b ? ` · Best ${b}` : ''}${s ? ` · Streak ${s}` : ''}</small></div>
      <button class="quiet" type="button" id="drillbtn">${met ? 'Play again' : 'Start drill'}</button>
    </section>`;
  }

  function hudHTML() {
    if (!active) return '';
    const w = active.wind ? ` · <span class="wind">WIND ${active.wind > 0 ? '←' : '→'} ${Math.abs(active.wind).toFixed(1)}</span>` : '';
    return `DAILY DRILL · TARGET ${active.target}${w}`;
  }
  function begin() { const p = plan(); active = { ...p, course: courseFor(p) }; return active; }
  function end() { active = null; }

  // the day's crosswind, on the rider in the air (world x is across every drill stage)
  function applyWind(h) {
    if (!active || !active.wind || !isSafety() || activeCourse.id !== active.course || G.state !== 'ragdoll' || !Aerial.airborne()) return;
    for (const k of ORDER) { const b = RB[k]; b.applyImpulse({ x: active.wind * Gear.windResist() * b.mass() * h, y: 0, z: 0 }, true); }
  }

  // the drill score: condition, plus the mat and the brace. A trial that isn't passed scores nothing.
  function score(result, condition) {
    const s = RUN.safe || {}, parts = [['condition', condition]];
    if (MAT[s.target?.grade]) parts.push([s.target.grade === 'bull' ? 'bullseye' : 'on the mat', MAT[s.target.grade]]);
    if (BRACE[s.brace]) parts.push([`${s.brace} brace`, BRACE[s.brace]]);
    return { total: result.passed ? parts.reduce((t, [, v]) => t + v, 0) : 0, parts };
  }

  // the first time a day's target is met pays Gear credits, more for a longer streak
  const reward = s => 20 + 5 * Math.min(6, Math.max(0, s - 1));

  // Called from the Safety report. Returns the report's HTML and the credits it paid.
  function finish(result, condition) {
    if (!active || activeCourse.id !== active.course) return { html: '', credits: 0 };
    const p = active;
    if (p.date !== Daily.dateKey()) return { html: `<section class="safety-trial drill-card"><p>That drill ended at midnight. Head back to the menu for today's drill.</p></section>`, credits: 0 };
    const { total, parts } = score(result, condition);
    const cleared = store.days[p.date]?.met === true, met = total >= p.target, firstMet = met && !cleared;
    store.days[p.date] = { best: Math.max(best(p.date), total), met: cleared || met };
    const unlock = firstMet && !store.patient;
    if (firstMet) store.patient = true;
    if (firstMet) { store.streak = store.lastMet === yesterday() ? store.streak + 1 : store.lastMet === p.date ? store.streak : 1; store.lastMet = p.date; }
    const keys = Object.keys(store.days).sort();
    for (const k of keys.slice(0, Math.max(0, keys.length - 60))) delete store.days[k];
    save();
    const s = streak(), credits = firstMet ? Gear.grant(reward(s)) : 0;
    const how = result.passed ? parts.map(([name, v], i) => `${i ? '+ ' : ''}${name} ${v}`).join(' ') : 'No points until you earn a medal. Check the trial result below.';
    return { credits, html: `<section class="safety-trial drill-card${met ? ' met' : ''}"><h3>Daily drill · ${total} <span>${met ? (firstMet ? `Target met · +${credits} credits` : 'Cleared') : `Target ${p.target}`}</span></h3>
      <p>${how}</p><p>Today's best ${best(p.date)}${s ? ` · Streak ${s} day${s === 1 ? '' : 's'}` : ''} · ${metThisWeek()}/7 this week</p>${unlock ? '<p class="drill-unlock"><strong>New rider: The Patient</strong> · Pick him in Settings.</p>' : ''}</section>`, unlock };
  }

  const style = document.createElement('style');
  style.textContent = `
    .daily-shift.drill { background: linear-gradient(90deg, rgba(90,190,255,.16), rgba(60,120,255,.1)); border-color: rgba(120,200,255,.6); }
    .daily-shift.drill .daily-kicker { color: #8fd3ff; }
    .daily-shift.drill.met { border-color: #7dff9a; background: linear-gradient(90deg, rgba(125,255,154,.14), rgba(60,180,120,.1)); }
    .daily-shift.drill.met .daily-kicker { color: #7dff9a; }
    .drill-card { border-left-color: #4aa8e8; background: rgba(80,170,240,.1); }
    .drill-card.met { border-left-color: #3fae5f; background: rgba(80,200,120,.12); }
    .daily-shift.drill .drill-week { margin: 5px 0 4px; }
    .drill-card h3 span { margin-left: 6px; font-weight: 700; opacity: .8; }
  `;
  document.head.append(style);

  return { unlockedPatient: () => store.patient, week, plan, previewHTML, hudHTML, begin, end, applyWind, finish, score, reward, streak, best, get active() { return active; }, windText };
})();
