// Double Take. Branch from one physics snapshot at rider separation. The saved
// Crash keeps its own world, replay, score and RNGs throughout the second take.
const DoubleTake = (() => {
  const SPAN = 4, STEP = 1 / 120, OFFSET = 14;
  let saved, branch, skip, screen, ghost, trail, marker, split;
  let dedicated=false, priorSafety=false;
  function open(){
    RescueKit.open(()=>{
      if (G.state!=='title')return;
      priorSafety=isSafety();dedicated=true;
      Home.close();TrialSkills.leave();Drill.end();enableGameAudio();
      chooseMode('arcade');showLayer('title',false);startRun();
    });
  }
  function leave(){
    if(!dedicated)return;
    dedicated=false;
    if(priorSafety)chooseMode('safety');
    priorSafety=false;
  }
  const zero = () => ({damage:0, peak:0, peakTime:0, firstHit:Infinity, worst:{}});
  // Both attempts use the same exposure score. Keep the worst impact per part,
  // not frame-dependent fracture rolls or the number of contacts in a pile-up.
  function measure(attempt, t, part, speed) {
    if (t < 0 || t > SPAN || speed < 3.2) return;
    attempt.firstHit = Math.min(attempt.firstHit, t);
    const weight = part === 'head' ? 1.6 : part === 'chest' || part === 'pelvis' ? 1.2 : 1;
    const severity = Math.ceil((speed - 3) * weight);
    const old = attempt.worst[part] || 0;
    if (severity > old) {
      attempt.worst[part] = severity;
      attempt.damage += severity - old;
      if (severity > attempt.peak) { attempt.peak = severity; attempt.peakTime = t; }
    }
  }
  function capture() {
    if (saved || skip) return;
    skip = true;
    if ((typeof Party!=='undefined' && Party.active) || (typeof Studio!=='undefined' && Studio.active) || !RUN.aftertouch || Circuit.active || LaneParty.active || StuntSchool.current || isSafety() || Daily.active || Career.active || Tutorial.active) return;
    try {
      saved = { ...zero(), items:[], snap:world.takeSnapshot(), start:G.simT, paid:0, yaw:G.aimYaw, ignore:G.cartIgnoreT,
        speed:Mutators.hit(), joints:sphJoints.map(j => ({...j})) };
    } catch (err) { console.warn('Double Take capture unavailable',err); }
  }
  function impact(part,dv,surf) {
    if (saved) measure(saved, G.simT-saved.start, part, dv * surf.hard * saved.speed);
  }
  function offer() {
    const row = $('report').querySelector('.report-actions');
    if (!row || $('double-take')) return;
    if (!saved || !saved.damage || (!dedicated&&saved.damage<3) || !$('replaybtn')) {
      if(dedicated){
        const tip=document.createElement('small');
        tip.textContent='No rescue needed. Retry with more speed and bail on orange.';
        row.prepend(tip);
      }
      return;
    }
    saved.score=RUN.shareScore??RUN.score;
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'btn'; button.id = 'double-take';
    button.textContent = dedicated?'↶ Plan rescue':'↶ Save this crash';
    button.title = 'Double Take · Steer and brace to beat your own crash';
    button.addEventListener('click', () => {
      if (branch || Replay.active || !saved) return;
      const frames = Replay.branch(button);
      if (!frames) return;
      saved.frames = frames;
      cancelInput();
      try { begin(true,dedicated); }
      catch (err) { exit(); console.warn('Double Take unavailable',err); button.disabled=true; button.textContent='Rewind unavailable'; }
    });
    if(row.closest('.case-file')) {
      button.textContent=dedicated?'Plan rescue':'Rescue rider';
      if(dedicated) {
        button.dataset.padDefault='';
        row.prepend(button);
      } else row.querySelector('#replaybtn').after(button);
    } else row.prepend(button);
  }
  function framesAt(frames, t) {
    let left = 0, right = frames.length-1;
    while (right-left>1) {
      const mid = (left+right) >> 1;
      if (frames[mid].sim <= t) left = mid; else right = mid;
    }
    const a = frames[left], b = frames[right];
    return {a,b,f:clamp((t-a.sim)/Math.max(1e-6,b.sim-a.sim),0,1)};
  }
  function at(t) { return framesAt(saved.frames, saved.start+t); }
  const qNext = new THREE.Quaternion(), pNext = V3();
  function interpolate(frame,i,p,q) {
    const {a,b,f} = frame;
    p.fromArray(a.transforms,i).lerp(pNext.fromArray(b.transforms,i),f);
    if (q) q.fromArray(a.transforms,i+3).slerp(qNext.fromArray(b.transforms,i+3),f);
    return p;
  }
  function makeGhost() {
    if (!ghost) {
      ghost = new THREE.Group(); scene.add(ghost);
      const mat = new THREE.MeshBasicMaterial({color:0xff344f, transparent:true, opacity:.28, depthWrite:false, toneMapped:false});
      for(const k of ORDER) {
        const c=PARTS[k].col;
        const geo=c.t==='ball'?new THREE.SphereGeometry(c.r,10,8):c.t==='cap'?new THREE.CapsuleGeometry(c.r,c.hh*2,3,8):
          new THREE.BoxGeometry(...c.h.map(v=>2*(v+c.r)));
        const mesh=new THREE.Mesh(geo,mat);
        mesh.renderOrder=6; ghost.add(mesh);
      }
      marker = new THREE.Mesh(new THREE.TorusGeometry(.37,.037,6,28),
        new THREE.MeshBasicMaterial({color:0xff4651, transparent:true, opacity:.85, depthWrite:false, toneMapped:false}));
      marker.rotation.x = Math.PI*.5;
      scene.add(marker);
    }
    const points = [];
    for (let i=0;i<=60;i++) {
      const p = V3();
      interpolate(at(i*SPAN/60),OFFSET+7*ORDER.indexOf('chest'),p);
      if (!points.length || points.at(-1).distanceTo(p)>.04) points.push(p);
    }
    if (points.length>1) {
      trail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),90,.021,4,false),
        new THREE.MeshBasicMaterial({color:0xff4563,transparent:true,opacity:.78,depthWrite:false,toneMapped:false}));
      scene.add(trail);
    }
    interpolate(at(saved.peakTime),OFFSET+7*ORDER.indexOf('chest'),marker.position);
    const floor=groundAt(marker.position.x,marker.position.z);
    if (Number.isFinite(floor)) marker.position.y=Math.max(floor+.1,marker.position.y-.12);
    marker.visible=ghost.visible=true;
  }
  function release() {
    RescueKit.remove(branch);
    branch?.queue?.free(); branch?.copy?.free();
    if (ghost) ghost.visible=marker.visible=false;
    if (trail) { trail.removeFromParent(); trail.geometry.dispose(); trail.material.dispose(); trail=null; }
    branch=null;
  }
  function exit() {
    release(); screen?.close();
    Replay.close(); cancelInput();
  }
  function reset() {
    if (branch) exit();
    saved=null; skip=false;
  }

  // Allocate duplicate simulation resources only if the user accepts the rescue.
  function begin(rewind,planning=false) {
    release();
    if(!$('rk-editor'))RescueKit.install(screen,exit,items=>{
      saved.items=items;begin(false);
    });
    $('rk-editor').hidden=true;$('rk-edit').hidden=true;$('rk-contact').textContent='';
    $('rk-result').hidden=true;
    const b=branch={...zero(),planning,t:0, bank:0, braced:0, pressed:new Set(), lastHit:{}, frames:[], prev:{}, pitch:false,
      phase:'ready', snap:true, lastSound:-1, side:0, tilt:0, padBrace:false};
    b.copy=RAPIER.World.restoreSnapshot(saved.snap);
    b.queue=new RAPIER.EventQueue(true);
    b.copy.timestep=STEP;
    const twin=body=>b.copy.getRigidBody(body.handle);
    b.rider=Object.fromEntries(ORDER.map(k=>[k,twin(RB[k])]));
    b.joints=saved.joints.map(j=>({...j,p:twin(j.p),c:twin(j.c)}));
    b.props=propBodies.map((pr,i)=>({...pr,b:twin(pr.b),i}));
    b.movers=b.props.filter(pr=>pr.kinematic);
    b.cart=twin(cartBody);
    b.poses=[[b.cart,cartGroup],...ORDER.map(k=>[b.rider[k],RV[k].g]),...b.props.map(pr=>[pr.b,pr.mesh])];
    b.geom=riderColliders.map(c=>b.copy.getCollider(c.handle));
    if (!screen.open) screen.showModal();
    $('dt-end').hidden=true; $('dt-live').hidden=false;
    $('dt-cue').focus({preventScroll:true});
    $('dt-original').textContent=saved.damage;
    const sample=at(0);
    b.anchor=lerp(sample.a.time,sample.b.time,sample.f);
    if(rewind && !settings.motion) {
      b.phase='rewind'; b.remaining=.69;
      b.high=at(Math.min(saved.peakTime+.14,SPAN)).b.time;
      $('dt-info').textContent='Rewinding to release';
      $('dt-live').dataset.cue='rewind';
      $('dt-live').querySelector('.dt-instructions').textContent='The red rider shows your original crash';
      $('dt-current').textContent='—';
      AU.whoosh(); Replay.seek(b.high);
    } else ready();
  }
  function ready() {
    const b=branch; b.phase='ready';
    Replay.seek(b.anchor);
    setXray(false); setFace('scared');
    grade.uniforms.uXray.value=grade.uniforms.uFlash.value=0;
    if (typeof Backlot!=='undefined')Backlot.rescue?.(b.copy);
    if (b.planning) {
      b.phase='plan';$('dt-live').hidden=true;
      RescueKit.edit(saved,t=>interpolate(at(t),OFFSET+7*ORDER.indexOf('chest'),V3()));
      return;
    }
    RescueKit.attach(b,saved.items);
    $('dt-live').dataset.cue='';
    $('rk-edit').hidden=false;$('rk-edit').textContent=saved.items.length?'Edit gear':'Plan gear';
    makeGhost(); notePose(); paint(0); guide();
  }
  function notePose() {
    const b=branch, transforms=new Float32Array(ORDER.length*7);
    ORDER.forEach((k,i)=>{
      const p=b.rider[k].translation(),q=b.rider[k].rotation();
      transforms.set([p.x,p.y,p.z,q.x,q.y,q.z,q.w],i*7);
    });
    b.frames.push({transforms,sim:b.t,damage:b.damage});
  }
  const follow=V3(), eye=V3(), look=V3(), dir=V3(), tmpP=V3(), tmpQ=new THREE.Quaternion();
  function paint(dt) {
    const b=branch;
    for(const [body,obj] of b.poses) {
      obj.position.copy(body.translation()); obj.quaternion.copy(body.rotation());
    }
    MeshyRider.sync(); RescueKit.paint(b);
    const original=at(b.t);
    ghost.children.forEach((m,i)=>interpolate(original,OFFSET+i*7,m.position,m.quaternion));
    // Stay behind the flight instead of following any original injury cut.
    const chest=RV.chest.g.position;
    follow.copy(chest);
    if (b.manualView) {
      const {yaw,pitch}=b.manualView;
      dir.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    } else dir.set(-Math.sin(saved.yaw),.53,-Math.cos(saved.yaw)).normalize();
    const dist=camera.aspect<.85?5.7:5;
    if(b.snap || (b.cameraT-=dt)<=0) {
      b.cameraT=.08;
      const ray=b.copy.castRay(new RAPIER.Ray(chest,dir),dist,true,undefined,undefined,undefined,undefined,
        c=>!b.cushions.has(c.handle)&&!riderByHandle.has(c.handle)&&!cartHandles.has(c.handle)&&!surfByHandle.get(c.handle)?.cameraPass);
      b.reach=clamp((ray?.timeOfImpact??dist+.2)-.2,1.55,dist);
    }
    eye.copy(follow).addScaledVector(dir,b.reach);
    const floor=groundAt(eye.x,eye.z);
    if(Number.isFinite(floor))eye.y=Math.max(eye.y,floor+.56);
    look.copy(follow); look.y+=.14;
    camera.position.lerp(eye,b.snap?1:1-Math.exp(-16*dt));
    b.snap=false;
    if(camera.fov!==59){camera.fov=59;camera.updateProjectionMatrix();}
    camera.lookAt(look); sky.position.copy(camera.position); placeSunShadows(look);
    Look.update(dt);
  }

  const center = V3(), velocity = V3(), arm = V3(), pointV = V3(), turn = V3(), omega = V3();
  // Change pitch about the body's center of mass. This changes orientation
  // without giving the rider artificial lift or translating the landing point.
  function tip(b, pitch) {
    let mass=0;
    center.set(0,0,0); velocity.set(0,0,0);
    for(const k of ORDER) {
      const body=b.rider[k],m=PARTS[k].mass;
      mass+=m; center.addScaledVector(body.translation(),m);
      velocity.addScaledVector(body.linvel(),m);
    }
    center.multiplyScalar(1/mass); velocity.multiplyScalar(1/mass);
    turn.set(Math.cos(saved.yaw)*pitch*4.1,0,-Math.sin(saved.yaw)*pitch*4.1);
    const f=1-Math.exp(-9*STEP);
    for(const k of ORDER) {
      const body=b.rider[k];
      arm.copy(body.translation()).sub(center);
      pointV.crossVectors(turn,arm).add(velocity);
      body.setLinvel(tmpP.copy(body.linvel()).lerp(pointV,f*.7),true);
      body.setAngvel(omega.copy(body.angvel()).lerp(turn,f),true);
    }
  }
  function input(b) {
    const held=(a,bk)=>Number(b.pressed.has(a)||b.pressed.has(bk));
    b.x=held('ArrowRight','KeyD')-held('ArrowLeft','KeyA')||b.side;
    b.y=held('ArrowUp','KeyW')-held('ArrowDown','KeyS')||b.tilt;
    b.hold=b.pressed.has('Space')||b.padBrace;
  }

  // Same closing-speed estimate as the main contact solver. A timely brace
  // absorbs the group's first set of simultaneous limb impacts, graded once.
  function force(e) {
    const b=branch,a=e.collider1(),d=e.collider2(),pa=riderByHandle.get(a),pb=riderByHandle.get(d);
    if (!!pa===!!pb) return;
    const part=pa||pb, other=pa?d:a;
    const n=e.maxForceDirection(),v=b.prev[part], body=b.copy.getCollider(other)?.parent();
    const ov=body?.isDynamic()?body.linvel():null;
    const approach=Math.abs((v.x-(ov?.x||0))*n.x+(v.y-(ov?.y||0))*n.y+(v.z-(ov?.z||0))*n.z);
    const dv=Math.min(e.totalForceMagnitude()*STEP/PARTS[part].mass,approach*1.1+.4,22);
    const device=b.cushions.get(other);
    if(device)RescueKit.contact(b,device);
    if(dv<2||b.t-(b.lastHit[part]??-1)<=.12)return;
    const hard=device?.k.hard??surfByHandle.get(other)?.hard??SURF.ground.hard;
    if(!b.batch.has(part)||dv>b.batch.get(part).dv) b.batch.set(part,{dv,hard});
  }
  function gradeHit(b,k,speed) {
    if(speed<3.2) return;
    if (b.contact===undefined) {
      b.contact=b.t;
      b.grade=!b.braced?'No brace':b.braced<=.30?'Perfect brace':b.braced<=.70?'Good brace':'Early brace';
      b.cover=!b.braced?1:b.braced<=.30?.38:b.braced<=.70?.56:.8;
      setFace(b.braced?'scared':'pain');
    }
    const cover=b.t-b.contact<=.23?b.cover:b.braced>0&&b.braced<.8?.78:1;
    measure(b,b.t,k,speed*cover);
    if (b.t-b.lastSound>.18) {
      AU.thud(speed); b.lastSound=b.t;
      if (b.grade==='Perfect brace' && b.t===b.contact) AU.ding();
    }
  }
  function step(b) {
    const h=STEP;
    b.braced=b.hold?b.braced+h:0;
    applyJointLimits(h,b.braced?10:2.6,b.joints);
    if(b.contact===undefined && b.t<2.6) {
      if(b.x)for (const k of ORDER) {
        const push=8.5*b.x*h*PARTS[k].mass;
        b.rider[k].applyImpulse({x:-Math.cos(saved.yaw)*push,y:0,z:Math.sin(saved.yaw)*push},true);
      }
      if(b.y) b.pitch=true;
      if(b.pitch||b.hold) tip(b,b.y);
    }
    RescueKit.step(b,h);
    for(const k of ORDER)b.prev[k]=b.rider[k].linvel();
    // Follow the original clock for carousel luggage, brushes and traffic.
    if(b.movers.length) {
      const f=at(b.t+h);
      for(const p of b.movers){
        interpolate(f,OFFSET+7*(ORDER.length+p.i),tmpP,tmpQ);
        p.b.setNextKinematicTranslation(tmpP); p.b.setNextKinematicRotation(tmpQ);
      }
    }
    enterOutfield(b.copy,b.rider.chest,b.cart);
    b.copy.step(b.queue); b.t+=h;
    if(b.t>=saved.ignore&&!b.colliding) {
      b.colliding=true;
      for(const c of b.geom)c.setCollisionGroups(RIDER_FULL);
    }
    for(const k of ORDER) {
      const body=b.rider[k];tmpP.copy(body.linvel());
      if(tmpP.lengthSq()>784) body.setLinvel(tmpP.setLength(28),true);
    }
    b.batch??=new Map(); b.batch.clear();
    b.queue.drainContactForceEvents(force);
    for(const [part,{dv,hard}] of b.batch) {
      b.lastHit[part]=b.t;
      gradeHit(b,part,dv*hard*saved.speed);
    }
    if (b.t-b.frames.at(-1).sim>=1/30-.0001) notePose();
    const p=b.rider.chest.translation();
    if(!Number.isFinite(p.y)||p.y < -5) { b.lost=true; b.damage=Math.max(saved.damage,b.damage); }
  }
  function landingClock() {
    const b=branch;
    // Test where the lowest moving part will meet the course. The red path's
    // timestamp alone stops being a useful cue as soon as the player steers.
    let eta=1.3;
    for(const k of ['head','chest','pelvis','footL','footR','forearmL','forearmR']) {
      const p=b.rider[k].translation(),v=b.rider[k].linvel();
      const rad=PARTS[k].col.r+(PARTS[k].col.hh||0);
      for(let t=.02;t<eta;t+=.035) {
        const y=p.y+t*(v.y+b.copy.gravity.y*t*.5);
        if(y-rad<=RescueKit.floor(b,p.x+v.x*t,p.z+v.z*t,t)){eta=t;break;}
      }
    }
    if(!b.pitch&&!b.x&&b.t<saved.firstHit)eta=Math.min(eta,saved.firstHit-b.t);
    return eta;
  }
  function guide() {
    const b=branch;
    const brace=G.padSeen?'A':coarsePointer.matches?'Brace':Bindings.label('Space');
    let cue,info,hint;
    if(b.phase==='ready') {
      cue='ready'; info=saved.items.length?'Aim for your gear':'Beat the red crash';
      hint=G.padSeen?'Left stick or A to start · X for gear':coarsePointer.matches?'Touch an arrow or Brace to start':Bindings.text('Press an arrow or Space to start');
    } else if(b.contact!==undefined) {
      cue='hit'; info=b.grade;
      hint=b.damage<saved.damage?'Less damage so far':'Try a different path on your next take';
    } else if(b.hold) {
      cue=b.braced>.7?'early':'hold'; info=b.braced>.7?'Brace tiring':'Bracing';
      hint=b.braced>.7?'Release, then brace on green':'Keep holding through impact';
    } else if(landingClock()<=.28) {
      cue='hold'; info='Hold '+brace+' now'; hint='Stay braced through impact';
    } else {
      cue='guide'; info=saved.items.length?'Aim for your gear':'Steer away from red';
      hint='← → steer  ·  ↑ ↓ rotate  ·  Hold '+brace+' on green';
    }
    const live=$('dt-live');
    if(live.dataset.cue!==cue) {
      live.dataset.cue=cue; $('dt-info').textContent=info;
      live.querySelector('.dt-instructions').textContent=hint;
    }
    setHudText($('dt-current'),String(b.damage));
  }
  function update(dt) {
    const b=branch;
    if(!b || document.hidden || b.phase==='plan') return;
    if(b.phase==='rewind') {
      b.remaining-=dt;
      if(b.remaining<=0)ready();
      else Replay.seek(lerp(b.anchor,b.high,(b.remaining/.69)**2));
      return;
    }
    if(b.phase==='done') {
      if(b.compare) {
        b.playhead+=dt*.75;
        if(b.playhead>=b.t){b.playhead=b.t; b.compare=false; $('dt-play').textContent='Replay both';}
        drawSplit();
      }
      return;
    }
    input(b);
    if(b.phase==='ready') {
      if(!b.x&&!b.y&&!b.hold)return;
      b.phase='live'; $('rk-edit').hidden=true; AU.whoosh();
    }
    const rate=b.contact===undefined && b.t<2.1?.42:1;
    b.bank+=Math.min(.08,dt)*rate;
    while(b.bank>=STEP && b.t+1e-6<SPAN && !b.lost) {
      step(b); b.bank-=STEP;
    }
    if(!b.lost)paint(dt);
    guide();
    if(b.t+1e-6>=SPAN||b.lost)finish();
  }
  function finish() {
    const b=branch; b.phase='done'; notePose();
    const delta=saved.damage-b.damage;
    const percent=Math.round(100*delta/saved.damage);
    const fraction=delta/saved.damage;
    const base=fraction>=.75?10:fraction>=.4?6:fraction>0?3:0;
    const extra=dedicated?Premiere.bonus('save',base):0;
    const credits=base+extra;
    RescueKit.result(b,saved);
    const paid=Gear.grant(Math.max(0,credits-saved.paid));
    saved.paid=Math.max(saved.paid,credits);
    b.playhead=settings.motion?b.t:0; b.compare=!settings.motion;
    $('dt-title').textContent=b.lost?'Out of bounds':fraction>=.75?'Miracle save':fraction>=.4?'Great save':percent>0?'Narrow escape':percent===0?'Dead even':'Made it worse';
    $('dt-percent').textContent=percent===0?'Same damage':Math.abs(percent)+'% '+(percent>0?'less':'more')+' damage';
    $('dt-was').textContent='Original · '+saved.damage;
    $('dt-now').textContent='Rescue · '+b.damage;
    $('dt-pay').textContent=(b.grade||'No hard contact')+' · '+(paid?'+'+paid+' gear credits':saved.paid?'Best reward kept · '+saved.paid+' credits':'Reduce damage for gear credits')+(extra&&paid?' · Tonight on FF TV (+50%)':'');
    $('dt-live').hidden=true;$('dt-end').hidden=false;
    $('dt-play').textContent=b.compare?'Pause replay':'Replay both';
    $('dt-retry').focus({preventScroll:true});
    drawSplit(); if(percent>0)UI.sound('record');
  }
  // Split-screen medical monitor. The two animated silhouettes and their paths
  // use the same simulation clock, even if slow motion differed between takes.
  function drawSplit() {
    const ctx=split.getContext('2d'),b=branch;
    const t=b.playhead, w=split.width/2,h=split.height;
    function monitor(x,record,color) {
      ctx.save(); ctx.beginPath(); ctx.rect(x,0,w,h); ctx.clip(); ctx.translate(x,0);
      ctx.fillStyle='#08182a';ctx.fillRect(0,0,w,h);
      const sample=s=>record?at(s):framesAt(b.frames,s);
      const read=(s,k)=>interpolate(sample(s),(record?OFFSET:0)+7*ORDER.indexOf(k),V3());
      const pelvis=read(t,'pelvis');
      const sx=v=>w*.5+((v.z-pelvis.z)*.87+(v.x-pelvis.x)*.49)*102;
      const sy=v=>h*.5-(v.y-pelvis.y)*102;
      ctx.strokeStyle='#183757';ctx.lineWidth=1;
      ctx.beginPath();
      for(let i=sx({x:0,z:0})%36;i<w;i+=36) {ctx.moveTo(i,0);ctx.lineTo(i,h);}
      for(let i=sy({y:0})%36;i<h;i+=36){ctx.moveTo(0,i);ctx.lineTo(w,i);}
      ctx.stroke();ctx.strokeStyle=color;ctx.lineWidth=2;
      ctx.beginPath();
      for(let i=0;i<=40;i++){
        const p=read(b.t*i/40,'pelvis');
        ctx.lineTo(sx(p),sy(p));
      }
      ctx.globalAlpha=.38;ctx.stroke();ctx.globalAlpha=1;
      const joints=Object.fromEntries(ORDER.map(k=>[k,read(t,k)]));
      ctx.strokeStyle=color;ctx.lineCap='round';
      for(const k of ORDER) {
        const parent=PARTS[k].parent;
        if(!parent)continue;
        const a=joints[parent],v=joints[k];
        ctx.lineWidth=k==='chest'?30:/thigh|shin/.test(k)?13:9;
        ctx.beginPath();ctx.moveTo(sx(a),sy(a));ctx.lineTo(sx(v),sy(v));ctx.stroke();
      }
      ctx.fillStyle='#fcfcf6';ctx.beginPath();ctx.arc(sx(joints.head),sy(joints.head),14,0,2*Math.PI);ctx.fill();
      ctx.strokeStyle=color;ctx.lineWidth=5;ctx.stroke();
      ctx.restore();
    }
    monitor(0,true,'#ff7780'); monitor(w,false,'#67f2ca');
    ctx.fillStyle='#355974';ctx.fillRect(w-1,0,2,h);
    ctx.fillStyle='#efeae2';ctx.fillRect(0,h-5,split.width*t/b.t,5);
    $('dt-scrub').value=t/b.t*1000;
  }
  const css=document.createElement('style');
  css.textContent=`
    #report .report-actions #double-take{order:-2;color:#0a2130;background:linear-gradient(150deg,#a5ffe8,#66e5ca);box-shadow:0 4px #197669}
    #dt-game{inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:none;background:transparent;overflow:hidden;color:#fff;outline:0;font:700 14px/1.4 Inter,system-ui}
    #dt-game::backdrop{background:linear-gradient(#02091d88,transparent 26%,transparent 74%,#02091d66)}
    #dt-game [hidden]{display:none!important}
    #dt-game button{border-radius:8px;border:1px solid #627996;color:#f7ffff;background:#13253eea;font:800 13px/1.22 Inter,system-ui;min-height:42px;padding:7px 13px;touch-action:none;cursor:pointer}
    #dt-game button:is(:active,:hover),#dt-game #dt-retry{background:#82efd1;color:#08182a;border-color:#c6ffef}
    #dt-game :focus-visible{outline:3px solid #ffc53c;outline-offset:2px}
    #dt-live{position:absolute;inset:0;touch-action:none;user-select:none;-webkit-user-select:none}
    #dt-top{position:absolute;inset:max(12px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) auto max(12px,env(safe-area-inset-left));display:flex;justify-content:space-between;gap:8px;align-items:flex-start}
    #dt-top>div{padding:7px 14px 9px;border-radius:6px;background:#09182bee;border-left:5px solid #ffce44;box-shadow:0 5px 20px #0003}
    #dt-game .dt-brand{font:400 15px Bungee,system-ui;letter-spacing:.035em;color:#ffda64;transform:skewX(-6deg)}
    #dt-top small{display:flex;flex-wrap:wrap;column-gap:9px;font-size:12px}
    #dt-top span,#dt-was{color:#ff9096}
    #dt-top span+span,#dt-now,#dt-percent{color:#8ff5dd}
    #dt-cue{position:absolute;bottom:max(20px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:min(94vw,500px);padding:10px;border:1px solid #8ca4c5;border-radius:11px;background:#07172bec;text-align:center;box-shadow:0 6px 20px #0005}
    #dt-info{font:400 clamp(14px,2.4vw,20px)/1.2 Bungee,system-ui;color:#ffda64}
    #dt-live[data-cue="hold"] #dt-cue{background:#96f9ce;color:#05271c;border-color:#e1ffec}
    #dt-live[data-cue="hold"] #dt-info{color:inherit}
    #dt-cue small{display:block;font-size:13px;margin-top:3px}
    #dt-buttons{display:none;align-items:flex-end;justify-content:space-between;position:absolute;bottom:max(14px,env(safe-area-inset-bottom));left:max(14px,env(safe-area-inset-left));right:max(14px,env(safe-area-inset-right))}
    #dt-buttons>div{display:grid;grid-template-columns:repeat(3,52px);gap:4px}
    #dt-game #dt-buttons button{min-height:51px;padding:0 7px;font-size:19px}
    #dt-game #dt-buttons #dt-brace{font:400 15px Bungee,system-ui;min-height:72px;min-width:92px;color:#062328;background:#9ef8d8}
    #dt-buttons button:nth-child(2){grid-column:2;grid-row:1}
    #dt-buttons button:nth-child(1){grid-column:1;grid-row:2}
    #dt-buttons button:nth-child(3){grid-column:2;grid-row:2}
    #dt-buttons button:nth-child(4){grid-column:3;grid-row:2}
    #dt-end{position:absolute;inset:0;display:flex;align-items:safe center;justify-content:center;overflow-y:auto;overscroll-behavior:contain;background:#030b18ad;padding:12px}
    #dt-end>div{width:min(100%,600px);padding:18px;border:1px solid #577195;border-radius:15px;text-align:center;background:#0d1d33;box-shadow:0 16px 70px #010918aa}
    #dt-end h2{font:400 clamp(22px,4vw,32px)/1.15 Bungee,system-ui;margin:7px 0}
    #dt-percent{font-size:17px}
    #dt-end section{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:13px auto 7px;font-size:14px}
    #dt-split{display:block;width:100%;height:auto;max-height:33dvh;object-fit:contain;border-radius:8px;background:#08182a;touch-action:pan-y}
    #dt-scrub{display:block;width:100%;margin:2px 0 7px;min-height:24px;accent-color:#89f1d3}
    #dt-pay{font-weight:700;font-size:13px;margin:7px 0;color:#dbe8ff}
    #dt-end footer{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:10px}
    @media(pointer:coarse){#dt-buttons{display:flex}#dt-cue{bottom:max(137px,calc(env(safe-area-inset-bottom) + 125px))}}
    @media(max-height:520px){#dt-end{padding:4px}#dt-end>div{padding:9px}#dt-end .dt-brand{display:none}#dt-end h2{margin:2px 0;font-size:19px}#dt-end section{margin:3px 0}#dt-pay,#dt-end footer{margin:2px 0}#dt-split{max-height:28dvh}#dt-cue{padding:7px 4px;bottom:10px}#dt-cue small{font-size:11px}#dt-top>div{padding:4px 9px}}
    @media(pointer:coarse) and (max-height:520px){#dt-cue{left:54%;width:min(52%,calc(100% - 350px));min-width:132px;bottom:9px}#dt-buttons>div{grid-template-columns:repeat(3,44px)}#dt-game #dt-buttons button{min-height:44px}#dt-game #dt-buttons #dt-brace{min-width:70px;font-size:13px}}
    @media(pointer:coarse) and (max-height:520px) and (max-width:510px){#dt-cue{bottom:auto;top:75px;left:50%;width:92%}}
  `;
  document.head.append(css);
  screen=document.createElement('dialog'); screen.id='dt-game';
  screen.setAttribute('aria-label','Double Take rescue');
  screen.innerHTML=`
    <div id="dt-live">
      <div id="dt-top">
        <div><div class="dt-brand">◀◀ Double Take</div>
          <small><span>Crash <b id="dt-original"></b></span><span>You <b id="dt-current"></b></span>Lower wins</small><span id="rk-contact"></span>
        </div>
        <aside><button id="dt-exit">Back</button><button id="rk-edit" hidden>Plan gear</button></aside>
      </div>
      <div id="dt-cue" role="status" tabindex="-1"><div id="dt-info"></div><small class="dt-instructions"></small></div>
      <div id="dt-buttons">
        <div>
          <button data-key="ArrowLeft" aria-label="Steer left">←</button><button data-key="ArrowUp" aria-label="Rotate forward">↑</button>
          <button data-key="ArrowDown" aria-label="Rotate back">↓</button><button data-key="ArrowRight" aria-label="Steer right">→</button>
        </div>
        <button data-key="Space" id="dt-brace">Brace</button>
      </div>
    </div>
    <div id="dt-end" hidden>
      <div>
        <div class="dt-brand">Double Take · Impact report</div>
        <h2 id="dt-title"></h2><div id="dt-percent"></div>
        <div id="rk-result" hidden></div>
        <section><span id="dt-was"></span><span id="dt-now"></span></section>
        <canvas id="dt-split" width="920" height="275" aria-label="Synchronized side views of the original crash and your rescue"></canvas>
        <input type="range" id="dt-scrub" min="0" max="1000" aria-label="Comparison replay time">
        <div id="dt-pay" role="status"></div>
        <footer><button id="dt-retry">Retry rescue</button><button id="rk-plans">Edit gear</button><button id="dt-play"></button><button id="dt-return">Crash report</button></footer>
      </div>
    </div>`;
  document.body.append(screen); split=$('dt-split');
  screen.oncancel=e=>{e.preventDefault();exit();};
  $('dt-play').onclick=()=>{
    if(!branch)return;
    if(branch.playhead>=branch.t)branch.playhead=0;
    branch.compare=!branch.compare;
    $('dt-play').textContent=branch.compare?'Pause replay':'Replay both';
  };
  $('dt-scrub').oninput=()=>{
    if(!branch)return;
    branch.compare=false; branch.playhead=branch.t*Number($('dt-scrub').value)/1000; drawSplit();
    $('dt-play').textContent='Play both';
  };
  $('rk-edit').onclick=$('rk-plans').onclick=()=>begin(false,true);
  $('dt-retry').onclick=()=>begin(false);
  $('dt-exit').onclick=$('dt-return').onclick=()=>exit();
  for(const btn of screen.querySelectorAll('[data-key]')){
    btn.onpointerdown=e=>{
      if(!branch)return;
      e.preventDefault();btn.setPointerCapture(e.pointerId);branch.pressed.add(btn.dataset.key);
    };
    btn.onpointerup=btn.onpointercancel=btn.onlostpointercapture=()=>branch?.pressed.delete(btn.dataset.key);
  }
  addEventListener('keydown',e=>{
    if(!branch||e.ctrlKey||e.metaKey||e.altKey)return;
    if(branch.phase==='plan'){
      if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();exit();}
      return;
    }
    const code=Bindings.code(e.code);
    if(code==='Escape'||code==='KeyR') {
      e.preventDefault();e.stopImmediatePropagation();
      if(!e.repeat){if(code==='Escape')exit();else begin(false);}
      return;
    }
    if(branch.phase!=='done'&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD','Space'].includes(code)){
      if(code==='Space'&&e.target?.matches?.('#dt-top button'))return;
      e.preventDefault();e.stopImmediatePropagation(); branch.pressed.add(code);
    }
  },true);
  addEventListener('keyup',e=>{if(branch)branch.pressed.delete(Bindings.code(e.code));},true);
  addEventListener('blur',()=>{if(branch){branch.pressed.clear();branch.side=branch.tilt=0;branch.padBrace=false;}});
  function pad(pad,pressed,just,dt){
    if(just(1)||just(9)){exit();return;}
    if(branch.phase==='plan'){UI.pad(pad,pressed,just);if(just(0))UI.press();return;}
    if(just(2)&&branch.phase==='ready'){begin(false,true);return;}
    if(just(3)){begin(false);return;}
    if(branch.phase==='done'){UI.pad(pad,pressed,just);if(just(0))UI.press();return;}
    const move=orbitStick(pad,pressed,just,dt);
    if(move && (branch.phase==='ready'||branch.phase==='live')){
      moveOrbit(branch,move,saved.yaw,RV.chest.g.position);
      if(branch.phase==='ready'){branch.snap=true;paint(0);}
    }
    const analog=v=>Math.abs(v)>.24?v:0;
    branch.side=pressed[15]?1:pressed[14]?-1:analog(pad.axes[0]);
    branch.tilt=pressed[12]?1:pressed[13]?-1:analog(-pad.axes[1]);
    branch.padBrace=pressed[0];
  }
  return {capture,impact,offer,reset,update,pad,open,leave,
    get dedicated(){return dedicated;}, get menuOpen(){return RescueKit.menuOpen;},
    menuPad:(...args)=>RescueKit.menuPad(...args), get active(){return !!branch;},
    get status(){
      return !branch?null:{equipment:saved.items.map(q=>q.k.id),connected:branch.devices?.filter(q=>q.hit!=null).map(q=>q.k.id),phase:branch.phase,t:branch.t,damage:branch.damage,original:saved.damage,
        pose:branch.rider.chest.translation(),velocity:branch.rider.chest.linvel(),reward:saved.paid,grade:branch.grade};
    }
  };
})();
