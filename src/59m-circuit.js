// A three-stop Arcade tour. Only accepted stops are banked. Retrying a stop
// replaces its provisional result. Existing course records keep the ordinary score.
const Circuit = (() => {
  const KEY = 'ff-circuit-v1';
  const goals = {
    bail: ['Perfect bail', r => !!r.huck],
    flight: ['1 second airborne', r => r.maxAir >= 1],
    trick: ['Land an air trick', r => r.tricks.length > 0],
    break: ['3 fractures', r => r.fractures >= 3],
    glass: ['Break a pane', r => r.glass.size > 0],
  };
  const routes = {
    street: { name: 'Street Heat', ride: 'cart', stops: [['plaza','bail'],['skatepark','trick'],['loading-dock','break']] },
    late: { name: 'Late Shift', ride: 'cart', stops: [['garage','flight'],['carwash','bail'],['mall','glass']] },
    medic: { name: 'Code Blue', ride: 'wheelchair', stops: [['mall','glass'],['plaza','flight'],['ramp','trick']] },
  };
  const choices = [['moon','bouncy'], ['rocket','glass']];
  const art = {
    moon: '<path d="M42 41A20 20 0 0 1 23 9a22 22 0 1 0 19 32Z"/><path d="m39 8 2 7 7 2-7 2-2 7-2-7-7-2 7-2Z"/>',
    bouncy: '<circle cx="36" cy="15" r="10"/><path d="M6 47h44M8 18q16 54 24 12" stroke="currentColor" fill="none" stroke-width="4" stroke-linecap="round"/>',
    rocket: '<path d="m9 24 12-4C30 8 39 6 50 6c0 11-2 20-14 29l-4 12-7-10-6-6Zm20-3a5 5 0 1 0 10 0 5 5 0 1 0-10 0M7 49l6-15 9 9Z" fill-rule="evenodd"/>',
    glass: '<path d="m5 22 11-14h24l11 14-23 28ZM28 9l-8 15 8 1-6 10 6 14 3-16 8-12-10-2 5-10Z" fill-rule="evenodd"/>',
  };
  const modal = $('circuit');
  let selected = 'street', trip = null, result = null, opener;
  const route = () => routes[selected];
  const index = () => trip.done.length;
  const bank = () => trip ? trip.done.reduce((n, s) => n + s.score + s.bonus, 0) : 0;
  const goal = i => goals[route().stops[i][1]];
  const reward = i => (i+1) * 2500;
  const stop = i => COURSES[route().stops[i][0]];
  const rideName = () => route().ride === 'cart' ? 'Shopping cart' : 'Wheelchair';
  function records() {
    let data;
    try { data = JSON.parse(localStorage.getItem(KEY)); } catch {}
    const valid = {};
    for (const k of Object.keys(routes)) {
      const r = data?.[k];
      if (Number.isSafeInteger(r?.best) && r.best >= 0) valid[k] = { best:r.best, stars:[1,2,3].includes(r.stars) ? r.stars : 0 };
    }
    return valid;
  }
  // Reuse the small, hand-drawn venue pictures. SVG fill references must be
  // unique even when the original illustration is hidden in the title layer.
  function picture(id) {
    const svg = document.querySelector('.course[data-course="'+id+'"] .venue').outerHTML;
    return svg.replaceAll('id="','id="tour-').replaceAll('url(#','url(#tour-');
  }
  function stopCard(i) {
    return `<div class="tour-stop">${picture(stop(i).id)}<b>0${i+1}</b><div><strong>${stop(i).name}</strong>
      <span>${goal(i)[0]} <em>+${fmt(reward(i))}</em></span></div></div>`;
  }
  function header(title, tag) {
    return `<header><div><small>${tag}</small><h2 id="tour-name">${title}</h2></div><button type="button" id="tour-back" class="quiet">Back</button></header>`;
  }
  function show() {
    if (!modal.open) {
      opener = trip ? $('tour-next') : $('circuitbtn');
      modal.showModal(); UI.sound('open');
    }
    modal.querySelector('[data-pad-default]')?.focus({preventScroll:true});
    modal.scrollTop=0;
  }
  function close() {
    modal.close();
    opener?.focus({preventScroll:true});
  }
  function menu() {
    const record = records()[selected];
    modal.innerHTML = header('Crash Circuit', '3 stops  /  2 boosts') +
      `<div class="tour-tabs" role="group" aria-label="Circuit route">${Object.entries(routes).map(([id, r]) =>
        `<button data-tour="${id}" aria-pressed="${id===selected}">${r.name}</button>`).join('')}</div>
      <div class="tour-stops">${[0,1,2].map(stopCard).join('')}</div>
      <div class="tour-rules">Pick a boost after each stop. Keep both for the finale.</div>
      <footer><div><small>${rideName()}</small><strong>${record ? 'Best '+fmt(record.best)+' '+ '★'.repeat(record.stars) : 'All three goals +10,000'}</strong></div>
      <button class="btn" id="tour-start" data-pad-default>Start tour</button></footer>`;
    if (modal.open) modal.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
    else show();
  }
  function draft() {
    if (!trip || !result || index() >= 2) return;
    const i = index();
    modal.innerHTML = header('Pick a boost', route().name+' / '+fmt(result.sum)+' pts') +
      `<div class="tour-dest">${picture(stop(i+1).id)}<div><small>Next · 0${i+2} / 03</small><strong>${stop(i+1).name}</strong>
      <span>${goal(i+1)[0]} +${fmt(reward(i+1))}</span></div></div>
      <div class="tour-rules">${i ? 'Stacks with '+Mutators.LIST[trip.mods[0]].name+' for the finale.' : 'Your pick stays on for both remaining stops.'}</div>
      <div class="tour-boosts">${choices[i].map((id,j)=>`<button data-boost="${id}" ${j?'':'data-pad-default'}>
        <svg viewBox="0 0 56 56" aria-hidden="true" fill="currentColor">${art[id]}</svg>
        <span><strong>${Mutators.LIST[id].name}</strong>${Mutators.LIST[id].detail}</span></button>`).join('')}</div>`;
    show();
  }
  function launch() {
    result = null;
    Mutators.force(trip.mods);
    chooseRide(route().ride, false);
    chooseCourse(stop(index()).id, true, false);
    showLayer('title', false);
    startRun();
  }
  function begin() {
    if (trip || G.state !== 'title' || Career.viewing || isSafety()) return;
    modal.close(); enableGameAudio();
    trip = { ride: Vehicles.current.id, course: activeCourse.id, done: [], mods: [] };
    launch();
  }
  function leave() {
    if (!trip) return;
    const prev = trip;
    trip = result = null;
    Mutators.force(null);
    chooseRide(prev.ride, false);
    chooseCourse(prev.course, true, false);
  }
  function finish(score) {
    if (!trip) return '';
    const i = index(), hit = goal(i)[1](RUN), last = i === 2;
    const stars = trip.done.filter(s => s.hit).length + Number(hit);
    const sweep = last && stars === 3 ? 10000 : 0;
    const bonus = (hit ? reward(i) : 0) + sweep;
    const sum = bank() + score + bonus;
    result = {score, hit, bonus, sum};
    let status = 'Stop '+(i+1)+' / 3';
    if (last) {
      const data = records(), old = data[selected];
      const best = Math.max(old?.best ?? 0, sum);
      data[selected] = {best, stars:Math.max(old?.stars ?? 0, stars)};
      try { localStorage.setItem(KEY,JSON.stringify(data)); status = !old || sum>old.best ? 'New tour best' : 'Best '+fmt(best); }
      catch { status='Tour complete · unsaved'; }
    }
    const cells = route().stops.map(([id], n) => {
      const s = n===i ? result : trip.done[n];
      return `<div class="tour-split ${n===i?'now':''}"><span>${stop(n).name}</span>
        <b>${s ? (s.hit?'★ ':'')+fmt(s.score+s.bonus) : '—'}</b></div>`;
    }).join('');
    return `<section class="tour-score" aria-label="Crash Circuit"><div><span>${route().name} · ${status}</span><b>${fmt(sum)} pts</b></div>
      <div class="tour-splits">${cells}</div>
      <div>${hit ? goal(i)[0]+' +'+fmt(reward(i)) : 'Missed · '+goal(i)[0]}${sweep?' · Clean sweep +10,000':''}</div></section>`;
  }
  function bind() {
    if (!trip) return;
    const btn = $('tour-next');
    btn.onclick = () => {
      if (index() < 2) draft();
      else { trip.done = []; trip.mods = []; launch(); }
    };
    btn.focus({preventScroll:true});
  }
  modal.addEventListener('cancel',e=>{ e.preventDefault(); close(); });
  modal.addEventListener('keydown',e=>{
    e.stopPropagation();
    if (!['ArrowLeft','ArrowRight'].includes(e.code)) return;
    const buttons = [...modal.querySelectorAll('[data-tour],[data-boost]')];
    const at = buttons.findIndex(b=>b===document.activeElement || b.getAttribute('aria-pressed')==='true');
    const next = buttons[(Math.max(0,at)+(e.code==='ArrowLeft'?-1:1)+buttons.length)%buttons.length];
    e.preventDefault();
    if (next.dataset.tour) next.click(); else next.focus();
  });
  modal.onclick = e => {
    const b = e.target.closest('button');
    if (!b || !modal.open) return;
    if (b.id==='tour-back') close();
    else if (b.dataset.tour && !trip) { selected=b.dataset.tour; menu(); }
    else if (b.id==='tour-start') begin();
    else if (trip && result && choices[index()]?.includes(b.dataset.boost)) {
      modal.close(); trip.done.push(result); trip.mods.push(b.dataset.boost); launch();
    }
  };
  $('circuitbtn').onclick = menu;
  return {
    get active(){return !!trip;}, get open(){return modal.open;}, get leg(){return trip ? index()+1 : 0;},
    get result(){return result;}, get bank(){return bank();},
    goalText:()=> goal(index())[0]+' +'+fmt(reward(index())),
    onStart(){result=null;}, leave, finish, bind,
    pad(pad,pressed,just) {
      if (just(1)) close();
      else { UI.pad(pad,pressed,just); if (just(0) || just(9)) UI.press(); }
    },
  };
})();
