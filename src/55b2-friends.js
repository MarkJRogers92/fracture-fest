// ================= DAILY SHIFT FRIENDS BOARD =================
// The published game can't post scores anywhere, so players carry them: Share score copies a code with your
// nickname and your Daily bests for the last week; a friend pastes it under the Daily card and you join their board.
// A newer code from the same player (same random id) updates them. Codes are checked for damage and for impossible
// values, not for honesty: the board says scores come from shared codes.
const Friends = (() => {
  const KEY = 'ff-friends-v1', PREFIX = 'FFDAY1:', MAX_FRIENDS = 30, MAX_SCORE = 10000000, KEEP_DAYS = 14;
  const NICK = /^[\p{L}\p{N} _.'-]{1,16}$/u, ID = /^[a-z0-9]{10}$/;
  const DAMAGED = 'That code is damaged or cut short. Copy the whole code and try again.';
  const INVALID = "That code isn't valid. Ask your friend to share it again.";
  const esc = text => String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const ordinal = n => n + ([, 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || [, 'st', 'nd', 'rd'][n % 100] || 'th');

  const toDate = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const keyFrom = back => { const d = new Date(); d.setDate(d.getDate() - back); return Daily.dateKey(d); };
  const validDate = k => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && Daily.dateKey(toDate(k)) === k;
  // { date: best } with at most `max` days, none after tomorrow (a friend's clock can run a day ahead), whole scores in range
  function cleanDays(days, max) {
    if (!days || typeof days !== 'object' || Array.isArray(days)) return null;
    const entries = Object.entries(days);
    if (entries.length > max) return null;
    const tomorrow = keyFrom(-1), out = {};
    for (const [date, best] of entries) {
      if (!validDate(date) || date > tomorrow || !Number.isSafeInteger(best) || best < 0 || best > MAX_SCORE) return null;
      if (best > 0) out[date] = best;
    }
    return out;
  }

  const store = { nick: '', id: '', friends: [] };
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && typeof s === 'object') {
      if (typeof s.nick === 'string' && NICK.test(s.nick)) store.nick = s.nick;
      if (typeof s.id === 'string' && ID.test(s.id)) store.id = s.id;
      for (const f of Array.isArray(s.friends) ? s.friends : []) {
        const days = cleanDays(f?.days, KEEP_DAYS);
        if (store.friends.length >= MAX_FRIENDS) break;
        if (days && typeof f.id === 'string' && ID.test(f.id) && f.id !== store.id && typeof f.nick === 'string' && NICK.test(f.nick) && !store.friends.some(x => x.id === f.id)) {
          store.friends.push({ id: f.id, nick: f.nick, days, from: validDate(f.from) ? f.from : '' });
        }
      }
    }
  } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {} };

  // ---- the code: FFDAY1: + base64 of UTF-8 JSON + '.' + FNV-1a of the base64, to catch cut or mistyped codes ----
  const hash = text => { let h = 0x811c9dc5; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };
  const toBase64 = text => btoa(String.fromCharCode(...new TextEncoder().encode(text)));
  const fromBase64 = b64 => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0)));
  function encode(obj) { const body = toBase64(JSON.stringify(obj)); return `${PREFIX}${body}.${hash(body)}`; }
  function decode(text) {
    const bad = reason => ({ ok: false, reason });
    const raw = String(text ?? '').replace(/\s+/g, '');
    if (!raw) return bad("Paste a friend's score code.");
    if (raw.startsWith('FFSAVE')) return bad("That's a save code. Load it from Settings → Your save.");
    if (!raw.startsWith(PREFIX)) return bad("That isn't a Fracture Fest score code.");
    const m = /^([A-Za-z0-9+/=]+)\.([0-9a-f]{8})$/.exec(raw.slice(PREFIX.length));
    if (!m || hash(m[1]) !== m[2]) return bad(DAMAGED);
    let c;
    try { c = JSON.parse(fromBase64(m[1])); } catch { return bad(DAMAGED); }
    if (!c || typeof c !== 'object') return bad(INVALID);
    if (Number.isInteger(c.v) && c.v > 1) return bad('That code was made by a newer version of the game.');
    const days = cleanDays(c.d, 7);
    if (c.v !== 1 || typeof c.n !== 'string' || !NICK.test(c.n) || typeof c.id !== 'string' || !ID.test(c.id) || !validDate(c.t) || c.t > keyFrom(-1) || !days || !Object.keys(days).length) return bad(INVALID);
    return { ok: true, code: { nick: c.n, id: c.id, from: c.t, days } };
  }

  function setNick(name) {
    const nick = String(name ?? '').trim().replace(/\s+/g, ' ');
    if (!NICK.test(nick)) return { ok: false, reason: 'Use 1 to 16 letters, numbers, spaces or - _ . \'' };
    store.nick = nick; save();
    return { ok: true };
  }
  function mine() {
    const days = Daily.recentBests(7);
    if (!store.nick || !Object.keys(days).length) return '';
    if (!store.id) { const bytes = crypto.getRandomValues(new Uint8Array(10)); store.id = [...bytes].map(b => (b % 36).toString(36)).join(''); save(); }
    return encode({ v: 1, n: store.nick, id: store.id, t: keyFrom(0), d: days });
  }

  const weekCount = days => Daily.weekDates().filter(date => days[date] > 0).length;
  const weekPoints = days => Daily.weekDates().reduce((sum, date) => sum + Daily.points(date, days[date] ?? 0), 0);
  function check(text) {
    const r = decode(text);
    if (!r.ok) return r;
    const c = r.code, known = store.friends.find(f => f.id === c.id);
    if (c.id === store.id) return { ok: false, reason: "That's your own code. Send it to a friend instead." };
    if (!known && store.friends.length >= MAX_FRIENDS) return { ok: false, reason: `Your board is full (${MAX_FRIENDS} friends). Remove one first.` };
    const n = weekCount(c.days), today = c.days[keyFrom(0)];
    const detail = `${n} day${n === 1 ? '' : 's'} this week · ${today ? `today ${fmt(today)}` : 'not played today'}`;
    return { ok: true, code: c, updated: Boolean(known), text: known ? `This updates ${known.nick} · ${detail}` : `${c.nick} · ${detail}` };
  }
  function add(text) {
    const r = check(text);
    if (!r.ok) return r;
    const c = r.code, known = store.friends.find(f => f.id === c.id);
    if (known) {
      for (const [date, best] of Object.entries(c.days)) known.days[date] = Math.max(known.days[date] ?? 0, best);
      known.days = Object.fromEntries(Object.entries(known.days).sort(([a], [b]) => b.localeCompare(a)).slice(0, KEEP_DAYS));
      known.nick = c.nick;
      if (c.from > known.from) known.from = c.from;
    } else store.friends.push({ id: c.id, nick: c.nick, days: { ...c.days }, from: c.from });
    save();
    return { ok: true, updated: Boolean(known), nick: c.nick };
  }
  function remove(id) { store.friends = store.friends.filter(f => f.id !== id); save(); }

  // ---- standings ----
  function today() {
    const date = keyFrom(0), mineBest = Daily.best();
    const rows = store.friends.map(f => ({ nick: f.nick, score: f.days[date] ?? 0, friend: f })).concat({ nick: 'You', score: mineBest, you: true });
    const played = rows.filter(r => r.score > 0).sort((a, b) => b.score - a.score || (a.you ? -1 : b.you ? 1 : 0));
    return { played, waiting: rows.filter(r => r.score <= 0 && !r.you) };
  }
  function nextLine() {
    if (!store.friends.length) return '';
    const date = keyFrom(0), mineBest = Daily.best();
    const ahead = store.friends.filter(f => f.days[date] > mineBest).sort((a, b) => a.days[date] - b.days[date]);
    if (ahead.length) return `Next to beat: ${esc(ahead[0].nick)} ${fmt(ahead[0].days[date])}`;
    if (store.friends.some(f => f.days[date] > 0)) return mineBest > 0 ? 'Top of your board' : '';
    return 'No friend has played today yet';
  }
  function passed(before, after) {
    const date = keyFrom(0);
    if (!(after > before)) return [];
    return store.friends.filter(f => f.days[date] >= before && f.days[date] < after).sort((a, b) => b.days[date] - a.days[date]).map(f => ({ nick: f.nick, score: f.days[date] }));
  }
  const ago = from => {
    if (!from) return '';
    const days = Math.round((toDate(keyFrom(0)) - toDate(from)) / 864e5);
    return days <= 0 ? 'code from today' : days === 1 ? 'code from yesterday' : `code from ${days} days ago`;
  };

  // ---- the board's markup: one root per place (the title's Daily card, the report), each with its own open panel ----
  const ui = { card: { panel: null, msg: '', draft: '', ready: false }, report: { panel: null, msg: '', draft: '', ready: false } };
  let boardOpen = false, lastReport = [0, 0];
  function panelHTML(st) {
    if (st.panel === 'nick') return `<div class="fr-panel"><label>Your nickname for the board <input id="fr-nick" maxlength="16" autocomplete="off" spellcheck="false" value="${esc(st.draft || store.nick)}"></label><div class="fr-row"><button class="quiet" type="button" data-fr="nick-ok">Share</button><button class="quiet" type="button" data-fr="cancel">Cancel</button></div></div>`;
    if (st.panel === 'code') return `<div class="fr-panel"><textarea id="fr-code" readonly rows="2" aria-label="Your score code" spellcheck="false">${esc(mine())}</textarea><div class="fr-row"><button class="quiet" type="button" data-fr="copy">Copy code</button><button class="quiet" type="button" data-fr="rename">Change nickname</button><button class="quiet" type="button" data-fr="cancel">Done</button></div></div>`;
    if (st.panel === 'paste') return `<div class="fr-panel"><textarea id="fr-paste" rows="2" aria-label="Friend's score code" placeholder="Paste a friend's score code" spellcheck="false">${esc(st.draft)}</textarea><div class="fr-row"><button class="quiet" type="button" data-fr="check">Check code</button><button class="quiet" type="button" data-fr="confirm"${st.ready ? '' : ' disabled'}>Add friend</button><button class="quiet" type="button" data-fr="cancel">Cancel</button></div></div>`;
    return '';
  }
  const msgHTML = st => `<div id="fr-msg" class="fr-msg" role="status"${st.msg ? '' : ' hidden'}>${esc(st.msg)}</div>`;
  function boardHTML() {
    if (!store.friends.length) return '';
    const { played, waiting } = today(), me = played.findIndex(r => r.you);
    const summary = me >= 0 ? `You're ${ordinal(me + 1)} of ${played.length} today` : `${store.friends.length} friend${store.friends.length === 1 ? '' : 's'}`;
    const week = store.friends.map(f => ({ nick: f.nick, points: weekPoints(f.days), friend: f })).concat({ nick: 'You', points: Daily.week().points, you: true }).sort((a, b) => b.points - a.points || (a.you ? -1 : 1));
    const todayRows = played.map(r => `<li${r.you ? ' class="you"' : ''}><b>${fmt(r.score)}</b><span>${esc(r.nick)}</span></li>`).join('');
    const weekRows = week.map(r => `<li${r.you ? ' class="you"' : ''}><b>${r.points} pts</b><span>${esc(r.nick)}${r.friend ? `<small>${ago(r.friend.from)} · <button class="fr-x" type="button" data-fr="remove" data-id="${esc(r.friend.id)}" aria-label="Remove ${esc(r.nick)}">Remove</button></small>` : ''}</span></li>`).join('');
    return `<details class="friends-board"${boardOpen ? ' open' : ''}><summary>Friends board · ${summary}</summary>
      <div class="fr-cols"><div><h4>Today</h4><ol class="fr-today">${todayRows}</ol>${waiting.length ? `<small>Not played yet: ${waiting.map(r => esc(r.nick)).join(', ')}</small>` : ''}</div>
      <div><h4>This week</h4><ol class="fr-week">${weekRows}</ol></div></div>
      <small class="fr-note">Scores come from codes your friends share. Nothing checks them online.</small></details>`;
  }
  function cardHTML() {
    const st = ui.card, next = nextLine();
    return `<div class="friends" data-where="card">${next ? `<div class="fr-next">${next}</div>` : ''}
      <div class="fr-row">${Daily.best() > 0 ? '<button class="quiet" type="button" data-fr="share">Share score</button>' : ''}<button class="quiet" type="button" data-fr="add">Add a friend's code</button></div>
      ${panelHTML(st)}${msgHTML(st)}${boardHTML()}</div>`;
  }
  // the report's root; reportHTML starts it afresh for a new run, a re-render keeps its open panel
  function renderReport() {
    const st = ui.report, [before, after] = lastReport, gone = passed(before, after);
    return `<div class="friends fr-report" data-where="report">${gone.length ? `<div class="fr-passed">Passed ${gone.map(f => `${esc(f.nick)} (${fmt(f.score)})`).join(' · ')}</div>` : ''}
      <div class="fr-row"><button class="quiet" type="button" data-fr="share">Share score</button></div>${panelHTML(st)}${msgHTML(st)}</div>`;
  }
  function reportHTML(before, after) {
    lastReport = [before, after];
    ui.report = { panel: null, msg: '', draft: '', ready: false };
    return renderReport();
  }

  const rootOf = where => document.querySelector(`.friends[data-where="${where}"]`);
  function rerender(where, focus) {
    const root = rootOf(where);
    if (!root) return;
    const tmp = document.createElement('div');
    tmp.innerHTML = where === 'report' ? renderReport() : cardHTML();
    root.replaceWith(tmp.firstElementChild);
    const target = focus && rootOf(where)?.querySelector(focus);
    if (target) { target.focus({ preventScroll: true }); if (target.readOnly) target.select?.(); }
  }

  document.addEventListener('click', event => {
    const button = event.target.closest?.('.friends [data-fr]');
    if (!button || button.disabled) return;
    const root = button.closest('.friends'), st = ui[root.dataset.where], field = s => root.querySelector(s);
    let focus = `[data-fr="${button.dataset.fr}"]`;
    const showCode = () => {
      if (!mine()) { st.panel = null; st.msg = 'Play today\'s shift first, then share your score.'; return; }
      st.panel = 'code'; st.msg = 'Send this code to friends. They paste it under Daily shift → Add a friend\'s code.'; focus = '#fr-code';
    };
    switch (button.dataset.fr) {
      case 'share': if (store.nick) showCode(); else { st.panel = 'nick'; st.msg = ''; st.draft = ''; focus = '#fr-nick'; } break;
      case 'rename': st.panel = 'nick'; st.msg = ''; st.draft = store.nick; focus = '#fr-nick'; break;
      case 'nick-ok': {
        const value = field('#fr-nick')?.value ?? '', r = setNick(value);
        if (r.ok) showCode(); else { st.msg = r.reason; st.draft = value; focus = '#fr-nick'; }
        break;
      }
      case 'copy': {
        const code = field('#fr-code')?.value ?? '';
        const where = root.dataset.where, done = msg => { st.msg = msg; rerender(where, '[data-fr="copy"]'); };
        const fallback = () => { st.msg = 'Select the code and copy it, then send it to your friends.'; rerender(where, '#fr-code'); };
        try { navigator.clipboard.writeText(code).then(() => done('Copied. Send it to your friends.'), fallback); } catch { fallback(); }
        return;
      }
      case 'add': st.panel = 'paste'; st.msg = ''; st.draft = ''; st.ready = false; focus = '#fr-paste'; break;
      case 'check': { st.draft = field('#fr-paste')?.value ?? ''; const r = check(st.draft); st.msg = r.ok ? r.text : r.reason; st.ready = r.ok; focus = r.ok ? '[data-fr="confirm"]' : '#fr-paste'; break; }
      case 'confirm': { const r = add(st.draft); st.panel = null; st.ready = false; st.msg = r.ok ? (r.updated ? `Updated ${r.nick}.` : `Added ${r.nick} to your board.`) : r.reason; focus = '[data-fr="add"]'; break; }
      case 'cancel': st.panel = null; st.msg = ''; st.ready = false; focus = '[data-fr="share"],[data-fr="add"]'; break;
      case 'remove': remove(button.dataset.id); st.msg = ''; focus = '.friends-board summary'; break;
      default: return;
    }
    rerender(root.dataset.where, focus);
  });
  // a pasted code is checked again whenever it changes, so Add friend is never live for different text
  document.addEventListener('input', event => {
    if (!event.target.matches?.('.friends #fr-paste')) return;
    const st = ui[event.target.closest('.friends').dataset.where];
    st.draft = event.target.value; st.ready = false;
    const confirm = event.target.closest('.friends').querySelector('[data-fr="confirm"]');
    if (confirm) confirm.disabled = true;
  });
  document.addEventListener('toggle', event => { if (event.target.matches?.('.friends-board')) boardOpen = event.target.open; }, true);
  // typing a nickname or a code must not reach the game's keys (P opens Settings, R retries, arrows change course)
  document.addEventListener('keydown', event => {
    if (!event.target.matches?.('.friends input, .friends textarea') || event.code === 'Escape') return;
    if (event.code === 'Enter' && event.target.id === 'fr-nick') { event.preventDefault(); event.target.closest('.friends').querySelector('[data-fr="nick-ok"]')?.click(); }
    event.stopPropagation();
  }, true);

  return { KEY, encode, decode, check, add, remove, mine, setNick, nick: () => store.nick, list: () => store.friends.map(f => ({ ...f, days: { ...f.days } })), passed, cardHTML, reportHTML };
})();

