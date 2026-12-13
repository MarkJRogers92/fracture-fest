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
    victory: { slot: 'hat', name: 'Victory Lap Helmet', blurb: 'Racing stripes and matching No. 05 cart plates. Looks only.', price: null, unlock: { finishers: 5 } },
    iv: { slot: 'back', name: 'IV Drip Pole', blurb: 'Stays hydrated through every landing.', price: 140 },
    wings: { slot: 'back', name: 'Cardboard Wings', blurb: 'Lift not included. Tape very much included.', price: 160 },
    rocket: { slot: 'back', name: 'Rocket Pack', blurb: 'Sparks when you bail. Thrust sold separately.', price: 240, model: 'meshy-rocket-glb' },
    cape: { slot: 'back', name: 'Hospital Gown Cape', blurb: 'Open at the back, as is tradition.', price: null, unlock: { achievement: 'every-ride' } },
    scarf: { slot: 'back', name: 'Checkered Scarf', blurb: 'Cross the finish line. Keep the flag.', price: null, unlock: { finishers: 1 } },
    navy: { slot: 'film', name: 'Classic Navy', blurb: 'The film the ward has always used.', price: 0 },
    phosphor: { slot: 'film', name: 'Phosphor Green', blurb: 'An old monitor in a dark basement.', price: 120 },
    amber: { slot: 'film', name: 'Thermal Amber', blurb: 'Every bone glows like a hot coal.', price: 180 },
    noir: { slot: 'film', name: 'High-Contrast Noir', blurb: 'Black and white, with the break in red.', price: 200 },
  };
  const ACHIEVEMENT_NAMES = { 'complete-skeleton': 'Complete Skeleton', 'bone-collector': 'Bone Collector', 'iron-patient': 'Iron Patient', 'every-ride': 'Every Ride' };
  const EMPTY = () => ({ hat: null, back: null, film: 'navy' });

  let owned = new Set(['navy']), equipped = EMPTY(), trying = {}, sessionOnly = false;
  const listeners = [];
  let leavePeek = null;

  const isItem = id => typeof id === 'string' && Object.hasOwn(ITEMS, id);
  function finishers() {
    // The first read of equipped items happens before Hall has initialized.
    try { return Hall.unlocked(); } catch {}
    try {
      const medals = JSON.parse(localStorage.getItem('ff-hall-v1'))?.medals;
      if (medals && typeof medals === 'object' && !Array.isArray(medals)) return Object.keys(medals).length;
    } catch {}
    return 0;
  }
  function unlocked(id) {
    if (!isItem(id)) return false;
    const rule = ITEMS[id].unlock;
    if (!rule) return true;
    if (rule.finishers) return finishers() >= rule.finishers;
    // Rank and Stats load after this module: while the page is still starting up they cannot be asked yet
    const ask = fn => { try { return fn(); } catch { return false; } };
    if (rule.rank !== undefined && ask(() => typeof Rank !== 'undefined' && Rank.index() >= rule.rank)) return true;
    return Boolean(rule.achievement && ask(() => typeof Stats !== 'undefined' && Stats.has(rule.achievement)));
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
      if (Array.isArray(saved.owned)) for (const id of saved.owned) if (isItem(id) && !ITEMS[id].unlock?.finishers) owned.add(id);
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
    leavePeek?.();
    if (!Object.keys(trying).length) return;
    trying = {};
    notify();
  }

  // what stands between the player and an item, in words; null once it can be bought or worn
  function lockText(id) {
    if (unlocked(id)) return null;
    const rule = ITEMS[id].unlock;
    if (rule.finishers) return rule.finishers === 1 ? 'Find a finisher' : 'Find 5 finishers';
    if (rule.rank !== undefined) return typeof Rank !== 'undefined' ? `Reach ${Rank.RANKS?.[rule.rank]?.[0] ?? 'Chief of Crash'}` : 'Reach Chief of Crash';
    return `Earn ${ACHIEVEMENT_NAMES[rule.achievement] ?? 'an achievement'}`;
  }

  // ---------- the Gear Shop's Wardrobe tab ----------
  const SECTIONS = [['hat', 'Hats'], ['back', 'On your back'], ['film', 'X-ray film']];
  const FILM_SWATCH = { navy: '#4a86ff', phosphor: '#5be37a', amber: '#ff9e3d', noir: '#e8e8e8' };
  const esc = text => String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function panelHTML() {
    return `<p class="ward-intro">Looks only: nothing here changes a crash. Select an item to try it on.</p>
      <button type="button" class="quiet" id="ward-preview">Preview on the rider</button>
      ${SECTIONS.map(([slot, title]) => `<h3 class="ward-head">${title}</h3><div class="ward-list">${Object.entries(ITEMS).filter(([, item]) => item.slot === slot).map(([id, item]) => `
        <article class="ward-row" data-ward="${id}">
          <button type="button" class="ward-try">${slot === 'film' ? `<i class="ward-swatch" style="--swatch:${FILM_SWATCH[id]}"></i>` : ''}<b>${esc(item.name)}</b><span class="desc">${esc(item.blurb)}</span></button>
          <button type="button" class="quiet ward-act"></button>
        </article>`).join('')}</div>`).join('')}`;
  }
  // fills the panel and wires it; returns the function that repaints its buttons
  function bindPanel(panel, announce, dialog = () => panel.closest('dialog')) {
    panel.innerHTML = panelHTML();
    const say = text => { if (announce) announce.textContent = text; };
    const rows = Object.fromEntries([...panel.querySelectorAll('[data-ward]')].map(row => [row.dataset.ward, row]));
    function paint() {
      read();
      const now = worn(), wallet = typeof Gear !== 'undefined' ? Gear.balance() : 0;
      for (const [id, row] of Object.entries(rows)) {
        const item = ITEMS[id], act = row.querySelector('.ward-act'), wearing = equipped[item.slot] === id;
        let text, label, disabled = false;
        if (wearing) { text = 'Wearing'; label = item.slot === 'film' ? `${item.name}: in use` : `Take off ${item.name}`; disabled = item.slot === 'film'; }
        else if (has(id)) { text = 'Wear'; label = `Wear ${item.name}`; }
        else if (lockText(id)) { text = icon('lock') + lockText(id); label = `${item.name}: locked. ${lockText(id)}`; disabled = true; }
        else { text = `Buy ${icon('coin')}${item.price}`; label = `Buy ${item.name} for ${item.price} credits`; disabled = wallet < item.price; }
        act.innerHTML = text; act.setAttribute('aria-label', label); act.disabled = disabled;
        act.classList.toggle('wearing', wearing);
        row.classList.toggle('trying', now[item.slot] === id && !wearing);
        row.querySelector('.ward-try').setAttribute('aria-pressed', String(now[item.slot] === id));
      }
    }
    for (const [id, row] of Object.entries(rows)) {
      const item = ITEMS[id];
      row.querySelector('.ward-try').addEventListener('click', () => {
        tryOn(id);
        const action = has(id) ? 'Wear it to keep it on' : lockText(id) || 'Buy to keep it';
        say(equipped[item.slot] === id ? `Wearing ${item.name}.` : `Trying on ${item.name}. ${action}.`);
      });
      row.querySelector('.ward-act').addEventListener('click', () => {
        if (equipped[item.slot] === id) { if (item.slot !== 'film' && wear(null, item.slot)) say(`${item.name} taken off.`); return; }
        if (has(id)) { if (wear(id, item.slot)) say(`Wearing ${item.name}.`); return; }
        const result = buy(id);
        say(result === 'bought' ? `${item.name} bought. You're wearing it.` : result === 'short' ? 'Not enough credits yet.' : '');
        if (result === 'bought' && typeof UI !== 'undefined') UI.sound('step');
      });
    }
    // phones: hide the dialog to look at the rider, until the next touch or key
    const preview = panel.querySelector('#ward-preview');
    preview.addEventListener('click', event => {
      const shop = dialog(); if (!shop) return;
      event.stopPropagation();
      leavePeek?.();
      shop.classList.add('peek');
      const back = leavePeek = () => {
        shop.classList.remove('peek');
        removeEventListener('pointerdown', back, true);
        removeEventListener('keydown', back, true);
        leavePeek = null;
      };
      // The opening press already happened. Listen now so the next input
      // works even if it arrives before a zero-delay timer would fire.
      addEventListener('pointerdown', back, true);
      addEventListener('keydown', back, true);
    });
    listeners.push(paint);
    paint();
    return paint;
  }

  addEventListener('storage', event => {
    if (sessionOnly || event.key !== KEY) return;
    read();
    notify();
  });

  return {
    KEY, SLOTS, ITEMS, reload: () => { read(); notify(); }, owned: has, unlocked, lockText, worn, saved, buy, wear, tryOn, endTryOn, panelHTML, bindPanel,
    onChange: fn => { if (typeof fn === 'function') listeners.push(fn); },
    trying: () => ({ ...trying }),
  };
})();
