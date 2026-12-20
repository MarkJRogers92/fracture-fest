// Bad Decisions road trip. Fixed scenery batches by material. Only the objects
// that can move enter the physics world and replay stream.
const Roadshow=(()=>{
  const routes={
    splash:['Undertow Waterpark','Shoot the rapids','Ride a blue jet into the rings','Pool float','amb_carwash',0x056499,0x32e8de,0xff7049,4.15,.62,.62],
    midway:['Tilt County Fair','Knockdown alley','Dodge the moving gate or ring the side bells to scatter prizes','Prize block','amb_plaza',0x9d1f47,0xffdb45,0x16b7bb,3.8,.42,.36],
    putt:['Last Putt Mini Golf','Hole 13','Slip past the windmill and hit the ball','Golf ball','amb_skate',0x298458,0xf6db67,0xd53542,3.4,.33,.28],
    royal:['Lucky Break Casino','Cash out','Bump off the diamonds into the chip stacks','Chip stack','mall_amb',0x311934,0xffbc4b,0xc72866,4.6,.7,.92],
    cinema:['Roxy Cinema','Late showing','Tumble down the aisle into the concessions','Popcorn tub','amb_garage',0x251d3a,0xffbd4d,0xb32440,5.2,2.9,0],
    picnic:['Briar Lane BBQ','Fence jumper','Hit the trampoline or skim the pool','Lawn cooler','amb_plaza',0x547e41,0xf9c748,0x46cde0,4.1,1.4,.48]
  };
  // Twin streams join in a single fast central channel, then fork.
  const jets = [[-4.6,4],[4.6,4],[-2.6,7.5],[2.6,7.5],[0,10.5],[0,14],[-3.2,17],[3.2,17]];
  const arena = new Set(['royal','cinema']);
  const wall={name:'Boundary',hard:.92}, lip={name:'Launch ramp',hard:.85,jolt:6,chute:true};
  const paint=std(0xffffff,.65,.06,{vertexColors:true});
  const lights=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const base=0x172139, ivory=0xfff1ce;
  function tint(geo,c){
    const col=new THREE.Color(c), a=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<a.length;i+=3)col.toArray(a,i);
    geo.setAttribute('color',new THREE.BufferAttribute(a,3));return geo;
  }
  function put(g,c,lit=false){addStatic(tint(g,c),lit?lights:paint,{cast:false,receive:!lit});}
  const box=(x,y,z,w,h,d,c,lit=false,rz=0)=>put(xf(new THREE.BoxGeometry(w,h,d),x,y,z,0,0,rz),c,lit);
  const cyl=(x,y,z,r,h,c,t=r)=>put(xf(new THREE.CylinderGeometry(t,r,h,16),x,y,z),c);
  const ring=(x,y,z,r,t,c,flat=false)=>put(xf(new THREE.TorusGeometry(r,t,6,32),x,y,z,flat?Math.PI/2:0),c);
  function facade(x,y,z,w,h,title,sub,bg,fg,turn=Math.PI){
    const map=makeTex(768,256,(g,W,H)=>{
      g.fillStyle=bg;g.fillRect(0,0,W,H);g.strokeStyle=fg;g.lineWidth=7;g.strokeRect(8,8,W-16,H-16);
      g.fillStyle=fg;g.font='100px Bungee';g.textAlign='center';g.fillText(title,W/2,141,W-58);
      g.font='34px Bungee';g.fillStyle='#fff9da';g.fillText(sub,W/2,207,W-72);
      for(const dx of [39,720])for(let dy=39;dy<245;dy+=42) g.fillRect(dx,dy,7,7);
    });
    addStatic(xf(new THREE.PlaneGeometry(w,h),x,y,z,0,turn),new THREE.MeshBasicMaterial({map,toneMapped:false}),{cast:false,receive:false});
  }
  function build(id,height,venue) {
    const [name,title,tip,prop,bed,ground,accent,trim]=routes[id];
    const turf={name:title,hard:id==='splash'?.47:id==='putt'||id==='picnic'?.69:.91};
    const propSurf={name:prop,hard:.53};
    const lanes=id==='splash'||id==='royal';
    const floorMap=makeTex(512,1024,(g,w,h)=>{
      if(venue) return venue.floor(g,w,h,ground,accent,trim);
      g.fillStyle='#'+ground.toString(16).padStart(6,'0');g.fillRect(0,0,w,h);
      for(let i=0;i<30;i++){g.fillStyle=i%2?'#eeeeee0a':'#02001d12';g.fillRect(0,i*35,w,35);}
      for(const x of [46,w-50,137,w-141]){
        g.fillStyle='#ffefbf62';g.fillRect(x,0,3,h);g.fillStyle='#120e242f';g.fillRect(x+3,0,5,h);
      }
      for(let i=0;i<144;i++){
        const x=i%12*43+18,y=Math.floor(i/12)*86+30;
        g.strokeStyle='#fffadc20';g.lineWidth=2;g.beginPath();
        if(id==='royal'||id==='cinema') {g.moveTo(x,y-13);g.lineTo(x-9,y);g.lineTo(x,y+13);g.lineTo(x+9,y);g.closePath();}
        else g.arc(x,y,7,0,2*Math.PI);g.stroke();
      }
      speckle(g,w,h,17000,['#ffffe128','#11061832'],1,3);
    });
    const floorRough = (id==='splash'||id==='cruise') ? PBR.wetSheen : (id==='museum'||id==='royal'||id==='cinema'||id==='funeral'||id==='court'||id==='wedding') ? PBR.polishedTile : null;
    addStatic(xf(new THREE.PlaneGeometry(28,60),0,0,-2,-Math.PI/2),std(0xffffff,floorRough?0.78:0.69,0,{map:floorMap, ...(floorRough?{roughnessMap:floorRough,bumpMap:floorRough,bumpScale:0.014,envMapIntensity:0.92}:{})}),{cast:false});
    staticBox(0,-.3,-2,14,.3,30,turf);
    parkSurface(-3.5,3.5,-30,-3,4,81,(_,z)=>height(z),std(0xffffff,.64,.04,{map:makeTex(512,2048,(g,w,h)=>{
      g.fillStyle=venue?venue.track:lanes?'#193756':'#37465c';g.fillRect(0,0,w,h);
      g.fillStyle='#f1dba530';for(let i=0;i<h;i+=40)g.fillRect(0,i,w,3);
      g.fillStyle='#'+accent.toString(16).padStart(6,'0');
      for(const s of [27,468])g.fillRect(s,0,17,h);
      for(let i=40;i<h;i+=216){g.beginPath();for(const [x,y] of [[142,62],[256,0],[370,62],[370,89],[256,27],[142,89]])g.lineTo(x,y+i);g.closePath();g.fill();}
      g.fillStyle='#fff6db';g.textAlign='center';g.font='60px Bungee';g.fillText(title,256,848,384);
      speckle(g,w,h,7000,['#edeff017','#05102922'],1,3);
    })}),lip,true);
    for(const s of [-1,1]){
      const x=s*3.58;
      for(let z=-30;z<-3;z++){
        const y=height(z),h=height(z+1),rot=Math.atan(y-h),len=Math.hypot(1,h-y);
        put(xf(new THREE.BoxGeometry(.18,.37,len),x,(y+h)/2+.1,z+.5,rot),z%2?accent:trim);
        box(x,(y-.05)/2,z+.5,.14,y-.05,.998,base);
        staticBox(x,(h+y)/2+.12,z+.5,.09,.26,len/2,wall,new THREE.Quaternion().setFromAxisAngle(V3(1,0,0),rot));
      }
      if(venue)continue;
      const inside=arena.has(id),sideH=inside?14:1.18;
      box(s*13.6,sideH/2,-2,.5,sideH,60,inside?ground:ivory);
      staticBox(s*13.6,sideH/2,-2,.25,sideH/2,30,wall);
      box(s*13.29,sideH*.87,-2,.14,.17,60,accent,true);
      for(let i=0;i<11;i++) {
        const z=-25+5*i;
        if(inside){
          box(s*13,5.4,z,.75,10.8,.56,trim);
          box(s*12.58,5.8,z,.09,4.2,.24,accent,true);
          box(s*8.6,12.95,z,8,.13,.29,ivory,true);
        }else{
          box(s*13.2,1.3,z,.2,2.6,.2,base);
          if(i%2) {cyl(s*15,2.6,z,.28,5.2,0x6f4735);for(let j=0;j<3;j++)cyl(s*15,4.3+j*1.4,z,2.1-j*.37,3.1,[0x205859,0x337557,0x52965a][j],.32);}
        }
      }
      if(!inside&&id!=='picnic')for(let i=0;i<5;i++) {
        const z=i*9-21;
        cyl(s*9.3,2.5,z,.12,5,base);
        cyl(s*9.3,4.5,z,1.85,1.05,i%2?accent:trim,.1);
        ring(s*9.3,4,z,1.78,.087,ivory,true);
      }
    }
    if(venue)return venue.build({box,cyl,ring,facade,put,tint,paint,ivory,base,wall,accent,trim,ground});
    box(0,6,27.45,27,12,.6,ground);
    staticBox(0,6,27.45,13.5,6,.3,wall);
    if(arena.has(id))box(0,13.5,-2,28,.8,60,base);
    const headline=id==='cinema'?'THE FALL  III':title;
    facade(0,6.33,27.08,19,6.3,headline,id==='cinema'?'NOW SHOWING    /    IN PAINFUL 3D':name,'#1a2035','#'+accent.toString(16).padStart(6,'0'));
    for(const s of [-1,1])for(let i=0;i<30;i++)box(i*.67-9.7,6.33+s*3.4,26.9,.26,.26,.17,i%2?accent:ivory,true);
    function loose(x,z,c,round=false,n=0) {
      const golf=id==='putt',casino=id==='royal',r=golf?.67:casino?.55:.46;
      const g=propMesh(o=>{
        const geo=round?golf?new THREE.IcosahedronGeometry(r,2):new THREE.TorusGeometry(.64,.23,8,24).rotateX(Math.PI/2):casino?new THREE.CylinderGeometry(r,r,.8,16):new THREE.BoxGeometry(.92,.8,.78);
        o.add(new THREE.Mesh(geo,std(c,.57)));
        if(!round)for(const y of [-.25,.25])o.add(new THREE.Mesh(casino?new THREE.CylinderGeometry(.564,.564,.085,16).translate(0,y,0):new THREE.BoxGeometry(.94,.087,.8).translate(0,y,0),std(ivory)));
      });
      const y=round?(golf?r:.23):.4+n*.81;
      const d=()=>round?(golf?RAPIER.ColliderDesc.ball(r):RAPIER.ColliderDesc.cylinder(.23,.86)):casino?RAPIER.ColliderDesc.cylinder(.4,.55):RAPIER.ColliderDesc.cuboid(.46,.4,.39);
      addProp(g,V3(x,y+.01,z),0,[{d,m:golf?6:3,friction:.43,rest:round?.63:.18}],propSurf);
      PROPS.at(-1).prize=true;
      if(id==='splash'&&round){
        const mesh=new THREE.Group();
        for(let i=0;i<4;i++){
          const band=new THREE.TorusGeometry(.64,.244,8,5,.54).rotateZ(i*Math.PI/2-.27).rotateX(Math.PI/2);
          mesh.add(new THREE.Mesh(band,std(ivory)));
        }
        mesh.name='bands-cover';
        g.add(mesh);
        PROPS.at(-1).spill={kind:'bands',mesh,threshold:6,w:1.74,h:.46,d:1.74,color:ivory};
      }
      if(id==='midway'&&!round) PROPS.at(-1).fragile={kind:'carton',w:.92,h:.8,d:.78,color:c};
    }
    function mover(x,y,z,w,h,d,kind){
      const geo=propMesh(o=>{
        o.add(new THREE.Mesh(new THREE.BoxGeometry(w,h,d),std(trim)));
        for(let j=-3;j<=3;j++)o.add(new THREE.Mesh(new THREE.BoxGeometry(w*1.03,h*.049,d+.04).translate(0,j*h/7,0),std(ivory)));
      });
      addProp(geo,V3(x,y,z),0,[{d:()=>RAPIER.ColliderDesc.cuboid(w/2,h/2,d/2),m:90,friction:.52,rest:.45}],{name:kind,hard:.81},kind);
    }
    if(id==='putt'){
      courseGroup.userData.shotBlocks = [new THREE.Box3(V3(-5.2,6.5,2.8), V3(5.2,9.5,13.2))];
      for(const s of [-1,1]){
        box(s*3.25,2.9,8,2,5.8,3,ivory); staticBox(s*3.25,2.9,8,1,2.9,1.5,wall);
        for(let k=0;k<3;k++)box(s*3.25,1+1.9*k,6.45,.98,.83,.1,base);
        for(let i=0;i<9;i++){box(s*(6+i*.58),.25,2+i*1.5,.62,.5,1.48,ivory);staticBox(s*(6+i*.58),.25,2+i*1.5,.31,.25,.74,wall);}
      }
      box(0,5.5,8,8.5,2.1,3,ivory);staticBox(0,5.5,8,4.25,1.05,1.5,wall);
      cyl(0,7.8,8,5.2,3.4,trim,.2);mover(0,4.6,6,.68,8.94,.35,'Windmill');
      PROPS.at(-1).seeThrough=4.48;
      for(let j=-2;j<=2;j++)loose(j*2,11+Math.abs(j),j?accent:ivory,true);
      cyl(0,3,21,.065,6,ivory);box(-1.1,5.3,21,2.2,1.4,.08,trim);ring(0,.02,21,1.2,.12,base,true);
    }else if(id==='midway'){
      mover(0,1.66,5,1.24,3.24,.61,'Swing gate');
      for(let i=-2;i<=2;i++)for(let j=0;j<3-Math.abs(i);j++) loose(i*1.03,10,[accent,trim,0xdf404e][j],false,j);
      for(const s of [-1,1]){
        const a=s*8;
        for(let j=0;j<4;j++){
          const z=9*j-14;
          for(let k=-3;k<=3;k++)box(a+k*.77,3.35,z,.75,.38,4,k%2?ivory:trim);
          box(a,1,z,5.4,2,2,0xdf3745);staticBox(a,1,z,2.7,1,1,wall);
          for(const d of [-2.45,2.45])box(a+d,2.6,z,.14,1.52,.14,ivory);
        }
      }
      // Painted booths, signs and strings of bunting frame the two side lanes.
      const colors=[0xe63d5b,0xffbc3f,0x1bc5b8,0x713a9c];
      const labels=['RING TOSS','PRIZE PULL','TICKET BOOTH','DUNK TANK'];
      for(const side of [-1,1])for(let j=0;j<4;j++){
        const x=side*8,z=9*j-14,c=colors[j];
        facade(x-side*2.74,2.48,z,3.8,.84,labels[j], 'TILT COUNTY FAIR','#252139','#ffdd81',-side*Math.PI/2);
        for(let k=-3;k<=3;k++){
          box(x-side*2.79,1.02,z+k*.59,.08,1.62,.23,k%2?ivory:c);
          box(x-side*2.83,3.23,z+k*.57,.11,.14,.14,0xffd36a,true);
        }
      }
      for(const z of [-9,1,16]){
        box(0,6.2,z,12.9,.035,.035,base);
        for(let k=-8;k<=8;k++){
          const x=k*.73, c=colors[(k+8)%4];
          put(xf(new THREE.ConeGeometry(.24,.57,3),x,5.87,z,0,0,Math.PI),c);
        }
      }
      // The two bell lanes can set off the prize pile. Their moving pads
      // are physical bodies so subsequent collisions remain visible in replays.
      for(const side of [-1,1]){
        const x=side*2.42,z=7.5;
        cyl(x,.22,z+.32,.34,.44,base);
        cyl(x,.58,z+.32,.09,.72,ivory);
        ring(x,.05,z+.32,.44,.07,trim,true);
        const pad=propMesh(g=>{
          g.add(new THREE.Mesh(new THREE.BoxGeometry(.9,1.15,.24),std(side<0?0xf45165:0x21bdb6)));
          for(const [r,depth,c] of [[.38,.05,ivory],[.29,.06,side<0?trim:accent],[.13,.07,ivory]]){
            const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,depth,24).rotateX(Math.PI/2),std(c,.45));
            m.position.z=-.12-(.4-r)*.16;g.add(m);
          }
        });
        addProp(pad,V3(x,.94,z),0,[{d:()=>RAPIER.ColliderDesc.cuboid(.45,.575,.12),m:5,friction:.65,rest:.2}],{name:'Prize bell',hard:.65});
        Object.assign(PROPS.at(-1),{fixed:true,fairBell:side});
      }
      // Wheel in one merged mesh. The capsules rotate with its rim and
      // stay outside the playable lanes.
      for(const x of [6.5,11.5]){
        put(xf(new THREE.BoxGeometry(.31,9.1,.38), (x+9)/2,4.35,21.25,0,0,x<9?-.28:.28),ivory);
        box(x,.16,21.25,1.2,.32,1.25,base);
      }
      const wheel=propMesh(g=>{
        const parts=[];
        const part=(geo,c)=>{if(geo.index)geo=geo.toNonIndexed();parts.push(tint(geo,c));};
        for(const r of [6.15,5.91])part(new THREE.TorusGeometry(r,.13,6,64),trim);
        part(new THREE.CylinderGeometry(.62,.62,.67,20).rotateX(Math.PI/2),accent);
        for(let j=0;j<12;j++){
          const a=j*Math.PI/6,x=Math.sin(a),y=Math.cos(a);
          part(xf(new THREE.BoxGeometry(.09,5.9,.12),x*2.95,y*2.95,0,0,0,-a),ivory);
          part(xf(new THREE.SphereGeometry(.21,8,5),x*6.1,y*6.1,-.16),colors[j%4]);
          part(xf(new THREE.SphereGeometry(.44,10,6),x*5.24,y*5.24,0),colors[(j+1)%4]);
        }
        g.add(new THREE.Mesh(mergeGeometries(parts),paint));
      });
      addProp(wheel,V3(9,8.7,21),0,[],{name:'Ferris wheel',hard:.8},'Fair wheel');
    }else if(id==='cinema'){
      for(let j=0;j<8;j++){
        const z=j*2.3-1,y=2.4-.3*j;
        box(0,y/2,z,25,y,2.295,0x56243c);staticBox(0,y/2,z,12.5,y/2,1.15,wall);
        box(0,y-.06,z+1.15,24,.045,.05,accent,true);
        for(const s of [-1,1])for(let i=0;i<8;i++){
          const x=s*(2.39+i*1.23);
          box(x,y+.46,z,1.08,.55,1.08,trim);box(x,y+.87,z-.47,1.05,1.12,.25,trim);
          box(x+s*.54,y+.77,z,.13,.19,.97,base);
        }
        for(const s of [-1,1])staticBox(s*6.68,y+.7,z,4.86,.7,.59,{name:'Velvet seat',hard:.61});
      }
      for(let i=-3;i<=3;i++)loose(i,17+.44*Math.abs(i),i%2?trim:accent);
    }else if(id==='royal'){
      for(let i=0;i<5;i++){
        const x=(i%2?-1:1)*1.43,z=4+i*3.1;
        cyl(x,1.3,z,1.26,2.6,trim);staticCyl(x,1.3,z,1.3,1.26,{name:'Jackpot bumper',hard:.8});
        STATIC.at(-1).desc.setRestitution(.92).setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Max);
        for(let y=.3;y<3;y+=1)ring(x,y,z,1.27,.071,accent,true);
        box(x,3.38,z,.94,.94,.3,accent,true,Math.PI/4);
        for(let j=0;j<2;j++)loose(-x,z,j?0x167780:accent,false,j);
      }
      for(const s of [-1,1])for(let i=0;i<11;i++){
        const z=4*i-19;
        box(s*9,1.84,z,2.2,3.68,2.9,base);staticBox(s*9,1.84,z,1.1,1.84,1.45,wall);
        box(s*7.89,2.31,z,.17,1.51,2.6,i%2?accent:trim,true);
        for(let j=0;j<3;j++)box(s*7.77,2.22,z-.73+.73*j,.1,.84,.53,ivory,true);
      }
    }else{
      if(id==='picnic'){
        for(const s of [-1,1]){
          box(s*11,2.83,6,5,5.66,12,0xa5babd);box(s*11,6,6,6.4,.92,13,0x584d49);
          staticBox(s*11,2.83,6,2.5,2.83,6,wall);
          for(const z of [2,6,10]){box(s*8.45,3,z,.13,1.75,2,base);box(s*8.37,3,z,.063,.09,2,ivory);box(s*8.37,3,z,.073,1.75,.09,ivory);}
          for(let j=0;j<45;j++)box(s*7.4,.82,-22+j,.12,1.63,.91,ivory);
          staticBox(s*7.4,.82,0,.06,.82,22.5,wall);
        }
        cyl(0,.41,7,2.22,.82,base);ring(0,.83,7,2.19,.14,trim,true);
        staticCyl(0,.41,7,.41,2.22,{name:'Backyard trampoline',hard:.3});
        STATIC.at(-1).desc.setRestitution(1).setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Max);
        for(let i=-2;i<=2;i++)loose(i*1.06,12,i%2?trim:0xd9442d);
        cyl(0,.23,18,3,.46,0x41dbe6);ring(0,.42,18,3,.32,ivory,true);staticCyl(0,.23,18,.23,3,{name:'Paddling pool',hard:.38});
        for(let i=0;i<3;i++)cyl(4+i*.5,.53,8,.06,1.06,base);
        cyl(4.5,1.2,8,.8,.66,0x353740,.54);staticCyl(4.5,.8,8,.8,.8,wall);
      }else{
        for(const s of [-1,1])for(let i=0;i<7;i++){
          const z=i*5-14,x=s*(11.85+.28*Math.cos(i));
          ring(x,2.35,z,2.04,.24,i%2?accent:trim);
          cyl(x,1.6,z,.13,3.2,ivory);
        }
        for(const s of [-1,1]) {
          const x=s*8.3;
          box(x,.115,2,3.4,.23,44,ivory);staticBox(x,.115,2,1.7,.115,22,wall);
          for(let j=0;j<21;j++)box(s*6.67,.246,22-j*2,.14,.037,1.85,j%2?trim:accent);
          for(let j=0;j<14;j++)box(x,.252,21-j*3,.86,.047,.11,base);
        }
        for(const [x,z] of jets){
          cyl(x,.035,z,1.22,.07,0x9afaff);ring(x,.1,z,1.24,.108,ivory,true);
          for(let i=0;i<5;i++)cyl(x+Math.sin(i)*.7,.32,z+Math.cos(i)*.7,.08,.6,0x9efbfe,.025);
        }
        for(const s of [-1,1]){
          const yaw=-s*.42;
          for(const [y,h,c] of [[.36,.72,accent],[.75,.08,ivory]])
            put(xf(new THREE.BoxGeometry(.32,h,9.2),s*4.4,y,7.5,0,yaw),c);
          staticBox(s*4.4,.39,7.5,.16,.39,4.6,{name:'Flume',hard:.36},new THREE.Quaternion().setFromAxisAngle(V3(0,1,0),yaw));
          for(let j=0;j<4;j++)loose(s*(j<2?1.35:2),6+j*4,j%2?accent:trim,true);
        }
      }
    }
  }
  // Sweep cart and rider independently after ejection. The abandoned ride
  // can hit the opposite bell, but the gap between them is never a hit.
  function ringsBell(run,side,q){
    const prev=run.bellPrev ??= {};
    function touches(key,p){
      const a=prev[key]||p;
      prev[key]=p;
      const dx=p.x-a.x, dz=p.z-a.z, den=dx*dx+dz*dz;
      const u=den?Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.z-a.z)*dz)/den)):0;
      const y=a.y+(p.y-a.y)*u;
      return y>-.3 && y<2.05 && Math.hypot(a.x+u*dx-q.x,a.z+u*dz-q.z)<.88;
    }
    return touches(side,cartBody.translation()) || (!G.riderAttached && touches(side*2,RB.pelvis.translation()));
  }
  function step(h){
    const r=RUN?.trip;if(!r||G.state==='settle')return;
    r.t+=h;
    for(const item of propBodies){
      if(item.pr.drive)item.pr.drive(item.b,r.t);
      else if(item.kinematic==='Windmill'){
        const a=r.t*.72;item.b.setNextKinematicRotation({x:0,y:0,z:Math.sin(a),w:Math.cos(a)});
      }else if(item.kinematic==='Swing gate')item.b.setNextKinematicTranslation({x:3.3*Math.sin(r.t*1.9),y:1.66,z:5});
      else if(item.kinematic==='Fair wheel'){
        const a=r.t*.23;item.b.setNextKinematicRotation({x:0,y:0,z:Math.sin(a/2),w:Math.cos(a/2)});
      }
      if(item.pr.fairBell && item.b.isFixed()){
        const q=item.pr.pos;
        if(ringsBell(r, item.pr.fairBell, q)) {
          item.b.setBodyType(RAPIER.RigidBodyType.Dynamic,true);
          item.b.setLinvel({x:item.pr.fairBell*2,y:3,z:4},true);
          item.b.setAngvel({x:3,y:0,z:item.pr.fairBell*2},true);
          for(const prize of propBodies){
            if(!prize.pr.prize||!prize.b.isDynamic())continue;
            const t=prize.b.translation();
            if(Math.sign(t.x)!==item.pr.fairBell || Math.abs(t.z-10)>1)continue;
            const m=prize.b.mass();
            prize.b.applyImpulse({x:item.pr.fairBell*m*.65,y:m*2.4,z:m*1.35},true);
          }
          RUN.score+=900;r.score+=900;
          const both=(r.bells=(r.bells||0)+1)===2;
          if(both){RUN.score+=1200;r.score+=1200;}
          spawnText(V3(q.x,q.y+.75,q.z),both?'DOUBLE BELL!':'BELL RINGER!',both?'+2100':'+900','#ffe560',true);
          if(AU.ctx){
            AU.tone('sine',both?1175:880,both?1170:876,.19,.57);
            AU.tone('triangle',both?1760:1320,both?1756:1316,.07,.31);
          }
          Crowd.hype(.08);
        }
      }
      if(!item.pr.prize||r.seen.has(item.pr)||item.b.isSleeping())continue;
      const p=item.b.translation(),q=item.pr.pos;
      if(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<.9)continue;
      r.seen.add(item.pr);
      const score=400+Math.min(5,r.seen.size)*100;RUN.score+=score;r.score+=score;
      spawnText(V3(p.x,p.y+.5,p.z),routes[activeCourse.id][3],'+'+score,'#ffe560');
    }
    if(G.riderAttached)return;
    const id=activeCourse.id,p=RB.pelvis.translation();
    const jet=id==='splash'&&Math.abs(p.x)<6.45&&p.y<1.4&&jets.find(([x,z])=>Math.hypot(p.x-x,p.z-z)<1.42);
    const pool=id==='picnic'&&p.y<1.59&&Math.hypot(p.x,p.z-18)<3.25;
    if((jet||pool)&&r.jet<2&&r.t-r.at>1.5){
      r.jet++;r.at=r.t;const bonus=jet?950:1400;r.score+=bonus;RUN.score+=bonus;
      if(jet)for(const k of ORDER){const b=RB[k];b.applyImpulse({x:-jet[0]*.42*b.mass(),y:Math.max(0,5-b.linvel().y)*b.mass(),z:2.2*b.mass()},true);}
      else r.jet=2;
      spawnText(V3(p.x,p.y+.8,p.z),jet?'GEYSER!':'POOL PARTY','+'+bonus,'#8eeefa',true);
      if(!settings.motion)spawnDust(V3(p.x,p.y,p.z),12,4,0x8cecff);
      SFX.play('splash',{gain:.62,cool:.3});
    }
  }
  const ids=Object.keys(routes);
  function register(id,data,venue){
    const [name,title,tip,prop,bed,ground,accent,trim,start,drop,lift]=data;
    routes[id]=data;
    if (venue) ids.push(id);
    const height=z=>z<=-18?start:z>-6?drop+lift*((z+6)/3)**2:start-(start-drop)*((z+18)/12)**2*(3-2*(z+18)/12);
    const groundAt=(x,z)=>z<=-3&&Math.abs(x)<=3.62?height(z):venue?.groundAt?venue.groundAt(x,z):id==='cinema'&&z>=-2.15&&z<16.25&&Math.abs(x)<12.5?2.4-.3*Math.floor((z+2.15)/2.3):0;
    COURSES[id]={id,name,trip:true,tip,bed,start:V3(0,start,-20),lip:-3,lipName:'jump',rideRamps:true,launchChute:true,huckBack:3.1,huckForward:.45,huckWidth:6,huckLift:[2.5,.72],bailLift:[1.15,.32],crowdRows:venue?.crowd??(id==="splash"?[7.17,7.86,8.55]:id==="midway"?[4.64,5.03]:id==="cinema"?[]:[5.9,6.6,7.15]),crowdRise:1.05,crowdReach:14,previewTarget:V3(0,2.1,6),previewYaw:.4,previewPitch:.27,previewDist:17,
      build:()=>build(id,height,venue),groundAt,step,reset(){if(RUN)RUN.trip={score:0,t:0,seen:new Set(),jet:0,at:-10};}};
  }
  for(const [id,data] of Object.entries(routes))register(id,data);
  return {routes,ids,register,report:()=>RUN.trip?`<p class="lane-score"><b>${routes[activeCourse.id][1]} · ${RUN.trip.seen.size} moved</b> · +${fmt(RUN.trip.score)} pts</p>`:''};
})();
