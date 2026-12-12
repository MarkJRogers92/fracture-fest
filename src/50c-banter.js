import { makeBanterDeck, banterKey } from './modules/banter.mjs';

// A line in the file, never a subtitle over a different recording. Each line has
// a recorded read (assets/voice, decoded only when its report shows). Regular
// banter voices every other report; "Every report" voices them all and, for a
// line with no recording, falls back to an installed English device voice.
const Banter = (() => {
  const draw = makeBanterDeck();
  let reading = null, timer = 0, clip = null, eligible = 0, serial = 0;
  const voiced = [];   // the recorded lines actually started, for tests
  function stop() {
    clearTimeout(timer); serial++;
    clip?.stop(); clip = null;
    if (!reading) return;
    reading = null;
    try { window.speechSynthesis.cancel(); } catch {}
  }
  const talking = () => (settings.banter === 'normal' || settings.banter === 'extra') && settings.volume > 0;
  function prepare() {
    // Some browsers populate the voice list asynchronously after the first
    // query. Give them the full run to do it, and only on explicit opt-in.
    if (!talking()) return stop();
    if (settings.banter === 'extra') try { window.speechSynthesis?.getVoices(); } catch {}
  }
  // Offline: an inert base64 block per clip. Web build: voice/<key>.mp3, fetched on demand.
  function loadClip(key) {
    const inline = document.getElementById('vo-' + key)?.textContent;
    if (inline) return Promise.resolve(Uint8Array.from(atob(inline.trim()), c => c.charCodeAt(0)).buffer);
    if (!SHIPPED?.voice?.includes(key)) return Promise.resolve(null);
    return fetch(`voice/${key}.mp3`).then(r => r.ok ? r.arrayBuffer() : null, () => null);
  }
  const hasClip = key => !!document.getElementById('vo-' + key) || !!SHIPPED?.voice?.includes(key);
  const quiet = () => !talking() || document.hidden || G.state !== 'report' || Replay.active || AU.ctx?.state !== 'running';
  function speak(text) {
    try {
      const synth = window.speechSynthesis;
      if (!synth || synth.pending || synth.speaking || synth.paused) return;
      const voice = synth.getVoices().find(v => v.localService === true && /^en(?:[-_]|$)/i.test(v.lang));
      if (!voice) return;
      const line = new SpeechSynthesisUtterance(text);
      line.voice = voice;
      line.lang = voice.lang;
      line.volume = Math.min(1, settings.volume / 100);
      line.onend = line.onerror = () => { if (reading === line) reading = null; };
      reading = line;
      synth.speak(line);
    } catch { reading = null; } // Unsupported, disabled, or no local voice. The printed note remains.
  }
  // Start decoding at once; play when the report has settled (after the stamp and crowd).
  function read(text, after) {
    const key = banterKey(text), mine = serial;
    if (!hasClip(key)) {
      if (settings.banter === 'extra') timer = setTimeout(() => quiet() || speak(text), after);
      return;
    }
    if (!AU.ctx) return;
    const pending = loadClip(key).then(bytes => bytes && AU.ctx.decodeAudioData(bytes)).catch(() => null);
    timer = setTimeout(() => pending.then(buffer => {
      if (!buffer || mine !== serial || quiet() || clip) return;
      const src = AU.ctx.createBufferSource(), g = AU.ctx.createGain();
      src.buffer = buffer; g.gain.value = 1;
      src.connect(g); g.connect(AU.dry);
      src.start();
      const handle = { key, stop() { try { g.gain.setTargetAtTime(0, AU.ctx.currentTime, 0.03); src.stop(AU.ctx.currentTime + 0.15); } catch {} } };
      src.onended = () => { if (clip === handle) clip = null; };
      clip = handle;
      voiced.push(key); if (voiced.length > 20) voiced.shift();
    }), after);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.addEventListener('pagehide', stop);

  function showReport() {
    stop(); SFX.endLines();
    const totals = document.querySelector('#report .paper .totals');
    if (settings.banter === 'off' || !RUN || !totals || totals.querySelector('.banter-note')) return;
    const safety = isSafety() ? Safety.assess(activeCourse.id, RUN, G.furthestZ) : null;
    const { speaker, text } = draw(RUN, activeCourse.id, Vehicles.current.id, safety);
    const note = document.createElement('aside');
    note.className = 'banter-note';
    const label = document.createElement('strong'), quote = document.createElement('q');
    label.textContent = speaker;
    quote.textContent = text;
    note.append(label, ' ', quote);
    totals.append(note);
    // Leave room for the stamp and crowd reaction, and stay silent on a fast retry.
    if (talking() && (settings.banter === 'extra' || eligible++ % 2 === 0)) read(text, 1400);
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
  return { showReport, prepare, stop, voiced, hasClip };
})();
