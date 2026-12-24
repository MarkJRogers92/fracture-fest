// ================= DAILY SHIFT (Crash Arcade) =================
// One course and mutator combination per calendar day, picked from the date alone, so everyone gets the
// same shift. Beat the target to keep a streak going. The run also counts toward that course's normal
// mutator records, since it is an ordinary Arcade run with mutators forced on.
const Daily = (() => {
  const STORE_KEY = 'ff-daily-v1';
  // Roadshow targets use seven cart charge levels across three dated shifts
  // per venue. Leave room to beat the target by learning the bail window.
  const BASE_TARGET = {
    plaza: 26000, 'loading-dock': 26000, skatepark: 22000, garage: 38000, carwash: 17000, mall: 45000, airport: 55000,
    putt: 15000, midway: 15000, royal: 34000, cinema: 22000, picnic: 8000, splash: 23000,
    site: 25000, studio: 24000, village: 18000, funeral: 22000, wedding: 11000,
    superstore: 18000, court: 26000, cruise: 12000,
    scrapyard: 15500, lodge: 14000, museum: 17500,
  };
  const NEW_TARGETS_FROM = '2026-12-15';
  const JOINED = { mall: '2026-12-12', scrapyard: '2026-12-21', lodge: '2026-12-21', museum: '2026-12-21' };
  const MUT_FACTOR = { moon: 1.35, rocket: 1.1, bouncy: 1.2, glass: 1.25 };
  // In shallow roadshow venues low gravity tends to carry the rider past
  // the scoring props. Keep the original multiplier on the classic courses.
  const TRIP_FACTOR = { ...MUT_FACTOR, moon: 0.8 };
  const SHIFT_NAMES = ['Graveyard Shift', 'Double Shift', 'Swing Shift', 'Early Bird', 'Overtime', 'Holiday Cover', 'Short-Staffed', 'Full Moon Rota'];

  const dateKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const yesterdayKey = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dateKey(d); };

  function plan(date = dateKey()) {
    const r = seededRandom('fracture-fest:' + date);
    // ride-only courses never come up, so every shift works on either ride; a course joins the rotation from its
    // first day, so the shifts already played (and the weekly board's targets for them) never change
    const courses = Object.keys(COURSES).filter(id => Object.hasOwn(BASE_TARGET, id) && !COURSES[id].ride &&
      !(JOINED[id] > date) && (!COURSES[id].trip || date >= NEW_TARGETS_FROM));
    const course = courses[Math.floor(r() * courses.length)];
    const pool = Mutators.ORDER.filter(id => !Mutators.LIST[id].eventOnly && !Mutators.LIST[id].unlock);   // unlockables never appear, so every player can play every shift
    const count = r() < 0.55 ? 1 : 2;
    const mutators = [];
    while (mutators.length < count) mutators.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
    mutators.sort((a, b) => Mutators.ORDER.indexOf(a) - Mutators.ORDER.indexOf(b));
    const factors = COURSES[course].trip ? TRIP_FACTOR : MUT_FACTOR;
    const factor = mutators.reduce((f, id) => f * (factors[id] ?? 1), 1);
    // Keep completed weeks comparable when course targets are calibrated.
    const base = course === 'airport' && date < '2026-12-14' ? 25000 : BASE_TARGET[course];
    const target = Math.round(((base ?? 25000) * factor * (0.95 + r() * 0.2)) / 500) * 500;
    return { date, course, mutators, target, name: SHIFT_NAMES[Math.floor(r() * SHIFT_NAMES.length)] };
  }

  const parseKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const validDate = k => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && dateKey(parseKey(k)) === k;
  const count = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
  const store = { days: {}, streak: 0, lastMet: '', retiredClears: 0, retiredThrough: '' };
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY));
    if (s && typeof s === 'object') {
      store.streak = count(s.streak);
      store.lastMet = validDate(s.lastMet) ? s.lastMet : '';
      store.retiredClears = count(s.retiredClears);
      store.retiredThrough = validDate(s.retiredThrough) ? s.retiredThrough : '';
      for (const [date, day] of Object.entries(s.days || {})) {
        if (validDate(date) && Number.isFinite(day?.best) && day.best >= 0) {
          store.days[date] = { best: day.best, met: day.met === true || day.best >= plan(date).target };
        }
      }
    }
  } catch {}
  const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch {} };

  const streak = () => store.lastMet === dateKey() || store.lastMet === yesterdayKey() ? store.streak : 0;
  const best = (date = dateKey()) => store.days[date]?.best ?? 0;

  let active = null;     // the plan in force while a shift is being played

  // ---- the weekly board: Monday to Sunday, each day scored against its own target so different shifts compare ----
  // A day is worth up to 200 points (your best / that day's target, capped at double). Your best earlier week is the
  // ghost you race; the board keeps the last 60 days, so about eight weeks back.
  const weekStart = (d = new Date()) => { const m = new Date(d.getFullYear(), d.getMonth(), d.getDate()); m.setDate(m.getDate() - (m.getDay() + 6) % 7); return m; };
  const weekDates = (d = new Date()) => { const m = weekStart(d); return [...Array(7)].map((_, i) => { const x = new Date(m); x.setDate(m.getDate() + i); return dateKey(x); }); };
  const points = (date, b) => b ? Math.round(Math.min(2, b / plan(date).target) * 100) : 0;
  const dayPoints = date => points(date, best(date));
  // the last n days with a best, for a friends score code
  function recentBests(n = 7) {
    const out = {};
    for (let back = 0; back < n; back++) { const d = new Date(); d.setDate(d.getDate() - back); const k = dateKey(d); if (best(k) > 0) out[k] = best(k); }
    return out;
  }
  function week(d = new Date()) {
    const dates = weekDates(d), today = dateKey();
    const days = dates.map(date => ({ date, points: dayPoints(date), met: store.days[date]?.met === true, played: best(date) > 0, today: date === today, future: date > today }));
    return { days, points: days.reduce((s, x) => s + x.points, 0), cleared: days.filter(x => x.met).length };
  }
  function bestPastWeek() {
    const current = dateKey(weekStart()), totals = {};
    for (const date of Object.keys(store.days)) {
      const ws = dateKey(weekStart(parseKey(date)));
      if (ws !== current) totals[ws] = (totals[ws] || 0) + dayPoints(date);
    }
    return Math.max(0, ...Object.values(totals));
  }
  // the week as small dots for the title's compact row (the full week with points opens under More)
  function dotsHTML() {
    const w = week();
    return `<span class="daily-dots" role="img" aria-label="This week ${w.cleared} of 7 cleared">${w.days.map(x => `<i class="${x.met ? 'met' : x.played ? 'tried' : x.future ? 'future' : ''}${x.today ? ' today' : ''}"></i>`).join('')}</span>`;
  }
  function weekHTML() {
    const w = week(), past = bestPastWeek(), letters = 'MTWTFSS';
    const cells = w.days.map((x, i) => {
      const p = plan(x.date), tip = `${COURSES[p.course].name} · target ${fmt(p.target)}${x.played ? ` · best ${fmt(best(x.date))}` : ''}`;
      return `<i class="${x.met ? 'met' : x.played ? 'tried' : x.future ? 'future' : ''}${x.today ? ' today' : ''}" title="${tip}">${letters[i]}${x.played ? `<b>${x.points}</b>` : ''}</i>`;
    }).join('');
    const vs = past ? (w.points > past ? ` · <em>Best week beaten</em> (${past})` : ` · Best week ${past}`) : '';
    return `<div class="daily-week" aria-label="This week"><div>${cells}</div><small>This week ${w.points} pts · ${w.cleared}/7 cleared${vs}</small></div>`;
  }

  function mutatorNames(p) { return p.mutators.map(id => Mutators.LIST[id].name).join(' + '); }

  // the title's Daily Shift: one row (what, where, the week, Start); the target, set piece, week and friends open under More
  let moreOpen = false;
  function previewHTML() {
    const p = plan(), b = best(), met = b >= p.target, s = streak(), set = Dressing.describe(p.date, p.course);
    return `<section class="daily-shift daily-compact${met ? ' met' : ''}" aria-label="Daily shift">
      <div class="daily-row">
        <span class="daily-main"><span class="daily-kicker">${icon('calendar')} Daily Shift · Target ${fmt(p.target)}</span>
        <strong>${COURSES[p.course].name} · ${mutatorNames(p)}</strong></span>
        ${dotsHTML()}
        <button class="quiet daily-toggle" type="button" aria-expanded="${moreOpen}" aria-controls="daily-more">${icon('info')}<span class="vh">Daily shift details</span></button>
        <button class="quiet" type="button" id="dailybtn" aria-label="${met ? 'Play the daily shift again' : 'Start the daily shift'}">${met ? 'Again' : 'Start'}</button>
      </div>
      <div class="daily-more" id="daily-more"${moreOpen ? '' : ' hidden'}>
        <small>Target ${fmt(p.target)}${b ? ` · Today's best ${fmt(b)}` : ''}${s ? ` · Streak ${s} day${s === 1 ? '' : 's'}` : ''}</small>
        <small class="daily-rules">${p.mutators.map(id => Mutators.LIST[id].detail).join(' ')}</small>
        ${set ? `<small class="daily-set">Today's set · ${set}</small>` : ''}
        ${weekHTML()}
        ${Friends.cardHTML()}
      </div>
    </section>`;
  }
  function setMore(open, toggle = document.querySelector('.daily-shift .daily-toggle')) {
    moreOpen = open;
    toggle?.setAttribute('aria-expanded', open);
    const more = document.getElementById('daily-more');
    if (more) more.hidden = !open;
  }
  document.addEventListener('click', event => {
    const toggle = event.target.closest?.('.daily-shift .daily-toggle');
    if (toggle) setMore(toggle.getAttribute('aria-expanded') !== 'true', toggle);
  });
  // Escape inside the open details folds them and returns to their button; it opens nothing else and closes nothing else
  addEventListener('keydown', event => {
    const more = document.getElementById('daily-more');
    if (event.code !== 'Escape' || !moreOpen || !more?.contains(document.activeElement)) return;
    event.preventDefault(); event.stopImmediatePropagation();
    setMore(false);
    document.querySelector('.daily-shift .daily-toggle')?.focus();
  }, true);

  function begin() { active = plan(); Mutators.force(active.mutators); return active; }
  function end() { active = null; Mutators.force(null); }

  // Called from the Arcade report. Returns HTML for the report.
  function finish(score) {
    if (!active) return '';
    const p = active;
    if (p.date !== dateKey()) return `<section class="daily-shift daily-report"><p>That shift ended at midnight. Head back to the menu for today's shift.</p></section>`;
    const weekBefore = week().points, pastBest = bestPastWeek();
    const before = best(p.date), cleared = store.days[p.date]?.met === true, firstMet = score >= p.target && !cleared;
    store.days[p.date] = { best: Math.max(before, score), met: cleared || firstMet };
    if (firstMet) {
      store.streak = store.lastMet === yesterdayKey() ? store.streak + 1 : store.lastMet === p.date ? store.streak : 1;
      store.lastMet = p.date;
    }
    // keep the last 60 days only
    const keys = Object.keys(store.days).sort();
    for (const k of keys.slice(0, Math.max(0, keys.length - 60))) {
      if (k > store.retiredThrough) {
        if (store.days[k].met) store.retiredClears++;
        store.retiredThrough = k;
      }
      delete store.days[k];
    }
    save();
    const met = score >= p.target, s = streak();
    return `<section class="daily-shift daily-report${met ? ' met' : ''}" aria-label="Daily shift result">
      <h3>Daily shift · ${p.name} <span>${met ? (firstMet ? 'Target met' : 'Cleared') : 'Missed'}</span></h3>
      <p>${fmt(score)} of ${fmt(p.target)} course points${met ? '' : ` · ${fmt(p.target - score)} short`} · Today's best ${fmt(best(p.date))}${s ? ` · Streak ${s} day${s === 1 ? '' : 's'}` : ''}</p>
      ${pastBest && weekBefore <= pastBest && week().points > pastBest ? '<p class="daily-week-pb">New best week!</p>' : ''}
      ${weekHTML()}${Friends.reportHTML(before, best(p.date))}
    </section>`;
  }

  const metCount = () => store.retiredClears + Object.entries(store.days).filter(([date, day]) => date > store.retiredThrough && day.met).length;
  return { plan, previewHTML, begin, end, finish, streak, best, metCount, week, bestPastWeek, points, weekDates, recentBests, get active() { return active; }, dateKey };
})();

