import { makeBanterDeck } from './modules/banter.mjs';

// A line in the file, never a subtitle over a different recording. Reading it
// aloud is opt-in, on the report only, and uses installed English voices only.
const Banter = (() => {
  const draw = makeBanterDeck();
  let reading = null, timer = 0;
  function stop() {
    clearTimeout(timer);
    if (!reading) return;
    reading = null;
    try { window.speechSynthesis.cancel(); } catch {}
  }
  function prepare() {
    // Some browsers populate the voice list asynchronously after the first
    // query. Give them the full run to do it, and only on explicit opt-in.
    if (settings.banter !== 'extra' || !(settings.volume > 0)) return stop();
    try { window.speechSynthesis?.getVoices(); } catch {}
  }
  function read(text) {
    if (settings.banter !== 'extra' || !(settings.volume > 0) || document.hidden ||
        G.state !== 'report' || Replay.active || AU.ctx?.state !== 'running') return;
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
    if (settings.banter === 'extra') timer = setTimeout(() => read(text), 1400);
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
  return { showReport, prepare, stop };
})();
