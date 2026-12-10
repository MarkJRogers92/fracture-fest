// ================= MEDICAL FILE: LIFETIME STATS AND ACHIEVEMENTS =================
// One record per finished run (the reports call record), kept in ff-stats-v1. Replays, the tutorial and anything
// that never reaches a report are not counted, and a run id guard stops one run counting twice. Achievements that
// an older save can already prove (gold circuit, Iron Patient, Career, rank, the friends board) are granted by sync.
const Stats = (() => {
  const KEY = 'ff-stats-v1', CAP = 10_000_000, TOTAL_CAP = Number.MAX_SAFE_INTEGER;
  // every bone the report's skeleton draws, with ribs counted per side (ribs-L-5 → ribs-L); joints are not bones
  const SKELETON_KEYS = ['skull', 'orbital', 'nasal', 'jaw', 'spineT', 'spineL', 'sternum', 'pelvis', 'sacrum', 'coccyx',
    ...['clavicle', 'scapula', 'ribs', 'humerus', 'radius', 'ulna', 'wrist', 'hand', 'femur', 'tibia', 'fibula', 'foot'].flatMap(k => [k + '-L', k + '-R'])];
  const BONE = new Set(SKELETON_KEYS);
  const ACHIEVEMENTS = [
    { id: 'first-admission', name: 'First Admission', blurb: 'Finish your first run.' },
    { id: 'regular', name: 'Regular', blurb: 'Finish 50 runs. The nurses know your name.' },
    { id: 'frequent-flyer', name: 'Frequent Flyer', blurb: 'Finish 250 runs. You have a usual bed.' },
    { id: 'bone-collector', name: 'Bone Collector', blurb: 'Break 10 different bones.', unlocks: 'bandage' },
    { id: 'complete-skeleton', name: 'Complete Skeleton', blurb: 'Break every bone on the chart at least once.', unlocks: 'crown' },
    { id: 'hang-time', name: 'Hang Time', blurb: 'Stay in the air for 2 seconds in one run.' },
    { id: 'chain-reaction', name: 'Chain Reaction', blurb: 'Reach the top combo multiplier, ×8.' },
    { id: 'called-it', name: 'Called It', blurb: 'Land a Called Shot long shot.' },
    { id: 'full-house', name: 'Full House', blurb: 'Hit the mattress, the carts and the wet floor in one run.' },
    { id: 'every-course', name: 'Every Course', blurb: 'Finish a run on every course.' },
    { id: 'every-ride', name: 'Every Ride', blurb: 'Finish a run on every ride.', unlocks: 'cape' },
    { id: 'gold-circuit', name: 'Gold Circuit', blurb: 'Win gold on the whole Safety circuit.' },
    { id: 'iron-patient', name: 'Iron Patient', blurb: 'Reach lap 3 of the Iron Patient.', unlocks: 'halo' },
    { id: 'season-finale', name: 'Season Finale', blurb: 'Earn every Career star.' },
    { id: 'chief-of-crash', name: 'Chief of Crash', blurb: 'Reach Rider Rank 11.' },
    { id: 'top-of-board', name: 'Top of the Board', blurb: 'Finish first on your friends board for a day.' },
  ];
  const BY_ID = Object.fromEntries(ACHIEVEMENTS.map(a => [a.id, a]));
  const AIR_GOAL = 2.0, COMBO_GOAL = 8;   // a probe of 60 good runs: p50 1.6 s, p90 2.1 s, none at 3 s

  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const DATE = /^\d{4}-\d\d-\d\d$/, ID = /^[a-z0-9][a-z0-9-]{0,31}$/;
  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const count = v => Number.isSafeInteger(v) && v > 0 ? v : 0;                       // a stored counter
  const amount = v => typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(v, TOTAL_CAP) : 0;   // a stored total
  const perRun = v => typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(v, CAP) : 0;      // one run's value
  const blank = () => ({ v: 1, since: '', runs: { arcade: 0, safety: 0 }, score: 0, bill: 0, fractures: 0, bones: {}, maxAir: 0, combo: 0, courses: {}, rides: {}, lastRun: '', got: {} });
  const counts = (o, ok) => Object.fromEntries(Object.entries(isObj(o) ? o : {}).filter(([k, n]) => ok(k) && count(n)).map(([k, n]) => [k, n]));

  let store = blank(), sessionOnly = false;
  function read() {
    if (sessionOnly) return;
    store = blank();
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (!isObj(s)) return;
      store.since = typeof s.since === 'string' && DATE.test(s.since) ? s.since : '';
      store.runs = { arcade: count(s.runs?.arcade), safety: count(s.runs?.safety) };
      for (const k of ['score', 'bill', 'fractures', 'maxAir', 'combo']) store[k] = amount(s[k]);
      store.bones = counts(s.bones, k => BONE.has(k));
      store.courses = counts(s.courses, k => ID.test(k));
      store.rides = counts(s.rides, k => ID.test(k));
      store.lastRun = typeof s.lastRun === 'string' ? s.lastRun.slice(0, 64) : '';
      store.got = Object.fromEntries(Object.entries(isObj(s.got) ? s.got : {}).filter(([id, d]) => BY_ID[id] && typeof d === 'string' && DATE.test(d)));
    } catch { /* a broken file starts again from zero */ }
  }
  read();
  function write() {
    try { localStorage.setItem(KEY, JSON.stringify(store)); sessionOnly = false; }
    catch { sessionOnly = true; }   // keep this session's counts in memory
  }

  const runs = () => store.runs.arcade + store.runs.safety;
  const every = (list, seen) => list.length > 0 && list.every(id => seen[id] > 0);
  const courseIds = () => typeof COURSES !== 'undefined' ? Object.keys(COURSES) : [];
  const rideIds = () => typeof Vehicles !== 'undefined' ? Vehicles.list().map(r => r.id) : [];
  // the friends board: a day you lead with at least one friend who also played
  function topOfBoard() {
    if (typeof Daily === 'undefined' || typeof Friends === 'undefined') return false;
    const mine = Daily.recentBests(14), friends = Friends.list();
    return Object.entries(mine).some(([date, best]) => {
      const theirs = friends.map(f => f.days?.[date] || 0).filter(n => n > 0);
      return best > 0 && theirs.length > 0 && theirs.every(n => best > n);
    });
  }
  function walletGold() {
    try { const w = JSON.parse(localStorage.getItem('ff-safety-gear-v1')); return Array.isArray(w?.milestoneClaims) && w.milestoneClaims.includes('gold'); }
    catch { return false; }
  }
  // what the record can prove; run is the entry being recorded, when there is one
  const CHECKS = {
    'first-admission': () => runs() >= 1,
    regular: () => runs() >= 50,
    'frequent-flyer': () => runs() >= 250,
    'bone-collector': () => Object.keys(store.bones).length >= 10,
    'complete-skeleton': () => SKELETON_KEYS.every(k => store.bones[k] > 0),
    'hang-time': () => store.maxAir >= AIR_GOAL,
    'chain-reaction': () => store.combo >= COMBO_GOAL,
    'called-it': run => Boolean(run?.calledLong),
    'full-house': run => Boolean(run?.fullHouse),
    'every-course': () => every(courseIds(), store.courses),
    'every-ride': () => every(rideIds(), store.rides),
    'gold-circuit': () => walletGold(),
    'iron-patient': () => typeof Iron !== 'undefined' && Iron.best() >= 10,   // lap 3 starts after two laps of five stages
    'season-finale': () => typeof Career !== 'undefined' && Career.CONTRACTS?.length > 0 && Career.stars() >= Career.CONTRACTS.length * 3,
    'chief-of-crash': () => typeof Rank !== 'undefined' && Rank.index() >= 10,
    'top-of-board': () => topOfBoard(),
  };
  function grant(run) {
    const earned = [];
    for (const a of ACHIEVEMENTS) {
      if (store.got[a.id]) continue;
      let ok = false;
      try { ok = CHECKS[a.id](run); } catch { ok = false; }
      if (!ok) continue;
      store.got[a.id] = today();
      earned.push({ id: a.id, name: a.name, ...(a.unlocks ? { unlocks: a.unlocks } : {}) });
    }
    return earned;
  }

  function record(entry) {
    read();
    if (!isObj(entry) || typeof entry.runId !== 'string' || !entry.runId || entry.runId === store.lastRun) return { earned: [] };
    store.lastRun = entry.runId.slice(0, 64);
    if (!store.since) store.since = today();
    const mode = entry.mode === 'safety' ? 'safety' : 'arcade';
    store.runs[mode] = Math.min(TOTAL_CAP, store.runs[mode] + 1);
    if (mode === 'arcade') store.score = Math.min(TOTAL_CAP, store.score + Math.round(perRun(entry.score)));
    store.bill = Math.min(TOTAL_CAP, store.bill + Math.round(perRun(entry.bill)));
    store.fractures = Math.min(TOTAL_CAP, store.fractures + Math.round(perRun(entry.fractures)));
    store.maxAir = Math.max(store.maxAir, perRun(entry.maxAir));
    store.combo = Math.max(store.combo, perRun(entry.combo));
    const broken = new Set((Array.isArray(entry.bones) ? entry.bones : []).map(k => typeof k === 'string' && k.startsWith('ribs-') ? k.split('-').slice(0, 2).join('-') : k).filter(k => BONE.has(k)));
    for (const k of broken) store.bones[k] = (store.bones[k] || 0) + 1;
    if (typeof entry.course === 'string' && ID.test(entry.course)) store.courses[entry.course] = (store.courses[entry.course] || 0) + 1;
    if (typeof entry.ride === 'string' && ID.test(entry.ride)) store.rides[entry.ride] = (store.rides[entry.ride] || 0) + 1;
    const earned = grant(entry);
    write();
    return { earned };
  }
  // grants what the save already proves; run when the Medical File opens and on the title
  function sync() {
    read();
    const earned = grant(null);
    if (earned.length) write();
    return earned;
  }
  const clone = () => JSON.parse(JSON.stringify(store));

  addEventListener('storage', event => { if (!sessionOnly && event.key === KEY) read(); });

  // ---------- the Medical File: totals, a heatmap of every bone broken, the most-broken list and the achievements ----------
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const longDate = d => { const [y, m, day] = d.split('-').map(Number); return `${day} ${MONTHS[m - 1]} ${y}`; };
  const patientNo = since => { let h = 0x811c9dc5; for (const c of since) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0; return h.toString(16).padStart(8, '0').slice(0, 6).toUpperCase(); };
  const PALE = [0xff, 0xb3, 0xa8], DEEP = [0xc4, 0x00, 0x1a];
  // 1 break is the palest red and the most-broken bone the deepest, in between by count
  function heat(n, max) {
    const t = max > 1 ? (n - 1) / (max - 1) : 1;
    return '#' + PALE.map((a, i) => Math.round(a + (DEEP[i] - a) * t).toString(16).padStart(2, '0')).join('');
  }
  function boneName(key) {
    const side = /-[LR]$/.test(key) ? (key.endsWith('L') ? 'Left ' : 'Right ') : '';
    const base = side ? key.slice(0, -2) : key;
    let name = { ribs: 'Ribs', foot: 'Foot' }[base];
    if (!name && typeof PART_BONES !== 'undefined') name = Object.values(PART_BONES).flat().find(b => b.k === base)?.n;
    name ||= base;
    return side ? side + name.charAt(0).toLowerCase() + name.slice(1) : name;
  }
  const itemName = id => (typeof Wardrobe !== 'undefined' && Wardrobe.ITEMS[id]?.name) || id;

  let dialog = null;
  function build() {
    dialog = document.createElement('dialog');
    dialog.className = 'medical-file';
    dialog.setAttribute('aria-labelledby', 'mf-title');
    dialog.addEventListener('keydown', event => event.stopPropagation());
    dialog.addEventListener('click', event => {
      if (event.target.closest('.mf-close')) dialog.close();
      const wear = event.target.closest('.mf-wear');
      if (wear && !wear.disabled && typeof wearUnlock === 'function') wearUnlock(wear.dataset.wear);
    });
    const style = document.createElement('style');
    style.textContent = `
      .medical-file { box-sizing: border-box; width: min(600px, calc(100vw - 24px)); max-height: calc(100dvh - 24px); padding: 18px; border: 1px solid #527383; border-radius: 14px; color: #eef7fa; background: #14232e; box-shadow: 0 20px 60px #0008; overflow: auto; }
      .medical-file[open] { animation: ui-pop .24s cubic-bezier(.2,1.3,.4,1); }
      .medical-file::backdrop { background: #070f19bb; backdrop-filter: blur(3px); }
      .medical-file header, .medical-file footer { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; flex-wrap: wrap; }
      .medical-file h2 { margin: 0; color: #a5f3e2; font: 400 18px/1.15 Bungee, system-ui, sans-serif; }
      .medical-file header.has-portrait { display: grid; grid-template-columns: 80px minmax(0, 1fr); grid-auto-rows: auto; column-gap: 14px; row-gap: 4px; align-content: center; }
      .medical-file .mf-portrait { grid-row: 1 / span 3; align-self: center; width: 80px; height: 80px; border: 1px solid #527383; border-radius: 8px; background: #1d3240; object-fit: cover; }
      .medical-file .mf-patient-line { display: none; color: #c2d0d9; font-size: 13px; font-weight: 700; }
      .medical-file h3 { margin: 0 0 6px; color: #a5f3e2; font: 400 13px/1.2 Bungee, system-ui, sans-serif; letter-spacing: .02em; }
      .medical-file .mf-since { color: #9fb6c4; font-size: 12px; }
      .medical-file .mf-empty { margin: 18px 0; color: #c2d0d9; font-size: 15px; }
      .medical-file .mf-totals { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; margin: 14px 0; }
      .medical-file .mf-totals div { border-radius: 8px; padding: 7px 6px; background: #1d3240; text-align: center; min-width: 0; }
      .medical-file .mf-totals span { display: block; color: #9fb6c4; font-size: 10px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; }
      .medical-file .mf-totals strong { display: block; margin-top: 2px; font-size: 16px; font-variant-numeric: tabular-nums; white-space: nowrap; }
      .medical-file .mf-body { display: grid; grid-template-columns: 170px minmax(0, 1fr); gap: 16px; align-items: start; margin-bottom: 16px; }
      .medical-file .mf-notes { display: grid; grid-template-columns: minmax(0, 1fr) auto; margin: 0 0 6px; font-size: 13px; }
      .medical-file .mf-notes dt, .medical-file .mf-notes dd { margin: 0; border-top: 1px solid #3b5361; padding: 6px 0; }
      .medical-file .mf-notes dt { color: #9fb6c4; }
      .medical-file .mf-notes dd { padding-left: 12px; text-align: right; font-variant-numeric: tabular-nums; }
      .medical-file .xray { padding: 6px; }
      .medical-file .mf-legend { display: flex; align-items: center; gap: 6px; margin-top: 6px; color: #9fb6c4; font-size: 11px; }
      .medical-file .mf-legend i { flex: 1; height: 8px; border-radius: 4px; background: linear-gradient(90deg, #ffb3a8, #c4001a); }
      .medical-file ol, .medical-file ul { margin: 0 0 14px; padding: 0; list-style: none; }
      .medical-file .mf-broken li { display: flex; justify-content: space-between; gap: 8px; border-top: 1px solid #3b5361; padding: 6px 0; font-size: 14px; }
      .medical-file .mf-broken li b { color: #ff8f80; font-variant-numeric: tabular-nums; }
      .medical-file .mf-ach li { border-top: 1px solid #3b5361; padding: 7px 0; font-size: 13px; outline-offset: 2px; }
      .medical-file .mf-ach li strong { display: block; font-size: 14px; }
      .medical-file .mf-ach li span { color: #c2d0d9; }
      .medical-file .mf-ach li.got strong::before { content: '✓ '; color: #97e7bd; }
      .medical-file .mf-ach li.got span { color: #a5f3e2; }
      .medical-file .mf-ach li.locked { opacity: .58; }
      .medical-file .mf-ach li.has-wear { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 12px; align-items: center; }
      .medical-file .mf-ach li.has-wear strong, .medical-file .mf-ach li.has-wear span { grid-column: 1; }
      .medical-file .mf-wear { grid-column: 2; grid-row: 1 / span 2; min-height: 40px; min-width: 84px; }
      .medical-file .mf-wear:disabled { color: #97e7bd; border-color: #3b5361; background: transparent; cursor: default; }
      .medical-file .mf-close { min-height: 42px; min-width: 94px; }
      @media (max-width: 560px) {
        .medical-file { padding: 14px; }
        .medical-file .mf-totals { grid-template-columns: repeat(3, minmax(0, 1fr)); grid-auto-flow: dense; }
        .medical-file .mf-totals [data-mf-total="bill"] { grid-column: span 2; }
        .medical-file .mf-body { grid-template-columns: 120px minmax(0, 1fr); gap: 12px; }
        /* beside the portrait the patient number gets its own line, so the title stays on one */
        .medical-file header.has-portrait .mf-patient { display: none; }
        .medical-file header.has-portrait .mf-patient-line { display: block; }
      }`;
    document.head.append(style);
    document.body.append(dialog);
  }
  function render() {
    const s = store, total = runs(), bones = Object.entries(s.bones).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const max = bones[0]?.[1] || 0, fold = k => k.startsWith('ribs-') ? k.split('-').slice(0, 2).join('-') : k;
    const color = k => { const n = s.bones[fold(k)] || 0; return n > 0 ? heat(n, max) : null; };
    const seen = (ids, got) => `${ids.filter(id => got[id] > 0).length} of ${ids.length}`;
    const notes = () => [['Arcade runs', fmt(s.runs.arcade)], ['Safety runs', fmt(s.runs.safety)], ['Arcade points', fmt(s.score)],
      ['Bones broken', `${Object.keys(s.bones).length} of ${SKELETON_KEYS.length}`], ['Courses', seen(courseIds(), s.courses)], ['Rides', seen(rideIds(), s.rides)]]
      .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
    const tile = (id, label, value) => `<div data-mf-total="${id}"><span>${label}</span><strong>${value}</strong></div>`;
    const pic = typeof Outfits !== 'undefined' ? Outfits.portrait() : null;
    const header = `<header${pic ? ' class="has-portrait"' : ''}>${pic ? `<img class="mf-portrait" src="${pic}" width="80" height="80" alt="Your rider">` : ''}<h2 id="mf-title">Medical File${s.since ? `<span class="mf-patient"> · Patient #${patientNo(s.since)}</span>` : ''}</h2>${pic && s.since ? `<span class="mf-patient-line" aria-hidden="true">Patient #${patientNo(s.since)}</span>` : ''}${s.since ? `<span class="mf-since">Since ${longDate(s.since)}</span>` : ''}</header>`;
    const chart = total ? `<div class="mf-totals">${tile('runs', 'Runs', fmt(total))}${tile('fractures', 'Fractures', fmt(s.fractures))}${tile('bill', 'Bill', '$' + fmt(s.bill))}${tile('air', 'Longest air', s.maxAir.toFixed(1) + ' s')}${tile('combo', 'Best combo', s.combo ? '×' + +s.combo.toFixed(2) : '—')}</div>
      <div class="mf-body"><div><div class="xray">${typeof skeletonSVG === 'function' ? skeletonSVG(color, 'mf-glow') : ''}</div>
        <div class="mf-legend" aria-hidden="true"><span>1</span><i></i><span>${max || 1} break${max > 1 ? 's' : ''}</span></div></div>
        <div><h3>Most broken</h3>${bones.length ? `<ol class="mf-broken">${bones.slice(0, 3).map(([k, n]) => `<li>${boneName(k)} <b>×${n}</b></li>`).join('')}</ol>` : '<p class="mf-since">Nothing broken yet. Bruises only.</p>'}
          <h3>Chart</h3><dl class="mf-notes">${notes()}</dl></div></div>`
      : '<p class="mf-empty">No admissions yet. Crash something.</p>';
    const worn = typeof Wardrobe !== 'undefined' ? Wardrobe.saved() : {};
    const ach = ACHIEVEMENTS.map(a => {
      const date = s.got[a.id], item = a.unlocks ? itemName(a.unlocks) : '';
      const line = date ? `Earned ${longDate(date)}${item ? ` · ${item} in the Wardrobe` : ''}` : `${a.blurb}${item ? ` Unlocks the ${item}.` : ''}`;
      // an earned free item can be put on from here; the rows themselves are not controls
      const free = date && typeof Wardrobe !== 'undefined' && Wardrobe.ITEMS[a.unlocks]?.price === null && Wardrobe.owned(a.unlocks);
      const wearing = free && worn[Wardrobe.ITEMS[a.unlocks].slot] === a.unlocks;
      const wear = free ? `<button type="button" class="quiet mf-wear" data-wear="${a.unlocks}"${wearing ? ' disabled' : ''} aria-label="${wearing ? `Wearing the ${item}` : `Wear the ${item}`}">${wearing ? 'Wearing' : 'Wear it'}</button>` : '';
      return `<li data-mf-ach="${a.id}" class="${date ? 'got' : 'locked'}${wear ? ' has-wear' : ''}"><strong>${a.name}</strong><span>${line}</span>${wear}</li>`;
    }).join('');
    const earned = Object.keys(s.got).length;
    dialog.innerHTML = `${header}${chart}<h3>Achievements · ${earned} of ${ACHIEVEMENTS.length}</h3><ul class="mf-ach">${ach}</ul>
      <footer><span class="mf-since">Every finished run is filed here.</span><button type="button" class="quiet mf-close">Done</button></footer>`;
  }
  function open() {
    if (!dialog) build();
    if (dialog.open) return;
    const earned = sync();
    render();
    dialog.showModal();
    dialog.scrollTop = 0;
    dialog.querySelector('.mf-close').focus({ preventScroll: true });
    if (typeof UI !== 'undefined') { UI.sound('open'); UI.arrive(dialog); }
    if (earned.length && typeof Toast !== 'undefined') Toast.achievements(earned, 200);
  }

  // the Wardrobe read its save before this module existed: let it look again once Stats is defined (a microtask,
  // after this module's code has run), so an equipped achievement item is still worn after a reload
  if (typeof Wardrobe !== 'undefined') Promise.resolve().then(() => Wardrobe.reload());

  return { KEY, SKELETON_KEYS, ACHIEVEMENTS, AIR_GOAL, record, sync, has: id => Boolean(store.got[id]), data: clone, runs,
    open, isOpen: () => Boolean(dialog?.open), close: () => { if (dialog?.open) dialog.close(); } };
})();
