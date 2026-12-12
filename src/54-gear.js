// ================= SAFETY GEAR =================
const Gear = (() => {
  const storageKey = 'ff-safety-gear-v1';
  const items = {
    helmet: { name: 'Helmet', coverage: 'Head and concussion protection', costs: [30, 55], factors: [1, 0.72, 0.52] },
    padding: { name: 'Crash Pads', coverage: 'Padded sleeves and trousers protect arms and legs', costs: [35, 60], factors: [1, 0.78, 0.62] },
    armor: { name: 'Body Armor', coverage: 'Padded vest and hip plates protect the torso', costs: [40, 65], factors: [1, 0.78, 0.61] },
    // not armour: deepens the slow motion in the air, so there is longer to steer and brace
    focus: { name: 'Reflex Training', coverage: 'Bullet time in the air: more real seconds to steer and brace', costs: [24, 45], factors: [0.55, 0.42, 0.3], slow: true },
    // not armour either: a snug jacket that catches less of the Daily Drill's and Iron Patient's crosswind
    windbreaker: { name: 'Windbreaker', coverage: 'A snug jacket: crosswinds push you around less', costs: [20, 40], factors: [1, 0.65, 0.4], wind: true },
  };
  const itemList = Object.entries(items);
  const medalReward = { Bronze: 18, Silver: 24, Gold: 32 };
  const milestoneRewards = {
    circuit: { name: 'Safety circuit cleared', credits: 40 },
    gold: { name: 'All-gold circuit', credits: 70 },
  };
  const kits = {
    agile: { name: 'Agile', air: 1.27, impact: 1.12 },
    balanced: { name: 'Balanced', air: 1, impact: 1 },
    armored: { name: 'Armored', air: 0.76, impact: 0.86 },
  };
  let credits = 0, equipped = {}, kit = 'balanced', milestoneClaims = new Set(), careerPaid = {};
  let shop, announce, shopBalance, shopKit, kitButtons, cards, afterPurchase, sessionOnly = false;
  let tabs, panels, tab = null, wardrobePaint = null;   // tab: the last tab used, kept for this session

  function readWallet() {
    if (sessionOnly) return;
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (!saved) return;
      credits = Number.isSafeInteger(saved.credits) && saved.credits >= 0 ? saved.credits : 0;
      equipped = Object.fromEntries(itemList.map(([id]) => [id, [1, 2].includes(saved.equipped?.[id]) ? saved.equipped[id] : 0]));
      kit = Object.hasOwn(kits, saved.kit) ? saved.kit : 'balanced';
      const paid = saved.careerPaid;
      careerPaid = Object.fromEntries(Object.entries(paid && typeof paid === 'object' && !Array.isArray(paid) ? paid : {})
        .filter(([, n]) => Number.isInteger(n) && n > 0 && n <= 3));
      const claims = Array.isArray(saved.milestoneClaims) ? saved.milestoneClaims : [];
      milestoneClaims = new Set(claims.filter(id => Object.hasOwn(milestoneRewards, id)));
    } catch { /* The wallet remains available for the session with storage blocked. */ }
  }
  readWallet();

  function level(id) { return Object.hasOwn(equipped, id) ? equipped[id] : 0; }

  function mitigation(part) {
    const id = part === 'head' ? 'helmet' : part === 'chest' || part === 'pelvis' ? 'armor' : 'padding';
    return items[id].factors[level(id)] * kits[kit].impact;
  }

  function effectLabel(factor, noun) {
    const delta = Math.round((factor - 1) * 100);
    return delta ? `${Math.abs(delta)}% ${delta > 0 ? 'more' : 'less'} ${noun}` : `Standard ${noun}`;
  }

  function refresh() {
    for (const badge of document.querySelectorAll('[data-gear-balance]')) badge.textContent = String(credits);
    if (!shop) return;
    shopBalance.textContent = `${credits} ${credits === 1 ? 'credit' : 'credits'}`;
    if (tab === 'wardrobe') wardrobePaint?.();
    for (const button of kitButtons) button.setAttribute('aria-pressed', String(button.dataset.gearKit === kit));
    shopKit.textContent = `${effectLabel(kits[kit].air, 'air control')} · ${effectLabel(kits[kit].impact, 'impact before gear')}`;
    for (const [id, item] of itemList) {
      const current = level(id), next = item.costs[current];
      const { effect, action } = cards[id];
      const protection = i => item.slow ? `${item.factors[i]}× air speed` : item.wind ? effectLabel(item.factors[i], 'wind push') : effectLabel(item.factors[i] * kits[kit].impact, 'impact');
      effect.textContent = next ? `Current: ${protection(current)} · Next: ${protection(current + 1)}` :
        `Equipped: ${protection(current)}`;
      action.innerHTML = next ? `${current ? 'Upgrade' : 'Buy'} ${icon('coin')}${next}` : 'Maxed out';
      action.setAttribute('aria-label', next ? `${current ? 'Upgrade' : 'Buy'} ${item.name} for ${next} credits` : `${item.name} fully upgraded`);
      action.disabled = !next || credits < next;
    }
  }

  function saveWallet() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ credits, equipped, kit, milestoneClaims: [...milestoneClaims], careerPaid }));
      sessionOnly = false;
    }
    catch { sessionOnly = true; }
    refresh();
  }

  function reward(assessment, progress = 0) {
    if (!assessment.checkpointReached && !(progress >= 0.45)) return 0;
    readWallet();
    const milestones = [];
    for (const id of assessment.milestones ?? []) {
      if (!Object.hasOwn(milestoneRewards, id) || milestoneClaims.has(id)) continue;
      milestoneClaims.add(id);
      milestones.push(milestoneRewards[id]);
    }
    const earned = (assessment.checkpointReached ? 18 : 6) + (assessment.passed ? 8 : 0) +
      (assessment.newBest ? 6 : 0) + (assessment.newMedal ? medalReward[assessment.medal] || 0 : 0) +
      milestones.reduce((sum, milestone) => sum + milestone.credits, 0);
    // The caller may display the one-time awards beside the total it already uses.
    assessment.claimedMilestones = milestones;
    credits += earned;
    saveWallet();
    return earned;
  }

  function buy(id) {
    readWallet();
    const item = items[id], current = level(id), cost = item.costs[current];
    if (!cost || credits < cost) { refresh(); return; }
    credits -= cost;
    equipped[id] = current + 1;
    saveWallet();
    announce.textContent = `${item.name} ${current ? 'upgraded' : 'equipped'}.`;
    if (cards[id].action.disabled) shop.querySelector('.gear-close').focus();
    afterPurchase?.();
  }

  function chooseKit(id) {
    readWallet();
    if (!Object.hasOwn(kits, id) || kit === id) return;
    kit = id;
    saveWallet();
    announce.textContent = `${kits[kit].name} loadout selected.`;
    afterPurchase?.();
  }

  // A dialog's close event is queued. A run or a second visit can already
  // have started by then, so restore the saved outfit before giving up focus.
  function endPreview() {
    shop.classList.remove('peek');
    if (typeof Wardrobe !== 'undefined') Wardrobe.endTryOn();
  }
  function closeShop() {
    if (!shop?.open) return;
    endPreview();
    shop.close();
  }

  function buildShop() {
    shop = document.createElement('dialog');
    shop.className = 'gear-shop';
    shop.setAttribute('aria-labelledby', 'gear-title');
    shop.innerHTML = `<header><h2 id="gear-title">Gear Shop</h2><strong class="gear-wallet"></strong></header>
      <div class="gear-tabs" role="tablist" aria-label="Shop sections">
        <button type="button" role="tab" id="gear-tab-safety" data-gear-tab="safety" aria-controls="gear-panel-safety">Safety Gear</button>
        <button type="button" role="tab" id="gear-tab-wardrobe" data-gear-tab="wardrobe" aria-controls="gear-panel-wardrobe">Wardrobe</button>
      </div>
      <section role="tabpanel" id="gear-panel-safety" data-gear-panel="safety" aria-labelledby="gear-tab-safety">
      <fieldset class="gear-kit"><legend>Safety loadout</legend>
        <div>${Object.entries(kits).map(([id, profile]) => `<button type="button" class="quiet" data-gear-kit="${id}">${profile.name}</button>`).join('')}</div>
        <p id="gear-kit-effect"></p>
      </fieldset>
      <p>Switch loadouts for free. Purchased gear works with every loadout.</p>
      <div class="gear-items">${itemList.map(([id, item]) => `<article class="gear-card" data-gear-card="${id}">
        <div><h3>${item.name}</h3><p>${item.coverage}</p><p class="gear-effect"></p></div>
        <button type="button" class="quiet"></button>
      </article>`).join('')}</div>
      </section>
      <section role="tabpanel" id="gear-panel-wardrobe" data-gear-panel="wardrobe" aria-labelledby="gear-tab-wardrobe" hidden></section>
      <footer><p class="gear-receipt" role="status"></p><button type="button" class="quiet gear-close" autofocus>Done</button></footer>`;
    shopBalance = shop.querySelector('.gear-wallet');
    announce = shop.querySelector('.gear-receipt');
    shopKit = shop.querySelector('#gear-kit-effect');
    kitButtons = [...shop.querySelectorAll('[data-gear-kit]')];
    for (const button of kitButtons) button.addEventListener('click', () => chooseKit(button.dataset.gearKit));
    cards = Object.fromEntries(itemList.map(([id]) => {
      const card = shop.querySelector(`[data-gear-card="${id}"]`), action = card.querySelector('button');
      action.addEventListener('click', () => buy(id));
      return [id, { effect: card.querySelector('.gear-effect'), action }];
    }));
    tabs = [...shop.querySelectorAll('[data-gear-tab]')];
    panels = Object.fromEntries([...shop.querySelectorAll('[data-gear-panel]')].map(panel => [panel.dataset.gearPanel, panel]));
    for (const button of tabs) {
      button.addEventListener('click', () => showTab(button.dataset.gearTab));
      button.addEventListener('keydown', event => {
        const step = { ArrowLeft: -1, ArrowRight: 1, Home: -tabs.length, End: tabs.length }[event.key];
        if (!step) return;
        event.preventDefault();
        const at = Math.max(0, Math.min(tabs.length - 1, tabs.indexOf(button) + step));
        showTab(tabs[at].dataset.gearTab); tabs[at].focus();
      });
    }
    shop.querySelector('.gear-close').addEventListener('click', closeShop);
    shop.addEventListener('cancel', endPreview);
    shop.addEventListener('keydown', event => event.stopPropagation());
    shop.addEventListener('close', () => {
      if (shop.open) return; // stale event from a previous visit
      afterPurchase = undefined;
      endPreview(); // also handles a native close outside the controls
      if (typeof Outfits !== 'undefined') Outfits.apply();
    });

    const style = document.createElement('style');
    style.textContent = `
      .gear-shop { box-sizing: border-box; width: min(460px, calc(100vw - 24px)); max-height: calc(100dvh - 24px); padding: 18px; border: 1px solid #527383; border-radius: 14px; color: #eef7fa; background: #14232e; box-shadow: 0 20px 60px #0008; }
      .gear-shop::backdrop { background: #070f19bb; backdrop-filter: blur(3px); }
      .gear-shop header, .gear-shop footer { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
      .gear-shop h2 { margin: 0; color: #a5f3e2; font: 400 20px/1.1 Bungee, system-ui, sans-serif; }
      .gear-shop .gear-wallet { border-radius: 6px; padding: 5px 8px; color: #c5f4ec; background: #24453f; font-size: 12px; white-space: nowrap; }
      .gear-shop p { margin: 8px 0 0; color: #c2d0d9; font-size: 12px; line-height: 1.45; }
      .gear-kit { min-inline-size: 0; margin: 13px 0 0; padding: 9px; border: 1px solid #59747f; border-radius: 8px; }
      .gear-kit legend { padding: 0 5px; font-size: 12px; font-weight: 800; }
      .gear-kit > div { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; }
      .gear-kit button { min-height: 38px; padding: 6px 2px; color: #e0eeef; background: #253745; font-size: 12px; }
      .gear-kit button[aria-pressed="true"] { border-color: #a5f3e2; color: #162822; background: #a5f3e2; }
      #gear-kit-effect { color: #a5f3e2; }
      .gear-shop .gear-items { margin: 12px 0; }
      .gear-shop .gear-card { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 10px; border-top: 1px solid #3b5361; padding: 10px 0; }
      .gear-shop h3 { margin: 0; font-size: 15px; }
      .gear-shop .gear-card p { margin-top: 3px; }
      .gear-shop .gear-card .gear-effect, .gear-shop .gear-receipt { color: #a5f3e2; }
      .gear-shop .gear-card button { min-width: 94px; min-height: 42px; border-color: #72beab; color: #162822; background: #a5f3e2; }
      .gear-shop .gear-card button:not(:disabled):hover { background: #d3f9f1; }
      .gear-shop .gear-card button:disabled { color: #a5afbd; background: #27343f; border-color: #415362; cursor: default; }
      .gear-shop .gear-close { min-height: 40px; }
      /* 1.49: a Wardrobe row's joke line shows only on the row you are on or trying, so the list scans as names and prices
         (Safety Gear keeps its lines: they say what each item protects) */
      .gear-shop .ward-row .desc { display: none; }
      .gear-shop .ward-row:focus-within .desc, .gear-shop:not(:has(.ward-row:focus-within)) .ward-row:hover .desc,
      .gear-shop:not(:has(.ward-row:focus-within, .ward-row:hover)) .ward-row.trying .desc { display: block; }
      .gear-shop .gear-card button .ico, .ward-act .ico { width: 1em; height: 1em; margin: 0 2px 0 3px; vertical-align: -2px; }
      .gear-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; margin: 12px 0 0; padding: 3px; border-radius: 9px; background: #0d1820; }
      .gear-tabs button { min-height: 36px; border: 0; border-radius: 7px; color: #c2d0d9; background: transparent; font-weight: 800; font-size: 13px; }
      .gear-tabs button[aria-selected="true"] { color: #162822; background: #a5f3e2; }
      .gear-tabs button:focus-visible { outline: 2px solid #ffd45d; outline-offset: 1px; }
      .gear-shop.wardrobe::backdrop { background: #070f1940; backdrop-filter: none; }
      @media (min-width: 641px) { .gear-shop.wardrobe { margin-right: 24px; } }
      .ward-intro { margin-top: 10px !important; }
      #ward-preview { display: none; width: 100%; min-height: 38px; margin-top: 8px; font-size: 12px; }
      @media (max-width: 640px) { #ward-preview { display: block; } }
      .gear-shop .ward-head { margin: 14px 0 2px; color: #a5f3e2; font: 400 13px/1.2 Bungee, system-ui, sans-serif; letter-spacing: .02em; }
      .ward-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 8px; border-top: 1px solid #2d4350; padding: 5px 0; }
      .ward-row:first-child { border-top: 0; }
      .ward-try { display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: 8px; align-items: center; min-height: 44px; padding: 5px 8px; border: 1px solid transparent; border-radius: 8px; color: #eef7fa; background: none; text-align: left; cursor: pointer; }
      .ward-try b { grid-column: 2; font-size: 14px; }
      .ward-try span { grid-column: 2; color: #9fb3bf; font-size: 12px; line-height: 1.35; }
      .ward-try:hover { background: #1c3140; }
      .ward-try[aria-pressed="true"] { border-color: #3f6a74; background: #1a3038; }
      .ward-row.trying .ward-try { border-color: #ffd45d; background: #2c2a1c; }
      .ward-swatch { grid-row: 1 / span 2; width: 16px; height: 16px; border-radius: 50%; background: var(--swatch); box-shadow: 0 0 8px var(--swatch); }
      .ward-act { min-width: 92px; min-height: 40px; padding: 6px 10px; border-color: #72beab; color: #162822; background: #a5f3e2; font-size: 12px; }
      .ward-act:not(:disabled):hover { background: #d3f9f1; }
      .ward-act.wearing { color: #a5f3e2; background: #1d3a36; border-color: #3e7a6e; }
      .ward-act:disabled { color: #a5afbd; background: #27343f; border-color: #415362; cursor: default; max-width: 132px; white-space: normal; line-height: 1.2; }
      .gear-shop.peek { opacity: 0; pointer-events: none; transition: opacity .15s; }
      .gear-shop.peek::backdrop { background: transparent; }
    `;
    document.head.append(style);
    document.body.append(shop);
  }

  function showTab(which) {
    tab = which === 'wardrobe' && typeof Wardrobe !== 'undefined' ? 'wardrobe' : 'safety';
    for (const button of tabs) {
      const on = button.dataset.gearTab === tab;
      button.setAttribute('aria-selected', String(on)); button.tabIndex = on ? 0 : -1;
    }
    for (const [id, panel] of Object.entries(panels)) panel.hidden = id !== tab;
    shop.classList.toggle('wardrobe', tab === 'wardrobe');
    if (tab === 'wardrobe' && !wardrobePaint) wardrobePaint = Wardrobe.bindPanel(panels.wardrobe, announce, () => shop);
    announce.textContent = '';
    refresh();
  }

  // tab: 'safety' or 'wardrobe'; without one, the last tab used, or the Wardrobe outside Safety and Career
  function open(onChange, which) {
    if (!shop) buildShop();
    if (shop.open) return;
    readWallet();
    afterPurchase = typeof onChange === 'function' ? onChange : undefined;
    // achievements an older save already proves (an Iron Patient best, the gold circuit) unlock their Wardrobe items here
    const earned = typeof Stats !== 'undefined' ? Stats.sync() : [];
    const inSafety = typeof isSafety === 'function' && isSafety(), inCareer = typeof Career !== 'undefined' && Career.active;
    showTab(which ?? tab ?? (!inSafety && !inCareer ? 'wardrobe' : 'safety'));
    shop.showModal();
    // start at the top, on the open tab: Done's autofocus would scroll a phone to the bottom of the list
    shop.scrollTop = 0;
    tabs.find(button => button.dataset.gearTab === tab)?.focus({ preventScroll: true });
    UI.sound('open'); UI.arrive(shop);
    if (earned.length && typeof Toast !== 'undefined') Toast.achievements(earned, 200);
  }

  addEventListener('storage', event => {
    if (sessionOnly || event.key !== storageKey) return;
    if (event.newValue === null) { credits = 0; equipped = {}; kit = 'balanced'; milestoneClaims.clear(); careerPaid = {}; }
    else readWallet();
    refresh();
  });

  // The balance and its receipt are committed in the same write. A Career save can be
  // retried independently after either key fails, even if the credits have been spent.
  function settleCareer(stars, legacyPaid, unit) {
    readWallet();
    let earned = 0, changed = false;
    for (const [id, best] of Object.entries(stars)) {
      const previous = Math.max(careerPaid[id] || 0, legacyPaid[id] || 0);
      earned += Math.max(0, best - previous) * unit;
      const paid = Math.max(best, previous);
      if (paid > (careerPaid[id] || 0)) { careerPaid[id] = paid; changed = true; }
    }
    credits += earned;
    if (changed || sessionOnly) saveWallet();
    return { earned, paid: careerPaid };
  }

  // the Wardrobe's purchases: true once the credits are taken and saved, false (and nothing written) otherwise
  function spend(cost) {
    if (!Number.isSafeInteger(cost) || cost <= 0) return false;
    readWallet();
    if (credits < cost) { refresh(); return false; }
    credits -= cost;
    saveWallet();
    return true;
  }

  // extra credits for skills and gauntlet progress, on top of reward()
  function grant(n) { if (!(n > 0)) return 0; readWallet(); credits += Math.round(n); saveWallet(); return Math.round(n); }
  return { level, mitigation, reward, grant, spend, settleCareer, open, balance: () => credits, airControl: () => kits[kit].air, airSlow: () => items.focus.factors[level('focus')], windResist: () => items.windbreaker.factors[level('windbreaker')],
    kitName: () => kits[kit].name, isOpen: () => Boolean(shop?.open), close: closeShop, tab: () => shop?.open ? tab : null };
})();
