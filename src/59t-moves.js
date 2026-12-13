// Freestyle follows the actions already used by Arcade. Never wins input priority
// over a bail, air trick, rebound, or directional roll. Each move pays once.
const Freestyle = (() => {
  const moves = {
    wheelie: ['Wheelie','Hold ↓ on the approach without Load to lift the front wheels.',250],
    drift: ['Powerslide','Hold Load and steer left or right until the ride skids.',300],
    vault: ['Vault','Bail while the front wheels are up for an extra lift.',450],
    split: ['Split Kick','Load, then bail sideways on orange. The ride kicks the other way.',550],
    grab: ['Grab','After Vault or Split Kick, release Flail and hold Pose + ↓ to grab your shins.',600],
    cork: ['Corkscrew','Release Pose after a Grab. Hold Flail + a direction for a full flip or roll in the same flight.',1000],
    slide: ['Floor Burn','Hold Flail as you start an Aftertouch roll. Slide at least 1 m.',450],
  };
  // Use one existing feed line for a link to the next move. The bail and
  // rebound prompts retain their full space, even in phone landscape.
  const next={wheelie:'Bail to vault',drift:'Side bail on orange',vault:'Pose + ↓ to grab',split:'Pose + ↓ to grab',grab:'Flail + ↑ to flip'};
  function reset() {
    if (!RUN.aftertouch || (Circuit.active&&!Circuit.wreck)) return;
    RUN.freestyle={moves:[],points:0,down:0,skid:0,lifted:0,frontUntil:-1,grabbed:false};
  }
  function award(f,id) {
    if (f.moves.includes(id)) return;
    const mult=Math.min(3,1+f.moves.length*.5);
    const [name,,base]=moves[id];
    const pts=Math.round(base*mult);
    f.moves.push(id);
    f.points+=pts;
    RUN.score+=pts;
    HUD.card(name.toUpperCase(),next[id] || 'Freestyle · '+mult+'×','#ffda63',pts,mult);
    if (AU.ctx) AU.tone('triangle',495,594+mult*185,.13,.12);
  }
  function approach(f,h) {
    if (G.bailQueued || !cartOnGround()) return;
    const left=steerInput(), held=brakeInput(), p=cartBody.translation();
    const c=Math.cos(G.aimYaw),s=Math.sin(G.aimYaw), m=cartBody.mass();
    const v=cartBody.linvel(), speed=v.z*c+v.x*s;
    if (speed<2.5) return;
    // The forward axle must lift relative to the road beneath it. Do not
    // mistake a steep kicker, or wheels hanging over a cliff, for a wheelie.
    f.down=!held && foreAftInput()<-.55 ? f.down+h : 0;
    if (f.down>.10 && p.z+.39<activeCourse.lip) {
      const q=cartBody.rotation(), w=cartBody.angvel();
      const nose=2*(q.y*q.z-q.w*q.x);
      const slope=groundAt(p.x+.36*s,p.z+.36*c)-groundAt(p.x-.36*s,p.z-.36*c);
      const rise=nose-slope/Math.hypot(.72,slope);
      const rate=w.x*c-w.z*s;
      // Push against the back axle. A damped torque leaves contacts, yaw,
      // the launch velocity and the pitch at the lip in the physics solver.
      const torque=m*h*clamp((rise-.23)*72-rate*7-1.8,-12,5);
      cartBody.applyTorqueImpulse({x:c*torque,y:0,z:-s*torque},true);
      f.lifted=rise>.085 ? f.lifted+h : 0;
      if (f.lifted>.045) { f.frontUntil=G.simT+.13; award(f,'wheelie'); }
    } else f.lifted=0;
    const dir=Math.sign(left);
    if(!held || Math.abs(left)<.45){f.skid=0;return;}
    f.skid=(dir===f.side ? f.skid : 0)+h;
    f.side=dir;
    if(f.skid>.12 && f.skid<.46){
      // Limited transverse skid with a small countersteer. Never turn a
      // tap into an extended powerslide or overwrite the player's velocity.
      const lateral=dir*(-c*v.x+s*v.z);
      const push=m*h*dir*clamp(4-lateral,0,2.6);
      cartBody.applyImpulse({x:-c*push,y:0,z:s*push},true);
      cartBody.applyTorqueImpulse({x:0,y:m*h*dir*.38,z:0},true);
      if(f.skid>.18 && lateral>.42)award(f,'drift');
    }
  }
  // Store this when the player commits, since the actual release is at the lip.
  function commit(){
    const f=RUN.freestyle;
    if (f) f.vault=f.frontUntil>=G.simT;
  }
  function bail(huck,side){
    const f=RUN.freestyle;
    if (!f) return;
    if (f.vault) {
      for (const key of ORDER) {
        const b=RB[key];
        b.applyImpulse({x:0,y:1.55*b.mass(),z:0},true);
      }
      cartBody.applyTorqueImpulse({x:cartBody.mass()*.6,y:0,z:0},true);
      award(f,'vault');
    }
    if (huck && RUN.style.launch==='side' && Math.abs(side)>.3) {
      const force=cartBody.mass()*4.2*side;
      cartBody.applyImpulse({x:Math.cos(G.aimYaw)*force,y:0,z:-Math.sin(G.aimYaw)*force},true);
      cartBody.applyTorqueImpulse({x:0,y:-force*.18,z:0},true);
      award(f,'split');
    }
    f.canGrab=f.moves.includes('vault')||f.moves.includes('split');
  }
  function grab(h) {
    // Paired impulses close the forearm/shin gap in a tuck. The grip can't
    // provide propulsion or drag the rider toward an absolute world point.
    for(const side of ['L','R']){
      const hand=RB['forearm'+side], shin=RB['shin'+side];
      const a=hand.translation(), b=shin.translation(), u=hand.linvel(), v=shin.linvel();
      const delta=V3((b.x-a.x)*105+(v.x-u.x)*6,(b.y-a.y)*105+(v.y-u.y)*6,(b.z-a.z)*105+(v.z-u.z)*6);
      delta.clampLength(0,58).multiplyScalar(h/(1/hand.mass()+1/shin.mass()));
      hand.applyImpulse(delta,true);
      shin.applyImpulse(delta.negate(),true);
    }
  }
  function air(f,h) {
    if(!f.canGrab) return;
    if(!Aerial.airborne()){f.canGrab=false;return;}
    if(RUN.style.pose==='tuck'){
      grab(h);
      if(!f.grabbed && RUN.style.poseTime>=.16){
        f.grabbed=true;
        f.turn=Style.track();
        award(f,'grab');
      }
    }
    if(!f.grabbed || !Aerial.read().flail || f.turn.moves.length)return;
    const c=Math.cos(G.aimYaw),s=Math.sin(G.aimYaw);
    const a=RB.chest.angvel(),b=RB.pelvis.angvel();
    const x=(a.x+b.x)/2,z=(a.z+b.z)/2;
    Style.turn(f.turn,'pitch',(x*c-z*s)*h);
    Style.turn(f.turn,'roll',(x*s+z*c)*h);
    if(f.turn.moves.length)award(f,'cork');
  }
  function slide(f,h) {
    const roll=RUN.aftertouch.roll;
    if (!roll || f.moves.includes('slide')) return;
    const t=G.simT-roll.start;
    if(t>.64 || RUN.style.cool>G.simT || (roll.slide && RUN.style.rebounds!==roll.reboundsAtStart)) return;
    if(t<.13 && G.wantsFlail && !roll.slide){
      roll.slide=true;
      roll.reboundsAtStart=RUN.style.rebounds;
    }
    if(!roll.slide) return;
    if(t<.23 && G.wantsFlail){
      for(const key of ORDER){
        const b=RB[key], j=h*b.mass()*9;
        b.applyImpulse({x:roll.dx*j,y:0,z:roll.dz*j},true);
      }
    }
    const p=RB.pelvis.translation();
    if((p.x-roll.x)*roll.dx+(p.z-roll.z)*roll.dz>=1)award(f,'slide');
  }
  function step(h) {
    const f=RUN.freestyle;
    if(!f) return;
    if(G.state==='rolling') approach(f,h);
    if(G.state==='ragdoll'){air(f,h);slide(f,h);}
  }
  if (typeof document !== 'undefined') {
    const styles=document.createElement('style');
    styles.textContent=`
      .ff-freestyle{font:500 13px/1.5 Inter,system-ui;margin:9px 0;overflow-wrap:anywhere}
      .ff-freestyle summary{cursor:pointer;text-align:left;font-weight:800;color:#ffde81;padding:6px 0}
      .ff-freestyle summary:focus-visible{outline:2px solid currentColor;outline-offset:2px}
      #report .ff-freestyle p,.school-book .ff-freestyle p{margin:6px 0;color:#f5f7ff;text-align:left}
      .ff-freestyle p b{display:block;color:#7ff6ff}
      .school-book .ff-freestyle{background:#14273d;border:1px solid #385a71;padding:6px 12px;border-radius:10px}
    `;
    document.head.append(styles);
  }
  function tips() {
    const shift=safetyKey('Shift','LT','Load'), flail=safetyKey('Space','A','Flail');
    const touch=coarsePointer.matches && !G.padSeen;
    const key=touch ? 'Load becomes Pose and Bail becomes Flail in flight.' : 'Load and Pose use '+shift+'. Bail and Flail use '+flail+'.';
    return '<p>'+key+' Each new move adds half a step to the next payout, up to 3×. One payout per move.</p>'+
      Object.values(moves).map(([name,how,pts])=>'<p><b>'+name+' · '+fmt(pts)+'</b> '+how+'</p>').join('');
  }
  function guideHTML() {
    return '<details class="ff-freestyle"><summary>Freestyle · 7 moves in free Arcade</summary>'+tips()+'</details>';
  }
  function report(){
    const f=RUN.freestyle;
    if(!f?.points) return '';
    const title=f.moves.map(id=>moves[id][0]).join(' → ')+' · +'+fmt(f.points);
    return '<details class="ff-freestyle lane-score"><summary>'+title+'</summary>'+tips()+'</details>';
  }
  return {reset,step,commit,bail,report,guideHTML,guide:()=>Object.values(moves)};
})();
