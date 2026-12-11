// ================= MENU FEEDBACK & CONTROLLER NAVIGATION =================
// Synth sounds for menus (on the dry bus, so slow motion never muffles them), hover and click feedback for
// every button, and spatial focus navigation so a controller can reach anything a mouse can: the d-pad or left
// stick moves between controls, A presses, B goes back, and left/right adjusts selects and sliders.
// one icon from the sprite in the page head (drawn in code, coloured by currentColor); a label stays for screen readers
function icon(name, { label } = {}) {
  return `<svg class="ico" aria-hidden="true"><use href="#i-${name}"/></svg>${label ? `<span class="vh">${label}</span>` : ''}`;
}

const UI = (() => {
  const SOUNDS = {
    hover: () => blip('triangle', 1350, 1180, 0.03, 0.035),
    click: () => { blip('square', 560, 380, 0.035, 0.05); blip('triangle', 1120, 1060, 0.04, 0.06, 0.018); },
    toggle: () => { blip('triangle', 760, 760, 0.045, 0.05); blip('triangle', 1140, 1140, 0.04, 0.07, 0.05); },
    back: () => blip('triangle', 760, 330, 0.05, 0.1),
    open: () => { hiss(1600, 0.05, 0.12); blip('sine', 420, 840, 0.06, 0.12); },
    close: () => { hiss(900, 0.04, 0.1); blip('sine', 700, 380, 0.05, 0.1); },
    start: () => { thump(0.55); hiss(2600, 0.25, 0.08); for (const [f, d] of [[392, 0], [523, 0.07], [659, 0.14], [784, 0.21]]) blip('square', f, f, 0.05, 0.22, d + 0.04); },
    tick: () => blip('square', 1800 + Math.random() * 300, 1500, 0.025, 0.025),
    stamp: () => { thump(0.9); hiss(700, 0.35, 0.16); blip('square', 140, 60, 0.12, 0.14); },
    record: () => { for (const [i, f] of [523, 659, 784, 1046, 1318].entries()) blip('triangle', f, f, 0.08, 0.32, i * 0.075); hiss(5200, 0.06, 0.6); },
    step: () => { blip('sine', 988, 980, 0.07, 0.35); blip('sine', 1480, 1470, 0.05, 0.45, 0.07); },
    deny: () => { blip('square', 220, 200, 0.05, 0.08); blip('square', 180, 160, 0.05, 0.1, 0.09); },
  };
  let lastSound = 0, lastKind = '';
  function sound(kind) {
    if (!AU.ctx || AU.ctx.state !== 'running') return;
    const now = performance.now();
    if (kind === lastKind && now - lastSound < (kind === 'tick' ? 28 : 45)) return;
    lastSound = now; lastKind = kind;
    try { SOUNDS[kind]?.(); } catch {}
  }
  function bus() { return AU.dry || AU.out; }
  function blip(type, f0, f1, peak, dec, delay = 0) {
    const C = AU.ctx, t = C.currentTime + delay, o = C.createOscillator(), g = C.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + dec);
    o.connect(g); g.connect(bus()); AU.env(g, t, 0.003, peak, dec); o.start(t); o.stop(t + dec + 0.05);
  }
  function hiss(f, peak, dec) {
    const C = AU.ctx, t = C.currentTime, s = C.createBufferSource(), fl = C.createBiquadFilter(), g = C.createGain();
    s.buffer = AU.noise; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = 0.9;
    s.connect(fl); fl.connect(g); g.connect(bus()); AU.env(g, t, 0.004, peak, dec); s.start(t, Math.random()); s.stop(t + dec + 0.05);
  }
  function thump(k) { blip('sine', 150, 40, 0.5 * k, 0.22); hiss(220, 0.4 * k, 0.12); }

  // ---------- mouse and keyboard feedback ----------
  const CONTROL = 'button, select, input, summary, a[href], [data-ui]';
  let hovered = null;
  document.addEventListener('pointerover', event => {
    const el = event.target.closest?.(CONTROL);
    if (el === hovered) return;
    hovered = el;
    if (el && !el.disabled && event.pointerType === 'mouse') sound('hover');
  });
  document.addEventListener('click', event => {
    const el = event.target.closest?.('button, summary');
    if (!el || el.dataset.silent != null) return;
    sound(el.disabled ? 'deny' : el.matches('.back, [data-back]') ? 'back' : 'click');
  }, true);
  document.addEventListener('change', event => { if (event.target.matches?.('select, input[type=checkbox]')) sound('toggle'); }, true);
  document.addEventListener('input', event => { if (event.target.matches?.('input[type=range]')) sound('tick'); }, true);
  document.addEventListener('focusin', event => { if (padMode && event.target.matches?.(CONTROL)) sound('hover'); });

  // ---------- controller focus navigation ----------
  let padMode = false;
  function setPadMode(on) {
    if (on === padMode) return;
    padMode = on; document.body.classList.toggle('pad-nav', on);
  }
  addEventListener('pointermove', event => { if (event.movementX || event.movementY) setPadMode(false); }, { passive: true });
  addEventListener('pointerdown', () => setPadMode(false), { passive: true });

  const visible = el => el && !el.hidden && !el.classList.contains('hidden') && el.getClientRects().length > 0;
  function container() {
    const dialogs = [...document.querySelectorAll('dialog[open]')];
    if (dialogs.length) return dialogs.at(-1);
    const replay = document.getElementById('ff-replay');
    if (visible(replay)) return replay;
    const tut = document.getElementById('tutorial-card');
    if (visible(tut) && tut.classList.contains('modal')) return tut;
    for (const id of ['report', 'title']) { const el = document.getElementById(id); if (visible(el) && !el.inert) return el; }
    return null;
  }
  function focusables(root) {
    return [...root.querySelectorAll('button, select, input:not([type=hidden]), summary, a[href], [data-ui]')].filter(el =>
      !el.disabled && !el.closest('[hidden], [inert]') && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden');
  }
  function focus(el) {
    if (!el) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function move(dx, dy) {
    const root = container(); if (!root) return false;
    const list = focusables(root); if (!list.length) return false;
    const current = document.activeElement;
    if (!list.includes(current)) { focus(preferred(root, list)); return true; }
    const a = current.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best = null, bestScore = Infinity;
    for (const el of list) {
      if (el === current) continue;
      const b = el.getBoundingClientRect();
      // distance from the nearest edges, so wide buttons next to narrow chips still line up
      const ex = Math.max(b.left - a.right, a.left - b.right, 0), ey = Math.max(b.top - a.bottom, a.top - b.bottom, 0);
      const bx = b.left + b.width / 2, by = b.top + b.height / 2;
      const along = dx ? (bx - ax) * dx : (by - ay) * dy;
      if (along <= 2) continue;
      const gap = dx ? ex : ey, across = dx ? ey + Math.abs(by - ay) * 0.15 : ex + Math.abs(bx - ax) * 0.08;
      const score = gap + along * 0.1 + across * 3;
      if (score < bestScore) { bestScore = score; best = el; }
    }
    if (best) focus(best);
    else if (!(dy && scroll(root, dy))) sound('deny');
    return true;
  }
  // nothing further that way: a long dialog (the Medical File, the Gear Shop) scrolls instead, so a controller reads it all
  function scroll(root, dy) {
    const before = root.scrollTop;
    root.scrollBy({ top: dy * Math.max(80, root.clientHeight * 0.6), behavior: 'instant' });
    return root.scrollTop !== before;
  }
  function preferred(root, list = focusables(root)) {
    return root.querySelector('[data-pad-default]:not([disabled]):not([hidden])') && list.find(el => el.matches('[data-pad-default]')) ||
      list.find(el => el.matches('.btn')) || list[0];
  }
  function adjust(dir) {
    const el = document.activeElement;
    if (el?.matches('select')) {
      const options = [...el.options]; let i = el.selectedIndex;
      for (let n = 0; n < options.length; n++) { i = (i + dir + options.length) % options.length; if (!options[i].disabled) break; }
      if (i === el.selectedIndex) return true;
      el.selectedIndex = i; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }
    if (el?.matches('input[type=range]')) {
      const step = el.id === 'replay-time' ? 0.25 : Number(el.step) || 1;
      el.value = clamp(Number(el.value) + dir * step, Number(el.min), Number(el.max));
      el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }
    return false;
  }
  function press() {
    const root = container(); if (!root) return false;
    const el = document.activeElement;
    if (!root.contains(el) || !focusables(root).includes(el)) return false;
    if (el.matches('select')) return adjust(1);
    if (el.matches('input[type=range]')) return true;
    el.click();
    return true;
  }
  // a held direction repeats after a short delay, like a keyboard
  let heldDir = '', repeatAt = 0;
  function direction(pad, pressed) {
    const x = pad.axes[0] || 0, y = pad.axes[1] || 0;
    if (pressed[12]) return 'up'; if (pressed[13]) return 'down'; if (pressed[14]) return 'left'; if (pressed[15]) return 'right';
    if (Math.max(Math.abs(x), Math.abs(y)) < 0.55) return '';
    return Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up');
  }
  // Runs every frame while a menu is open. Returns true when it used the input, so the game ignores it.
  function pad(padState, pressed, just) {
    const root = container(); if (!root) { heldDir = ''; return false; }
    const dir = direction(padState, pressed), now = performance.now();
    let step = '';
    if (dir !== heldDir) { heldDir = dir; if (dir) { step = dir; repeatAt = now + 360; } }
    else if (dir && now >= repeatAt) { step = dir; repeatAt = now + 105; }
    if (step || pressed.some(Boolean)) setPadMode(true);
    if (step) {
      const el = document.activeElement;
      const sideways = step === 'left' || step === 'right';
      if (!(sideways && root.contains(el) && adjust(step === 'right' ? 1 : -1))) {
        move(sideways ? (step === 'right' ? 1 : -1) : 0, sideways ? 0 : (step === 'down' ? 1 : -1));
      }
    }
    return Boolean(step) || just(0);
  }
  // focus the menu's main button when a controller user arrives on a new screen
  function arrive(root) {
    if (!padMode || !root) return;
    requestAnimationFrame(() => { if (container() === root && (!root.contains(document.activeElement) || document.activeElement === root)) focus(preferred(root)); });
  }
  return { sound, pad, press, adjust, move, arrive, container, focusables, get padMode() { return padMode; }, setPadMode };
})();
