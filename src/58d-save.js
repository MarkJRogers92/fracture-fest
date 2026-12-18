// ================= SAVE TRANSFER (Settings → Your save) =================
// A save lives in one browser's localStorage. This carries it to another device or browser: as a file, or as a
// code to copy and paste (which works even where the viewer blocks downloads). Graphics and sound settings stay
// behind, since a phone and a desktop want different ones. Loading shows what the save holds and asks first.
const SaveFile = (() => {
  const GAME = 'fracture-fest', VERSION = 1, PREFIX = 'FFSAVE1:', SETTINGS = 'ff-settings-v1';
  const MAX_VALUE = 512 * 1024, MAX_TOTAL = 4 * 1024 * 1024;
  const transferable = key => key.startsWith('ff-') && key !== SETTINGS;
  const appVersion = () => document.querySelector('meta[name="application-version"]')?.content || '';

  // Shrink only the exported copy, never the source save. Use the same
  // accounting as decode() and reserve space for all non-ghost progress first.
  const GHOST = 'ff-ghost-v1';
  function pack(keys) {
    const save = { game: GAME, version: VERSION, exported: new Date().toISOString(), app: appVersion(), keys };
    if (!keys[GHOST]) return save;
    const other = Object.entries(keys).reduce((n,[k,v])=>n+k.length+(k===GHOST?0:v.length),0);
    const limit = Math.min(Ghost.BUDGET, MAX_TOTAL-other-1);
    if (keys[GHOST].length <= limit) return save;
    let records;
    try { records=JSON.parse(keys[GHOST]); } catch {}
    if (records && typeof records==='object' && !Array.isArray(records) && limit>=2)
      keys[GHOST]=JSON.stringify(Ghost.compact(records,limit));
    else delete keys[GHOST];
    save.trimmedGhosts = true;
    return save;
  }
  function collect() {
    const keys = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && transferable(key)) keys[key] = localStorage.getItem(key);
    }
    return pack(keys);
  }

  // base64 of the UTF-8 bytes, in chunks so a big save does not overflow the argument list
  function toBase64(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(binary);
  }
  const fromBase64 = b64 => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0)));

  const encode = save => PREFIX + toBase64(JSON.stringify(save));

  // a code (FFSAVE1:…) or the file's JSON; whitespace and line breaks from copying are ignored
  function decode(text) {
    const bad = reason => ({ ok: false, reason });
    const raw = String(text ?? '').trim();
    if (!raw) return bad('Paste a save code or choose a save file.');
    let save;
    try {
      if (raw.startsWith(PREFIX)) save = JSON.parse(fromBase64(raw.slice(PREFIX.length).replace(/\s+/g, '')));
      else if (raw.startsWith('{')) save = JSON.parse(raw);
      else return bad("That isn't a Fracture Fest save code.");
    } catch { return bad('That save code is damaged or cut short. Copy the whole code and try again.'); }
    if (!save || typeof save !== 'object' || save.game !== GAME) return bad("That isn't a Fracture Fest save.");
    if (Number.isInteger(save.version) && save.version > VERSION) return bad('That save was made by a newer version of the game.');
    if (save.version !== VERSION) return bad("That save's format isn't recognised.");
    const keys = save.keys;
    if (!keys || typeof keys !== 'object' || Array.isArray(keys)) return bad("That save has no game data in it.");
    const entries = Object.entries(keys);
    if (!entries.length) return bad('That save is empty.');
    let total = 0;
    for (const [key, value] of entries) {
      if (!transferable(key) || typeof value !== 'string') return bad("That save holds data this game doesn't use.");
      // All rides, courses and rulesets share one ghost key. Its aggregate is
      // bounded by MAX_TOTAL below, while individual records keep their cap.
      if (key !== 'ff-ghost-v1' && value.length >= MAX_VALUE) return bad('That save is too large to load.');
      total += key.length + value.length;
    }
    // Some old exports exceeded the limit. Recover only recognizable ghost
    // collections and still enforce the original cap on the result.
    if (total >= MAX_TOTAL && total < MAX_TOTAL * 2 && keys[GHOST]) {
      try {
        const records = JSON.parse(keys[GHOST]);
        if (records && typeof records === 'object' && !Array.isArray(records) &&
            Object.values(records).every(r=>r && typeof r.frames==='string' && (r.v===1 || r.v===2))) {
          const original = keys[GHOST].length;
          pack(keys);
          total -= original - (keys[GHOST]?.length || 0);
          save.trimmedGhosts = true;
        }
      } catch {}
    }
    if (total >= MAX_TOTAL) return bad('That save is too large to load.');
    return { ok: true, save };
  }

  // what the save holds, read from its own data (not this device's)
  function summary(save) {
    const read = key => { try { return JSON.parse(save.keys[key] ?? 'null'); } catch { return null; } };
    const career = read('ff-career-v1'), rank = read('ff-rank-v1'), gear = read('ff-safety-gear-v1');
    const stars = Object.values(career?.stars ?? {}).reduce((sum, n) => sum + (Number.isFinite(n) ? n : 0), 0);
    const xp = Number.isFinite(rank?.xp) ? rank.xp : 0;
    const credits = Number.isFinite(gear?.credits) ? gear.credits : 0;
    const when = new Date(save.exported);
    const date = Number.isNaN(when.getTime()) ? '' : ` · saved ${when.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
    return `Career ★${stars} · Rank ${Rank.index(xp) + 1} · ${fmt(credits)} credits${date}`;
  }

  // Replace this device's save (its settings stay) and start again from it. Chromium writes localStorage to disk in
  // the background, and a reload straight after the writes can lose them, so check them and give it a moment first.
  const UNDO='recovery-ff-2';
  // Keep one reversible snapshot in this tab, outside exported saves.
  function recovery(){
    try { return decode(sessionStorage.getItem(UNDO)).save || null; }catch{return null}
  }
  function apply(save) {
    const backup = {};
    for (let i = 0; i < localStorage.length; i++) { const key = localStorage.key(i); if (key && transferable(key)) backup[key] = localStorage.getItem(key); }
    try {
      for (const key of Object.keys(backup)) localStorage.removeItem(key);
      for (const [key, value] of Object.entries(save.keys)) localStorage.setItem(key, value);
      if (Object.entries(save.keys).some(([key, value]) => localStorage.getItem(key) !== value)) throw new Error('storage refused the save');
    } catch (error) {
      // put this device's own save back as it was
      for (const key of Object.keys(save.keys)) try { localStorage.removeItem(key); } catch {}
      for (const [key, value] of Object.entries(backup)) try { localStorage.setItem(key, value); } catch {}
      throw error;
    }
    try{
      if(Object.keys(backup).length)sessionStorage.setItem(UNDO,JSON.stringify(pack({...backup})));
      else sessionStorage.removeItem(UNDO);
    }catch{try{sessionStorage.removeItem(UNDO)}catch{}}
    return new Promise(resolve => setTimeout(() => { location.reload(); resolve(); }, 600));
  }

  // ---- the Settings row ----
  const $id = id => document.getElementById(id);
  const panel = $id('save-panel'), codeBox = $id('save-code'), pasteBox = $id('save-paste'), msg = $id('save-msg');
  const summaryBox = $id('save-summary'), replace = $id('save-replace'), pick = $id('save-pick'), pickInput = $id('save-pick-input');
  let pending = null;
  const say = text => { msg.textContent = text; msg.hidden = !text; };
  function show(view) {
    panel.hidden = false;
    for (const el of panel.querySelectorAll('[data-view]')) el.hidden = el.dataset.view !== view;
    say(''); pending = null; replace.disabled = true; summaryBox.textContent = '';
  }
  const trimmed = save => save.trimmedGhosts ? ' Older ghosts were left out to keep this save portable.' : '';
  function exportSave() {
    const save = collect();
    const result = decode(JSON.stringify(save));
    if (!result.ok) { show('none'); say(result.reason); return null; }
    return save;
  }
  function showCode(note,save) {
    show('code');
    codeBox.value = encode(save);
    codeBox.focus({ preventScroll: true }); codeBox.select();
    say(note);
  }
  $id('save-copy').onclick = async () => {
    const save = exportSave(); if (!save) return;
    showCode('',save);
    try { await navigator.clipboard.writeText(codeBox.value); say('Copied. Paste it into Load save on your other device.' + trimmed(save)); }
    catch { say('Select the code and copy it, then paste it into Load save on your other device.' + trimmed(save)); }
    UI.sound?.('open');
  };
  $id('save-file').onclick = async () => {
    const save = exportSave(); if (!save) return;
    const name = `fracture-fest-save-${save.exported.slice(0, 10)}.json`;
    try {
      await Replay.deliverFile(new Blob([JSON.stringify(save, null, 1)], { type: 'application/json' }), name);
      show('none'); say(`Saved ${name}.` + trimmed(save));
    } catch { showCode("Files can't be saved here, so here is your save as a code instead. Copy it to keep it." + trimmed(save),save); }
  };
  const recover=$id('save-recover');
  if(recover){
    recover.hidden=!recovery();
    recover.onclick=()=>{
      const prior=recovery();
      if(!prior){recover.hidden=true;return}
      show('load');pasteBox.value='';check(JSON.stringify(prior));
      say('This restores your progress from before the last import in this tab. Review the summary before replacing.');
    };
  }
  $id('save-load').onclick = () => { show('load'); pasteBox.value = ''; pasteBox.focus({ preventScroll: true }); };
  function check(text) {
    const result = decode(text);
    pending = result.ok ? result.save : null;
    replace.disabled = !result.ok;
    summaryBox.textContent = result.ok ? summary(result.save) + trimmed(result.save) : '';
    say(result.ok ? 'Loading replaces the progress on this device. Your settings here stay as they are.' : (text.trim() ? result.reason : ''));
  }
  pasteBox.addEventListener('input', () => check(pasteBox.value));
  pick.onclick = () => pickInput.click();
  pickInput.addEventListener('change', async () => {
    const file = pickInput.files?.[0];
    pickInput.value = '';
    if (!file) return;
    if (file.size >= MAX_TOTAL * 2) { pending = null; replace.disabled = true; summaryBox.textContent = ''; say('That save is too large to load.'); return; }
    pasteBox.value = await file.text();
    check(pasteBox.value);
  });
  replace.onclick = async () => {
    if (!pending) return;
    replace.disabled = true;
    try { say('Loading your save…'); await apply(pending); }
    catch { say("This browser wouldn't store the save (storage may be full or blocked). Nothing was loaded."); }
  };
  $id('save-cancel').onclick = () => { panel.hidden = true; pending = null; say(''); };

  return { collect, encode, decode, summary, apply, PREFIX };
})();
