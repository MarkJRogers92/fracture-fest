// ================= WARDROBE =================
// Cosmetics bought with Gear credits: a hat, a back prop and an x-ray film tint. They change the look and
// nothing else. Outfits (59i-outfits.js) puts them on the rider; the Gear Shop shows them on its Wardrobe tab.
const Wardrobe = (() => {
  const KEY = 'ff-wardrobe-v1';
  const SLOTS = ['hat', 'back', 'film'];
  const ITEMS = {
    cap: { slot: 'hat', name: 'Hospital Cap', blurb: 'Paper. Breathable. Protects nothing.', price: 60 },
    cone: { slot: 'hat', name: 'Traffic Cone', blurb: 'Borrowed from a closed lane. Nobody asked.', price: 80 },
    dome: { slot: 'hat', name: 'Crash Test Dummy Dome', blurb: 'Yellow and black, for the cameras.', price: 120 },
    visor: { slot: 'hat', name: 'Stunt Visor', blurb: 'Mirrored. You look fast standing still.', price: 150 },
    crown: { slot: 'hat', name: 'Golden Crown', blurb: 'For the chief of the crash ward.', price: 350, unlock: { rank: 10, achievement: 'complete-skeleton' }, model: 'meshy-crown-glb' },
    bandage: { slot: 'hat', name: 'Head Bandage', blurb: 'Earned the hard way. Ten bones of it.', price: null, unlock: { achievement: 'bone-collector' } },
    halo: { slot: 'hat', name: 'Ortho Halo', blurb: 'Four pins, one crown of steel.', price: null, unlock: { achievement: 'iron-patient' } },
    iv: { slot: 'back', name: 'IV Drip Pole', blurb: 'Stays hydrated through every landing.', price: 140 },
    wings: { slot: 'back', name: 'Cardboard Wings', blurb: 'Lift not included. Tape very much included.', price: 160 },
    rocket: { slot: 'back', name: 'Rocket Pack', blurb: 'Sparks when you bail. Thrust sold separately.', price: 240, model: 'meshy-rocket-glb' },
    cape: { slot: 'back', name: 'Hospital Gown Cape', blurb: 'Open at the back, as is tradition.', price: null, unlock: { achievement: 'every-ride' } },
    navy: { slot: 'film', name: 'Classic Navy', blurb: 'The film the ward has always used.', price: 0 },
    phosphor: { slot: 'film', name: 'Phosphor Green', blurb: 'An old monitor in a dark basement.', price: 120 },
    amber: { slot: 'film', name: 'Thermal Amber', blurb: 'Every bone glows like a hot coal.', price: 180 },
    noir: { slot: 'film', name: 'High-Contrast Noir', blurb: 'Black and white, with the break in red.', price: 200 },
  };
  const ACHIEVEMENT_NAMES = { 'complete-skeleton': 'Complete Skeleton', 'bone-collector': 'Bone Collector', 'iron-patient': 'Iron Patient', 'every-ride': 'Every Ride' };
  const EMPTY = () => ({ hat: null, back: null, film: 'navy' });

  let owned = new Set(['navy']), equipped = EMPTY(), trying = {}, sessionOnly = false;
  const listeners = [];

  const isItem = id => typeof id === 'string' && Object.hasOwn(ITEMS, id);
  function unlocked(id) {
    if (!isItem(id)) return false;
    const rule = ITEMS[id].unlock;
    if (!rule) return true;
    if (rule.rank !== undefined && typeof Rank !== 'undefined' && Rank.index() >= rule.rank) return true;
    return Boolean(rule.achievement && typeof Stats !== 'undefined' && Stats.has(rule.achievement));
  }
  // an unpriced item is owned the moment its achievement unlocks it
  const has = id => isItem(id) && (owned.has(id) || (ITEMS[id].price === null && unlocked(id)));
  const fits = (id, slot) => id === null ? slot !== 'film' : isItem(id) && ITEMS[id].slot === slot;

  function read() {
    if (sessionOnly) return;
    owned = new Set(['navy']); equipped = EMPTY();
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return;
      if (Array.isArray(saved.owned)) for (const id of saved.owned) if (isItem(id)) owned.add(id);
      const want = saved.equipped && typeof saved.equipped === 'object' ? saved.equipped : {};
      for (const slot of SLOTS) if (want[slot] !== undefined && fits(want[slot], slot) && (want[slot] === null || has(want[slot]))) equipped[slot] = want[slot];
    } catch { /* a broken save falls back to nothing owned */ }
  }
  read();

  function write() {
    try { localStorage.setItem(KEY, JSON.stringify({ owned: [...owned], equipped })); sessionOnly = false; }
    catch { sessionOnly = true; }   // keep this session's purchases in memory
  }
  const notify = () => { for (const fn of listeners) { try { fn(); } catch (error) { console.error(error); } } };

  const worn = () => ({ ...equipped, ...trying });
  const saved = () => ({ ...equipped });

  function buy(id) {
    if (!isItem(id)) return 'locked';
    read();
    const item = ITEMS[id];
    if (has(id)) return 'owned';
    if (item.price === null || !unlocked(id)) return 'locked';
    if (!Gear.spend(item.price)) return 'short';
    owned.add(id);
    equipped[item.slot] = id;
    delete trying[item.slot];
    write();
    notify();
    return 'bought';
  }

  function wear(id, slot) {
    read();
    if (!SLOTS.includes(slot) || !fits(id, slot) || (id !== null && !has(id))) return false;
    equipped[slot] = id;
    delete trying[slot];
    write();
    notify();
    return true;
  }

  function tryOn(id) {
    if (!isItem(id)) return;
    const { slot } = ITEMS[id];
    if (equipped[slot] === id) delete trying[slot];
    else trying[slot] = id;
    notify();
  }
  function endTryOn() {
    if (!Object.keys(trying).length) return;
    trying = {};
    notify();
  }

  // what stands between the player and an item, in words; null once it can be bought or worn
  function lockText(id) {
    if (unlocked(id)) return null;
    const rule = ITEMS[id].unlock;
    if (rule.rank !== undefined) return typeof Rank !== 'undefined' ? `Reach ${Rank.RANKS?.[rule.rank]?.[0] ?? 'Chief of Crash'}` : 'Reach Chief of Crash';
    return `Earn ${ACHIEVEMENT_NAMES[rule.achievement] ?? 'an achievement'}`;
  }

  addEventListener('storage', event => {
    if (sessionOnly || event.key !== KEY) return;
    read();
    notify();
  });

  return {
    KEY, SLOTS, ITEMS, owned: has, unlocked, lockText, worn, saved, buy, wear, tryOn, endTryOn,
    onChange: fn => { if (typeof fn === 'function') listeners.push(fn); },
    trying: () => ({ ...trying }),
  };
})();
