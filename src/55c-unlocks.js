// ================= ARCADE UNLOCKS =================
// Stars come from Arcade progress: each course challenge cleared (on any ride or mutator set, counted once),
// each stunt contract cleared, and each Daily Shift target met. Stars unlock paint jobs for every ride, the
// Big Head mutator (see Mutators.LIST[...].unlock) and three rides (Vehicles RIDES[...].stars).
const Unlocks = (() => {
  const PAINT_KEY = 'ff-paint-v1';
  const PAINTS = [
    { id: 'stock', name: 'Store Stock', stars: 0, frame: [0xc1c8d0, 0.3, 0.95], accent: [0xbb372c, 0.58, 0.05], chair: [[0xb8c0c8, 0.32, 0.9], [0x2a5f7a, 0.85, 0]] },
    { id: 'hotrod', name: 'Hot Rod', stars: 3, frame: [0xd0221a, 0.28, 0.55], accent: [0x15161a, 0.5, 0.1] },
    { id: 'scrubs', name: 'Scrubs Teal', stars: 6, frame: [0x27b3a2, 0.42, 0.35], accent: [0xf1f3f5, 0.6, 0] },
    { id: 'night', name: 'Night Shift', stars: 10, frame: [0x22252b, 0.6, 0.5], accent: [0xffd23f, 0.45, 0.05] },
    { id: 'gold', name: 'Gold Plated', stars: 15, frame: [0xffc24a, 0.17, 1], accent: [0x6d1d86, 0.45, 0.1] },
    { id: 'bubblegum', name: 'Bubblegum', stars: 20, frame: [0xff78c4, 0.38, 0.25], accent: [0x63e0ff, 0.4, 0.05] },
    // career-only paint jobs, unlocked by Career stars
    { id: 'ambulance', name: 'Ambulance', career: 8, frame: [0xf4f6f8, 0.35, 0.2], accent: [0xe0262c, 0.45, 0.05] },
    { id: 'chrome', name: 'Chrome', career: 24, frame: [0xe8ecf0, 0.06, 1], accent: [0x2b6cff, 0.3, 0.3] },
    { id: 'biohazard', name: 'Biohazard', career: 42, frame: [0xf2d21b, 0.4, 0.2], accent: [0x111111, 0.5, 0.1] },
    { id: 'plaque', name: 'Hall of Pain', career: 60, frame: [0x5b1a1a, 0.3, 0.6], accent: [0xffc24a, 0.2, 1] },
  ];
  let paint = 'stock';
  try { const saved = localStorage.getItem(PAINT_KEY); if (PAINTS.some(p => p.id === saved)) paint = saved; } catch {}

  let cached = null, cachedAt = -1;
  function stars() {
    // cheap enough, but the menu asks often: cache for one animation frame
    const now = performance.now();
    if (cached != null && now - cachedAt < 16) return cached;
    const challenges = new Set();
    const records = { ...storedCourseRecords(), ...sessionCourseRecords };
    for (const [key, rec] of Object.entries(records)) {
      const course = key.split(/[:+]/)[0];
      for (const id of Array.isArray(rec?.cleared) ? rec.cleared : []) challenges.add(course + ':' + id);
    }
    cached = challenges.size + Contracts.clearedCount() + Daily.metCount(); cachedAt = now;
    return cached;
  }

  const unlocked = p => p.career ? Career.stars() >= p.career : stars() >= p.stars;
  const current = () => PAINTS.find(p => p.id === paint && unlocked(p)) ?? PAINTS[0];

  function setMat(mat, [color, rough, metal]) { mat.color.setHex(color); mat.roughness = rough; mat.metalness = metal; }
  function apply() {
    const p = current();
    const cart = cartGroup.userData.paint;
    if (cart) { setMat(cart.frame, p.frame); setMat(cart.accent, p.accent); }
    // every other ride keeps its own colours in stock paint; the wheelchair's stock colours live on the paint entry
    for (const ride of cartGroup.children) {
      const own = ride.userData.paint; if (!own) continue;
      const [f, a] = p.id === 'stock' ? own.stock ?? p.chair : [p.frame, p.accent];
      setMat(own.frame, f); setMat(own.accent, a);
    }
  }
  function choose(id) {
    const p = PAINTS.find(x => x.id === id);
    if (!p || !unlocked(p)) return false;
    paint = id; try { localStorage.setItem(PAINT_KEY, id); } catch {}
    apply(); return true;
  }

  // Everything that unlocks at a star count, for the report's "Unlocked" line.
  function rewards() {
    return [...PAINTS.filter(p => p.stars && !p.career).map(p => ({ stars: p.stars, label: `${p.name} paint` })),
      ...Mutators.ORDER.filter(id => Mutators.LIST[id].unlock).map(id => ({ stars: Mutators.LIST[id].unlock, label: `${Mutators.LIST[id].name} mutator` })),
      ...Vehicles.list().filter(r => r.stars).map(r => ({ stars: r.stars, label: `${r.name} ride` }))];
  }
  function invalidate() {
    cached = null;
    Mutators.invalidate();
  }
  // A different tab may have cleared a course or stunt contract.
  addEventListener('storage', event => {
    if (!event.key || event.key === courseRecordKey || event.key.startsWith('ff-arcade-contracts-v1:')) invalidate();
  });
  function newlyUnlocked(before) {
    invalidate();
    const after = stars();
    return rewards().filter(r => r.stars > before && r.stars <= after).map(r => r.label);
  }
  const next = () => rewards().filter(r => r.stars > stars()).sort((a, b) => a.stars - b.stars)[0] ?? null;

  const hex = n => '#' + n.toString(16).padStart(6, '0');
  function pickerHTML() {
    const s = stars(), cur = current().id, n = next();
    return `<span id="paint-label" title="Stars come from challenge clears, contract clears and Daily Shift targets">Paint <b>★ ${s}</b></span>
      ${PAINTS.map(p => { const open = unlocked(p); return `<button type="button" data-paint="${p.id}" aria-pressed="${p.id === cur}" ${open ? '' : 'disabled'}
        title="${p.name}${open ? '' : p.career ? ` · unlocks at Career ★ ${p.career}` : ` · unlocks at ★ ${p.stars}`}" aria-label="${p.name}${open ? '' : p.career ? `, locked until ${p.career} career stars` : `, locked until ${p.stars} stars`}"
        style="--a:${hex(p.frame[0])};--b:${hex(p.accent[0])}">${open ? '' : '🔒'}</button>`; }).join('')}
      ${n ? `<small>Next: ${n.label} at ★ ${n.stars}</small>` : ''}`;
  }

  return { PAINTS, stars, apply, choose, newlyUnlocked, pickerHTML, next, get paint() { return current().id; }, invalidate };
})();
