// Internal smoke test. Load this file only on an isolated test origin.
// Use the game's manual clock so repeat checks have actual solver contacts.
(()=>{
  const link=sel=>document.querySelector(sel);
  const click=sel=>{const b=link(sel);if(!b||b.disabled)throw Error('Missing control '+sel);b.click()};
  const log=msg=>{const pre=link('#qa-log');pre.hidden=false;pre.textContent+=msg+'\n';pre.scrollTop=pre.scrollHeight};
  function failure(e){log('ERROR '+(e.stack||e.message||String(e)).slice(0,750))}
  addEventListener('error',e=>failure(e.error||e.message));
  addEventListener('unhandledrejection',e=>failure(e.reason));
  const check=(ok,label)=>{if(!ok)throw Error(label)};
  const tick=(n=1)=>{for(let i=0;i<n;i++)FF.advance(1/60,60,false)};
  const ids=['barn','wedding','bowling','mall'];
  const wait=()=>new Promise(resolve=>setTimeout(resolve,60));
  function trial(power=.55,bail=false){
    const {G}=FF;
    check(G.state==='aim','Expected aim, got '+G.state);
    FF.key('Space');G.charge=power;FF.key('Space','keyup');
    if(bail){
      for(let i=0;i<330&&G.state==='rolling'&&FF.cart.translation().z<FF.course.lip-.8;i++)tick();
      FF.key('Space');tick();FF.key('Space','keyup');
    }
    for(let i=0;i<1300&&G.state!=='report';i++)FF.advance(1/30,30,false);
    check(G.state==='report','No report on '+FF.course.id+' '+G.state);
    const r=FF.run.reaction;
    const note=FF.Wreck.active?'take '+FF.Circuit.leg+' '+FF.Wreck.stage+(r?.advanced?' hit':' missed'):'arcade';
    log([FF.course.id,note,'chain',r?.mask,'points',r?.points,FF.run.score].join(' '));
    check(Number.isFinite(FF.run.score),'Non-finite score');
    return r;
  }
  function start(id){click('#more-modes');click('#circuitbtn');click('#wreck-card');if(id)click('[data-wreck="'+id+'"]')}
  function replay(){
    const {Replay}=FF;
    click('#replaybtn');tick();
    click('#replay-edit');click('#replay-pin');
    Replay.seek(Replay.span[1]*.56);Replay.orbit({yaw:.74,pitch:.14});click('#replay-pin');
    check(!link('#replay-preview').disabled,'Preview disabled');
    click('#replay-preview');tick(5);
    check(Replay.playing,'Preview is paused');
    Replay.seek(0);Replay.seek(Replay.span[1]*.64);tick();
    check(FF.camera.position.toArray().every(Number.isFinite),'Camera path');
    click('#replay-back');tick();
    check(!Replay.active,'Replay did not close');
    log('Camera path and seek passed');
  }
  async function sequence(venues=ids){
    const old=['ff-ghost-v1','ff-course-records-v1'].map(k=>localStorage.getItem(k));
    for(const id of venues){
      start(id);await wait();
      for(let n=1;n<=3;n++){
        check(FF.Circuit.leg===n,'Bad leg');
        let r=trial(n===3?.21:.47);
        if(n===1&&id==='barn'){
          const before=FF.Circuit.result.sum;
          replay();click('#againbtn');tick();check(FF.Wreck.stage===0,'Accidentally banked damage');
          r=trial(.47);log('Retry '+before+' / '+FF.Circuit.result.sum);
        }
        if(!r.advanced){click('#againbtn');tick();r=trial(.05)}
        check(r.advanced,'Unreachable '+id+' take '+n);
        if(n<3){const next=FF.Circuit.result.next;click('#tour-next');tick();check(FF.Wreck.stage===next,'Layout not committed')}
        await wait();
      }
      click('#coursesbtn');tick();check(!FF.Wreck.active,'Leaked wreck');
    }
    check(['ff-ghost-v1','ff-course-records-v1'].every((k,i)=>localStorage.getItem(k)===old[i]),'Records leaked');
    log(venues.length+' circuit(s) and record isolation checked');
  }
  async function regular(){
    FF.Hall.open('news');click('[data-press="offers"]');click('[data-brand="0"]');click('#hh-close');
    await wait();
    for(const id of [...ids,'plaza','trampoline','putt']){
      click('.course[data-course="'+id+'"]');click('#startbtn');
      trial(id==='mall'?.15:.72,true);
      check(!!FF.run.pressReceipt,'Missing Gazette record');
      click('#coursesbtn');tick();await wait();
    }
    log('Sponsor, Gazette and Arcade passed');
  }
  async function tour(){
    click('#overdrivebtn');click('[data-od-code="LIFTOFF"]');click('#od-start');tick();
    check(FF.run.odKit?.rules===4,'Overdrive wrong version');
    trial(.8,true);click('#tour-next');tick();
    log('Pit · '+link('#circuit').innerText.slice(0,360));
  }
  async function all(){
    const courses=Array.from(document.querySelectorAll('.course[data-course]'),b=>b.dataset.course);
    for(const id of courses){
      click('.course[data-course="'+id+'"]');click('#startbtn');
      check(FF.course.id===id,'Expected '+id+' got '+FF.course.id);
      const r=trial(id==='mall'?.15:.66,true);
      check(r,'Missing reaction '+id);
      check(FF.run.pressReceipt,'No result '+id);
      click('#coursesbtn');tick();await wait();
    }
    log('Checked '+courses.length+' complete launches and reports');
  }
  function mount(){
    const panel=document.createElement('aside');panel.style='position:fixed;right:2px;bottom:2px;z-index:9999;pointer-events:auto;background:#fff;color:#000;font:13px monospace';
    panel.innerHTML='<pre style="margin:0;max-height:40vh;max-width:670px;overflow:auto;white-space:pre-wrap" id="qa-log" hidden></pre>';
    document.body.append(panel);
    for(const [name,method] of Object.entries({sequence,all,mall:()=>sequence(['mall']),regular,tour,preview:()=>start(),hide:()=>panel.hidden=true})){
      const b=document.createElement('button');b.style='background:#fff;color:#111;border:1px solid #333;cursor:pointer;padding:5px';b.textContent=name;
      b.onclick=async()=>{
        try{FF.manualFrames=true;await method();FF.advance(1/60);FF.manualFrames=false;}
        catch(e){failure(e)}
        finally{if(window.FF)FF.manualFrames=false}
      };
      panel.append(b);
    }
  }
  mount();
})();
