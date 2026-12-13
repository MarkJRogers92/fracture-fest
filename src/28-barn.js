// ================= BULK BARN SUPERSTORE =================
// Three endcaps, eighteen cartons, one soda machine. The props themselves
// supply the collisions and replay poses. The mask stores one-time sales.
const Barn = (() => {
  const surf = {
    approach:{name:'Loading ramp',hard:.91,jolt:5,chute:true}, floor:{name:'Superstore floor',hard:.92},
    steel:{name:'Warehouse rack',metal:true,hard:.96}, shelf:{name:'Sale shelf',metal:true,hard:.83},
    box:{name:'Bulk pack',hard:.49}, vend:{name:'Soda machine',metal:true,hard:.97},
  };
  const HALF=3.55, LIP=-3;
  function rampY(z) {
    if (z<=-18) return 4.3;
    if (z>-6) return .68+.54*((z+6)/3)**2;
    const t=(z+18)/12;
    return 4.3-3.62*t*t*(3-2*t);
  }
  const groundAt=(x,z)=>z<=LIP && Math.abs(x)<=HALF+.15 ? rampY(z) : 0;
  const items=[];
  let down=0, lastMask=-1, panel;
  function reset() {
    items.length=0;
    for (const pb of propBodies) if (pb.pr.barnIndex!==undefined) {
      items[pb.pr.barnIndex]=pb;
      pb.b.sleep();
    }
    down=0;
    if (RUN) {
      RUN.barnShelves=RUN.barnGoods=RUN.barnBonus=0;
      RUN.barnVend=false;
    }
    display();
  }
  function step() {
    if (!RUN || Replay.active || G.state==='aim' || G.state==='title') return;
    let points=0;
    for (let i=0;i<items.length;i++) {
      const bit=1<<i, {b,pr}=items[i];
      if ((down & bit) || b.isSleeping()) continue;
      if (i<3 || i===21) {
        const q=b.rotation();
        if (q.x*q.x+q.z*q.z < .067) continue;  // over 30 degrees
        const vend=i===21;
        if (vend) RUN.barnVend=true;
        else RUN.barnShelves++;
        points+=vend ? 1800 : 1200;
        spawnText(V3(pr.pos.x,3.2,pr.pos.z),vend?'FREE REFILLS!':'PRICE DROP!',vend?'+1,800':'+1,200','#ffdb42',true);
        SFX.play('bench',{rate:.84,gain:.6,vary:.14,cool:.16});
        if (AU.ctx) [784,1047].forEach((f,k)=>AU.tone('triangle',f,f,.08,.22,k*.09));
      } else {
        const p=b.translation(), a=pr.pos;
        if ((p.x-a.x)**2+(p.y-a.y)**2+(p.z-a.z)**2<1) continue;
        points+=150;
        RUN.barnGoods++;
        SFX.play('crack2',{rate:1.28,gain:.31,vary:.24,cool:.09});
      }
      down|=bit;
    }
    // The forklift knocks over six floor cartons. These used to look like
    // shelf hits without moving the counter. Track them separately, including
    // during replay, and never pay the shelf bonus for them.
    if (RUN.reaction?.id === 'barn') {
      for (let i=0; i<6; i++) {
        const bit=1<<(22+i);
        if (down & bit) continue;
        const p=Wreck.carton(i)?.translation();
        if (p && Math.hypot(p.x-(i%3-1)*.85,p.y-.416-Math.floor(i/3)*.825,p.z-15.35) >= 1) down |= bit;
      }
    }
    RUN.barnBonus+=points;
    RUN.score+=points;
  }
  function display(mask=down) {
    if (!panel || mask===lastMask) return;
    lastMask=mask;
    const g=panel.image.getContext('2d');
    g.fillStyle='#132738';g.fillRect(0,0,512,256);
    let shelves=0,goods=0;
    for (let i=0;i<21;i++) if (mask & (1<<i)) {
      if (i<3) shelves++;
      else goods++;
    }
    label(g,'SHELVES   '+shelves+'/3',256,66,58,'#ffe14a',464);
    let loose=0;
    for(let i=0;i<6;i++) if(mask & (1<<(22+i))) loose++;
    const stock = loose ? 'SHELF '+goods+'/18   FLOOR '+loose+'/6' : 'BOXES   '+goods+'/18';
    label(g,stock,256,133,55,'#fff',464);
    label(g,mask & (1<<21)?'FREE SODA!':'TIP THE RACKS',256,207,48,'#46e6e0',464);
    panel.needsUpdate=true;
  }

  const navy=0x19365d,red=0xe22430,gold=0xffb821,orange=0xff5f14,steel=0x66788b,white=0xfff8de;
  const paint=std(0xffffff,.6,.05,{vertexColors:true});
  const lamp=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  function tint(g,hex) {
    const c=new THREE.Color(hex), rgb=new Float32Array(3*g.attributes.position.count);
    for (let i=0;i<rgb.length;i+=3) c.toArray(rgb,i);
    g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    return g;
  }
  function piece(g,c,m=paint) { addStatic(tint(g,c),m,{cast:false,receive:m!==lamp}); }
  function box(x,y,z,w,h,d,c,m) { piece(new THREE.BoxGeometry(w,h,d).translate(x,y,z),c,m); }
  function label(g,t,x,y,size,color,w) {
    g.fillStyle=color;g.font=size+'px Bungee, sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(t,x,y,w);
  }
  const art=new WeakMap();
  function poster(x,y,z,w,h,map,yaw=Math.PI) {
    if(!art.has(map)) art.set(map,new THREE.MeshBasicMaterial({map,toneMapped:false,...INK_DEPTH}));
    addStatic(xf(new THREE.PlaneGeometry(w,h),x,y,z,0,yaw),art.get(map),{cast:false,receive:false});
  }
  const blue='#10284c',lemon='#ffdf31',cherry='#d31833',cream='#fff9e3';
  function poly(g,c,...xy) {
    g.fillStyle=c;g.beginPath();
    for(let i=0;i<xy.length;i+=2) g.lineTo(xy[i],xy[i+1]);
    g.closePath();g.fill();
  }
  function badge(g,w,h) {
    g.fillStyle=cream;g.fillRect(0,0,w,h);
    for (const s of [0,1]) {
      const y=s?h-52:0;
      g.fillStyle=blue;g.fillRect(0,y,w,52);
      g.fillStyle=cherry;g.fillRect(0,y+(s?0:24),w,28);
    }
    // Barn doors and gambrel roof. Ivory X inset into the front, cut
    // diagonally to pick up the forward lean of the type.
    g.save();g.transform(1,0,-.13,1,74,32);
    poly(g,cherry,36,397,36,156,106,69,210,34,316,69,386,156,386,397);
    poly(g,blue,5,148,85,52,210,10,336,52,418,148,392,163,318,77,210,42,101,77,30,163);
    g.strokeStyle=cream;g.lineWidth=20;g.strokeRect(116,216,190,180);
    g.beginPath();g.moveTo(116,216);g.lineTo(306,396);g.moveTo(116,396);g.lineTo(306,216);g.stroke();
    g.fillStyle=cream;g.fillRect(165,101,91,72);
    label(g,'BULK',866,185,323,cherry,725);
    label(g,'BARN',1642,185,323,blue,764);
    for (let i=0;i<3;i++) {
      g.fillStyle=cherry;g.fillRect(527,298+31*i,294,19);g.fillRect(1703,298+31*i,295,19);
    }
    label(g,'SUPERSTORE',1260,336,116,blue,823);
    g.restore();
  }
  function aisleSign(number,name) {
    return makeTex(384,256,(g,w,h)=>{
      g.fillStyle=cream;g.fillRect(0,0,w,h);
      g.fillStyle=blue;g.fillRect(6,6,w-12,h-12);
      g.fillStyle=cherry;g.fillRect(6,173,w-12,77);
      label(g,'0'+number,192,84,169,cream,284);
      label(g,name,192,208,60,cream,337);
    });
  }
  const brands=[
    ['CRUNCH','FAMILY SIZE',cherry,lemon],['OOPS!','LOOSE CEREAL','#fbb921',blue],
    ['BLOAT','DIET SODA','#007b97','#67ffe1'],['DILLS','PICKLE CHIPS','#4c852f',lemon],
    ['CLUMP','CAT LITTER','#6b298c','#ffb8e2'],['OUCH','HOT SAUCE','#e34410',lemon],
  ];
  function brandArt([word,sub,color,accent]) {
    return makeTex(256,256,(g,w,h)=>{
      g.fillStyle=color;g.fillRect(0,0,w,h);
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8;
        poly(g,'#ffffff27',128,142,128+206*Math.sin(a),142+206*Math.cos(a),128+206*Math.sin(a+.2),142+206*Math.cos(a+.2));
      }
      g.fillStyle=blue;g.fillRect(0,0,w,13);g.fillRect(0,h-29,w,29);
      g.fillStyle=accent;g.fillRect(0,13,w,6);g.fillRect(0,h-35,w,6);
      g.save();g.translate(128,115);g.rotate(-.11);g.transform(1,0,-.12,1,0,0);
      poly(g,blue,-120,-57,114,-42,119,53,-116,46);
      label(g,word,0,-4,85,cream,214);
      g.restore();
      label(g,'BULK  •  24 PACK',128,39,20,cream,206);
      label(g,sub,128,191,28,accent===blue?blue:cream,224);
      label(g,'WHOLESALE',128,240,15,cream,204);
      g.strokeStyle='#15142130';g.lineWidth=9;g.strokeRect(1,1,w-2,h-2);
    });
  }
  function machineArt(g,w,h) {
    g.fillStyle='#007358';g.fillRect(0,0,w,h);
    for (let i=0;i<12;i++) {
      const x=(i*149)%380,y=(i*131)%666,r=7+i*3;
      g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.strokeStyle='#58d691';g.lineWidth=6;g.stroke();
    }
    g.save();g.transform(.9,-.4,.2,.95,-23,102);
    poly(g,'#a2f84e',-50,503,147,287,28,301,451,-70,260,204,377,203);
    label(g,'FIZZ',215,209,187,blue,370);
    label(g,'FIZZ',207,196,187,cream,370);
    g.restore();
    g.fillStyle=blue;g.fillRect(388,20,106,714);g.fillRect(43,592,299,115);
    g.fillStyle='#1cd6a0';g.fillRect(402,42,78,44);
    label(g,'$1.00',441,62,24,blue,66);
    for (let i=0;i<6;i++) {
      g.fillStyle=brands[i][2];g.fillRect(401,118+62*i,79,48);
      g.fillStyle=cream;g.fillRect(410,135+62*i,60,14);
    }
    g.fillStyle='#101523';g.fillRect(52,616,281,81);
    label(g,'PUSH',192,647,42,cream,233);
  }
  function floorArt(g,w,h) {
    // Large concrete panels. Shadows and tape share one map so they stay
    // stable on the travelling camera, even at very shallow angles.
    const u=w/24, v=z=>(24-z)*h/54;
    g.fillStyle='#b9c6c4';g.fillRect(0,0,w,h);
    for(let x=0;x<=w;x+=u*3) for (let z=-30;z<=24;z+=3) {
      g.strokeStyle='#6178866b';g.lineWidth=2;g.strokeRect(x,v(z),u*3,h/18);
    }
    for(const s of [-1,1]) {
      const x=w/2+s*5.02*u, end=w/2+s*8.42*u;
      g.fillStyle='#344253';g.fillRect(x-12,0,24,h);
      g.fillStyle='#f8ca32';g.fillRect(x-8,0,16,h);
      g.fillStyle='#fff9de';g.fillRect(x-3+s*26,0,6,h);
      for(let y=26;y<h;y+=73)g.fillRect(x+s*56-7,y,14,35);
      const grad=g.createLinearGradient(end,0,end-s*2.6*u,0);
      grad.addColorStop(0,'#192135aa');grad.addColorStop(1,'#1a285200');
      g.fillStyle=grad;g.fillRect(end,0,-s*2.6*u,h);
    }
    for(const z of [-1,1.4,3.8]) {
      const x=w/2,y=v(z);
      poly(g,'#fff8dc',x,y-39,x-115,y+6,x-115,y+35,x,y-9,x+115,y+35,x+115,y+6);
    }
    for (const [x,z] of [[0,7],[2.2,12.3],[-2.2,12.3],[0,17.8]]) {
      const a=w/2-u*x,b=v(z);
      g.fillStyle='#4e686d80';g.fillRect(a-89,b-44,178,88);
      g.strokeStyle='#fffbd2';g.lineWidth=6;g.strokeRect(a-86,b-41,172,82);
      g.fillStyle='#e3b843';g.fillRect(a-78,b+23,156,11);
    }
    speckle(g,w,h,45000,['#faf9e126','#0e23371c'],1,4);
  }
  function rampArt(g,w,h) {
    g.fillStyle='#879cac';g.fillRect(0,0,w,h);
    for (let j=0;j<h;j+=96) {
      g.fillStyle='#526378';g.fillRect(0,j,w,3);
      g.fillStyle='#c3d4d3';g.fillRect(0,j+3,w,2);
    }
    for (let s of [-1,1]) {
      const x=s===1?w-86:0;
      g.fillStyle=lemon;g.fillRect(x,0,86,h);
      for(let y=-87;y<h;y+=116)poly(g,blue,x,y,x+86,y+s*63,x+86,y+s*63+55,x,y+55);
      g.fillStyle=cream;g.fillRect(x+(s===1?-21:99),0,8,h);
      g.fillStyle='#33476446';g.fillRect(w/2+108*s-17,0,34,h);
    }
    for(let y=184;y<1570;y+=286) {
      for(const off of [0,66]){
        const a=y+off,x=w/2;
        poly(g,lemon,x,a-63,x-129,a+8,x-129,a+49,x,a-22,x+129,a+49,x+129,a+8);
      }
    }
    g.fillStyle=cherry;g.fillRect(0,0,w,140);
    label(g,'EXPRESS',w/2,89,86,cream,w-50);
    speckle(g,w,h,26000,['#edf9fe2e','#00061019'],1,4);
  }
  function displays() {
    const collider=(w,h,d,m,x=0,y=0)=>({
      d:()=>RAPIER.ColliderDesc.cuboid(w/2,h/2,d/2).setTranslation(x,y,0),m,friction:.52,rest:.14,
    });
    function add(i,x,y,z,name,geometry,material,parts,surface) {
      const mesh=propMesh(g=>g.add(new THREE.Mesh(geometry,material)));
      mesh.name=name;
      addProp(mesh,V3(x,y,z),0,parts,surface);
      PROPS[PROPS.length-1].barnIndex=i;
      return mesh;
    }
    const frame=[],parts=[];
    function beam(x,y,w,h,d,c,m) {
      frame.push(tint(new THREE.BoxGeometry(w,h,d).translate(x,y,0),c));
      parts.push(collider(w,h,d,m,x,y));
    }
    for (const y of [-1.28,-.14,1.0]) beam(0,y,3.16,.16,.85,orange,3);
    // Uprights stop inside the bottom board. Recess their outer faces to
    // prevent z-fighting where the boards wrap around the posts.
    for (const s of [-1,1]) {
      frame.push(tint(new THREE.BoxGeometry(.095,2.6,.76).translate(s*1.512,.06,0),navy));
      parts.push(collider(.12,2.72,.76,2.5,s*1.52));
    }
    const model=mergeGeometries(frame);
    const header=new THREE.MeshBasicMaterial({toneMapped:false,map:makeTex(512,64,g=>{
      g.fillStyle=cherry;g.fillRect(0,0,512,64);
      label(g,'★   SALE    99¢   SALE   ★',256,30,49,cream,478);
    })});
    const pack=new THREE.BoxGeometry(.91,.94,.74);
    const products=brands.map(spec=>std(0xffffff,.46,.02,{map:brandArt(spec)}));
    [[0,7],[2.2,12.3],[-2.2,12.3]].forEach(([x,z],i)=>{
      const mesh=add(i,x,1.362,z,'Shelf '+(i+1),model,paint,parts,surf.shelf);
      mesh.add(new THREE.Mesh(xf(new THREE.PlaneGeometry(3.12,.39),0,1.15,-.451,0,Math.PI),header));
      for (let j=0;j<6;j++) {
        const k=i*6+j;
        add(3+k,x+(j%3-1)*.95,.637+Math.floor(j/3)*1.14,z,'Bulk pack '+(k+1),pack,products[(i*2+Math.floor(j/3))%6],
          [collider(.91,.94,.74,1.75)],surf.box);
      }
    });
    const machine=add(21,0,1.252,17.8,'Soda machine',new THREE.BoxGeometry(1.65,2.5,1.04),std(0x0eac7e,.32,.1),[collider(1.65,2.5,1.04,27)],surf.vend);
    machine.add(new THREE.Mesh(xf(new THREE.PlaneGeometry(1.57,2.42),0,0,-.54,0,Math.PI),
      std(0xffffff,.25,.02,{map:makeTex(512,768,machineArt)})));
  }
  function launch() {
    parkSurface(-HALF,HALF,-30,LIP,2,81,(x,z)=>rampY(z),std(0xffffff,.5,.12,{map:makeTex(768,3072,rampArt)}),surf.approach,true);
    for (const s of [-1,1]) {
      const x=s*(HALF+.1);
      const side=new THREE.Shape();side.moveTo(-30,.02);
      for(let i=0;i<=81;i++) {
        const z=-30+i/3; side.lineTo(z,rampY(z)+.026);
      }
      side.lineTo(LIP,.02);side.closePath();
      piece(xf(new THREE.ExtrudeGeometry(side,{depth:.17,bevelEnabled:false}),x+.085,0,0,0,-Math.PI/2),navy);
      for (let z=-30;z<LIP;z++) {
        const a=rampY(z),b=rampY(z+1),pitch=Math.atan(a-b),len=Math.hypot(1,b-a),y=(a+b)/2;
        piece(xf(new THREE.BoxGeometry(.2,.32,len),x,y+.11,z+.5,pitch),gold);
        piece(xf(new THREE.BoxGeometry(.105,.093,len),x,y+.61,z+.5,pitch),gold);
        if(z%2===0) box(x,a+.43,z,.09,.39,.09,navy);
        staticBox(x,y+.19,z+.5,.1,.32,len/2,surf.steel,new THREE.Quaternion().setFromAxisAngle(V3(1,0,0),pitch));
      }
    }
    box(0,.56,LIP-.1,HALF*2,1.12,.2,navy);
    staticBox(0,.57,LIP-.1,HALF,.57,.1,surf.steel);
  }
  // Aisles on the flanks are one fixed collider per side. Their wire bins,
  // pallets, products, and price labels are all batched static geometry.
  function racking() {
    const cartons=brands.map(spec=>std(0xa6b1ba,.61,.01,{map:brandArt(spec)}));
    const labels=makeTex(512,96,g=>{
      g.fillStyle=cream;g.fillRect(0,0,512,96);
      g.fillStyle=lemon;g.fillRect(287,0,225,96);
      label(g,'FAMILY SIZE',146,43,49,blue,256);label(g,'$12.99',401,45,66,blue,202);
    });
    for(const s of [-1,1]) {
      const x=s*8.4;
      box(s*11.1,8,-3,1.8,16,54,0x576776);
      staticBox(s*10.2,8,-3,1.8,8,27,surf.steel);
      for(let col=0;col<9;col++) {
        const z=-27+6*col;
        for(let row=0;row<4;row++) {
          const y=.26+2.32*row;
          box(x+s*.86,y,z,1.74,.15,5.89,steel);
          box(x-s*.04,y,z,.18,.26,5.89,orange);
          for(let j=0;j<2;j++) {
            const a=z-1.41+j*2.82, b=x+s*.88;
            box(b,y+.176,a,1.57,.19,2.7,0xc09769);
            box(b,y+.255,a,1.59,.099,2.74,0xe3bc87);
            if ((col*2+row+j+(s+1))%7===0) {
              // Bulk rolls with paper tubes through the top.
              for(let k=0;k<3;k++) {
                const cz=a+.87*(k-1);
                piece(new THREE.CylinderGeometry(.421,.421,1.53,10).translate(x+s*.62,y+1.076,cz),white);
                piece(new THREE.CylinderGeometry(.425,.425,.539,10).translate(x+s*.62,y+1.119,cz),0x1885a9);
                piece(new THREE.CylinderGeometry(.116,.116,.05,10).translate(x+s*.62,y+1.854,cz),0x705234);
              }
              box(b+s*.45,y+1.04,a,.55,1.455,2.56,white);
            } else if ((col+j+row)%3===1) {
              box(b,y+1.1,a,1.46,1.58,2.65,0xc69d69);
              for (const dx of [-.88,.88]) box(b,y+1.1,a+dx,1.479,1.6,.09,0xb77935);
              box(x+s*.13,y+.94,a,.054,.32,1.22,white);
              box(x+s*.096,y+.95,a,.045,.114,1.03,navy);
            } else {
              const m=cartons[(col*3+row+j*3+s+1)%cartons.length];
              for (const dz of [-.663,.663]) {
                addStatic(new THREE.BoxGeometry(1.48,1.55,1.29).translate(b,y+1.08,a+dz),m,{cast:false});
              }
            }
            poster(x-s*.149,y,a,1.04,.19,labels,-s*Math.PI/2);
          }
        }
      }
      for(let i=0;i<=9;i++) {
        const z=-30+i*6;
        box(x-s*.12,4.52,z,.23,9.04,.215,navy);
        box(x-s*.11,.59,z,.39,1.18,.42,gold);
        box(x-s*.11,.84,z,.411,.19,.44,0x1c3347);
      }
    }
  }
  function roof() {
    box(0,16.15,-3,24,.3,54,0x7c898f);
    for(const x of [-8,-4,0,4,8]) {
      box(x,13.05,-3,.24,.42,54,0x566370);
      box(x+.325,13.04,-3,.09,.12,54,red);
    }
    for(let z=-27;z<=21;z+=6) {
      for(const y of [11.82,12.86]) box(0,y,z,21,.16,.22,steel);
      for(let i=-5;i<5;i++) {
        piece(xf(new THREE.BoxGeometry(2.27,.103,.14),i*2+1,12.34,z,0,0,(i%2?.48:-.48)),steel);
      }
      for(const x of [-6,0,6]) {
        box(x,11.62,z,4.09,.26,.84,0x465169);
        box(x,11.46,z,3.86,.1,.65,white,lamp);
      }
      for(const s of [-1,1]) {
        box(s*10.05,10.48,z,.22,2.39,5.89,0xbce7fa,lamp);
        for (const dz of [-2.91,0,2.91]) box(s*9.89,10.48,z+dz,.14,2.41,.144,steel);
      }
    }
  }
  function signage() {
    const logo=makeTex(2048,512,badge);
    panel=makeTex(512,256,()=>{});
    lastMask=-1;
    const departments=['SNACKS','SODA','FROZEN','DAIRY','PETS','BULK','DELI','SAUCES'];
    for (const s of [-1,1]) {
      const z=s*27-3;
      box(0,8,z+s*.25,24,16,.5,0xc7d6da);
      staticBox(0,8,z+s*.25,12,8,.25,surf.steel);
      box(0,1.93,z-s*.09,21,3.86,.18,navy);
      for (const y of [3.89,9.2]) box(0,y,z-s*.14,21,.28,.28,red);
      box(0,6.62,z-s*.29,18.41,4.96,.54,navy);
      poster(0,6.62,z-s*.59,18.06,4.54,logo,s===1?Math.PI:0);
      for(let i=0;i<4;i++) {
        const zs=-16+i*10.6, x=s*6.91, id=2*i+(s===1?1:2);
        const sign=aisleSign(id,departments[id-1]);
        box(x,7.14,zs,2.83,1.92,.19,navy);
        for(const dx of [-.96,.96]) box(x+dx,9.98,zs,.062,3.9,.073,steel);
        poster(x,7.14,zs-.121,2.77,1.85,sign);
        poster(x,7.14,zs+.121,2.77,1.85,sign,0);
      }
      const x=s*5.65;
      box(x,4.08,15.7,4.52,2.38,.34,navy);
      box(x,2.92,15.69,4.54,.156,.38,gold,lamp);
      for (const dx of [-1.58,1.58]) box(x+dx,8.49,15.7,.112,6.52,.124,steel);
      poster(x,4.08,15.49,4.27,2.13,panel);
      poster(x,4.08,15.91,4.27,2.13,panel,0);
    }
  }
  function warehouse() {
    addStatic(xf(new THREE.PlaneGeometry(24,54),0,0,-3,-Math.PI/2,0,Math.PI),
      std(0xffffff,.55,.06,{map:makeTex(1024,2048,floorArt)}),{cast:false});
    staticBox(0,-.25,-3,12,.25,27,surf.floor);
    racking();roof();signage();
  }
  function build() { warehouse(); launch(); displays(); }
  return {build,reset,step,groundAt,display,update:()=>display(), get mask(){return down;},get shown(){return lastMask;}};
})();
COURSES.barn={
  id:'barn', name:'Bulk Barn Superstore', start:V3(0,4.3,-20), lip:-3, lipName:'loading ramp',
  bed:'amb_barn', rideRamps:true,launchChute:true,huckBack:3.2,huckForward:.45,huckWidth:6,
  huckLift:[2.45,.7],bailLift:[1.15,.3],crowdRows:[5.5,6.55,7.45],crowdReach:16,
  previewTarget:V3(0,2,5),previewYaw:.36,previewPitch:.31,previewDist:17,
  build:Barn.build,groundAt:Barn.groundAt,step:Barn.step,enter:Barn.reset,reset:Barn.reset,update:Barn.update,
};
