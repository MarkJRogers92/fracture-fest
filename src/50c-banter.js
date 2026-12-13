import { makeBoothDeck } from './modules/booth.mjs';
import { makeBanterDeck, banterKey } from './modules/banter.mjs';
import { wisecrack } from './modules/wisecracks.mjs';

const Banter = (() => {
  // Keep one short list of hashes across retries, title changes and reloads.
  // No run data or audio lives in the save. Storage may be blocked offline.
  const memoryKey = 'ff-quips-v1';
  let recent = [];
  try {
    const saved = JSON.parse(localStorage.getItem(memoryKey));
    if (Array.isArray(saved)) recent = saved.filter(k => typeof k === 'string' && /^[a-f0-9]{8}$/.test(k)).slice(-80);
  } catch {}
  function age(text) {
    const index = recent.lastIndexOf(banterKey(text));
    return index < 0 ? Infinity : recent.length - index;
  }
  function remember(text) { reserve(banterKey(text)); }
  function reserve(key) {
    recent = recent.filter(x => x !== key).slice(-79);
    recent.push(key);
    try { localStorage.setItem(memoryKey, JSON.stringify(recent)); } catch {}
  }
  const draw = makeBanterDeck(Math.random, age), booth = makeBoothDeck(Math.random, age);
  let silentTurns = 0, extraTurns = 0, early = null;
  let timer = 0, clip = null, eligible = 0, serial = 0;
  const voiced = [];   // the recorded lines actually started, for tests
  const talking = () => ['normal','mixed','extra'].includes(settings.banter) && settings.volume > 0;
  const landingActive = () => !!clip?.landing;
  function stop() {
    clearTimeout(timer); serial++;
    if (early) SFX.clearCaption();
    early = null;
    clip?.stop(); clip = null;
  }
  function prepare() {
    if (!talking()) stop();
  }
  // Offline: an inert base64 block per clip. Web build: voice/<key>.mp3, fetched on demand.
  function loadClip(key) {
    const inline = document.getElementById('vo-' + key)?.textContent;
    if (inline) return Promise.resolve(Uint8Array.from(atob(inline.trim()), c => c.charCodeAt(0)).buffer);
    if (!SHIPPED?.voice?.includes(key)) return Promise.resolve(null);
    return fetch(`voice/${key}.mp3`).then(r => r.ok ? r.arrayBuffer() : null, () => null);
  }
  const hasClip = key => !!document.getElementById('vo-' + key) || !!SHIPPED?.voice?.includes(key);
  const blocked = state => !talking() || document.hidden || G.state !== state ||
    Replay.active || AU.ctx?.state !== 'running' || document.getElementById('pause')?.open;
  const recorded = q => hasClip(banterKey(q.text));
  function decode(key) {
    return loadClip(key).then(bytes => bytes && AU.ctx.decodeAudioData(bytes)).catch(() => null);
  }
  function startClip(key, buffer, landing = false) {
    const src = AU.ctx.createBufferSource(), g = AU.ctx.createGain();
    src.buffer = buffer; g.gain.value = 1;
    src.connect(g); g.connect(AU.dry);
    const handle = { key, landing, stop() {
      try { g.gain.setTargetAtTime(0, AU.ctx.currentTime, 0.03); src.stop(AU.ctx.currentTime + 0.15); } catch {}
    } };
    src.onended = () => { if (clip === handle) clip = null; };
    src.start();
    clip = handle;
    voiced.push(key); if (voiced.length > 20) voiced.shift();
  }
  function read(text, after, loading) {
    const key = banterKey(text), mine = serial;
    // Missing or text-only jokes stay printed. Device voices have no cast identity.
    if (!hasClip(key) || !AU.ctx) return;
    const pending = loading || decode(key);
    timer = setTimeout(() => pending.then(buffer => {
      if (buffer && mine === serial && !blocked('report') && !clip) startClip(key, buffer);
    }), after);
  }
  // Borrow a voiced turn from the upcoming report. Never delay the game to
  // finish a punchline. The report can take over the same fetch on a skip.
  function landing(run) {
    if (run !== RUN || blocked('settle') || early || clip || SFX.voiceBusy() ||
        run.dispatch || (settings.banter === 'extra' ? extraTurns : eligible) % 4 !== 0) return;
    const quote = draw(run, activeCourse.id, Vehicles.current.id, null,
      q => q.speaker === 'Rider' && recorded(q), true);
    if (!quote) return;
    const key = banterKey(quote.text), mine = serial;
    const pending = decode(key);
    early = { run, quote, pending, started: false };
    pending.then(buffer => {
      if (!buffer || mine !== serial || run !== RUN || blocked('settle') || clip || SFX.voiceBusy()) return;
      startClip(key, buffer, true);
      early.started = true;
      remember(quote.text);
      SFX.landingCaption(quote.text, buffer.duration);
    });
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { stop(); SFX.stopCall(); } });
  window.addEventListener('pagehide', stop);

  function showReport() {
    const carried = early && early.run === RUN && talking() ? early : null;
    if (!carried?.started) stop();
    else early = null;
    SFX.endLines();
    const totals = document.querySelector('#report .paper .totals');
    if (settings.banter === 'off' || !RUN || !totals || totals.querySelector('.banter-note')) return;
    const safety = isSafety() ? Safety.assess(activeCourse.id, RUN, G.furthestZ) : null;
    const every = settings.banter === 'extra';
    const voicedTurn = talking() && (every || eligible++ % 2 === 0);
    if (voicedTurn && every) extraTurns++;
    if (!voicedTurn) silentTurns++;
    const canTell = voicedTurn ? settings.banter === 'mixed' && eligible % 4 === 3 : silentTurns % 2 === 1;
    const detail = !carried && canTell && wisecrack(RUN, age);
    const call = booth(RUN, activeCourse.id, safety, !carried && !detail && !voicedTurn && silentTurns % 3 !== 0);
    const { speaker, text } = carried?.quote || detail || call ||
      draw(RUN, activeCourse.id, Vehicles.current.id, safety, voicedTurn ? recorded : null);
    if (!carried?.started) remember(text);
    const note = document.createElement('aside');
    note.className = 'banter-note';
    const label = document.createElement('strong'), quote = document.createElement('q');
    label.textContent = speaker;
    quote.textContent = text;
    note.append(label, ' ', quote);
    totals.append(note);
    // Leave room for the stamp and crowd reaction, and stay silent on a fast retry.
    if (voicedTurn && !carried?.started) read(text, 1400, carried?.pending);
  }

  const style = document.createElement('style');
  style.textContent = [
    '#report .banter-note{flex:0 0 100%;box-sizing:border-box;padding:6px 10px;border-left:3px solid #4576a2;',
    'background:rgba(68,114,165,.08);font:italic 600 14px/1.35 Inter,sans-serif;color:#274e76;text-align:left}',
    '#report .banter-note strong{display:inline-block;margin-right:5px;font:800 11px/1.35 Inter,sans-serif;',
    'letter-spacing:.08em;text-transform:uppercase;color:#26547d}',
    '@media(max-width:620px){#report .banter-note{font-size:12px}#report .banter-note strong{font-size:10px}}',
  ].join('');
  document.head.append(style);
  return { showReport, reserve, landing, landingActive, prepare, stop, voiced, hasClip, booth };
})();
