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

  // the Wardrobe read its save before this module existed: let it look again now achievement items can be checked
  if (typeof Wardrobe !== 'undefined') Wardrobe.reload();

  return { KEY, SKELETON_KEYS, ACHIEVEMENTS, AIR_GOAL, record, sync, has: id => Boolean(store.got[id]), data: clone, runs };
})();
