// Translate physical keyboard input once. Touch, gamepads and the simulation
// continue using the original actions. Menu navigation and arrows stay fixed.
const Bindings = (() => {
  const actions = {
    Space:'Charge / bail / flail / brace', ShiftLeft:'Load / pose / brake / rebound',
    KeyW:'Forward', KeyS:'Back', KeyA:'Left', KeyD:'Right', KeyR:'Retry'
  };
  const ids = Object.keys(actions);
  const valid = key => typeof key === 'string' && /^(Space|ShiftLeft|Key[A-OQ-Z]|Digit[0-9])$/.test(key);
  const normalize = code => code === 'ShiftRight' ? 'ShiftLeft' : code;
  const defaults = () => Object.fromEntries(ids.map(key => [key,key]));
  function read(map) {
    const values = ids.map(id=>map?.[id]);
    return values.every(valid) && new Set(values).size===ids.length
      ? Object.fromEntries(ids.map(id=>[id,map[id]])) : defaults();
  }
  function code(physical) {
    if (physical==='ShiftRight' && settings.bindings.ShiftLeft==='ShiftLeft') return physical;
    const key = normalize(physical);
    return ids.find(id=>settings.bindings[id]===key) ?? (ids.includes(key) ? '' : physical);
  }
  const label = id => settings.bindings[id].replace(/^(Key|Digit)/,'').replace('ShiftLeft','Shift');
  const text = str => str.replace(/\b(Space|Shift|PRESS SPACE)\b/g, word =>
    word==='PRESS SPACE' ? 'PRESS '+label('Space').toUpperCase() : label(word==='Shift'?'ShiftLeft':'Space'));
  const grid = $('bind-grid'), note = $('bind-note'), panel = $('bindings');
  let listening = null;
  const tip = 'Choose an action, then press a letter, number, Space or Shift. Shared keys swap. Arrows always work.';
  function refresh(message=tip) {
    note.textContent = message;
    for (const button of grid.children) {
      const id = button.dataset.bind, active = id===listening;
      button.setAttribute('aria-pressed',active);
      button.querySelector('kbd').textContent = active ? 'Press key' : label(id);
    }
    for (const k of document.querySelectorAll('#pause-help td:nth-child(2) kbd')) {
      const id = k.dataset.bind ||= ({Space:'Space',Shift:'ShiftLeft',R:'KeyR'})[k.textContent] || '';
      if (id) k.textContent=label(id);
    }
  }
  function save(message) {
    listening=null;
    try { localStorage.setItem(settingsKey,JSON.stringify(settings)); }
    catch { message='Storage is full. Changes apply until you reload.'; }
    refresh(message);
    updateTouchControls();
    updateControlTip();
    if (isDriving()) {
      if (G.state==='rolling' && !isSafety() && !Dispatch.active && !Tutorial.active) showRollHint();
      if (G.state==='aim' && isSafety()) updateSafetyAim();
      if (G.state==='aim' && !isSafety()) updateArcadeAim();
      if (G.state==='ragdoll') Aerial.refreshKeys();
    }
  }
  function init() {
    for (const id of ids) {
      const button = document.createElement('button');
      button.type='button'; button.dataset.bind=id;
      button.textContent = actions[id];
      button.append(document.createElement('kbd'));
      button.onclick=()=>{
        listening=listening===id?null:id;
        refresh(listening?'Press a new key. Escape cancels.':tip);
      };
      button.onblur=()=>{if (listening===id) {listening=null;refresh();}};
      grid.append(button);
    }
    $('bind-reset').onclick=()=>{settings.bindings=defaults();save('Default keys restored.');};
    panel.addEventListener('keydown',e=>{
      if (!listening || e.code==='Tab') return;
      e.stopPropagation();e.preventDefault();
      if(e.repeat) return;
      if(e.code==='Escape'){listening=null;refresh();return;}
      const key=normalize(e.code);
      if(e.metaKey||e.ctrlKey||e.altKey||!valid(key)){refresh('That key is reserved. Choose another, or press Escape.');return;}
      const map=settings.bindings, other=ids.find(id=>map[id]===key);
      if(other) map[other]=map[listening];
      map[listening]=key;
      save(actions[listening]+' uses '+label(listening)+'.'+(other&&other!==listening?' '+actions[other]+' now uses '+label(other)+'.':''));
    });
    refresh();
  }
  return {read,code,label,text,init};
})();
