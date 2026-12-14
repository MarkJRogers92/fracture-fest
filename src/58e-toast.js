// ================= ACHIEVEMENT POP-UP =================
// One small card at the top of the screen for each newly earned achievement: from a run (as the report appears) and
// from what an older save already proves (the title, the Gear Shop, the Medical File). One at a time, about 4.5 s each,
// held while the pointer or focus is on it. An achievement that hands over a free Wardrobe item carries Wear it,
// unless a modal dialog is open (everything outside it is inert, and the dialog is where to act). The card is a manual
// popover, so it sits above whatever dialog was open when it appeared.
const Toast = (() => {
  const SHOW_MS = 4500, OUT_MS = 260;
  let el = null, nameEl, lineEl, wearBtn, current = null, waiting = [], shownFor = 0, last = 0, timer = 0, startTimer = 0, dialogs = 0, leaving = null;
  const popover = typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype;
  const still = () => (typeof settings !== 'undefined' && settings.motion) || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const openDialogs = () => document.querySelectorAll('dialog[open]').length;
  const item = id => (typeof Wardrobe !== 'undefined' && id && Wardrobe.ITEMS[id]) || null;

  function build() {
    el = document.createElement('div');
    el.className = 'ach-toast';
    if (popover) el.popover = 'manual';
    el.setAttribute('role', 'status');
    el.innerHTML = '<span class="toast-kicker">Achievement</span><strong class="toast-name"></strong><span class="toast-line"></span><button type="button" class="toast-wear" hidden>Wear it</button>';
    [nameEl, lineEl, wearBtn] = ['.toast-name', '.toast-line', '.toast-wear'].map(sel => el.querySelector(sel));
    wearBtn.addEventListener('click', () => {
      const id = current?.unlocks;
      if (!id) return;
      current = null;
      hide();
      if (typeof wearUnlock === 'function') wearUnlock(id);
    });
    const style = document.createElement('style');
    style.textContent = `
      .ach-toast { position: fixed; inset: auto; top: max(14px, env(safe-area-inset-top)); left: 50%; translate: -50% 0; margin: 0; z-index: 60;
        box-sizing: border-box; width: min(380px, calc(100vw - 24px)); display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 12px; align-items: center;
        padding: 11px 12px 11px 16px; border: 1px solid #527383; border-left: 4px solid #97e7bd; border-radius: 12px; color: #eef7fa; background: #14232e;
        box-shadow: 0 14px 40px #0009; font-family: Inter, system-ui, sans-serif; }
      .ach-toast:not(:popover-open):not(.shown) { display: none; }
      .ach-toast .toast-kicker { grid-column: 1; color: #97e7bd; font: 400 11px/1.2 Bungee, system-ui, sans-serif; letter-spacing: .05em; text-transform: uppercase; }
      .ach-toast .toast-name { grid-column: 1; font-size: 16px; line-height: 1.25; }
      .ach-toast .toast-line { grid-column: 1; color: #c2d0d9; font-size: 13px; line-height: 1.3; }
      .ach-toast .toast-wear { grid-column: 2; grid-row: 1 / span 3; min-height: 42px; padding: 8px 14px; border: 1px solid #97e7bd; border-radius: 8px;
        color: #102018; background: #a5f3e2; font-weight: 800; font-size: 14px; cursor: pointer; }
      .ach-toast .toast-wear:hover, .ach-toast .toast-wear:focus-visible { background: #d3f9f1; }
      .ach-toast .toast-wear[hidden] { display: none; }
      @media (max-width: 560px) { .ach-toast { top: calc(max(14px, env(safe-area-inset-top)) + 52px); } }   /* below Settings */`;
    document.head.append(style);
    document.body.append(el);
    // Track the pointer separately: leaving with one input must not release the other.
    el.addEventListener('pointerenter', () => { el.dataset.held = '1'; hold(); });
    el.addEventListener('pointerleave', () => { delete el.dataset.held; });
    el.addEventListener('focusin', hold);
  }
  function hold() {
    // A visible reward is still actionable during its automatic fade.
    if (!current || !leaving) return;
    leaving.cancel(); leaving = null;
    shownFor = 0; last = performance.now();
    timer = setInterval(tick, 100);
  }
  function raise() {
    // a dialog opened after the card: show the card again so it sits above that dialog, with no second entrance
    if (popover && el.matches(':popover-open')) { el.hidePopover(); el.showPopover(); }
  }
  function show(a) {
    if (!el) build();
    current = a; shownFor = 0; last = performance.now(); delete el.dataset.held;
    const thing = item(a.unlocks), free = thing && thing.price === null;
    nameEl.textContent = a.name;
    lineEl.textContent = thing ? (free ? `${thing.name} is yours in the Wardrobe.` : `The ${thing.name} is now in the Wardrobe.`) : a.blurb || '';
    dialogs = openDialogs();
    wearBtn.hidden = !free || dialogs > 0 || typeof wearUnlock !== 'function';
    el.setAttribute('aria-label', `Achievement: ${a.name}. ${lineEl.textContent}`);
    if (popover) { if (el.matches(':popover-open')) el.hidePopover(); el.showPopover(); } else el.classList.add('shown');
    el.animate(still() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(-18px) scale(.96)' }, { opacity: 1, transform: 'none' }],
      { duration: still() ? 180 : 320, easing: 'cubic-bezier(.2,1.3,.4,1)' });
    if (typeof UI !== 'undefined') UI.sound('step');
    clearInterval(timer);
    timer = setInterval(tick, 100);
  }
  function tick() {
    const now = performance.now();
    // a long stall (a busy first frame, a background tab) counts as at most a quarter second, so the card is seen
    if (!el.dataset.held && !el.contains(document.activeElement) && !document.hidden) shownFor += Math.min(now - last, 250);
    last = now;
    const n = openDialogs();
    if (n > dialogs) { wearBtn.hidden = true; raise(); }
    dialogs = n;
    if (shownFor >= SHOW_MS) hide();
  }
  function hide() {
    clearInterval(timer); timer = 0;
    if (leaving) return;
    const done = () => {
      current = null;
      if (popover) { if (el.matches(':popover-open')) el.hidePopover(); } else el.classList.remove('shown');
      schedule(still() ? 0 : 40);
    };
    if (still()) { done(); return; }
    const out = leaving = el.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(-10px)' }], { duration: OUT_MS, easing: 'ease-in', fill: 'forwards' });
    out.onfinish = () => {
      if (leaving !== out) return;
      leaving = null;
      done();
      out.cancel();
    };
  }
  function schedule(delay) {
    // Keep the next award in the queue until it appears so clear() can cancel it.
    if (current || leaving || startTimer || !waiting.length) return;
    startTimer = setTimeout(() => { startTimer = 0; if (waiting.length) show(waiting.shift()); }, delay);
  }
  // earned: what Stats.record or Stats.sync returned; delay lets a screen arrive before the first card
  function achievements(earned, delay = 0) {
    const list = (Array.isArray(earned) ? earned : []).filter(a => a && a.name);
    if (!list.length) return;
    const blurbs = typeof Stats !== 'undefined' ? Object.fromEntries(Stats.ACHIEVEMENTS.map(a => [a.id, a.blurb])) : {};
    waiting.push(...list.map(a => ({ ...a, blurb: a.blurb ?? blurbs[a.id] })));
    schedule(delay);
  }
  function clear() { waiting = []; clearTimeout(startTimer); startTimer = 0; if (current) { current = null; hide(); } }

  return { achievements, clear, queue: () => waiting.length, visible: () => current ? { name: current.name, wear: el && !wearBtn.hidden } : null };
})();