const dailyStyle = document.createElement('style');
dailyStyle.textContent = `
  .daily-shift { display: flex; align-items: center; gap: 10px; justify-content: space-between; margin: 10px 0; padding: 9px 11px; border-radius: 8px;
    background: linear-gradient(90deg, rgba(255,210,63,.16), rgba(255,90,54,.12)); border: 1px solid rgba(255,210,63,.55); text-align: left; }
  .daily-shift.met { border-color: #7dff9a; background: linear-gradient(90deg, rgba(125,255,154,.14), rgba(60,180,120,.1)); }
  .daily-shift strong, .daily-shift small, .daily-kicker { display: block; }
  .daily-kicker { font-size: 10px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: #ffd23f; }
  .daily-shift.met .daily-kicker { color: #7dff9a; }
  .daily-shift strong { font-size: 13px; margin: 2px 0; }
  .daily-shift small { font-size: 11px; color: #c8d0db; }
  .daily-shift small.daily-set { color: #9fe7ff; }
  .daily-shift { flex-wrap: wrap; }
  .daily-shift > div:first-child { flex: 1 1 0; }
  .daily-shift button { flex: none; }
  .daily-shift > .friends { flex: 1 0 100%; }
  .daily-shift.daily-compact { display: block; padding: 7px 9px; }
  .daily-row { display: flex; align-items: center; gap: 8px; }
  .daily-main { flex: 1 1 0; min-width: 0; }
  .daily-main strong { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .daily-main .daily-set { font-size: 11px; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .daily-kicker .ico { width: 12px; height: 12px; vertical-align: -2px; }
  .daily-dots { display: flex; gap: 3px; flex: none; }
  .daily-dots i { width: 7px; height: 7px; border-radius: 50%; background: rgba(255,255,255,.22); }
  .daily-dots i.tried { background: #ffb347; } .daily-dots i.met { background: #7dff9a; } .daily-dots i.future { background: rgba(255,255,255,.08); }
  .daily-dots i.today { box-shadow: 0 0 0 2px rgba(255,210,63,.65); }
  .daily-row .daily-toggle { padding: 6px 8px; min-height: 0; }
  .daily-row .daily-toggle[aria-expanded=true] { color: #ffd23f; }
  .daily-more { margin-top: 6px; display: grid; gap: 3px; }
  .daily-more[hidden] { display: none; }
  .daily-report { display: block; color: #222; background: #fff6d6; border-color: #e0b84a; }
  .daily-report.met { background: #e6f8e8; border-color: #5cb46c; }
  .daily-report h3 { margin: 0 0 4px; font: 800 12px/1.2 Inter, system-ui, sans-serif; letter-spacing: .08em; text-transform: uppercase; }
  .daily-report h3 span { margin-left: 6px; color: #8a5a00; }
  .daily-report.met h3 span { color: #24662c; }
  .daily-report p { margin: 0; font-size: 13px; }
  .daily-week { margin-top: 6px; }
  .daily-week > div { display: flex; gap: 3px; }
  .daily-week i { position: relative; width: 26px; height: 24px; border-radius: 5px; display: grid; place-items: center; font: 800 10px/1 Inter, system-ui, sans-serif; font-style: normal;
    background: rgba(255,255,255,.09); color: #9aa5b5; }
  .daily-week i b { position: absolute; bottom: 1px; font-size: 7px; font-weight: 800; opacity: .9; }
  .daily-week i.met { background: #2f9e5a; color: #fff; }
  .daily-week i.tried { background: #b8741a; color: #fff; }
  .daily-week i.future { opacity: .45; }
  .daily-week i.today { box-shadow: 0 0 0 2px #ffd23f; }
  .daily-week i:has(b) { place-items: start center; padding-top: 3px; box-sizing: border-box; }
  .daily-week small { margin-top: 4px; }
  .daily-week em { font-style: normal; color: #7dff9a; font-weight: 800; }
  .daily-report .daily-week i { background: rgba(0,0,0,.08); color: #667; }
  .daily-report .daily-week i.met { background: #2f9e5a; color: #fff; }
  .daily-report .daily-week i.tried { background: #b8741a; color: #fff; }
  .daily-report .daily-week small { color: #445; display: block; font-size: 11px; }
  .daily-report .daily-week em { color: #24662c; }
  .daily-week-pb { font-weight: 800; color: #24662c; }
`;
document.head.append(dailyStyle);
