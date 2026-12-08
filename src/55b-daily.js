// ================= DAILY SHIFT (Crash Arcade) =================
// One course and mutator combination per calendar day, picked from the date alone, so everyone gets the
// same shift. Beat the target to keep a streak going. The run also counts toward that course's normal
// mutator records, since it is an ordinary Arcade run with mutators forced on.
const Daily = (() => {
  const STORE_KEY = 'ff-daily-v1';
  // Rough course medians with no mutators, from the balance harness (charge 0.9, perfect bail).
  const BASE_TARGET = { plaza: 26000, 'loading-dock': 26000, skatepark: 22000, garage: 38000, hospital: 26000 };
  const MUT_FACTOR = { moon: 1.35, rocket: 1.1, bouncy: 1.2, glass: 1.25 };
  const SHIFT_NAMES = ['Graveyard Shift', 'Double Shift', 'Swing Shift', 'Early Bird', 'Overtime', 'Holiday Cover', 'Short-Staffed', 'Full Moon Rota'];

  const dateKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const yesterdayKey = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dateKey(d); };

  // Small deterministic generator seeded from the date string.
  function rng(seed) {
    let h = 1779033703 ^ seed.length;
    for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
  }

  function plan(date = dateKey()) {
    const r = rng('fracture-fest:' + date);
    const courses = Object.keys(COURSES);
    const course = courses[Math.floor(r() * courses.length)];
    const pool = Mutators.ORDER.filter(id => !Mutators.LIST[id].unlock);   // unlockables never appear, so every player can play every shift
    const count = r() < 0.55 ? 1 : 2;
    const mutators = [];
    while (mutators.length < count) mutators.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
    mutators.sort((a, b) => Mutators.ORDER.indexOf(a) - Mutators.ORDER.indexOf(b));
    const factor = mutators.reduce((f, id) => f * (MUT_FACTOR[id] ?? 1), 1);
    const target = Math.round(((BASE_TARGET[course] ?? 25000) * factor * (0.95 + r() * 0.2)) / 500) * 500;
    return { date, course, mutators, target, name: SHIFT_NAMES[Math.floor(r() * SHIFT_NAMES.length)] };
  }

  let store = { days: {}, streak: 0, lastMet: '' };
  try { const s = JSON.parse(localStorage.getItem(STORE_KEY)); if (s && typeof s === 'object') store = { days: s.days || {}, streak: s.streak | 0, lastMet: s.lastMet || '' }; } catch {}
  const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch {} };

  const streak = () => store.lastMet === dateKey() || store.lastMet === yesterdayKey() ? store.streak : 0;
  const best = (date = dateKey()) => store.days[date]?.best ?? 0;

  let active = null;     // the plan in force while a shift is being played

  function mutatorNames(p) { return p.mutators.map(id => Mutators.LIST[id].name).join(' + '); }

  function previewHTML() {
    const p = plan(), b = best(), met = b >= p.target, s = streak();
    return `<section class="daily-shift${met ? ' met' : ''}" aria-label="Daily shift">
      <div><span class="daily-kicker">Daily shift · ${p.name}</span>
      <strong>${COURSES[p.course].name} · ${mutatorNames(p)}</strong>
      <small>Target ${fmt(p.target)}${b ? ` · Today's best ${fmt(b)}` : ''}${s ? ` · Streak ${s} day${s === 1 ? '' : 's'}` : ''}</small></div>
      <button class="quiet" type="button" id="dailybtn">${met ? 'Play again' : 'Start shift'}</button>
    </section>`;
  }

  function begin() { active = plan(); Mutators.force(active.mutators); return active; }
  function end() { active = null; Mutators.force(null); }

  // Called from the Arcade report. Returns HTML for the report.
  function finish(score) {
    if (!active) return '';
    const p = active;
    if (p.date !== dateKey()) return `<section class="daily-shift daily-report"><p>That shift ended at midnight. Head back to the menu for today's shift.</p></section>`;
    const before = best(p.date), firstMet = score >= p.target && before < p.target;
    store.days[p.date] = { best: Math.max(before, score) };
    if (firstMet) {
      store.streak = store.lastMet === yesterdayKey() ? store.streak + 1 : store.lastMet === p.date ? store.streak : 1;
      store.lastMet = p.date;
    }
    // keep the last 60 days only
    const keys = Object.keys(store.days).sort();
    for (const k of keys.slice(0, Math.max(0, keys.length - 60))) delete store.days[k];
    save();
    const met = score >= p.target, s = streak();
    return `<section class="daily-shift daily-report${met ? ' met' : ''}" aria-label="Daily shift result">
      <h3>Daily shift · ${p.name} <span>${met ? (firstMet ? 'Target met' : 'Cleared') : 'Missed'}</span></h3>
      <p>${fmt(score)} of ${fmt(p.target)}${met ? '' : ` · ${fmt(p.target - score)} short`} · Today's best ${fmt(best(p.date))}${s ? ` · Streak ${s} day${s === 1 ? '' : 's'}` : ''}</p>
    </section>`;
  }

  const metCount = () => Object.entries(store.days).filter(([date, d]) => d.best >= plan(date).target).length;
  return { plan, previewHTML, begin, end, finish, streak, best, metCount, get active() { return active; }, dateKey };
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
  .daily-shift button { flex: none; }
  .daily-report { display: block; color: #222; background: #fff6d6; border-color: #e0b84a; }
  .daily-report.met { background: #e6f8e8; border-color: #5cb46c; }
  .daily-report h3 { margin: 0 0 4px; font: 800 12px/1.2 Inter, system-ui, sans-serif; letter-spacing: .08em; text-transform: uppercase; }
  .daily-report h3 span { margin-left: 6px; color: #8a5a00; }
  .daily-report.met h3 span { color: #24662c; }
  .daily-report p { margin: 0; font-size: 13px; }
`;
document.head.append(dailyStyle);
