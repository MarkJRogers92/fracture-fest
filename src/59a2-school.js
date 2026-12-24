// A lesson pins a single goal to a normal Arcade run. No score, physics, inventory or
// input shortcuts live here. Retry keeps the pin, Courses clears it.
const StuntSchool=(()=>{
  const {entries,signatures,progress,rank}=Style;
  const modal=document.createElement('dialog');
  modal.id='stunt-school';
  modal.setAttribute('aria-labelledby','school-heading');
  document.body.append(modal);
  let opener,selected,current=null,scroll=0;
  const canStart=()=>G.state==='title'&&(!isSafety()&&!Career.viewing||Home.catalog)&&!Daily.active&&!Tutorial.active&&!Circuit.active&&!$('pause').open;
  const bails=['eject','dive','cannon','side'],poses=['star','reach','tuck','kick'];
  const groups=[
    ['Perfect bails',bails,'#7fe7ff'],['Air poses',poses,'#67efbe'],
    ['Impact moves',['crashdown','rebound'],'#ffaf85'],
    ['Rotations',['front','back','roll','spin'],'#c6acff'],
    ['Signatures',Object.keys(signatures),'#ffdc71'],
  ];
  const dirs={eject:'',dive:'↑',cannon:'↓',side:'← or →',star:'',reach:'↑',tuck:'↓',kick:'← or →',front:'↑',back:'↓',roll:'← or →'};
  const combo=(id,key)=>dirs[id]?(dirs[id].length>1?'← / →':dirs[id])+' + '+key:key;
  const name=id=>entries[id][0];
  const sequence=id=>signatures[id]?.slice(2)??[id];
  const keyboard={charge:'Space',bail:'Space',flail:'Space',pose:'Shift',bounce:'Space',retry:'R'};
  const gamepad={charge:'A',bail:'A',flail:'A',pose:'LT',bounce:'A',retry:'Y'};
  const touch={charge:'Charge',bail:'Bail',flail:'Flail',pose:'Pose',bounce:'Bounce',retry:'Restart'};
  const keys=()=>UI.padMode||G.padSeen?gamepad:coarsePointer.matches?touch:bindingsForSchool();
  function bindingsForSchool(){
    return Object.fromEntries(Object.entries(keyboard).map(([id,key])=>[id,key==='R'?Bindings.label('KeyR'):Bindings.text(key)]));
  }
  // Route cards and in-flight prompts describe the unified Space + Arrows (+ optional Shift Pose) inputs.
  function steps(id,k){
    const seq=sequence(id),launch=id==='spin'?'side':seq[0],perfect=bails.includes(launch);
    const list=[['Charge',`Hold ${k.charge}, then release near full power to start rolling.`]];
    const bail=perfect?combo(launch,k.bail):k.bail;
    list.push([perfect?name(launch):'Bail',`At the orange cue, tap ${bail}${launch==='eject'?' with no direction':''}.`]);
    for(const move of seq){
      if(bails.includes(move))continue;
      if(move==='crashdown'){
        list.push(['Crashdown',`Release the direction controls. When the orange target is over loose props, tap ${k===touch?'Slam':k.flail} once to dive straight down. The shockwave knocks them away.`]);
      }else if(move==='rebound'){
        list.push(['Impact bounce',`At the cue after a hard hit, tap ${k.bounce} (+ arrow to aim) within 0.65 s to bounce up.`]);
      }else if(poses.includes(move)||move==='pose'){
        const neutral=move==='star'||move==='pose';
        list.push([move==='pose'?'Any pose':name(move),`${move==='pose'?'On the bounce':'In the air'}, hold ${neutral?k.pose:combo(move,k.pose)}${neutral?' with no direction':''} for 0.16 s.`]);
      }else if(move==='spin'){
        list.push([name(move),'Release the controls and let the sideways bail carry you through a full twist. More airtime helps.']);
      }else{
        list.push([name(move),`${id==='rewind'&&move==='back'?'As soon as Frontflip scores, switch to':'In the air, hold'} ${combo(move,k.flail)} for a full turn.`]);
      }
    }
    return list;
  }

  // Small line drawings double as direction cues. The subject and orbit are drawn
  // separately so the figure stays legible at the size of a thumb control.
  function art(id){
    const shape={
      eject:'M20 6v28 M13 13l7-7 7 7 M9 25v7 M31 21v6',
      dive:'M7 32 32 7 M15 7h17v17 M7 20l5-5 M20 32l5-5',
      cannon:'M20 6v28 M13 27l7 7 7-7 M9 12v7 M31 8v6',
      side:'M4 20h32 M11 13l-7 7 7 7 M29 13l7 7-7 7',
      star:'M20 15v8 M7 12l13 5 13-5 M10 34l10-11 10 11',
      tuck:'M22 13q11 2 6 14t-16 1 M21 27l-9-10-3 11 M23 16l-7 4-7-4',
      reach:'M20 15v10 M12 5l8 12 8-12 M17 35l3-10 3 10',
      kick:'M17 14l5 9 M7 25l10-9 11-1 M10 33l12-10 12-2',
      front:'M32 16A13 13 0 1 0 32 26 M24 13l8 4 2-9 M16 22l7-5',
      back:'M8 16A13 13 0 1 1 8 26 M16 13l-8 4-2-9 M24 22l-7-5',
      roll:'M26 7C11 0 4 22 8 31s14 4 17-4 M26 7v7l-8-1 M34 7q4 11-3 20',
      spin:'M28 12C-2 7-5 28 18 29s26-14 2-10 M22 13l-6 6 6 5',
      crashdown:'M20 4v22 M10 16l10 10 10-10 M9 24l-6 7 17 5 17-5-6-7 M6 6l3 8 M34 6l-3 8',
      aftershock:'M9 5l8 19L30 6m-9 2 9-2 2 9 M3 22l5 3-4 4 11 4m18-11-5 3 5 4-12 4',
      rebound:'M4 10l14 20L33 6 M22 8l11-2 1 11 M9 34h19',
      express:'M3 17L36 5l-9 30-9-10-5 6-1-10 24-16 M12 21l6 4',
      human:'M20 4a16 16 0 1 1-.1 0 M15 14h1 M22 12h1 M19 20h1',
      ninja:'M10 8a15 15 0 1 1-4 6Q1 32 20 29t3-19q-14-2-9 10t9-2',
      firework:'M20 3v9 M20 28v9 M3 20h9 M28 20h9 M8 8l6 6 M8 32l6-6 M32 8l-6 6 M32 32l-6-6 M20 20h.1',
      rewind:'M6 13h19a10 10 0 1 1 0 20H15 M16 4 6 13l10 9',
      rebounder:'M5 22l8 10 10-24 M14 11l9-3 3 10 M24 25l4 7 8-18',
    };
    const [x,y]=id==='kick'?[14,9]:id==='tuck'?[17,10]:[20,9];
    return `<svg aria-hidden="true" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="3.1" stroke-linejoin="round" stroke-linecap="round">
      <path d="${shape[id]||'M20 3l5 11 12 2-9 8 2 12-10-6-10 6 2-12-9-8 12-2Z'}"/>
      ${poses.includes(id)?' <circle cx="'+x+'" cy="'+y+'" r="3" fill="currentColor" stroke="none"/>':''}</svg>`;
  }
  const points=id=>signatures[id]?'1,000':entries[id][2];
  function book(){
    const counts=progress(),all=Object.values(counts),k=keys();
    const bounce=`Tap ${k.bounce} on impact. Add a direction to aim.`;
    const list=groups.map(([title,ids,ink])=>`<section style="--stunt-ink:${ink}">
      <h3>${title} <span>${ids.filter(id=>counts[id]).length} / ${ids.length}</span></h3>
      <div class="school-grid">${ids.map(id=>{
        const n=counts[id];
        return `<button type="button" class="stunt-entry ${n?'found':''}" data-stunt="${id}" aria-label="${name(id)}, ${rank(n)}, ${n} of 5. See controls">
          ${art(id)}<span><b>${name(id)}</b><span class="school-level" data-level="${rank(n)}">${n?rank(n)+' · '+n+'/5':'+'+points(id)+' style'}</span></span>
          </button>`;
      }).join('')}</div>${ids.includes('crashdown')?`<p>Tap ${k===touch?'Slam':k.flail} alone in midair to crash down. ${bounce}</p>`:''}</section>`).join('');
    return `<div class="school-book">
      <div class="school-meter"><strong>${all.filter(Boolean).length} / ${all.length} collected</strong><b>${all.filter(n=>n===5).length} gold</b></div>
      <div class="school-track" aria-hidden="true">${all.map(n=>`<i data-level="${rank(n)}"></i>`).join('')}</div>
      <p>${canStart()?'Pick a move to practice on this course.':'Pick a move to see the controls.'} Earn each move once per completed run. Bronze at 1, Silver at 3, Gold at 5.</p>
      ${current?`<button type="button" class="quiet" data-end-lesson>End lesson · ${name(current)}</button>`:''}
      ${list}
      ${Freestyle.guideHTML()}
      <p>Mix moves for up to 6× Style. The first signature per run adds 1,000 before the multiplier. Collect in Crash Arcade and Overdrive.</p>
    </div>`;
  }
  function detail(id){
    const n=progress()[id],k=keys(),group=groups.find(([,ids])=>ids.includes(id));
    const desc=signatures[id]?.[1];
    const hint=desc?`${desc}. Chain these in order as your first signature.`:id==='rebound'?'A held button won’t trigger a bounce. Watch for the impact cue.':'';
    const show=canStart();
    return `<section class="school-detail" style="--stunt-ink:${group[2]}">
      <div class="school-lead">${art(id)}<div><strong>${group[0]} · +${points(id)} style</strong>
      <div data-level="${rank(n)}">${rank(n)} · ${n} / 5${n===5?' · Mastered':''}</div></div></div>
      ${hint?`<p>${hint}</p>`:''}
      <ol>${steps(id,k).map(([what,how])=>`<li><b>${what}</b> ${how}</li>`).join('')}</ol>
      ${show?`<button type="button" data-practice class="btn">Practice ${name(id)}</button>
        <p>${Home.course.name} · Normal Arcade scoring. ${k.retry==='Restart'?'Pause and choose Restart':k.retry} to retry. Courses ends the lesson.</p>`:
        '<p>Start a guided run from the Stunt Book on the Crash Arcade course picker.</p>'}
    </section>`;
  }
  function show(id){
    selected=id;
    modal.innerHTML=`<header><div><span>Stunt School</span><h2 id="school-heading">${id?name(id):'Stunt Book'}</h2></div>
      <button type="button" class="quiet" data-school-back>${id?'Back':'Close'}</button></header>${id?detail(id):book()}`;
    if(!modal.open){modal.showModal();UI.sound('open')}
    modal.querySelector('[data-school-back]').focus({preventScroll:true});
    modal.scrollTop=id?0:scroll;
  }
  function open(trigger){
    if(modal.open)return;
    opener=trigger||document.activeElement;
    scroll=0;show();
  }
  function close(){
    modal.close();modal.replaceChildren();
    if(opener?.isConnected)opener.focus({preventScroll:true});
    selected=opener=undefined;
  }
  function back(){
    if(selected&&!Circuit.open){
      const id=selected;
      show();modal.querySelector(`[data-stunt="${id}"]`).focus({preventScroll:true});
    }else close();
  }
  function leave(){current=null}
  function practice(){
    if(!canStart()||!selected)return;
    current=selected;
    close();
    if(Circuit.open)$('circuit').close();
    Home.route('arcade');enableGameAudio();showLayer('title',false);startRun();
  }
  // The Circuit menu contains the same list. Its detail view stacks above that
  // menu so Back and the gamepad B button always return to the original card.
  document.addEventListener('click',event=>{
    const b=event.target.closest?.('.school-book [data-stunt]');
    if(!b||!Object.hasOwn(entries,b.dataset.stunt))return;
    if(modal.open)scroll=modal.scrollTop;
    else opener=b;
    show(b.dataset.stunt);
  });
  modal.onclick=e=>{
    if(e.target.closest('[data-school-back]'))back();
    else if(e.target.closest('[data-practice]'))practice();
    else if(e.target.closest('[data-end-lesson]')){leave();scroll=0;show()}
  };
  modal.addEventListener('cancel',e=>{e.preventDefault();back()});
  modal.addEventListener('keydown',e=>{
    e.stopPropagation();
    // A browser can make repeated native dialog cancels non-cancelable.
    // Handle Escape once, before it can also close the whole book.
    if(e.code==='Escape'){e.preventDefault();if(!e.repeat)back();return}
    if(!e.code.startsWith('Arrow'))return;
    e.preventDefault();
    UI.move(e.code==='ArrowRight'?1:e.code==='ArrowLeft'?-1:0,e.code==='ArrowDown'?1:e.code==='ArrowUp'?-1:0);
  });
  function pad(pad,pressed,just){
    if(just(1))back();
    else{UI.pad(pad,pressed,just);if(just(0)||just(9))UI.press()}
  }

  function achieved(t){return t.seen.has(current)||t.signature===current}
  function next(t){
    if(!signatures[current])return current;
    if(t.signature)return null;
    // Find the longest matching suffix of the actual scoring sequence. A pose
    // between two signature steps can break the chain even if both moves scored.
    const seq=sequence(current);
    for(let n=Math.min(seq.length-1,t.moves.length);n>=1;n--){
      if(seq.slice(0,n).every((id,i)=>id===t.moves.at(i-n)))return seq[n];
    }
    return seq[0];
  }
  function missed(t,id){
    return !id||bails.includes(id)||current==='spin'&&t.launch!=='side'||id==='rebound'&&t.rebounds>0;
  }
  function coach(t){
    const k=keys();
    if(G.state==='aim')return 'Goal · '+name(current);
    if(achieved(t))return name(current)+' ✓ · '+t.mult+'×';
    const id=next(t);
    if(G.state==='rolling'){
      if(G.bailQueued)return 'Bail locked in';
      const bail=current==='spin'?'side':id;
      if(!bails.includes(bail))return 'On orange · '+k.bail;
      return 'Orange · '+combo(bail,k.bail);
    }
    if(missed(t,id)||G.state==='settle'||(id==='crashdown'&&!Crashdown.openForDrop))return name(current)+' · '+(k.retry==='Restart'?'Pause to retry':k.retry+' to retry');
    if(id==='crashdown')return RUN.crashdown ? 'Crashdown · incoming' : 'Tap '+(k===touch?'Slam':k.flail)+' alone in midair';
    if(id==='rebound')return 'Hit → tap '+k.bounce+' (+ arrow)';
    if(id==='spin')return 'Let go · twist 360°';
    if(id==='pose'||poses.includes(id))return 'Hold '+combo(id,k.pose);
    return 'Hold '+combo(id,k.flail);
  }
  function recap(t){
    if(!current)return '';
    const success=achieved(t),id=next(t),k=keys();
    let tip;
    if(success){
      const medal=rank(progress()[current]);
      tip='Lesson complete · '+(medal==='Untried'?'Move landed':medal);
    }
    else if(!id)tip='Only your first signature counts. Try this chain first.';
    else if(missed(t,id))tip='Follow the direction cue on orange, then keep the chain in order.';
    else if(id==='crashdown')tip=`After bailing, let go of all directions and tap ${k===touch?'Slam':k.flail} while the rider is high in the air.`;
    else if(id==='rebound')tip=`Tap ${k.bounce} (+ arrow to aim) at the impact cue.`;
    else if(poses.includes(id)||id==='pose')tip=`Hold ${combo(id,k.pose)} in the air.`;
    else tip='Try more speed and bail right on orange for extra airtime.';
    return `<section class="tour-score school-result"><div><span>Stunt School · ${name(current)}</span><b>${success?'Landed':'Retry'}</b></div><div>${tip}</div></section>`;
  }
  return {open,book,pad,leave,coach,recap,get current(){return current},get visible(){return modal.open}};
})();