const friendsStyle = document.createElement('style');
friendsStyle.textContent = `
  .friends { margin-top: 7px; display: grid; gap: 6px; }
  .friends .fr-row { display: flex; flex-wrap: wrap; gap: 6px; }
  .friends .quiet { font-size: 11px; padding: 5px 9px; }
  .friends .fr-next { margin: 0; font-size: 12px; font-weight: 800; color: #ffd23f; }
  .friends [hidden] { display: none; }
  .friends .fr-msg { margin: 0; font-size: 11px; color: #c8d0db; }
  .friends .fr-panel { display: grid; gap: 6px; }
  .friends .fr-panel label { display: grid; gap: 4px; font-size: 11px; color: #c8d0db; }
  .friends input, .friends textarea { width: 100%; font: 12px/1.35 ui-monospace, SFMono-Regular, Menlo, monospace; color: #fff; background: #0f1823;
    border: 1px solid #667689; border-radius: 6px; padding: 6px 8px; resize: vertical; }
  .friends input { font: 600 14px/1.2 Inter, system-ui, sans-serif; }
  .friends-board { border-top: 1px solid rgba(255,210,63,.3); padding-top: 6px; }
  .friends-board summary { cursor: pointer; font-size: 12px; font-weight: 700; }
  .friends-board .fr-cols { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-top: 6px; }
  .friends-board h4 { margin: 0 0 3px; font-size: 10px; letter-spacing: .1em; text-transform: uppercase; color: #ffd23f; }
  .friends-board ol { margin: 0; padding-left: 18px; font-size: 12px; }
  .friends-board li { padding: 2px 0; }
  .friends-board li > span { display: block; overflow-wrap: anywhere; }
  .friends-board li small { display: block; font-size: 10px; color: #9aa6b4; }
  .friends-board li b { float: right; margin-left: 8px; font-variant-numeric: tabular-nums; }
  .friends-board li.you { color: #7dff9a; }
  .friends-board .fr-x { display: inline; margin: 0; font-size: 10px; color: #ff9b8a; background: none; border: 0; padding: 0; cursor: pointer; text-decoration: underline; }
  .friends-board .fr-note { display: block; margin-top: 5px; font-size: 10px; color: #9aa6b4; }
  @media (max-width: 520px) { .friends-board .fr-cols { grid-template-columns: minmax(0, 1fr); } }
  .fr-report .fr-passed { margin: 0; font-weight: 800; color: #1d7a37; }
  .fr-report .fr-msg, .fr-report .fr-panel label { color: #444; }
  .fr-report .quiet { color: #222; border-color: #b08a2a; background: #fff; }
  .fr-report input, .fr-report textarea { color: #222; background: #fff; border-color: #b08a2a; }
`;
document.head.appendChild(friendsStyle);
