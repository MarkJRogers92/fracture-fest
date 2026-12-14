// The three false fronts stand beside the usual Arcade line. The barricade
// really blocks a slow cart. Disable it just ahead of a fast contact, the
// way the mall windows work, then throw its slats into the wreckage pool.
const Backlot = (() => {
  const rooms = {
    plaza: [4.21, 10.28, 'PERMITS', 'City Hall slingshot', 0x1461ac, 0xffb727],
    'loading-dock': [4.6, 8.15, 'RETURNS', 'Return to sender', 0xb93327, 0xffda35],
    carwash: [-5.95, 17.38, 'POLISH', 'Jet wash', 0x753cb5, 0x32f5ea],
  };
  const cache = new Map(), frame = std(0xffffff, .66, .08, {vertexColors:true});
  const skin = new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const surf = { name:'Studio flat', hard:.5 };
  let solid = null, active = null, stamp = null;
  function model(id) {
    if (cache.has(id)) return cache.get(id);
    const [x, z, label, , tint, edge] = rooms[id], room = new THREE.Group();
    room.name = 'Backlot / '+label;
    const shell = [], lit = [], panel = [], dark = 0x18253e;
    function piece(list, dx, y, dz, w, h, d, color, rz=0){
      const g = new THREE.BoxGeometry(w,h,d).rotateZ(rz).translate(dx,y,dz);
      const attr = new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count*3),3);
      const c = new THREE.Color(color);
      for(let i=0;i<attr.count;i++) attr.setXYZ(i,c.r,c.g,c.b);
      g.setAttribute('color',attr);list.push(g);
    }
    // Open lane with striped uprights and a sprung floor. Leave the roof
    // off so the overhead cut can follow a rider through the whole trick.
    for(const side of [-1,1]){
      piece(shell,side*1.49,.34,1.52,.13,.68,3.16,tint);
      piece(lit,side*1.49,.683,1.52,.14,.03,3.16,edge);
      piece(shell,side*1.49,1.16,0,.18,2.32,.19,dark);
      piece(lit,side*1.49,1.16,-.102,.075,2.2,.016,edge);
      for(let k=0;k<9;k++)piece(shell,side*1.487,.33,.2+.33*k,.157,.56,.045,dark);
      for(const dz of [.56,1.32,2.08]){
        // Two slashes on the floor form a launch arrow.
        const g = new THREE.BoxGeometry(1.17,.025,.145).rotateY(side*.51).translate(side*.475,.103,dz);
        const c = new THREE.Color(edge);
        g.setAttribute('color',new THREE.Float32BufferAttribute(Array(24).fill(c.toArray()).flat(),3));
        lit.push(g);
      }
    }
    piece(shell,0,.049,1.48,2.8,.078,2.56,dark);
    for(let i=0;i<7;i++) piece(panel,0,.157+i*.31,0,2.81,.3,.115,i%2?tint:dark);
    piece(panel,0,1.09,-.059,2.69,1.93,.01,tint);
    for (const side of [-1,1])piece(panel,0,.85,-.07,1.6,.24,.025,0xfff4da,side*.74);
    const tab = makeTex(512,104,(g,w,h)=>{
      g.fillStyle='#111c2e';g.fillRect(0,0,w,h);
      g.fillStyle='#'+edge.toString(16).padStart(6,'0');
      for(let i=0;i<3;i++)for(const s of [-1,1]){
        g.save();g.translate(w/2+s*(w/2-18-i*18),h/2);g.rotate(.34);g.fillRect(-5,-29,10,58);g.restore();
      }
      g.fillStyle='#fffcee';g.textAlign='center';g.font='72px Bungee, sans-serif';g.fillText(label,w/2,79,343);
    });
    const door = new THREE.Mesh(mergeGeometries(panel),frame);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.74,.55).rotateY(Math.PI),new THREE.MeshBasicMaterial({map:tab,toneMapped:false}));
    sign.position.set(0,1.878,-.094);door.add(sign);
    const hull = new THREE.Mesh(mergeGeometries(shell),frame);
    hull.receiveShadow = true;
    room.add(hull, new THREE.Mesh(mergeGeometries(lit),skin),door);
    room.position.set(x,0,z);scene.add(room);
    const view = {room,door};cache.set(id,view);return view;
  }
  function reset(log){
    solid = active = null;
    for (const {room} of cache.values()) room.visible = false;
    const id=activeCourse.id;
    if(!RUN?.aftertouch || !rooms[id] || Circuit.active || Tutorial.active ||
      (typeof Party!=='undefined' && Party.active) || (typeof Studio!=='undefined' && Studio.active))return;
    const [x,z]=rooms[id];
    const {room,door}=model(id);room.visible=door.visible=true;
    const box=(dx,y,dz,w,h,d)=>{
      const c=world.createCollider(RAPIER.ColliderDesc.cuboid(w/2,h/2,d/2)
        .setTranslation(x+dx,y,z+dz).setCollisionGroups(groups(GRP.WORLD,GRP.CART|GRP.RIDER)));
      surfByHandle.set(c.handle,surf);return c;
    };
    for(const s of [-1,1]){
      box(s*1.49,.34,1.52,.13,.68,3.16);
      box(s*1.49,1.16,0,.18,2.32,.19);
    }
    solid=box(0,1.095,0,2.81,2.19,.115);
    active=log.backlot={id,x,z,opened:Infinity,boost:Infinity};
  }
  function enter(log,fragments,link){
    if(!active || active.boost!==Infinity || G.state==='settle')return;
    const {id,x,z}=active;
    const p=cartBody.translation();
    const q=G.riderAttached?null:RB.pelvis.translation();
    const near=a=>Math.abs(a.x-x)<2.8 && a.z>z-2.4 && a.z<z+4;
    if(!near(p)&&!(q&&near(q)))return;
    if(active.opened===Infinity){
      let hit=null;
      const check=(b,t,r)=>{
        if(Math.abs(t.x-x)>1.36+r || t.y>2.18+r || t.y< -r || Math.abs(t.z-z)>r+.58)return;
        const v=b.linvel();
        if(Math.abs(v.z)>2.2 && (z-t.z)*v.z>=0 && Math.abs(t.z-z)<=.08+r+Math.abs(v.z)*G.h*2)hit={b,v};
      };
      check(cartBody,p,.63);
      if(q&&!hit) for(const k of ORDER){check(RB[k],RB[k].translation(),.16);if(hit)break;}
      if(!hit)return;
      active.opened=G.simT;
      solid.setEnabled(false);
      const spec={kind:'gate',w:2.8,h:2.18,d:.08,color:rooms[id][4]};
      const pieces=fragments(spec,V3(x,1.09,z),new THREE.Quaternion(),hit.v);
      log.push({ t:G.simT, mesh:model(id).door, pieces, kind:'gate', position:{x, y:1.09, z},
        impulse:Math.abs(hit.v.z)*6, lastDelay:pieces.reduce((t,p)=>Math.max(t,p.delay+p.land),0) });
      hit.b.setLinvel({x:hit.v.x,y:hit.v.y,z:hit.v.z*.91},true);
      RUN.wrecks++; RUN.score+=700; link();
      RUN.backlot={name:rooms[id][3],points:700,boosted:false};
      if(RUN.property)Cascade.sideDoor(rooms[id][2]+' shutter',1850);
      HUD.card('SECRET ROOM',rooms[id][3],'#ffe459',700,1);
      SFX.play('bench',{gain:.75,cool:.14});
    }
    // The pad has a single charge. Apply a common change of velocity to
    // each part to avoid yanking the joints apart. Rider gets first dibs.
    const inside=a=>Math.abs(a.x-x)<1.4 && a.z>z+.15 && a.z<z+2.82 && a.y<.88;
    const rider=q&&inside(q);
    if(!rider&&!inside(p))return;
    active.boost=G.simT;
    const target=rider?RB.pelvis:cartBody;
    const vel=target.linvel(), up=Math.max(0,6.6-vel.y), forward=Math.max(0,6-vel.z);
    const kick=b=>b.applyImpulse({x:-Math.sign(x)*b.mass()*2.5,y:b.mass()*up,z:b.mass()*forward},true);
    if(rider)for(const part of ORDER)kick(RB[part]);else kick(cartBody);
    RUN.backlot.boosted=true;RUN.backlot.points+=1200;RUN.score+=1200;
    HUD.card('DOUBLE TAKEOFF',rider?'Rider launch':'Cart launch','#93f8f3',1200,1);
    SFX.play('foam',{gain:.85,cool:.2,rate:1.28});
  }
  function draw(log,t){
    const data=log.backlot;
    if(stamp!==data){
      for(const [id,{room}] of cache)room.visible=data?.id===id;
      stamp=data;
    }
    if(data)model(data.id).door.visible=t<data.opened;
  }
  function rescue(copy){
    if(!active || !solid)return;
    copy.getCollider(solid.handle)?.setEnabled(false);
    model(active.id).door.visible=false;
  }
  return {reset,enter,draw,rescue};
})();

