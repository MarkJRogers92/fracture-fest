// ================= ARCADE MUTATORS =================
// Optional rule changes for Crash Arcade, toggled on the course menu. Each combination keeps its own
// course best, challenge clears and ghost (the record key gains a "+moon+rocket" style suffix), so a
// mutator never inflates the standard records. Safety Trials always run with no mutators.
const Mutators = (() => {
  const STORE_KEY = 'ff-mutators-v1';
  const LIST = {
    chain: { name: 'Chain Reaction', detail: 'Break the rig to set off a chain.', eventOnly: true },
    moon: { name: 'Moon Day', detail: 'Low gravity. Long hang time for air tricks.', gravity: 0.42 },
    rocket: { name: 'Rocket Cart', detail: 'Launches 40% faster.', launch: 1.4 },
    bouncy: { name: 'Bouncy Castle', detail: 'The rider bounces off everything.', bounce: 0.62 },
    glass: { name: 'Glass Bones', detail: 'Every hit lands 30% harder.', hit: 1.3 },
    bighead: { name: 'Big Head', detail: 'A head 60% bigger, and just as fragile.', head: 1.6, unlock: 5 },
    bullet: { name: 'Bullet Time', detail: 'Deep slow motion in the air, and held flips spin fast enough to land doubles.', airSlow: 0.3, unlock: 8 },
  };
  const ORDER_IDS = Object.keys(LIST);
  let on = new Set(), forced = null;   // forced: a Daily Shift's mutators, overriding the menu for its runs
  try { const saved = JSON.parse(localStorage.getItem(STORE_KEY)); if (Array.isArray(saved)) on = new Set(saved.filter(id => Object.hasOwn(LIST, id) && !LIST[id].eventOnly)); } catch {}
  const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify([...on])); } catch {} };

  const safetyMode = () => typeof isSafety === 'function' && isSafety();
  const locked = id => Boolean(LIST[id].unlock) && (typeof Unlocks === 'undefined' || Unlocks.stars() < LIST[id].unlock);
  const none = [];
  let selectedIds = null;
  function effective() {
    if (safetyMode()) return none;
    if (forced) return forced;
    return selectedIds ??= ORDER_IDS.filter(id => on.has(id) && !locked(id));
  }
  function invalidate() { selectedIds = null; }
  const active = () => effective().slice();
  const has = id => effective().includes(id);

  return {
    LIST, ORDER: ORDER_IDS,
    active, has, invalidate,
    selected: id => on.has(id) && !locked(id),
    locked,
    toggle(id) { if (!Object.hasOwn(LIST, id) || LIST[id].eventOnly || locked(id)) return; on.has(id) ? on.delete(id) : on.add(id); invalidate(); save(); },
    // Apply a validated setup in one step. Forced Daily rules remain isolated.
    set(ids, persist = true) {
      if (forced || !Array.isArray(ids) || new Set(ids).size !== ids.length ||
          ids.some(id => !Object.hasOwn(LIST, id) || LIST[id].eventOnly || locked(id))) return false;
      on = new Set(ids); invalidate(); if (persist) save();
      return true;
    },
    clear() { on.clear(); invalidate(); save(); },
    force(ids) { forced = Array.isArray(ids) ? ORDER_IDS.filter(id => ids.includes(id)) : null; },
    gravity: () => -9.81 * (has('moon') ? LIST.moon.gravity : Circuit.has('flyer') ? 0.73 : 1),
    launch: () => has('rocket') ? LIST.rocket.launch : Circuit.has('lead') ? 1.25 : 1,
    bounce: () => has('bouncy') ? LIST.bouncy.bounce : Circuit.has('pinball') ? 0.34 : null,
    hit: () => has('glass') ? LIST.glass.hit : 1,
    headScale: () => has('bighead') ? LIST.bighead.head : 1,
    airSlow: () => has('bullet') ? LIST.bullet.airSlow : null,
    suffix: () => active().map(id => '+' + id).join(''),
    label: () => active().map(id => LIST[id].name).join(' · '),
  };
})();
