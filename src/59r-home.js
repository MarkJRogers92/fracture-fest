// The original venue and ride buttons remain the source of availability, art and medals.
const Home = (() => {
  const panes = new Map([['venue-change','venue-drawer'],['ride-change','ride-drawer']]);
  let open = '', category = 'all';
  const menu = $('title').querySelector('.menu-content');
  const hear = $('hear-rider'), sample = $('voice-sample');
  const chainPicker = $('chain-picker'), catButtons = [...document.querySelectorAll('#course-cats [data-cat]')];
  let chainBuilt = false;
  function buildChainPicker() {
    if (chainBuilt || !chainPicker) return;
    chainBuilt = true;
    for (const [id, set] of Object.entries(ChainReaction.sets)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.chain = id;
      b.style.setProperty('--mark', '#' + set.color.toString(16).padStart(6, '0'));
      b.innerHTML = `<strong>${set.name}</strong><small>${COURSES[id].name}</small>`;
      b.onclick = () => {
        close();
        enableGameAudio();
        chooseCourse(id);
        Mutators.force(['chain']);
        showLayer('title', false);
        startRun();
        Arrival.play();
      };
      chainPicker.append(b);
    }
  }
  function setCategory(next) {
    const safety = isSafety();
    category = safety ? 'all' : next;
    $('course-cats').hidden = safety;
    for (const b of catButtons) b.setAttribute('aria-pressed', String(b.dataset.cat === category));
    const isChain = category === 'chain';
    if (isChain) buildChainPicker();
    if (chainPicker) chainPicker.hidden = !isChain;
    picker.hidden = isChain;
    for (const b of courseButtons) {
      const group = b.dataset.group || 'classic';
      const hideGroup = category !== 'all' && group !== category;
      b.classList.toggle('cat-hidden', hideGroup);
    }
    const eligible = courseButtons.filter(b => !b.hidden && !b.disabled && !b.classList.contains('cat-hidden'));
    const left = eligible.filter(b => !b.classList.contains('mastered')).length;
    unfinished.hidden = isChain || safety || !left || left === eligible.length;
    unfinished.textContent = 'Unfinished · ' + left;
    if (unfinished.hidden) filterCourses(false);
    const jump = $('venue-jump');
    if (jump) jump.hidden = safety || isChain || category === 'classic';
    const ah = $('after-hours');
    if (ah) ah.hidden = isChain;
  }
  for (const b of catButtons) b.onclick = () => setCategory(b.dataset.cat);
  function syncVoice() {
    Banter.stopPreview();
    hear.hidden = !riderLines[settings.rider];
    hear.setAttribute('aria-pressed','false');
    sample.textContent = '';
  }
  hear.onclick = () => {
    if (hear.getAttribute('aria-pressed') === 'true') { syncVoice(); return; }
    if (!settings.volume || ['off','reports'].includes(settings.banter)) {
      sample.textContent = !settings.volume ? 'Turn up game volume in Settings to listen.' : 'Turn on spoken banter in Settings to listen.';
      return;
    }
    enableGameAudio();
    if (!AU.ctx) { sample.textContent = 'Audio unavailable.'; return; }
    hear.setAttribute('aria-pressed','true');
    sample.textContent = riderLines[settings.rider].any[0];
    Banter.preview(ok => {
      hear.setAttribute('aria-pressed','false');
      sample.textContent = ok === false ? 'Couldn’t play the sample. Try again.' : '';
    });
  };
  // Progress belongs to the selected ride and rules. Only read the book
  // when opening this drawer, never while moving between course cards.
  const unfinished=$('unfinished-courses'), picker=$('course-picker');
  function filterCourses(on) {
    unfinished.setAttribute('aria-pressed',String(on));
    picker.classList.toggle('unfinished',on);
  }
  unfinished.onclick=()=>filterCourses(!picker.classList.contains('unfinished'));
  function markCourses(){
    filterCourses(false);
    const arcade=!isSafety(), records=arcade ? storedCourseRecords() : {};
    for(const button of courseButtons){
      delete button.dataset.progress;
      button.classList.remove('mastered');
      button.removeAttribute('aria-description');
      if(!arcade || button.hidden || button.disabled)continue;
      const id=button.dataset.course, record=courseRecord(id,records);
      const done=record.cleared.length, count=courseChallenges[id].length;
      if(done>=count)button.classList.add('mastered');
      if(done||record.best){
        button.dataset.progress=done+'/'+count;
        button.setAttribute('aria-description',done+' of '+count+' challenges cleared');
      }
    }
    setCategory(category);
  }
  function close(refocus=false) {
    if (!open) return false;
    if (open === 'ride-change') syncVoice();
    if (open === 'venue-change') filterCourses(false);
    const old = $(open);
    $(panes.get(open)).hidden = true;
    old.setAttribute('aria-expanded','false');
    open = '';
    delete $('title').dataset.drawer;
    if (refocus) { old.focus({preventScroll:true}); old.scrollIntoView({block:'nearest'}); }
    return true;
  }
  for (const [id,panel] of panes) {
    const button = $(id), drawer = $(panel);
    button.onclick = () => {
      const same = open === id;
      close();
      if (same) {button.focus({preventScroll:true});return}
      open = id;
      $('title').dataset.drawer = panel;
      if(panel==='venue-drawer')markCourses();
      drawer.hidden = false;
      button.setAttribute('aria-expanded','true');
      if(panel==='venue-drawer')menu.scrollTop=0;
      if (panel==='mode-drawer') {menu.scrollTop=0;Premiere.enter();return}
      const first = drawer.querySelector('#practice-links button:not([hidden])') ||
        drawer.querySelector('.course[aria-pressed=true]:enabled:not([hidden])') ||
        drawer.querySelector('[aria-pressed=true]:not([disabled])') ||
        drawer.querySelector('.alt-modes button:not([hidden])') || drawer.querySelector('button');
      first?.focus({preventScroll:true});
      if (drawer.offsetHeight < menu.clientHeight) drawer.scrollIntoView({block:'nearest'});
      else first?.scrollIntoView({block:panel==='venue-drawer'?'nearest':'center'});
    };
    drawer.querySelector('.drawer-back').onclick = () => close(true);
  }
  function cycle(by) {
    close();
    if (!$('prev-track').disabled) cycleCourse(by);
  }
  $('prev-track').onclick = () => cycle(-1);
  $('next-track').onclick = () => cycle(1);
  $('venue-ticket').addEventListener('keydown',e=>{
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault(); e.stopPropagation(); cycle(e.key==='ArrowRight'?1:-1);
  });
  $('ride-picker').addEventListener('click',e=>{
    if (e.target.closest('[data-ride]:enabled')) close(true);
  });
  $('partybtn').addEventListener('click',()=>close());
  function refresh(career) {
    const safe=isSafety(), id=activeCourse.id;
    $('title').dataset.screen=career?'career':safe?'safety':'arcade';
    $('home-setup').hidden = career;
    // Career has a contract board instead of the free ride controls.
    const rider = $('rider-change');
    if (career) {
      if (rider.previousElementSibling !== $('career-board')) $('career-board').after(rider);
      return;
    }
    if (rider.nextElementSibling !== $('ride-change')) $('ride-change').before(rider);
    const choices = courseButtons.filter(b=>!b.hidden);
    const index = choices.findIndex(b=>b.dataset.course === id);
    if (index<0) return;
    const selected = choices[index], art = $('ticket-scene');
    if (art.dataset.art !== id) {
      const svg = selected.querySelector('svg.venue').cloneNode(true);
      svg.innerHTML = svg.innerHTML.replaceAll('id="','id="ticket-').replaceAll('url(#','url(#ticket-');
      art.replaceChildren(svg);
      art.dataset.art = id;
    }
    const record = safe ? Safety.best(id) : null;
    $('track-name').textContent = activeCourse.name;
    $('track-number').textContent = safe ? (Safety.stage(id)?.bonus ? 'Bonus trial' : 'Trial '+Safety.stage(id)?.number+' of 6')+(record?'  /  '+record.medal:'') :
      'Course '+String(index+1).padStart(2,'0')+'  /  '+String(choices.length).padStart(2,'0');
    $('venue-change').setAttribute('aria-label',activeCourse.name+'. Choose a course');
    $('prev-track').disabled = $('next-track').disabled = choices.filter(b=>!b.disabled).length<2;
    $('venue-medals').innerHTML = safe ? Safety.board() : '';
    const mods = safe ? '' : Mutators.label();
    $('ride-change').firstElementChild.innerHTML = icon('ride-'+Vehicles.current.id)+Vehicles.current.label+'<small>'+(mods || 'Ride & collection')+'</small>';
    $('ride-change').title = Vehicles.current.name+' · Ride & collection'+(mods?' · '+mods:'');

  }
  // Browsing a dialog preserves the title setup. Commit to a game only at launch.
  function route(target){
    close();
    if(Career.viewing || mode!==target)chooseMode(target);
  }
  // Career previews borrow a vehicle and venue. A free run gets the player's actual setup.
  return {refresh,close,route,syncVoice,filterCourses,setCategory,get category(){return category},get course(){return Career.viewing && beforeCareer ? COURSES[beforeCareer.course] : activeCourse},get catalog(){return false}};
})();