// Sample wheel contacts at 30 Hz. A pair of brief skids on a launch deck
// must not run off an edge or float over stairs. Record the actual wheel
// centres, reject steps and only upload new matrices when the count changes.
const SurfaceFX = (()=>{
  function pool(name,g,n,color,opacity){
    const m=new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-.4,polygonOffsetUnits:-3,toneMapped:false});
    const o=new THREE.InstancedMesh(g,m,n);
    o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);o.name=name;o.count=0;
    o.frustumCulled=false;o.visible=false;scene.add(o);return o;
  }
  const ink=pool('skid-marks',new THREE.PlaneGeometry().rotateX(-Math.PI/2),144,0x171829,.49);
  const wake=pool('foam-rings',new THREE.RingGeometry(.911,1,36).rotateX(-Math.PI/2),24,0xb6faff,.73);
  const spray=pool('foam-droplets',new THREE.IcosahedronGeometry(1,0),120,0xdbfbff,.86);
  const point=V3(), size=V3(), turn=new THREE.Quaternion(), euler=new THREE.Euler(), matrix=new THREE.Matrix4();
  const last=[V3(),V3()];
  let source=null, trails=null, sample=0, spills=[], marked=null, prev=0, contact=false;
  function reset(log){
    source=log.surface={marks:[],waves:[]};sample=-1;contact=false;prev=-10;
    spills=propBodies.filter(o=>o.pr.wet).map(o=>o.pr.wet);
  }
  function skid(){
    const b=cartBody,p=b.translation(),y=groundAt(p.x,p.z);
    if(!Number.isFinite(y)||Math.abs(p.y-y)>.3){contact=false;return;}
    const q=b.rotation(),v=b.linvel();
    const forward=point.set(0,0,1).applyQuaternion(q);
    const slip=Math.abs(v.x*forward.z-v.z*forward.x);
    const speed=Math.hypot(v.x,v.z);
    if(speed<1.5 || !(slip>.67 || G.braking || (isSafety()&&G.wantsBrace) || G.state==='ragdoll'&&Math.abs(b.angvel().y)>1.6)){
      contact=false;return;
    }
    for(let i=0;i<2;i++){
      const [x,z]=cartWheelPositions[i],a=last[i];
      const c=point.set(x,0,z).applyQuaternion(q).add(p),g=groundAt(c.x,c.z);
      if(!Number.isFinite(g)||Math.abs(c.y-g)>.078){a.y=NaN;continue;}
      c.y=g+.014;
      if(contact && Number.isFinite(a.y) && Math.abs(a.y-c.y)<.095){
        const dx=c.x-a.x,dz=c.z-a.z,dy=c.y-a.y,len=Math.hypot(dx,dz);
        if(len>.035 && len<1.4 && Math.abs(groundAt((a.x+c.x)/2,(a.z+c.z)/2)-(a.y+c.y)/2)<.035){
          turn.setFromEuler(euler.set(-Math.atan2(dy,len),Math.atan2(dx,dz),0,'YXZ'));
          const m=new THREE.Matrix4().compose(V3().lerpVectors(a,c,.5),turn,size.set(.048,1,Math.hypot(len,dy)+.006));
          source.marks.push({t:G.simT,m});
        }
      }
      a.copy(c);
    }
    contact=true;
  }
  function level(id,x,z){
    if(id==='mall'&&Math.hypot(x,z-11)<3.18)return .434;
    if(id==='splash'&&Math.abs(x)<6.56&&z>-2.95&&z<26.6){
      return Math.hypot(x-Math.round(x/5)*5,z-Math.round(z/4)*4)<1.3&&z>2&&z<18?.086:.016;
    }
    if(id==='picnic'&&Math.hypot(x,z-18)<2.84)return .477;
    if(id==='cruise' && Math.abs(x)<4.74 && z>=21 && z<23.25)return .463;
    if(id==='carwash'&&Math.abs(x)<2.6&&z>18.5&&z<32)return .033;
    for(const w of spills)if(x>w.x0&&x<w.x1&&z>w.z0&&z<w.z1)return w.y+.052;
    return null;
  }
  function drop(body,part){
    const p=body.translation(), h=level(activeCourse.id,p.x,p.z);
    if(h==null||p.y>h+(part?.31:.24)||p.y<h-.3)return;
    if(part)CrashKit.soak(part);
    if(G.simT-prev<.124)return;
    const v=body.linvel(),force=Math.hypot(v.x,v.y,v.z);
    if(force<1.22)return;
    prev=G.simT;
    source.waves.push({t:G.simT,x:p.x,y:h,z:p.z,u:v.x*.11,v:v.z*.11,f:clamp(force*.3,1.35,4.5)});
    if(activeCourse.id==='picnic'||activeCourse.id==='splash'||activeCourse.id==='cruise')SFX.play('splash',{gain:.19,cool:.55,rate:1.23});
  }
  function step(){
    if(!source||G.simT<sample)return;
    sample=G.simT+.032;
    if(Vehicles.current.id==='cart'&&source.marks.length<142)skid();
    const id=activeCourse.id;
    if(!spills.length&&id!=='mall'&&id!=='splash'&&id!=='picnic'&&id!=='carwash'&&id!=='cruise')return;
    if(source.waves.length>=48)return;
    if(!G.riderAttached){
      drop(RB.pelvis,'pelvis');drop(RB.chest,'chest');
      drop(RB.shinL,'shinL');drop(RB.shinR,'shinR');
    }
    drop(cartBody,null);
  }
  function draw(log,t){
    const data=log.surface;
    const n=data?.marks.length||0;
    if(marked!==data || trails!==n){
      for(let i=0;i<n;i++)ink.setMatrixAt(i,data.marks[i].m);
      if(n)ink.instanceMatrix.needsUpdate=true;
      trails=n;marked=data;
    }
    ink.count=n;
    while(ink.count&&data.marks[ink.count-1].t>t)ink.count--;
    ink.visible=ink.count>0;
    spray.count=wake.count=0;
    if(data && !settings.motion)for(let i=data.waves.length-1;i>=0;i--){
      const w=data.waves[i],age=t-w.t;
      if(age<0)continue;
      if(age>1.06)break;
      for(let k=0;k<2;k++){
        const a=age-.11*k;
        if(a<0||a>.93)continue;
        const radius=.14+a*(.64+.19*w.f);
        point.set(w.x+a*w.u*.24,w.y,w.z+a*w.v*.24);
        wake.setMatrixAt(wake.count++,matrix.compose(point,turn.identity(),size.setScalar(radius)));
      }
      const cap=settings.quality==='performance'||settings.quality==='stable'?8:14;
      for(let k=0;k<cap;k++){
        const ang=2.4*k+i, speed=w.f*(.57+(k%4)*.14);
        const y=age*(speed-4.905*age);
        if(y<=0||spray.count>=120)continue;
        const r=.078+age*(.87+.29*(k%3));
        point.set(w.x+r*Math.sin(ang)+age*w.u,w.y+y,w.z+r*Math.cos(ang)+age*w.v);
        const width=.017+.007*(k%3);
        turn.setFromEuler(euler.set(Math.cos(ang)*.65,0,-Math.sin(ang)*.65));
        spray.setMatrixAt(spray.count++,matrix.compose(point,turn,size.set(width,width*(1.3+speed*.47),width)));
      }
    }
    for(const pool of [spray,wake]){
      pool.visible=pool.count>0;if(pool.count)pool.instanceMatrix.needsUpdate=true;
    }
  }
  return {reset,step,draw};
})();
