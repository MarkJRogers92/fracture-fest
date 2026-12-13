// Overdrive physics lives only for the duration of the current stage. Pool
// meshes and recreate physics bodies on each launch. Using propBodies lets the normal replay
// recorder capture every pose, including rewind across the launch frame.
const DriveKit=(()=>{
  let spare, twin;
  const cargo=new Map(), moving=new Set(), launch=new Set(), tossed=new Map();
  // Every prop here participates in Rapier and the recorder. Cache the
  // meshes only. Bodies and handles belong to a single world.
  const doubles=[],boards=[],cast=[],signs=[],nearby=[],cans=[],looseCans=[];
  // A magnet on a bare trampoline used to be a dead card. On sparse
  // courses, send four concession cans out with the cart at separation.
  // No contacts with the rider during spawn, and no non-replayable sprites.
  function can(i){
    const mesh=new THREE.Mesh(new THREE.CylinderGeometry(.145,.145,.42,12),std(i%2?0xea3157:0x007cb0,.3,.4));
    mesh.name='Loose soda can';
    const rim=std(0xe8f1fa,.38,.64);
    for(const y of [-.204,.204]){
      const lid=new THREE.Mesh(new THREE.CylinderGeometry(.15,.15,.018,12),rim);
      lid.position.y=y;mesh.add(lid);
    }
    const stripe=new THREE.Mesh(new THREE.CylinderGeometry(.149,.149,.082,12),std(0xffda49,.39,.1));
    mesh.add(stripe);scene.add(mesh);
    return mesh;
  }
  function loadCans(){
    const surf={name:'Soda can',hard:.2};
    for(let i=0;i<4;i++){
      const mesh=cans[i]??=can(i);
      mesh.visible=false;
      const b=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setAngularDamping(.3));
      const col=world.createCollider(RAPIER.ColliderDesc.cylinder(.21,.145).setMass(.45)
        .setRestitution(.4).setCollisionGroups(groups(GRP.PROPS,GRP.WORLD|GRP.PROPS|GRP.CART)),b);
      b.setEnabled(false);
      surfByHandle.set(col.handle,surf);
      looseCans.push({b,mesh});nearby.push(b);
      propBodies.push({b,mesh,pr:{surf}});
    }
  }
  function spillCans(){
    const origin=RB.chest.translation(),v=RB.chest.linvel();
    looseCans.forEach(({b,mesh},i)=>{
      const side=i%2?-1:1;
      const p={x:origin.x+side*(i<2?1.31:1.92),y:origin.y+(i<2 ? .35:.75),z:origin.z-.25};
      b.setEnabled(true);b.setTranslation(p,true);
      b.setLinvel({x:v.x*.75+side*3,y:v.y+.9,z:v.z*.68},true);
      b.setAngvel({x:5,y:side*2,z:2},true);
      mesh.position.copy(p);mesh.quaternion.identity();mesh.visible=true;
    });
  }
  function costume(i){
    const model=new THREE.Group();
    const shirt=std(i?0x02b5d8:0xff616d,.54,.14),pants=std(0x212748,.61,.05),trim=std(0xfff4bf,.44,.12);
    const part=(g,m,x,y,roll=0)=>{
      const item=new THREE.Mesh(g,m);
      item.rotation.z=roll;
      item.position.set(x,y,0);
      model.add(item);
    };
    part(new THREE.CapsuleGeometry(.18,.23,3,8),shirt,0,.11);
    part(new THREE.SphereGeometry(.148,10,8),trim,0,.53);
    part(new THREE.SphereGeometry(.155,10,6,0,Math.PI*2,0,Math.PI/2),shirt,0,.54);
    part(new THREE.BoxGeometry(.25,.088,.305),pants,0,.55);
    part(new THREE.BoxGeometry(.39,.065,.32),trim,0,.15);
    for(const side of [-1,1]){
      part(new THREE.CapsuleGeometry(.071,.45,3,7),pants,.13*side,-.407,.2*side);
      part(new THREE.CapsuleGeometry(.066,.395,3,7),shirt,.34*side,.17,1.1*side);
      part(new THREE.BoxGeometry(.15,.085,.21),trim,.18*side,-.69);
    }
    scene.add(model);
    return model;
  }
  function hazard(){
    const sign=new THREE.Group();
    const amber=std(0xffc92f,.55,.1),edge=std(0x19132e,.58,.04);
    for(const [w,h,d,m,x,y,z] of [[.91,.82,.085,edge,0,0,0],[.84,.75,.092,amber,0,0,0],[.1,.33,.1,edge,0,.1,0],[.1,.11,.1,edge,0,-.2,0],[.07,.6,.07,edge,0,-.7,0]]){
      const item=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);item.position.set(x,y,z);sign.add(item);
    }
    scene.add(sign);
    return sign;
  }
  function buildExtras(kit){
    if(kit.butter||kit.pogo)for(const c of riderColliders){
      if(kit.butter){c.setFriction(.035);c.setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)}
      if(kit.pogo){c.setRestitution(.5);c.setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Max)}
    }
    if(kit.magnet||kit.volatile||kit.orbit){
      for(const p of propBodies){
        if(!p.kinematic&&p.pr?.glassChunk==null&&p.b.isDynamic()&&p.b.mass()<130)nearby.push(p.b);
      }
    }
    if(kit.rules>=4&&kit.magnet&&nearby.length<3)loadCans();
    if(kit.timeshare)for(let i=0;i<2;i++){
      const mesh=doubles[i]??=costume(i);
      mesh.visible=false;
      const b=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setCcdEnabled(true).setAngularDamping(.3));
      const col=world.createCollider(RAPIER.ColliderDesc.capsule(.46,.19).setMass(27)
        .setRestitution(.25).setFriction(.35).setCollisionGroups(groups(GRP.CART,GRP.WORLD|GRP.PROPS))
        .setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(650),b);
      b.setEnabled(false);cartHandles.add(col.handle);surfByHandle.set(col.handle,SURF.cart);
      cast.push({b,mesh});propBodies.push({b,mesh,pr:{surf:SURF.cart}});
    }
    // The two optional outside signs give OSHA a target even on empty
    // courses. Only the original three-sign card grants a Style multiplier.
    if(kit.violation||kit.jackpad)for(let i=0;i<(kit.violation?3:2);i++){
      const x=[-1.3,1.3,0][i],z=activeCourse.lip+[2,4.5,8][i],floor=groundAt(x,z);
      const y=(Number.isFinite(floor)?floor:0)+1;
      const mesh=boards[i]??=hazard();
      mesh.visible=true;mesh.position.set(x,y,z);
      const b=world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x,y,z));
      const col=world.createCollider(RAPIER.ColliderDesc.cuboid(.455,.41,.05)
        .setCollisionGroups(groups(GRP.PROPS,GRP.RIDER|GRP.CART)).setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(100),b);
      const surf={name:'Warning sign',hard:.59};
      surfByHandle.set(col.handle,surf);
      signs.push(b);
      propBodies.push({b,mesh,pr:{surf,fragile:{kind:'gate',w:.91,h:.82,d:.085,color:0xffc92f}}});
    }
  }
  function loose(k,p,radius,strength){
    let count=0;
    // Work at most 30 times a second on stages with a magnetic field.
    for(const b of nearby){
      if(!b.isEnabled())continue;
      const q=b.translation(),x=p.x-q.x,y=p.y-q.y,z=p.z-q.z;
      const d2=x*x+y*y+z*z;
      if(d2>radius*radius||d2<.01)continue;
      const v=b.linvel();
      if(v.x*v.x+v.y*v.y+v.z*v.z>19*19)continue;
      const f=strength*b.mass()/Math.max(.5,Math.sqrt(d2));
      b.applyImpulse({x:x*f,y:y*f+Math.abs(f)*.32,z:z*f},true);
      if(++count===24)break;
    }
  }
  function onTour(k,h){
    if(k.violation){
      let count=0;
      for(const b of signs)if(!b.isEnabled())count++;
      if(count>(k.signCount||0)){
        k.signCount=count;
        recalc(k,RUN.style);
        HUD.pop('WORKPLACE VIOLATION','+'+count+'× Style');
      }
    }
    if(G.state==='rolling'&&k.skid&&!G.bailQueued&&cartOnGround()){
      const turn=steerInput()*h*cartBody.mass()*2.1*Vehicles.current.steer;
      if(turn)cartBody.applyImpulse({x:-Math.cos(G.aimYaw)*turn,y:0,z:Math.sin(G.aimYaw)*turn},true);
    }
    if(G.state!=='ragdoll')return;
    const t=G.releaseT,air=Aerial.airborne();
    if(k.zeroG&&t<2&&air)push(.5*h*Math.abs(Mutators.gravity()));
    if(k.cushion&&air&&RB.chest.linvel().y<0){
      k.brakeUntil??=G.simT+.5;
      if(G.simT<k.brakeUntil)push(.64*h*Math.abs(Mutators.gravity()));
    }
    if(k.recharge&&air&&!G.wantsFlail&&RB.chest.linvel().y<0)Aerial.refill(.38*h);
    if(k.support&&t<2+(k.returning?1:0)+(k.support===2?1:0)&&RUN.releaseCause==='bail'){
      const p=RB.chest.translation(),q=cartBody.translation(),v=cartBody.linvel();
      const impulse=cartBody.mass()*h;
      const f=(dx,dv)=>Math.max(-22,Math.min(22,dx*5-dv*.5))*impulse;
      const lead=k.support===2?RB.chest.linvel():null;
      cartBody.applyImpulse({x:f(p.x-q.x+(lead?.x||0)*.22,v.x),y:f(p.y-q.y+.94,v.y),z:f(p.z-q.z+(lead?.z||0)*.22,v.z)},true);
    }
    if(!nearby.length)return;
    const p=RB.chest.translation();
    if(k.volatile&&RUN.wrecks>(k.fired||0)&&(k.fired||0)<3){
      k.fired=Math.min(3,RUN.wrecks);
      loose(k,p,k.magnet?8:5,-6);
    }
    if(k.orbit&&!k.burst&&t>.25&&!air){
      k.burst=true;
      loose(k,p,10,-13);
      HUD.pop('GRAVITY WELL','Debris released');
    }
    if(t<(k.magnet===2?5:3)&&(k.orbit&&!k.burst||k.magnet)&&!(G.simT<k.nextDraw)){
      k.nextDraw=G.simT+1/30;
      const deep=k.orbit&&!k.burst;
      loose(k,p,deep?10:k.volatile?8:k.magnet===2?7:5,deep?1.05:k.magnet===2 ? .84:.61);
      if(k.rules>=4&&k.magnet&&k.support)loose(k,cartBody.translation(),4,.55);
    }
  }
  // One timed trigger per break. Its location and activation time live
  // on this run's wreckage log so replay can seek without changing physics.
  const discs=[];
  let discGeometry,discPaint;
  function pad(p){
    const k=RUN?.odKit;
    if(!k?.jackpad||!(G.state==='rolling'||G.state==='ragdoll'))return;
    const x=p.x,z=p.z,y=groundAt(x,z);
    if(!Number.isFinite(y))return;
    const list=Destruction.events.pads??=[];
    if(list.length>=24||list.some(a=>a.end>G.simT&&(a.x-x)**2+(a.z-z)**2<1))return;
    const upgraded=k.jackpad===2;
    list.push({x,y,z,r:upgraded?1.85:1.28,start:G.simT,end:G.simT+(upgraded?4:2),fired:Infinity});
  }
  function padStep(k){
    const list=Destruction.events.pads;
    if(!list?.length||G.simT<k.padCooldown)return;
    const p=RB.chest.translation(),q=k.support?cartBody.translation():null;
    for(const a of list){
      if(G.simT>=a.end||a.fired!==Infinity)continue;
      const inReach=b=>b&&b.y<a.y+1.35&&b.y>a.y-.65&&(b.x-a.x)**2+(b.z-a.z)**2<a.r*a.r;
      const rider=inReach(p)&&RB.chest.linvel().y<=1;
      if(!rider&&!(inReach(q)&&cartBody.linvel().y<=1))continue;
      a.fired=G.simT;k.padCooldown=G.simT+.32;
      if(rider){
        push(Math.min(13,7.4-RB.chest.linvel().y));
        Aerial.refill(.48);
      }else cartBody.applyImpulse({x:0,y:cartBody.mass()*Math.min(13,7.4-cartBody.linvel().y),z:0},true);
      k.bounced=(k.bounced||0)+1;
      HUD.pop('OSHA VIOLATION',rider?'Rider launched':'Cart launched');
      SFX.rebound?.();
      break;
    }
  }
  function newDisc(){
    if(!discGeometry){
      const pieces=[];
      function part(g,color){
        const rgb=new THREE.Color(color).toArray();
        g.setAttribute('color',new THREE.Float32BufferAttribute(Array(g.attributes.position.count).fill(rgb).flat(),3));
        pieces.push(g);
      }
      part(new THREE.RingGeometry(.84,1,32),0x102738);
      part(new THREE.RingGeometry(.88,.97,32).translate(0,0,.008),0xd8ff40);
      for(const y of [-.32,.13])for(const side of [-1,1]){
        part(new THREE.PlaneGeometry(.57,.17).rotateZ(-side*.55).translate(side*.21,y,.02),0x48ffe6);
      }
      discGeometry=mergeGeometries(pieces).rotateX(-Math.PI/2).rotateY(Math.PI);
      discPaint=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:THREE.DoubleSide});
      for(const p of pieces)p.dispose();
    }
    const disc=new THREE.Mesh(discGeometry,discPaint);
    disc.name='OSHA springboard';
    scene.add(disc);
    return disc;
  }
  function drawPads(log,t){
    if(!log.pads&&!discs.length)return;
    let n=0;
    if(log.pads)for(const a of log.pads){
      if(t<a.start||t>=Math.min(a.end,a.fired+.26))continue;
      const disc=discs[n]??=newDisc();
      n++;
      const kick=t>a.fired&&!settings.motion?(t-a.fired)/.26:0;
      disc.visible=true;
      disc.position.set(a.x,a.y+.062+n*.003+kick*.75,a.z);
      disc.scale.setScalar(a.r*(1-kick*.72));
    }
    for(;n<discs.length;n++)discs[n].visible=false;
  }
  function kickForward(n){
    for(const id of ORDER){
      const b=RB[id],f=b.mass()*n;
      b.applyImpulse({x:f*Math.sin(G.aimYaw),y:0,z:f*Math.cos(G.aimYaw)},true);
    }
  }
  function doublesOut(k){
    const p=RB.chest.translation(),v=RB.chest.linvel();
    for(let i=0;i<cast.length;i++){
      const {b,mesh}=cast[i],side=i===0?-1:1;
      const q={x:p.x+side*1.12,y:p.y+.25,z:p.z+.22};
      b.setEnabled(true);b.setTranslation(q,true);
      b.setLinvel({x:v.x+side*(k.skid?3:1.5),y:v.y,z:v.z+1},true);
      b.setAngvel({x:3,y:side,z:side*5},true);
      mesh.position.copy(q);mesh.quaternion.identity();mesh.visible=true;
    }
  }
  function recalc(k,t){
    const inc=k.superstar?1.5:k.showtime?1:.5;
    const cap=k.superstar?10:k.rush&&k.marquee?8:6;
    t.mult=Math.min(cap,1+Math.max(0,t.seen.size-1)*inc+(k.rush?1:0)+
      (k.jackpot&&k.showtime&&t.signature?1:0)+(k.signCount||0));
  }
  function setup(){
    if(spare)spare.visible=false;
    for(const m of doubles)m.visible=false;
    for(const m of boards)m.visible=false;
    for(const m of cans)m.visible=false;
    nearby.length=signs.length=cast.length=looseCans.length=0;
    twin=null;cargo.clear();moving.clear();launch.clear();tossed.clear();
    const kit=RUN?.odKit;
    if(!kit)return;
    buildExtras(kit);
    kit.liveField=!!(kit.skid||kit.violation||kit.zeroG||kit.cushion||kit.recharge||kit.support||nearby.length);
    if(kit.baggage){
      for(const {b,pr} of propBodies){
        const kind=pr?.fragile?.kind;
        if((kind!=='luggage'&&kind!=='carton')||!b.isDynamic())continue;
        for(let i=0;i<b.numColliders();i++)cargo.set(b.collider(i).handle,b);
        if(kit.turbo)moving.add(b);
      }
    }
    if(!kit.bogo)return;
    if(!spare){
      spare=new THREE.Group();
      spare.name='BOGO cart';
      const paint=std(0xcffa47,.5,.06);
      for(const part of Vehicles.list().find(v=>v.id==='cart').show){
        if(!part.isMesh)continue;
        const clone=part.clone(false);
        if(part.material===cartGroup.userData.paint.accent)clone.material=paint;
        clone.visible=true;
        spare.add(clone);
      }
      scene.add(spare);
    }
    spare.visible=false;
    twin=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setCcdEnabled(true).setLinearDamping(.04).setAngularDamping(.22));
    const mask=groups(GRP.CART,GRP.WORLD|GRP.PROPS|GRP.RIDER);
    for(const [x,y,z,dy,m,f] of [[.30,.25,.43,.71,16,.35],[.24,.08,.37,.085,5,.035]]){
      const d=RAPIER.ColliderDesc.cuboid(x,y,z).setTranslation(0,dy,0)
        .setMass(m).setFriction(f).setRestitution(.12).setCollisionGroups(mask)
        .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
        .setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(900);
      const c=world.createCollider(d,twin);
      cartHandles.add(c.handle);surfByHandle.set(c.handle,SURF.cart);
    }
    twin.setEnabled(false);
    propBodies.push({b:twin,mesh:spare,pr:{surf:SURF.cart}});
  }
  function steer(k){
    return (k.clutch&&k.finalLife?1.3:1)*(k.swivel&&(k.pacer||G.releaseT<.5)?1.6:1)*(k.vector===2?1.35:k.vector?1.2:1)*(k.dizzy&&!k.gymnast ? .7 : 1)*
      (k.slingshot&&k.vector&&RUN.sideBail&&G.releaseT<.6?1.5:1);
  }
  const energy=(k,trick,flail)=>k.unlimited?1:(trick&&k.piston ? .65:!trick&&!flail&&k.pacer ? .5:1)*(k.rush?1.3:1)*(k.jet?(trick ? .75 : !flail&&k.battery ? .5 : 1):1);
  const speed=k=>1+(k.clutch&&k.finalLife ? .12 : 0)+(k.miles===2 ? .08 : k.miles ? .05 : 0)*k.airSeconds;
  const side=k=>k.slingshot===2?1.7:k.slingshot?1.4:1;
  const rebate=(k,base)=>k.pre?(k.pre===2?4:3)*base:base;
  function taps(k){
    const base=k.springboard?4:k.frequent&&k.pogo||k.crooked||k.slowhand&&k.spring?3:k.spring?2:1;
    if(!(k.rules>=4&&k.frequent))return base;
    return k.deadline?4:Math.min(4,Math.max(base,k.frequent+1)+(k.launchCount||0));
  }
  const windowTime=k=>Math.max(k.snap&&k.timer?1:0,(k.slowhand===2 ? .9 : k.slowhand ? .75 : .55)+(k.timer ? .15 : 0))*(k.deadline&&!k.timer ? .6:1);
  function rebound(k,count){
    if(k.frequent)push((k.frequent===2?1.12:.85)*count);
    if(k.springboard)kickForward(2.1);
  }
  function claim(k,number){
    if(!k?.claims)return 1;
    return number>(k.damage?2:1)?0:k.claims===2?3:2;
  }
  const roll=k=>k.butter?(k.roller?2:1.25):k.roller===2?1.5:k.roller?1.3:1;
  function launchCart(k,perfect){
    const boost=(k.turbo===2?1.5:k.turbo?1.3:1)*(perfect&&k.bogo&&k.butterfingers?1.18:1);
    const v=cartBody.linvel(),f=Math.min(boost,23/Math.max(1,Math.hypot(v.x,v.z)));
    if(boost>1)cartBody.setLinvel({x:v.x*f,y:v.y,z:v.z*f},true);
    if(!perfect||!twin)return;
    const p=cartBody.translation(), sign=p.x>0?-1:1;
    const dx=sign*Math.cos(G.aimYaw),dz=-sign*Math.sin(G.aimYaw);
    const pos={x:p.x+dx*.92,y:p.y+.16,z:p.z+dz*.92};
    twin.setEnabled(true);
    twin.setTranslation(pos,true);twin.setRotation(cartBody.rotation(),true);
    twin.setLinvel({x:v.x*f+dx*.85,y:v.y+1.25,z:v.z*f+dz*.85},true);
    twin.setAngvel({x:.2,y:sign*.5,z:0},true);
    spare.position.copy(pos);spare.quaternion.copy(cartBody.rotation());spare.visible=true;
    HUD.pop('BUY ONE, GET ONE','Second cart launched');
  }
  function bail(k,perfect){
    const lift=(perfect?(k.launchpad===2?2:k.launchpad?1.2:0):0)+(k.miles&&k.launchpad ? .4*k.airSeconds : 0);
    if(lift)push(lift);
    if(k.thrust)kickForward(k.flightPlan?6:2);
    if(k.timeshare)doublesOut(k);
    if(looseCans.length)spillCans();
    if(k.turbo||k.bogo)launchCart(k,perfect);
  }
  function push(dv){
    for(const id of ORDER){
      const b=RB[id];
      b.applyImpulse({x:0,y:b.mass()*dv,z:0},true);
    }
  }
  function contact(a,b,force){
    // Gather the bodies here. Mutating Rapier while draining its contact
    // queue can invalidate the active WASM query, so apply kicks in step().
    if(!cargo.size||force*G.h<3)return;
    const target=cargo.get(a)||cargo.get(b);
    if(!target)return;
    if(cartHandles.has(a)||cartHandles.has(b)||riderByHandle.has(a)||riderByHandle.has(b))launch.add(target);
  }
  function protectedCargo(body){
    // First hit launches the bag. Ignore duplicate contacts while that same
    // hit is still resolving, then subsequent collisions may break it.
    return launch.has(body)||G.simT<tossed.get(body);
  }
  function freight(k){
    if(moving.size&&!G.riderAttached){
      const p=cartBody.translation();
      for(const b of moving){
        if(!b.isEnabled()){moving.delete(b);continue}
        const q=b.translation();
        if((p.x-q.x)**2+(p.y+.55-q.y)**2+(p.z-q.z)**2<2.56)launch.add(b);
      }
    }
    if(!launch.size)return;
    for(const b of launch){
      moving.delete(b);
      for(let i=0;i<b.numColliders();i++)cargo.delete(b.collider(i).handle);
      if(!b.isEnabled())continue;
      tossed.set(b,G.simT+.12);
      const force=(k.baggage===2?2:1)*b.mass();
      b.applyImpulse({x:b.translation().x>0?force:-force,y:force*3.5,z:force*4.5},true);
    }
    launch.clear();
  }
  function step(k,h){
    if(G.state==='ragdoll'){
      if(k.jackpad)padStep(k);
      if(k.kickstart&&(k.launchCount||0)<k.kickstart&&RUN.style.seen.size>=3+2*(k.launchCount||0)&&Aerial.airborne()){
        k.launchCount=(k.launchCount||0)+1;
        push(Math.min(12,Math.max(3,6.25-RB.chest.linvel().y)));
        kickForward(2);
        Aerial.refill(k.wind?1.6:.35);
        HUD.pop('THIRD GEAR',k.launchCount===1?'3 moves · extra launch':'5 moves · extra launch');
        SFX.rebound?.();
      }
    }
    if(k.unlimited&&G.state==="ragdoll")Aerial.refill(h*2);
    if(k.liveField)onTour(k,h);
    if(k.baggage)freight(k);
    if(!k.crooked||G.state!=='ragdoll')return;
    const g=Math.abs(Mutators.gravity());
    if(G.simT<k.invertUntil){
      // Apply only to the rider. Scenery, props and carts keep falling.
      push(2*g*h);
    }else if(k.flyer&&!RUN.style.rebounds&&G.releaseT>.12&&Aerial.airborne()){
      const vy=RB.chest.linvel().y;
      if(k.hoverUntil==null&&vy<.4&&vy>-1.4){
        k.hoverUntil=G.simT+.32;
        HUD.pop('HOLDING PATTERN','Steer while hovering');
      }
      if(G.simT<k.hoverUntil)push(g*h);
    }
  }
  function recharge(k){return k?.snap||k?.wind&&k.pinball ? 1.6 : .55}
  function credit(k,t,pose,fresh){
    if(k.photo&&k.model&&pose&&fresh)Aerial.refill(.4);

    if(k.booster&&pose&&fresh&&(k.cushion||t.poses===1))push(1.85);
    // Legacy routes grant a boost only when Style credits the move,
    // i.e. at most twice. New routes boost every physical rebound instead.
    if(!(k.rules>=4)&&t.moves?.at(-1)==='rebound')rebound(k,t.rebounds);
    if(k.rush||k.superstar||k.signCount||k.jackpot&&k.showtime)recalc(k,t);
  }
  return {setup,pad,drawPads,claim,rebound,steer,energy,speed,side,rebate,taps,windowTime,roll,bail,contact,protectedCargo,step,recharge,credit};
})();
