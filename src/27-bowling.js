// ================= GUTTERBALL LANES =================
// A single regulation rack, scaled to shopping cart size. The rack and the
// overhead displays share this ordering (looking down the lane, +X is left).
const Bowling = (() => {
  const rack = [];
  for (let row=0; row<4; row++) for (let i=0; i<=row; i++) {
    rack.push({ x: (row/2-i)*1.4, z: 9+row*1.225, row, i });
  }
  const surf = {
    pin: { name: 'Bowling pin', hard: .83 },
    approach: { name: 'Launch ramp', hard: .91, jolt: 5,chute:true },
    lane: { name: 'Maple lane', hard: .91 },
    rail: { name: 'Gutter rail', hard: .84 },
    wall: { name: 'Pinsetter', hard: .96, metal: true },
    seat: { name: 'Vinyl booth', hard: .46 },
    ball: { name: 'Ball return', hard: .97 },
  };
  const TOP = -18, LIP = -3, HALF = 3.35;
  function rampY(z) {
    if (z < TOP) return 4;
    if (z > -6) return .64+.56*((z+6)/3)**2;
    const u = (z-TOP)/12;
    return 4-3.36*u*u*(3-2*u);
  }
  function groundAt(x,z) {
    return z<=LIP && Math.abs(x)<=HALF+.2 ? rampY(z) : 0;
  }

  // A pin counts when tipped past 55 degrees. A pin that later stands up
  // still counts, but just sliding one across the deck doesn't earn a point.
  const pins = [];
  let down = 0, struck = 0, lastMask = -1, panel;
  const tipped = q => q.x*q.x + q.z*q.z > .2132;
  function reset() {
    pins.length = 0;
    for (const pb of propBodies) if (pb.pr.pinIndex !== undefined) {
      pins[pb.pr.pinIndex] = pb;
      pb.b.sleep();
    }
    down = struck = 0;
    if (RUN) {
      RUN.pinCount = RUN.pinBonus = 0;
      RUN.strike = false;
    }
    display();
  }
  function step(h) {
    if (!RUN || Replay.active || G.state === 'aim' || G.state === 'title') return;
    let points = 0;
    for (let i=0; i<pins.length; i++) {
      const bit = 1<<i, b = pins[i].b;
      if ((down & bit) || b.isSleeping()) continue;
      if (!(struck & bit)) {
        const v = b.linvel();
        if (v.x*v.x + v.z*v.z + v.y*v.y > 3) {
          struck |= bit;
          // Short, pitched wood transients, limited independently of the cart crash.
          SFX.play('bench', { rate: 1.7, gain: .49, vary: .13, cool: .05 });
          SFX.play('crack2', { rate: 1.24, gain: .33, vary: .19, cool: .045, delay: .028 });
        }
      }
      if (tipped(b.rotation())) {
        down |= bit;
        RUN.pinCount++;
        points += 400;
      }
    }
    if (!points) return;
    if (RUN.pinCount === 10) {
      RUN.strike = true;
      points += 3000;
      spawnText(V3(0,2.7,11), 'STRIKE!', LaneParty.active ? '+3 bonus' : '+3,000 · CLEAN SWEEP', '#ffdb42', true);
      SFX.play('cheer', { gain: .65, cool: 1.5 });
      if (AU.ctx) [523,659,784,1047].forEach((f,i) => AU.tone('triangle',f,f,.092,.36,i*.085));
    } else if (AU.ctx) {
      const f = [330,392,440,523,587,659,784,880,1047][RUN.pinCount-1];
      AU.tone('sine', f, f*1.02, .072, .24);
    }
    RUN.pinBonus += points;
    RUN.score += points;
  }

  // Only the little score panels change. Scrubbing reads a ten-bit snapshot
  // or the restored poses on older tapes, never live Rapier bodies.
  function display(recordedMask) {
    if (!panel) return;
    let mask = recordedMask ?? down;
    if (Replay.active && recordedMask == null) {
      mask = 0;
      for (let i=0; i<pins.length; i++) if (tipped(pins[i].mesh.quaternion)) mask |= 1<<i;
    }
    if (mask === lastMask) return;
    lastMask = mask;
    const g = panel.image.getContext('2d'), count = rack.filter((_,i)=>mask & (1<<i)).length;
    g.fillStyle = count===10 ? '#470948' : '#0c102e';
    g.fillRect(0,0,512,256);
    g.textAlign='center'; g.font='38px Bungee, sans-serif';
    g.fillStyle='#62f8fa'; g.fillText('LANE  07',362,69);
    g.font='96px Bungee, sans-serif'; g.fillStyle= count===10 ? '#ffcc3a' : '#fff7eb';
    g.fillText(count===10 ? 'STRIKE!' : count+' / 10',362,183,260);
    rack.forEach(({row,i},j) => {
      g.fillStyle = mask & (1<<j) ? '#ff3389' : '#61fff8';
      g.beginPath(); g.arc(117+48*(i-row/2),193-row*43,17,0,Math.PI*2); g.fill();
      if (mask & (1<<j)) {
        g.strokeStyle='#2a113f';g.lineWidth=5;
        g.beginPath();g.moveTo(110+48*(i-row/2),186-row*43);g.lineTo(124+48*(i-row/2),200-row*43);g.stroke();
      }
    });
    panel.needsUpdate = true;
  }

  const navy = 0x17142e, violet = 0x392356, ink = 0x0d1022, plum = 0x762c70;
  const teal = 0x36eeff, lemon = 0xffcb40, rose = 0xff3384, cream = 0xfff5de, chrome = 0xa9b4cd;
  const mat = std(0xffffff,.58,.045,{ vertexColors:true });
  const metal = std(0xffffff,.27,.56,{ vertexColors:true, envMapIntensity:1.2 });
  const lamp = new THREE.MeshBasicMaterial({ vertexColors:true, toneMapped:false });
  const indoor = {cast:false}, lit = {cast:false,receive:false};
  function colorGeo(g, hex) {
    const c = new THREE.Color(hex), rgb = new Float32Array(3*g.attributes.position.count);
    for (let i=0; i<rgb.length; i+=3) c.toArray(rgb,i);
    g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    return g;
  }
  function piece(g, tint, m=mat) { addStatic(colorGeo(g,tint),m,m===lamp ? lit : indoor); }
  function box(x,y,z,w,h,d,c,m=mat) { piece(new THREE.BoxGeometry(w,h,d).translate(x,y,z),c,m); }
  const art = new WeakMap();
  function poster(x,y,z,w,h,map,yaw=Math.PI) {
    if (!art.has(map)) art.set(map,new THREE.MeshBasicMaterial({map,toneMapped:false,...INK_DEPTH}));
    const paint = art.get(map);
    addStatic(xf(new THREE.PlaneGeometry(w,h),x,y,z,0,yaw,0),paint,lit);
  }
  function gradient(g,x,y,r,hex) {
    const halo = g.createRadialGradient(x,y,0,x,y,r);
    halo.addColorStop(0,hex); halo.addColorStop(1,hex.slice(0,7)+'00');
    g.fillStyle=halo;g.fillRect(x-r,y-r,2*r,2*r);
  }
  function star(g,x,y,r,c) {
    g.fillStyle = c; g.beginPath();
    for (let i=0; i<8; i++) {
      const a = i*Math.PI/4, d = i%2 ? r*.26 : r;
      g.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d*1.3);
    }
    g.closePath(); g.fill();
  }
  function marquee(g,w,h) {
    g.fillStyle='#180e36'; g.fillRect(0,0,w,h);
    gradient(g,520,195,690,'#183eac90'); gradient(g,1630,350,800,'#d00d727a');
    for (let i=0; i<76; i++) star(g,i*367%w,i*137%h,2+i%9,i%2 ? '#35e4fb' : '#fc75d1');
    // Swept pinstripes and a ball on fire.
    g.save(); g.translate(1024,255);g.rotate(-.065);
    for (const [i,c] of ['#fd417f','#ff7845','#ffba36'].entries()) {
      g.fillStyle=c; g.fillRect(-1100,-89+i*62,2200,45);
    }
    g.transform(1,0,-.26,1,0,0);
    g.fillStyle='#201243';g.fillRect(-830,-121,1660,255);
    g.shadowBlur=24;g.shadowColor='#ff1a86';
    g.fillStyle='#ff2472';g.fillRect(-832,144,1664,10);
    g.shadowColor='#29ecff';g.fillStyle='#54f3ff';g.fillRect(-832,-139,1664,10);
    g.restore();
    g.save(); g.translate(1024,244); g.rotate(-.065); g.transform(1,0,-.15,1,0,0);
    g.font='216px Bungee, sans-serif'; g.textAlign='center';g.lineJoin='round';
    g.lineWidth=26;g.strokeStyle='#ff2766';g.strokeText('GUTTERBALL',0,93,1550);
    g.lineWidth=16;g.strokeStyle='#35134f';g.strokeText('GUTTERBALL',0,78,1550);
    g.shadowBlur=16;g.shadowColor='#75f7ff';g.fillStyle='#feffe6';g.fillText('GUTTERBALL',0,78,1550);
    g.restore();
    g.textAlign='center';g.font='84px Bungee, sans-serif';g.shadowBlur=18;g.shadowColor='#fe338c';
    g.fillStyle='#ff9bbe'; g.fillText('L A N E S',1024,481);
    for (const x of [733,1315]) star(g,x,451,31,'#ffffa5');
    g.shadowBlur=0;
    for (const [x,y] of [[143,320],[1905,194]]) {
      gradient(g,x,y,175,'#15c4ffba');
      g.fillStyle='#171245';g.strokeStyle='#62fcff';g.lineWidth=9;
      g.beginPath();g.arc(x,y,112,0,Math.PI*2);g.fill();g.stroke();
      g.strokeStyle='#ff4698';g.lineWidth=14;
      g.beginPath();g.arc(x,y,90,.1,1.9);g.stroke();
      for (const [dx,dy] of [[-39,-45],[-5,-10],[11,-57]]) {
        g.fillStyle='#65fcff';g.beginPath();g.arc(x+dx,y+dy,14,0,Math.PI*2);g.fill();
      }
      star(g,x+82,y-85,33,'#fffbd3');
    }
  }
  function mural(g,w,h) {
    g.fillStyle='#1f123e';g.fillRect(0,0,w,h);
    gradient(g,239,94,318,'#8137e288');gradient(g,718,384,360,'#0cbedd55');
    for (let i=0; i<84; i++) star(g,i*293%w,i*137%h,2+i%12,i%2 ? '#35e4fb' : '#fc75d1');
    for (const [i,c] of ['#ff297a','#ff8a52','#ffce4a'].entries()) {
      const y=290+i*31;
      g.strokeStyle=c;g.lineWidth=21;g.beginPath();g.moveTo(0,y);
      g.bezierCurveTo(536,y,467,y-201,1024,y-201);g.stroke();
    }
    // Ringed bowling planet
    g.save();g.translate(535,198);g.rotate(-.44);
    g.strokeStyle='#f65aad';g.fillStyle='#251441';g.lineWidth=11;
    g.beginPath(); g.arc(0,0,132,0,Math.PI*2);g.fill();g.stroke();
    g.strokeStyle='#55edff';g.beginPath();g.ellipse(0,0,229,42,0,-.82,Math.PI+.82);g.stroke();
    for (const [x,y] of [[-33,-74],[-13,-31],[18,-69]]) {
      g.fillStyle='#ffc557';g.beginPath();g.arc(x,y,14,0,Math.PI*2);g.fill();
    }
    g.restore();
  }

  // Gloss and colour spill are painted into the planks, with dark inlays
  // and real UVs across the curved takeoff (no overlaid floor decals).
  function maple(ramp) {
    return makeTex(512,2048,(g,w,h)=>{
      const rng = seededRandom('gutterball-maple');
      g.fillStyle='#a8613a';g.fillRect(0,0,w,h);
      for (let x=0; x<w; x+=16) {
        for (let y=-rng()*280; y<h;) {
          const len=177+rng()*324;
          g.fillStyle='hsl('+(28+rng()*9)+' 73% '+(58+rng()*13)+'%)';g.fillRect(x,y,15.3,len-.9);
          g.fillStyle='rgba(124,46,14,.12)';
          for(let i=0;i<8;i++) g.fillRect(x+rng()*15,y+rng()*len*.5,1,rng()*len*.45);
          y+=len;
        }
      }
      for (const s of [-1,1]) {
        g.save();if (s>0){g.translate(w,0);g.scale(-1,1);}
        const edge=g.createLinearGradient(0,0,102,0);
        edge.addColorStop(0,s<0?'#52f9ffd9':'#ff298ad9');edge.addColorStop(1,'#692a6800');
        g.fillStyle=edge;g.fillRect(0,0,106,h);g.fillStyle='#281a42';g.fillRect(4,0,7,h);
        g.fillStyle=s<0?'#91ffff':'#ffd7e5';g.fillRect(13,0,3,h);g.restore();
      }
      g.fillStyle='#482443';
      if (ramp) {
        for (const y of [224,386,548,1130,1292]) {
          g.beginPath();g.moveTo(256,y);g.lineTo(428,y+116);g.lineTo(428,y+168);
          g.lineTo(256,y+54);g.lineTo(84,y+168);g.lineTo(84,y+116);g.closePath();g.fill();
        }
        g.fillRect(0,0,w,62); g.fillStyle='#ffeedf'; g.font='38px Bungee, sans-serif';g.textAlign='center';
        g.fillText('B A I L',256,49);
      } else {
        for (let i=-3;i<=3;i++) {
          const x=256+i*50,y=1460+Math.abs(i)*54;
          g.beginPath(); g.moveTo(x,y);g.lineTo(x-11,y+48);g.lineTo(x+11,y+48);g.fill();
          g.beginPath();g.arc(x,1720,5,0,Math.PI*2);g.fill();
        }
        for(const {x,z} of rack){
          g.beginPath(); g.ellipse(256-x*w/(HALF*2),(17-z)*h/20,25,33,0,0,Math.PI*2);g.fill();
        }
      }
    });
  }
  function launch() {
    const wood = ramp => std(0xffffff,.62,.04,{map:maple(ramp), roughnessMap: PBR.woodGrain, bumpMap: PBR.woodGrain, bumpScale: 0.01, envMapIntensity:.72});
    parkSurface(-HALF,HALF,-30,LIP,2,81,(x,z)=>rampY(z),wood(true),surf.approach,true);
    // Flat lanes share a single collider. Keep the adjacent carpet surface outside them.
    staticBox(0,-.25,-6.5,22,.25,23.5,surf.lane);
    const woodDeck=wood(false);
    for(const x of [0,9,-9,18,-18]) {
      addStatic(xf(new THREE.PlaneGeometry(HALF*2,20),x,0,7,-Math.PI/2,0,Math.PI),woodDeck,indoor);
      for (const s of [-1,1]) {
        const c=s>0?teal:rose, edge=x+s*(HALF+.41);
        box(edge,-.04,7,.82,.08,20,ink);
        box(edge,.052,7,.44,.11,20,navy);
        box(edge,.123,7,.085,.034,20,c,lamp);
        box(x+s*4.255,.22,7,.48,.44,20,violet);
        box(x+s*4.255,.46,7,.445,.045,20,chrome,metal);
        box(x+s*4.255,.491,7,.16,.024,20,c,lamp);
        if (Math.abs(x+s*4.255)<22) staticBox(x+s*4.255,.22,7,.24,.25,10,surf.rail);
      }
    }
    box(0,-.11,-16.5,44,.22,27,violet);
    box(0,-.16,7,44,.12,20,ink);
    for(const s of [-1,1]) {
      const shape = new THREE.Shape();shape.moveTo(-30,.01);
      for(let i=0;i<=81;i++) {
        const z=-30+i/3; shape.lineTo(z,rampY(z)+.035);
      }
      shape.lineTo(LIP,.01);shape.closePath();
      piece(xf(new THREE.ExtrudeGeometry(shape,{depth:.19,bevelEnabled:false}),s*(HALF+.095)+.095,0,0,0,-Math.PI/2),navy);
      const x=s*(HALF+.09);
      for(let z=-30;z<LIP;z++) {
        const y0=rampY(z), y1=rampY(z+1), y=(y0+y1)/2;
        const pitch=Math.atan(y0-y1), len=Math.hypot(1,y0-y1);
        const rail=(dy,w,h,c,m)=>piece(xf(new THREE.BoxGeometry(w,h,len),x,y+dy,z+.5,pitch),c,m);
        rail(.105,.23,.17,violet);rail(.194,.2,.04,s>0?teal:rose,lamp);
        rail(.53,.085,.09,chrome,metal);
        if(z%2===0) box(x,y0+.35,z,.083,.32,.083,chrome,metal);
        staticBox(x,y+.22,z+.5,.105,.36,len/2,surf.rail,new THREE.Quaternion().setFromAxisAngle(V3(1,0,0),pitch));
      }
    }
    box(0,.56,LIP-.07,HALF*2,1.12,.14,navy);
    staticBox(0,.57,LIP-.07,HALF,.57,.07,surf.rail);
  }

  // A smooth turned profile, with colour breaks in the vertices rather than
  // a second shell. All live pins share the same geometry and material.
  function pinModel(segments) {
    const profile = [
      [0,-1.2],[.239,-1.2],[.259,-1.171],[.318,-1.035],[.456,-.83],[.497,-.687],
      [.503,-.59],[.49,-.47],[.443,-.335],[.309,-.075],[.25,.066],[.22,.17],
      [.208,.24],[.197,.33],[.194,.397],[.195,.484],[.199,.529],[.219,.615],
      [.272,.737],[.285,.815],[.281,.91],[.255,1.001],[.206,1.076],
      [.136,1.126],[.065,1.15],[0,1.155],
    ];
    const geo = lathe(profile,segments).toNonIndexed();
    const p = geo.attributes.position, rgb = new Float32Array(p.count*3), color = new THREE.Color();
    for (let i=0;i<p.count;i+=3) {
      const y=(p.getY(i)+p.getY(i+1)+p.getY(i+2))/3;
      color.setHex(y < -1.17 ? navy : (y>.239&&y<.331 || y>.396&&y<.485) ? 0xe6083c : 0xfffdf3);
      for(let j=0;j<3;j++) color.toArray(rgb,(i+j)*3);
    }
    geo.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    return geo;
  }
  function deck() {
    const model = pinModel(24);
    const enamel=std(0xffffff,.24,.025,{vertexColors:true,envMapIntensity:.83});
    // A flat foot for stability, then a belly and head for ricochets.
    const collider=(d,m)=>({d,m,friction:.34,frictionMin:true,rest:.57});
    rack.forEach(({x,z},i)=>{
      const mesh = propMesh(g=>g.add(new THREE.Mesh(model,enamel)));
      mesh.name='Pin '+(i+1);
      addProp(mesh,V3(x,1.201,z),0,[
        collider(()=>RAPIER.ColliderDesc.cylinder(.185,.257).setTranslation(0,-1.015,0),1.4),
        collider(()=>RAPIER.ColliderDesc.ball(.502).setTranslation(0,-.596,0),3.1),
        collider(()=>RAPIER.ColliderDesc.capsule(.472,.225).setTranslation(0,.227,0),1.2),
        collider(()=>RAPIER.ColliderDesc.ball(.285).setTranslation(0,.87,0),1),
      ],surf.pin);
      PROPS[PROPS.length-1].pinIndex=i;
    });

    // The neighbouring lanes are dressing. Their smaller pins share the
    // painted pin spots, and batch with the hall's static geometry.
    const dummy=pinModel(10);
    for (const x of [-18,-9,9,18]) {
      for(const spot of rack) addStatic(xf(dummy.clone(),x+spot.x,.96,spot.z,0,0,0,.8,.8,.8),mat,indoor);
      box(x,2.66,14,7.83,1.12,2.14,navy);
      box(x,2.25,12.86,7.7,.08,.12,x>0?rose:teal,lamp);
      box(x,2.43,12.86,7.7,.048,.12,lemon,lamp);
      const laneNumber = String(7-x/9).padStart(2,'0');
      poster(x,2.83,12.891,1.15,.65,makeTex(128,72,g=>{
        g.fillStyle='#151333';g.fillRect(0,0,128,72);g.textAlign='center';
        g.fillStyle='#fff5bf';g.font='62px Bungee, sans-serif';g.fillText(laneNumber,64,58);
      }));
      staticBox(x,1.6,12.8,3.89,1.6,4.18,surf.wall);
    }
  }
  function booths() {
    for (const s of [-1,1]) {
      const c=s===1 ? rose : teal;
      for(const x of [s*7.8,s*15.5]) {
        for (const z of [-8,-15,-22]) {
          box(x,.26,z,4,.52,1.7,ink);
          piece(xf(Look.box(4.24,.36,1.81),x,.66,z),s===1?0xcd1e66:0x017eaa);
          piece(xf(Look.box(4.24,1.06,.38),x,1.16,z-.72),s===1?0x901851:0x03557d);
          box(x,1.49,z-.501,4.06,.092,.07,cream);
          box(x,.31,z+.86,3.85,.066,.02,c,lamp);
          staticBox(x,.42,z,2.12,.42,.91,surf.seat);
          staticBox(x,1.18,z-.72,2.12,.53,.19,surf.seat);
          piece(new THREE.CylinderGeometry(.16,.32,.82,16).translate(x,.41,z+2.18),chrome,metal);
          piece(new THREE.CylinderGeometry(.81,.81,.13,24).translate(x,.865,z+2.18),lemon);
          staticCyl(x,.46,z+2.18,.46,.81,surf.seat);
        }
      }
      for(const z of [-8.2,-15.3]) {
        const x=s*4.79;
        piece(xf(Look.box(1.35,1.52,1.94),x,.76,z),violet);
        piece(xf(Look.box(1.23,.31,1.84),x,1.495,z),cream);
        box(x,1.27,z+.99,.96,.125,.065,c,lamp);
        for(const offset of [-.23,.23]) box(x+offset,.87,z-1.95,.083,.095,2.21,chrome,metal);
        box(x,.43,z-2.98,.66,.86,.175,violet);
        staticBox(x,.78,z,.68,.78,.97,surf.ball);
        staticBox(x,.6,z-1.99,.36,.6,1.08,surf.ball);
        [teal,rose,lemon].forEach((col,i)=>{
          const cz=z-1.36-i*.63;
          piece(new THREE.SphereGeometry(.318,16,12).translate(x,1.119,cz),col,metal);
          for (const [dx,dz] of [[-.08,0],[.062,0],[0,-.163]]) {
            piece(new THREE.SphereGeometry(.044,7,5).translate(x+dx,1.119+Math.sqrt(.3*.3-dx*dx-dz*dz),cz+dz),ink);
          }
        });
      }
    }
  }
  function hall() {
    // High roof and a deep wall behind the launch accommodate the chase cam.
    box(0,8.5,17.35,44,17,.7,navy);
    staticBox(0,6.4,17.35,22,6.4,.35,surf.wall);
    box(0,8.5,-30.32,44,17,.64,violet);
    staticBox(0,6.4,-30.32,22,6.4,.32,surf.wall);
    box(0,17.2,-6.65,44.14,.4,47.4,ink);
    const space = makeTex(1024,512,mural), badge = makeTex(2048,512,marquee);
    poster(0,7.44,-29.89,19.2,4.8,badge,0);
    for (const y of [4.84,10.05]) box(0,y,-29.86,43.92,.11,.12,y<8?teal:rose,lamp);
    for (const s of [-1,1]) {
      const c=s>0?teal:rose;
      box(s*22.32,8.5,-6.5,.64,17,47,violet);
      staticBox(s*22.32,6.4,-6.5,.32,6.4,23.5,surf.wall);
      for (let i=0;i<3;i++) {
        const z=8-i*15;
        poster(s*21.95,5.75,z,14.87,7.43,space,-s*Math.PI/2);
        box(s*21.87,5.77,z+7.46,.32,11.54,.15,ink);
      }
      for(const y of [1.67,9.67]) box(s*21.94,y,-6.5,.08,.093,47,c,lamp);
      poster(s*15.63,7.44,-29.88,11.83,5.92,space,0);
      poster(s*15.6,6.26,16.92,12.42,6.21,space);
      box(s*4.02,1.66,16.51,.62,3.32,.79,violet);
      box(s*4.02,1.66,16.07,.145,3.27,.14,c,lamp);
      for (let k=0;k<3;k++) {
        box(s*4.9,1.43+k*.18,16.43,.92,.109,.18,lemon,lamp);
        box(s*(4.24+k*6.75),12.47,-6.5,.62,.44,46.74,violet);
        box(s*(4.24+k*6.75),12.193,-6.5,.23,.137,46.74,c,lamp);
      }
    }
    for(let z=-27; z<=16; z+=6) {
      box(0,11.95,z,43.84,.26,.31,navy);
      for (const x of [-17,-5,5,17]) box(x,14.52,z,.12,4.91,.13,chrome,metal);
      for(const x of [-9,0,9]) {
        box(x,11.751,z,6.8,.2,.73,violet);
        box(x,11.63,z,6.69,.078,.41,cream,lamp);
      }
    }
    box(0,1.685,16.71,7.33,3.37,.56,ink);
    box(0,3.16,16.31,7.28,.32,.32,violet);
    box(0,3.009,16.11,7.26,.075,.114,lemon,lamp);
    box(0,5.62,16.49,18.63,4.96,.88,ink);
    poster(0,5.62,15.99,18.33,4.58,badge);
    for(const y of [3.27,7.97]) box(0,y,15.994,18.51,.087,.09,y===3.27?rose:teal,lamp);
    panel=makeTex(512,256,()=>{});
    for(const s of [-1,1]) {
      box(s*9.46,5.66,6,5.24,2.72,.42,ink);
      poster(s*9.46,5.66,5.749,5,2.5,panel);
      poster(s*9.46,5.66,6.251,5,2.5,panel,0);
      box(s*9.46,4.32,5.755,5.04,.076,.096,s>0?teal:rose,lamp);
      for(const dx of [-1.5,1.5]) box(s*9.46+dx,9.75,6,.11,5.46,.14,chrome,metal);
    }
  }
  function build() {
    hall(); launch(); deck(); booths();
    courseGroup.userData.shotBlocks = [-9.46, 9.46].map(x => new THREE.Box3(
      V3(x-2.6,4.3,5.7), V3(x+2.6,7,6.3)));
  }
  return { build, step, reset, groundAt, display, update:()=>display(),
    get mask() { return down; }, get shown() { return lastMask; } };
})();

COURSES.bowling = {
  id:'bowling', name:'Gutterball Lanes', start:V3(0,4,-20), lip:-3, lipName:'foul line',
  bed:'amb_bowling', rideRamps:true,launchChute:true, huckBack:3.2, huckForward:.45, huckWidth:6,
  huckLift:[2.45,.7], bailLift:[1.15,.3], crowdRows:[10.7,11.7,12.65], crowdReach:14,
  previewTarget:V3(0,2,5), previewYaw:.87, previewPitch:.32, previewDist:21,
  build:Bowling.build, groundAt:Bowling.groundAt, step:Bowling.step,
  enter:Bowling.reset, reset:Bowling.reset, update:Bowling.update,
};
