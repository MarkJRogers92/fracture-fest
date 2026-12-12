// The Style score uses deliberate moves and never multiplies injury points.
const Style=(()=>{
  const KEY='ff-stunts-v1', TAU=Math.PI*2;
  const axes={pitch:['front','back'],roll:['roll','reverse'],yaw:['spin','counter']};
  const track=()=>({moves:[],pitch:0,roll:0,yaw:0});
  function turn(t,axis,d){
    t[axis]+=d;
    if(Math.abs(t[axis])<TAU-.55)return;
    const dir=Math.sign(t[axis]);
    t[axis]-=dir*TAU;
    const id=axes[axis][dir>0?0:1];
    t.moves.push(id);
    return id;
  }
  const moves={
    eject:['Ejector','Load + bail straight up',300],
    dive:['Superman','Load + ↑ bail for distance',350],
    cannon:['Cannonball','Load + ↓ bail into a flip',350],
    side:['Sidewinder','Load + side bail to spin',350],
    star:['Starfish','Pose with no arrows',250],
    tuck:['Tuck','Pose + ↓',300],
    reach:['High Dive','Pose + ↑',300],
    kick:['Flying Kick','Pose + either side',350],
    front:['Frontflip','Hold Flail + ↑ for one turn',450],
    back:['Backflip','Hold Flail + ↓ for one turn',450],
    roll:['Barrel Roll','Hold Flail + either side',400],
    spin:['Flat Spin','Finish a 360° twist',450],
    rebound:['Rebound','Tap Pose right after impact',500],
  };
  const signatures={
    express:['Air Mail','Superman → High Dive','dive','reach'],
    human:['Human Bowling','Cannonball → Tuck','cannon','tuck'],
    ninja:['Spin Cycle','Sidewinder → Flying Kick','side','kick'],
    firework:['Firework','Ejector → Starfish → Rebound','eject','star','rebound'],
    rewind:['Return to Sender','Frontflip → Backflip','front','back'],
    rebounder:['Second Act','Rebound → any pose','rebound','pose'],
  };
  function reset(){
    RUN.cartWrecks=0;
    if(isSafety()||Daily.active||Career.active||Tutorial.active||(Circuit.active&&!Circuit.stunt))return;
    RUN.style={moves:[],mult:1,raw:0,poses:0,rebounds:0,load:0,poseTime:0,window:-1,seen:new Set()};
  }
  function credit(id){
    const t=RUN.style;
    if(!t||t.moves.length>=24)return;
    const fresh=!t.seen.has(id);
    if(!fresh && t.moves.includes(id,t.moves.indexOf(id)+1))return;
    t.moves.push(id); t.seen.add(id);
    t.mult=Math.min(6,1+(t.seen.size-1)*(Circuit.has('showtime')?1:.5));
    t.raw+=fresh?moves[id][2]:Math.round(moves[id][2]/4);
    const pose=['kick','reach','star','tuck'].includes(id);
    if(pose)t.poses++;
    if(!t.signature){
      for(const [key,[,,...seq]] of Object.entries(signatures)){
        if(seq.length>t.moves.length||!seq.every((s,i)=>s==='pose'?pose:t.moves.at(i-seq.length)===s))continue;
        t.signature=key;t.raw+=1000;
        HUD.pop(signatures[key][0].toUpperCase(),'+1,000 style · '+signatures[key][1]);
        SFX.cheer(.65,.08);break;
      }
    }
    if(AU.ctx)AU.tone('triangle',360+t.mult*80,550+t.mult*120,.09,.14);
  }
  function prepare(){
    const t=RUN.style;
    if(!t||t.load<.2)return;
    t.side=steerInput();
    t.launch=Math.abs(t.side)>.3?'side':foreAftInput()>.3?'dive':foreAftInput()<-.3?'cannon':'eject';
  }
  function launch(){
    const id=RUN.style?.launch;
    if(!id)return null;
    credit(id);
    return {lift:id==='eject'?2.25:1,forward:id==='dive'?3:0,pitch:id==='cannon'?4.6:0,yaw:id==='side'?RUN.style.side*6:0};
  }
  // Paired spring impulses move the limbs relative to the torso without creating thrust.
  function pose(id,h){
    const torso=RB.chest,p=torso.translation(),v=torso.linvel(),q=torso.rotation();
    const target=V3(), reaction={x:0,y:0,z:0};
    function pull(k,x,y,z){
      const b=RB[k],a=b.translation(),u=b.linvel();
      target.set(x,y,z).applyQuaternion(q);
      target.set((p.x+target.x-a.x)*100+(v.x-u.x)*8,(p.y+target.y-a.y)*100+(v.y-u.y)*8,(p.z+target.z-a.z)*100+(v.z-u.z)*8);
      target.clampLength(0,52).multiplyScalar(h*b.mass());
      b.applyImpulse(target,true);
      reaction.x-=target.x;reaction.y-=target.y;reaction.z-=target.z;
    }
    for(const side of [-1,1]){
      const suffix=side===1?'L':'R';
      if(id==='tuck'){
        pull('forearm'+suffix,side*.16,-.14,.36);pull('shin'+suffix,side*.12,-.43,.35);
      }else{
        const reach=id==='reach',kick=id==='kick'&&side===1;
        pull('forearm'+suffix,side*(reach?.16:.68),reach?.56:.19,reach?.23:0);
        pull('foot'+suffix,side*(id==='star'?.54:.12),kick?-.33:-1.12,kick?.88:-.07);
      }
    }
    torso.applyImpulse(reaction,true);
  }
  function contact(dv){
    const t=RUN.style;
    if(!t||G.state!=='ragdoll'||dv<3.2||G.releaseT<.09||G.simT<(t.cool??0)||t.rebounds>=(Circuit.has('spring')?2:1)||t.window>0)return;
    t.window=G.simT+.55;
    if(coarsePointer.matches)$('touch-brake').textContent='Bounce';
  }
  function step(h){
    const held=!!brakeInput();
    if(Circuit.care){
      if(held&&!RUN.wasBrake&&!RUN.recovered&&G.state==='ragdoll'&&Aerial.airborne()){
        RUN.recovered=true; RUN.coverUntil=G.simT+(Circuit.has('reflex')?1.3:.65);
        Aerial.recover();
        HUD.pop('RECOVERY','rotation slowed · impact shield');
      }
      RUN.wasBrake=held;
      return;
    }
    const t=RUN.style;
    if(!t)return;
    const pressed=held&&!t.held;t.held=held;
    if(G.state==='rolling'){
      // Once primed, keep the load so the same thumb can move across to Bail.
      if(!G.bailQueued && t.load<.2)t.load=held?Math.min(.2,t.load+h):0;
      return;
    }
    if(G.state!=='ragdoll')return;
    if(t.window>0&&t.window<G.simT){
      t.window=-1;
      if(coarsePointer.matches)$('touch-brake').textContent='Pose';
    }
    if(t.window>0&&pressed){
      t.rebounds++;t.window=-1;t.cool=G.simT+.4;
      const boost=Math.max(2,6-RB.chest.linvel().y);
      for(const k of ORDER)RB[k].applyImpulse({x:0,y:Math.min(10,boost)*RB[k].mass(),z:0},true);
      Aerial.refill(.55);credit('rebound');
      HUD.pop('REBOUND!','air control recharged');
      if(coarsePointer.matches)$('touch-brake').textContent='Pose';
      return;
    }
    if(!held||!Aerial.airborne()||G.wantsFlail||!Aerial.spend(h*.55)){
      t.pose=null;t.poseTime=0;return;
    }
    const id=Math.abs(steerInput())>.3?'kick':foreAftInput()>.3?'reach':foreAftInput()<-.3?'tuck':'star';
    if(t.pose!==id){t.pose=id;t.poseTime=0}
    pose(id,h);
    if(t.poseTime<.16&&(t.poseTime+=h)>=.16)credit(id);
  }
  function points(){
    return Math.round(RUN.style.raw*RUN.style.mult);
  }
  function score(){
    return points()+RUN.tricks.reduce((n,t)=>n+t.pts,0);
  }
  function recap(){
    const t=RUN.style;
    if(!t?.moves.length)return '';
    const list=t.moves.map(id=>moves[id][0]).join(' → ');
    return `<section class="tour-score stunt-summary"><div><span>${t.signature?signatures[t.signature][0]:'Style chain'} · ${t.mult}× Style</span><b>+${fmt(points())}</b></div>
      <div>${list}</div>${t.fresh?`<div class="tv-inventory">${t.fresh} new in Stunt Book</div>`:''}</section>`;
  }
  function heldHint(t){
    if(t.load>0)return 'LOADING…';
    return coarsePointer.matches?'HOLD LOAD FOR TRICKS':'HOLD SHIFT / LT TO LOAD';
  }
  function label(){
    const t=RUN.style;
    if(!t)return '';
    if(G.state==='rolling')return t.load>=.2?'LOADED · BAIL + ARROW':heldHint(t);
    if(t.window>0)return coarsePointer.matches?'BOUNCE NOW!':'REBOUND · SHIFT / LT';
    const id=t.pose||t.moves.at(-1);
    return id?moves[id][0]+' · '+t.mult+'× Style':'';
  }
  function saved(){
    try{const a=JSON.parse(localStorage.getItem(KEY));return Array.isArray(a)?a:[]}catch{return []}
  }
  function finish(){
    const t=RUN.style;
    if(!t?.moves.length)return 0;
    const ids=[...t.seen];if(t.signature)ids.push(t.signature);
    const found=new Set(saved()),fresh=ids.filter(id=>!found.has(id));
    if(fresh.length)try{localStorage.setItem(KEY,JSON.stringify([...found,...fresh]))}catch{fresh.length=0}
    t.fresh=fresh.length;
    return points();
  }
  function book(){
    const have=new Set(saved()),entries={...moves,...signatures};
    const list=group=>Object.entries(group).map(([id,[name,desc]])=>`<div class="stunt-entry ${have.has(id)?'found':''}"><b>${have.has(id)?'★':'·'} ${name}</b><span>${desc}</span></div>`).join('');
    return `<div class="risk-copy"><b>${Object.keys(entries).filter(id=>have.has(id)).length} / ${Object.keys(entries).length} collected</b> · Arcade and Stunt Circuit<br>Shift / LT loads your bail in 0.2 s. Hold it in flight to pose. Release it and hold Space / A with a direction to flip. Tap Shift / LT just after a hard hit to rebound. On touch use Load, Pose and Bounce.</div>
      <div class="stunt-grid">${list(moves)}</div><small class="tv-classics">Signatures · first per run +1,000</small><div class="stunt-grid">${list(signatures)}</div>`;
  }
  return {track,turn,reset,credit,prepare,launch,contact,step,label,finish,book,score,recap};
})();