const schoolStyle=document.createElement('style');
schoolStyle.textContent=`
#stunt-school{pointer-events:auto;position:fixed;inset:0;margin:auto;width:min(750px,95vw);max-width:95vw;max-height:94vh;max-height:94dvh;overflow:auto;overscroll-behavior:contain;background:#0d1a2e;color:#f6f8ff;border:1px solid #758dac;border-radius:17px;box-shadow:0 14px 65px #000b;padding:0 clamp(12px,3vw,23px) 14px}
#stunt-school::backdrop{background:#030b18c9}
#stunt-school header{background:#0d1a2e;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:16px 0;position:sticky;top:0;z-index:1}
#stunt-school header span,.school-book h3,.school-lead strong{font:800 12px/1.3 Inter,system-ui;letter-spacing:.12em;text-transform:uppercase;color:var(--stunt-ink,#78efd2)}
#stunt-school h2{font:400 clamp(21px,5vw,35px)/1.14 Bungee,system-ui;margin:3px 0 0;text-shadow:0 3px #20456e}
#stunt-school button{min-height:44px;scroll-margin-block:95px 16px}
#stunt-school button:focus-visible{outline:3px solid white;outline-offset:2px}
.school-book,.school-detail{font:400 14px/1.45 Inter,system-ui;color:#d7e5fa}
.school-book p,.school-detail p{margin:10px 0 4px}
.school-book h3,.school-meter{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:17px 0 7px}
.school-meter{margin:0;color:white;font-size:15px}
.school-meter b{color:#ffdf74}
.school-track{display:flex;gap:3px;margin-top:7px}
.school-track i{height:7px;background:currentColor;flex:1;border-radius:2px;color:#34465e}
.school-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px}
.school-grid > :only-child{grid-column:1 / -1}
.school-book .stunt-entry{cursor:pointer;text-align:left;display:flex;align-items:center;gap:8px;min-width:0;background:linear-gradient(112deg,#233850,#18283e);color:#ccddf2;border:1px solid #3a4e67;padding:9px 8px;border-radius:9px;font:600 12px/1.3 Inter,system-ui}
.school-grid:has([data-stunt=crashdown]){grid-template-columns:repeat(2,minmax(0,1fr))}
.school-book .stunt-entry.found{border-color:#497277;background:#173345}
.school-book .stunt-entry:is(:hover,:focus-visible){background:#2d4260;border-color:var(--stunt-ink)}
.school-book .stunt-entry b{font-size:14px;line-height:1.15;margin-bottom:4px;color:#fff}
.school-book .stunt-entry svg,.school-lead svg{flex:none;width:31px;height:31px;color:var(--stunt-ink)}
:is(.school-book,.school-detail) [data-level="Bronze"]{color:#ffae86}
:is(.school-book,.school-detail) [data-level="Silver"]{color:#edf5ff}
:is(.school-book,.school-detail) [data-level="Gold"]{color:#ffdd6e}
.school-lead{display:flex;align-items:center;gap:12px;padding:10px 14px;background:#1c304a;border-left:4px solid var(--stunt-ink);border-radius:8px;font-weight:800}
.school-lead svg{width:49px;height:49px}
.school-detail ol{padding:0;list-style:none;counter-reset:step;margin:12px 0 16px}
.school-detail li{position:relative;padding:10px 0 10px 42px;border-top:1px solid #324663;min-height:48px}
.school-detail li:first-child{border:0}
.school-detail li:before{content:counter(step);counter-increment:step;position:absolute;left:0;top:10px;width:29px;height:29px;text-align:center;font:400 14px/29px Bungee,system-ui;background:#263e5d;border-radius:50%;color:var(--stunt-ink)}
.school-detail li b{display:block;color:#fff}
.school-detail .btn{font-size:16px;width:100%;padding:12px 8px;margin-bottom:6px}
@media(min-width:591px){.school-book section:last-of-type .school-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:590px){
  .school-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
  .school-book .stunt-entry{gap:6px;padding:9px 7px;font-size:11px}
  .school-book .stunt-entry b{font-size:13px}
  .school-book .stunt-entry svg{width:25px;height:25px}
  .school-meter{font-size:14px}.school-book,.school-detail{font-size:13px}
  #stunt-school header{padding:11px 0}
}
@media(max-height:440px){#stunt-school header{position:static;padding-block:10px}.school-detail li b{display:inline;margin-right:6px}}
`;
document.head.append(schoolStyle);
