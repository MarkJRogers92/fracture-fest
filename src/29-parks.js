// Orbit and Flat Pack share the same approach. The rider lands on twelve
// spring beds in one hall and a chain of free-standing cabinets in the other.
const Parks = (() => {
  const ramp={name:'Launch chute',hard:.8,jolt:5,chute:true}, net={name:'Safety padding',hard:.37};
  const wood={name:'Parquet',hard:.93}, frame={name:'Bookcase',hard:.81};
  const lounge={name:'Lounge chair',hard:.49}, textile={name:'Pillow',hard:.28};
  const paper={name:'Book set',hard:.43}, spring={name:'Spring bed',hard:.32};
  const mat={name:'Showroom mattress',hard:.36};
  const ice=0x5ef9ef,pink=0xff419f,sun=0xffda56,sky=0x4c6dfe,indigo=0x20214b;
  const rust=0xec633c, fir=0x175453,pine=0xe4ad77,cream=0xffefc7,walnut=0x733e35;
  const finish=std(0xffffff,.62,.04,{vertexColors:true});
  const light=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const pi=Math.PI, lip=-3, half=3.55;

  // Baked artwork is part of each floor and chute. No stacks of nearly
  // coincident decal meshes to shimmer at grazing angles on mobile devices.
  function tint(geo,hex) {
    const rgb=new Float32Array(3*geo.attributes.position.count), c=new THREE.Color(hex);
    for(let i=0;i<rgb.length;i+=3)c.toArray(rgb,i);
    geo.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    return geo;
  }
  function piece(geo,c,m=finish) {
    addStatic(tint(geo,c),m,{cast:false,receive:m!==light});
  }
  function box(x,y,z,w,h,d,c,m) {
    piece(new THREE.BoxGeometry(w,h,d).translate(x,y,z),c,m);
  }
  function text(g,t,x,y,size,c,w) {
    g.textAlign='center';g.textBaseline='middle';g.fillStyle=c;
    g.font=size+'px Bungee, sans-serif';g.fillText(t,x,y,w);
  }
  function polygon(g,c,...points) {
    g.beginPath();g.fillStyle=c;
    for(let i=0;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
    g.closePath();g.fill();
  }
  function face(x,y,z,w,h,m,yaw=pi) {
    addStatic(xf(new THREE.PlaneGeometry(w,h),x,y,z,0,yaw),m,{cast:false,receive:false});
  }
  function print(w,h,draw) {
    return new THREE.MeshBasicMaterial({map:makeTex(w,h,draw),toneMapped:false,...INK_DEPTH});
  }
  function altitude(z) {
    if(z<=-18)return 4.3;
    if(z>-6)return .68+.54*((z+6)/3)**2;
    const t=(z+18)/12;
    return 4.3-3.62*t*t*(3-2*t);
  }
  const groundAt=(x,z)=>z<=lip && Math.abs(x)<=half+.15 ? altitude(z):0;
  function chute(orbit) {
    const map=makeTex(512,2048,(g,w,h)=>{
      const primary=orbit?'#ff61b2':'#ffdb74', accent=orbit?'#59faf6':'#ffeed1';
      const grad=g.createLinearGradient(0,0,w,0);
      grad.addColorStop(0,orbit?'#27195a':'#183c3c');
      grad.addColorStop(.5,orbit?'#3f3e80':'#418886');
      grad.addColorStop(1,orbit?'#27195a':'#183c3c');
      g.fillStyle=grad;g.fillRect(0,0,w,h);
      for (const s of [-1,1]){
        g.fillStyle=primary;g.fillRect(246+s*222,0,20,h);
        g.fillStyle=accent;g.fillRect(253+s*196,0,6,h);
        for(let y=0;y<h;y+=86)g.fillRect(248+s*140,y,16,36);
      }
      for(let y=310;y<1570;y+=255){
        for(const offset of [0,52]){
          const v=y+offset;
          polygon(g,offset?primary:accent,256,v-54,158,v,158,v+32,256,v-22,354,v+32,354,v);
        }
      }
      g.fillStyle=primary;g.fillRect(0,0,w,126);
      text(g,orbit?'LIFT OFF':'DELIVERY',256,70,82,'#181530',438);
      speckle(g,w,h,9250,['#effff32a','#0b10332a'],1,4);
    });
    parkSurface(-half,half,-30,lip,2,81,(_,z)=>altitude(z),std(0xffffff,.63,.08,{map}),ramp,true);
    for(const s of [-1,1]) {
      const x=(half+.1)*s;
      const panel=new THREE.Shape();panel.moveTo(-30,0);
      for(let j=0;j<=81;j++){const z=-30+j/3;panel.lineTo(z,altitude(z)+.025);}
      panel.lineTo(lip,0);panel.closePath();
      piece(xf(new THREE.ExtrudeGeometry(panel,{depth:.16,bevelEnabled:false}),x+.08,0,0,0,-pi/2),orbit?indigo:walnut);
      for(let z=-30;z<lip;z++){
        const a=altitude(z),b=altitude(z+1),pitch=Math.atan(a-b),d=Math.hypot(1,a-b),y=(a+b)/2;
        piece(xf(new THREE.BoxGeometry(.21,.43,d),x,y+.08,z+.5,pitch),orbit?sky:fir);
        piece(xf(new THREE.BoxGeometry(.17,.06,d),x,y+.33,z+.5,pitch),orbit?(s<0?pink:ice):sun,light);
        staticBox(x,y+.16,z+.5,.105,.21,d/2,net,new THREE.Quaternion().setFromAxisAngle(V3(1,0,0),pitch));
      }
    }
    box(0,.56,lip-.1,2*half,1.12,.2,orbit?indigo:fir);
    staticBox(0,.56,lip-.1,half,.56,.1,net);
  }

  function billboard(orbit) {
    return print(1536,384,(g,w,h)=>{
      g.fillStyle=orbit?'#1d1848':'#0c4444';g.fillRect(0,0,w,h);
      if(orbit) {
        for(let i=0;i<124;i++){
          g.fillStyle=i%2?'#8ca6ed':'#fafcff';
          g.fillRect((i*307)%w,(i*279)%h,i%5+2,i%5+2);
        }
        for(const s of [-1,1]) {
          g.save();g.translate(w/2+s*578,h/2);g.rotate(-.35);
          const color=g.createLinearGradient(0,-110,0,110);
          color.addColorStop(0,'#ffdd71');color.addColorStop(.6,'#f73d95');color.addColorStop(1,'#7258cb');
          g.beginPath();g.arc(0,0,105,0,pi*2);g.fillStyle=color;g.fill();
          g.beginPath();g.ellipse(0,0,165,36,0,-.52,pi+.51);g.lineWidth=13;g.strokeStyle='#6afff9';g.stroke();
          g.restore();
        }
        g.save();g.transform(1,0,-.13,1,14,0);
        text(g,'ORBIT',764,163,259,'#d541ab',810);
        text(g,'ORBIT',770,147,259,'#f2ffff',810);
        g.restore();
        text(g,'TRAMPOLINE PARK',768,318,73,'#53f7eb',934);
      } else {
        for(const s of [-1,1]){
          const x=768+s*612;
          polygon(g,'#ffeab7',x-118,140,x,54,x+118,140,x+118,290,x-118,290);
          g.fillStyle='#df522e';g.fillRect(x-81,175,162,70);g.fillRect(x-55,144,110,59);
          g.fillStyle='#123e3c';g.fillRect(x-63,245,16,14);g.fillRect(x+47,245,16,14);
        }
        text(g,'FLAT PACK',768,145,215,'#fff4d5',938);
        g.fillStyle='#ffc956';g.fillRect(364,267,808,82);
        text(g,'FURNITURE WAREHOUSE',768,305,54,'#113d40',744);
      }
    });
  }
  function hall(orbit,art) {
    const wall=orbit?0x333065:0xf1ddbd,beam=orbit?indigo:fir,trim=orbit?ice:rust;
    const m=std(0xffffff,.67,.02,{map:makeTex(1024,2048,art)});
    addStatic(xf(new THREE.PlaneGeometry(24,54),0,0,-3,-pi/2,0,pi),m,{cast:false});
    staticBox(0,-.25,-3,12,.25,27,orbit?spring:wood);
    const brand=billboard(orbit);
    box(0,17.17,-3,24,.34,54,orbit?0x191838:0x99a49d);
    staticBox(0,17.18,-3,12,.18,27,net);
    for(const s of [-1,1]){
      const z=-3+s*27;
      box(0,8.5,z+s*.2,24,17,.4,wall);
      staticBox(0,8.5,z+s*.2,12,8.5,.2,net);
      box(0,7.4,z-s*.105,21,5.58,.21,beam);
      face(0,7.4,z-s*.24,20.74,5.185,brand,s>0?pi:0);
      for(const y of [4.42,10.38]) box(0,y,z-s*.12,23,.15,.24,trim,light);
      for(let i=-7;i<=7;i++)
        box(i*1.5,2.1,z-s*.175,1.47,4.2,.35,orbit?(i%2?sky:indigo):(i%2?pine:0xdd9c65));
      box(s*11.85,8.5,-3,.3,17,54,wall);
      staticBox(s*11.83,8.5,-3,.18,8.5,27,net);
      for(let i=0;i<9;i++){
        const at=6*i-27;
        box(11.53*s,7.5,at-2.9,.29,15,.2,beam);
        box(11.49*s,11.9,at,.34,2.33,5.55,orbit?(i%2?pink:sky):0xe4fbff,light);
        for(const dz of [-1.1,1.1])box(11.25*s,11.9,at+dz,.15,2.4,.12,beam);
      }
      for(const y of [10.6,13.24])box(11.33*s,y,-3,.32,.22,54,beam);
    }
    for(let z=-27;z<=21;z+=6){
      box(0,14.3,z,23.4,.47,.39,beam);
      for(const x of [-7,0,7]){
        box(x,13.95,z,4.7,.27,.91,beam);
        box(x,13.76,z,4.51,.12,.76,orbit?(x===0?ice:pink):0xfff6ce,light);
      }
    }
    chute(orbit);
  }
  // The floor picture and the contact lookup share a 3 x 4 array of beds.
  const beds=Array.from({length:12},(_,i)=>({x:(i%3-1)*4.6,z:1+Math.floor(i/3)*6,row:Math.floor(i/3)}));
  function court(g,w,h) {
    g.fillStyle='#191638';g.fillRect(0,0,w,h);
    for (const {x,z,row} of beds) {
      g.save();g.translate(w*(.5-x/24),h*(24-z)/54);g.scale(w/24,h/54);
      const color=x>0?'#50f4f4':x<0?'#ff51ab':'#ffdf49';
      const glow=g.createRadialGradient(0,0,0,0,0,3.1);
      glow.addColorStop(0,'#474c85');glow.addColorStop(.85,'#25234b');glow.addColorStop(1,'#13102a');
      g.fillStyle=glow;g.fillRect(-2.29,-2.98,4.58,5.96);
      g.strokeStyle=color;g.lineWidth=.205;g.strokeRect(-2.1,-2.79,4.2,5.58);
      g.lineWidth=.025;g.strokeStyle='#cfe5ff';g.strokeRect(-1.88,-2.57,3.76,5.14);
      g.lineWidth=.087;g.strokeStyle=color;g.beginPath();g.arc(0,0,1.29,0,pi*2);g.stroke();
      g.save();
      if(x)g.rotate(x>0?pi/2:-pi/2);else if(row===3)g.rotate(pi);
      for(const t of [0,.68])polygon(g,color,-.88,t-.24,0,t-.74,.88,t-.24,.88,t+.11,0,t-.38,-.88,t+.11);
      g.restore();g.restore();
    }
    speckle(g,w,h,20000,['#18103148','#d7f7ff1c'],1,3);
  }
  function orbitPark() {
    hall(true,court);
    const strip=print(1024,256,(g,w,h)=>{
      g.fillStyle='#141334';g.fillRect(0,0,w,h);
      text(g,'SIDE BEDS',512,67,114,'#66f2ef',860);
      text(g,'BANK TO CENTER',512,187,98,'#ff79b6',912);
    });
    for(const s of [-1,1]) {
      // Stepped spectator risers, outside the active trampoline area.
      for(let i=0;i<3;i++){
        const x=s*(7.83+i*1.41),y=.55+i*.57;
        box(x,y/2,-3,1.39,y,53.94,i%2?0x5163b0:0x42348d);
        box(x-s*.703,y-.09,-3,.052,.08,53.91,s===1?ice:pink,light);
        staticBox(x,y/2,-3,.7,y/2,27,net);
      }
      for(let i=0;i<4;i++){
        const z=i*12-20;
        face(11.25*s,5.25,z,9,2.25,strip,-s*pi/2);
        const x=9.2*s,y=i%2?8.95:9.55, r=i%2?1.28:1.58;
        piece(new THREE.SphereGeometry(r,20,12).translate(x,y,z),i%2?pink:sky);
        piece(xf(new THREE.TorusGeometry(r*1.51,.08,6,40),x,y,z,1.24,.23,s*.3),i%2?ice:sun,light);
        box(x,(14+y+r)/2,z,.04,14-y-r,.04,indigo);
      }
    }
  }

  function parquet(g,w,h) {
    // Staggered maple strips. Each carpet and its woven border share the
    // floor's UVs, including soft shadows down the edges of the showroom.
    g.fillStyle='#995736';g.fillRect(0,0,w,h);
    const stain=['#deab6d','#e6b778','#edc481','#dba974','#d1955f'];
    for(let j=0;j<64;j++){
      for(let i=-1;i<10;i++){
        const x=i*128+j%3*43,y=j*32;
        g.fillStyle=stain[(i+2+j*3)%stain.length];g.fillRect(x,y,127,31);
        g.fillStyle='#fff7cf63';g.fillRect(x+1,y+2,122,1);
        g.fillStyle='#90401f28';g.fillRect(x+6,y+9,86,1);g.fillRect(x+42,y+19,66,2);
      }
    }
    for(const s of [-1,1]){
      const shade=g.createLinearGradient(512+s*332,0,512+s*500,0);
      shade.addColorStop(0,'#3a282000');shade.addColorStop(1,'#51312dd0');
      g.fillStyle=shade;g.fillRect(512+s*332,0,s*181,h);
    }
    for(const [x,z,b,d,c] of [[0,11,4.12,11,'#205351'],[0,18.45,9.95,3.5,'#874540'],[-3.8,7,3.14,5.1,'#b1462d'],[3.8,7,3.14,5.1,'#b1462d']]) {
      g.save();g.translate(w*(.5-x/24),h*(24-z)/54);g.scale(w/24,h/54);
      g.fillStyle='#2014206b';g.fillRect(-b/2-.02,-d/2,b+.06,d+.08);
      g.fillStyle=c;g.fillRect(-b/2,-d/2,b,d);
      g.strokeStyle='#ffdd9d';g.lineWidth=.051;
      for(const r of [.1,.26])g.strokeRect(-b/2+r,-d/2+r,b-2*r,d-2*r);
      for(let y=-d/2+.81;y<d/2-.7;y+=.8){
        for(let q=0;q<=2;q++){
          const dx=(q-1)*.72;
          polygon(g,'#ffe7bd89',dx,y-.34,dx+.32,y,dx,y+.34,dx-.32,y);
        }
      }
      g.restore();
    }
    for(let i=0;i<3;i++) {
      const y=898-55*i;
      polygon(g,'#fff1c8',492,y,512,y-24,532,y,532,y+15,512,y-9,492,y+15);
    }
    speckle(g,w,h,34000,['#ffecbc30','#6a382f22'],1,4);
  }
  // Dynamic pieces use one coloured mesh each. Keep their mass-bearing
  // boxes convex, flat-bottomed, clear of the floor and clear of each other.
  function part(g,x,y,z,c) {
    const t=tint(g.index?g.toNonIndexed():g,c);
    return t.translate(x,y,z);
  }
  function block(x,y,z,w,h,d,c) { return part(Look.box(w,h,d),x,y,z,c); }
  function body(w,h,d,m,y=0,z=0,friction=.59) {
    return {d:()=>RAPIER.ColliderDesc.cuboid(w/2,h/2,d/2).setTranslation(0,y,z),m,friction,rest:.12};
  }
  function prop(kind,index,x,y,z,model,shape,surf,yaw=0) {
    const mesh=propMesh(root=>root.add(new THREE.Mesh(model,finish)));
    mesh.name=kind+' '+(index+1);
    addProp(mesh,V3(x,y,z),yaw,shape,surf);
    const pr=PROPS[PROPS.length-1];
    pr.fitting=kind;
    return pr;
  }
  function chairModel(color) {
    const pieces=[
      block(0,-.18,0,1.54,.36,1.3,color),
      block(0,-.105,-.16,1.18,.4,1.04,color),
      block(0,.24,.48,1.5,.97,.38,color),
      block(0,.35,.245,1.15,.73,.21,color),
    ];
    for(const s of [-1,1]) {
      pieces.push(block(.679*s,.076,-.155,.249,.47,1.02,color));
      for(const z of [-.44,.44])pieces.push(block(.59*s,-.47,z,.115,.24,.115,walnut));
    }
    return mergeGeometries(pieces);
  }
  function products() {
    const palette=[0x62aaa5,sun,rust,cream,0x4570af,0x5f3450];
    // Four upright cabinets. Each is taller than the gap to the next.
    // A book set balanced on top falls separately and is scored separately.
    const volumes=[];
    const pieces=[block(0,0,.203,2.62,2.6,.065,0xad6a3e)];
    for(const s of [-1,1])pieces.push(block(s*1.35,0,0,.1,2.64,.51,pine));
    for(let row=0;row<=4;row++){
      const y=-1.27+row*.635;
      pieces.push(block(0,y,-.04,2.604,.098,.48,cream));
      if(row===4)break;
      for(let j=0;j<8;j++){
        const x=(j-3.5)*.316, height=.37+.055*((row+j)%3);
        (row===2?volumes:pieces).push(block(x,y+.05+height/2,-.028,.293,height,.388,palette[(j+row*2)%6]));
        (row===2?volumes:pieces).push(block(x,y+.151,-.232,.261,.044,.03,0xffefd3));
      }
    }
    const cabinet=mergeGeometries(pieces),shelf=mergeGeometries(volumes);
    const books=mergeGeometries([0,1,2].map(i=>block(0,(i-1)*.134,0,.79,.131,.391,palette[2*i])));
    for(let i=0;i<4;i++){
      const z=6.95+2.21*i;
      const cabinetProp=prop('Bookcase',i,0,1.322,z,cabinet,[body(2.8,2.64,.51,13,0,0,.87)],frame);
      const mesh=new THREE.Mesh(shelf,finish);
      mesh.name='books-cover';
      cabinetProp.mesh.add(mesh);
      cabinetProp.spill={kind:'books',mesh,threshold:16,w:2.6,h:.48,d:.39,color:cream,palette};
      prop('Book set',i,i%2?-.72:.72,2.849,z,books,[body(.79,.4,.391,1.8)],paper);
    }
    const pillow=mergeGeometries([
      block(0,0,0,.8,.34,.59,sun),block(0,0,0,.83,.061,.615,cream)
    ]);
    for(let i=0;i<4;i++){
      const s=i%2?1:-1, z=i<2?6.4:10.5, x=(i<2?3.7:3.11)*s;
      const yaw=.29*s;
      prop('Chair',i,x,.592,z,chairModel(i<2?fir:rust),
        [body(1.54,.68,1.3,6.4,-.25),body(1.48,.63,.49,2.8,.405,.39)],lounge,yaw);
      prop('Pillow',i,x-Math.sin(yaw)*.24,.861,z-Math.cos(yaw)*.24,pillow,[body(.82,.345,.61,1.1)],textile,yaw);
    }
    const plinth=mergeGeometries([
      block(0,.395,0,3.17,.39,2.2,0xf7f0d9),
      block(0,.44,0,3.2,.045,2.234,0x157370),
      block(0,.1,0,3.13,.2,2.18,walnut)
    ]);
    for(const x of [-3.29,0,3.29]){
      addStatic(plinth.clone().translate(x,0,18.4),finish,{cast:false});
      staticBox(x,.295,18.4,1.585,.295,1.105,mat);
    }
  }
  function showroom() {
    hall(false,parquet);
    const signs=['LOUNGE','READ','SLEEP'].map((t,i)=>print(512,256,(g,w,h)=>{
      g.fillStyle='#123f3f';g.fillRect(0,0,w,h);
      g.fillStyle='#ffeac6';g.fillRect(8,8,w-16,h-16);
      g.fillStyle='#d34723';g.fillRect(8,8,w-16,98);
      text(g,'0'+(i+1)+'   '+t,256,55,67,'#fff8e8',430);
      text(g,['$79.99','$49.99','$129.99'][i],256,170,112,'#173735',445);
    }));
    for(const s of [-1,1]) {
      const x=s*9.75;
      // Styled alcoves behind a clear gallery for spectators.
      for(let i=0;i<6;i++){
        const z=-24+i*8.65,tone=[0x008f86,0xe9893e,0xc34728][i%3];
        box(x+s*1.28,3.92,z,.24,7.81,8.51,tone);
        box(x,3.57,z-4.13,3.31,7.13,.23,0xffd89a);
        box(x,.155,z,3.32,.3,8.46,pine);
        box(x,7.22,z,3.36,.25,8.43,cream);
        for(const dz of [-2.5,2.5]){
          box(x,6.92,z+dz,1.15,.22,1.03,0xfff4c7,light);
          box(x,6.35,z+dz,.054,1,.054,walnut);
          piece(new THREE.CylinderGeometry(.34,.66,.64,12).translate(x,5.82,z+dz),sun);
          piece(new THREE.SphereGeometry(.21,10,6).translate(x,5.49,z+dz),0xfff5c6,light);
        }
        // Sun prints, fluted wall panels and upholstered sectionals.
        box(x+s*1.08,3.79,z,.21,3.32,5.71,fir);
        box(x+s*.92,3.79,z,.18,3.07,5.49,cream);
        piece(xf(new THREE.CylinderGeometry(1.12,1.12,.075,28),x+s*.78,3.79,z,0,0,pi/2),tone);
        for(let k=-2;k<=2;k++){
          box(x+s*.69,3.46+k*.2,z,.062,.076,3.82,fir);
          box(x+s*.47,1.34,z+k*1.47,.88,1.8,1.435,0x133f41);
          box(x-s*.44,.879,z+k*1.47,1.46,.55,1.431,[0xffce50,0xe56c49,0x5ee3c7][i%3]);
          box(x-s*.56,.519,z+k*1.47,1.44,.166,1.39,walnut);
        }
        face(x-1.76*s,5.96,z,4.7,2.35,signs[i%3],-s*pi/2);
      }
      staticBox(x,3.65,-3,1.73,3.65,27,frame);
      for(let i=0;i<3;i++){
        const z=4.1+6*i;
        box(5.77*s,4.5,z,2.94,1.53,.18,fir);
        for(const off of [-.95,.95])box(s*5.77+off,9.3,z,.075,8.16,.081,walnut);
        face(s*5.77,4.5,z-.115,2.86,1.43,signs[i]);
        face(s*5.77,4.5,z+.115,2.86,1.43,signs[i],0);
      }
    }
    products();
  }

  const items=[];
  let lastSpring=-10;
  function reset() {
    lastSpring=-10;
    items.length=0;
    for(const {b,pr} of propBodies)if(pr.fitting){
      b.sleep();
      items.push({b,pr,paid:false});
    }
    if(RUN)Object.assign(RUN,{parkBonus:0,bedMask:0,bedCount:0,boosts:0,banks:0,stacks:0,chairs:0,loose:0,nap:0});
  }
  function pay(n) {
    RUN.score+=n;
    RUN.parkBonus+=n;
  }
  function furnitureStep() {
    if(!RUN || Replay.active || !['ragdoll','rolling','settle'].includes(G.state))return;
    for(const it of items){
      if(it.paid || it.b.isSleeping())continue;
      const {b,pr}=it;
      const shelf=pr.fitting==='Bookcase', chair=pr.fitting==='Chair';
      if(shelf||chair){
        const q=b.rotation();
        if(q.x*q.x+q.z*q.z<.117)continue; // tipped past 40 degrees
        const points=shelf?1000*(++RUN.stacks):800;
        if(chair)RUN.chairs++;
        pay(points);
        const p=b.translation();
        const call=shelf?(RUN.stacks===4?'FLAT PACKED!':'STACK ×'+RUN.stacks):'RECLINED!';
        spawnText(V3(p.x,p.y+1.5,p.z),call,'+'+fmt(points),'#ffe368',true);
        SFX.play(shelf?'bench':'hit_chair',{gain:.59,rate:shelf?.75+RUN.stacks*.09:.99,cool:.12});
        Crowd.hype(.07);
      }else{
        const p=b.translation(),a=pr.pos;
        if((p.x-a.x)**2+(p.y-a.y)**2+(p.z-a.z)**2<1)continue;
        pay(175);
        RUN.loose++;
        SFX.play(pr.fitting==='Pillow'?'foam':'crack1',{rate:1.18,gain:.24,cool:.1});
      }
      it.paid=true;
    }
  }

  // Use the raw contact speed once per arrival, and only on rider contacts.
  // An unattended cart passing over a bed can never launch a distant rider.
  function jump(surf,dv,point) {
    if(G.state!=='ragdoll'||Replay.active||G.simT-lastSpring<.47||dv<2.65)return;
    const sleep=surf===mat;
    if(sleep ? RUN.nap>=1 || point.y<.32 : surf!==spring || RUN.boosts>=5)return;
    const i=sleep?-1:beds.findIndex(b=>Math.abs(point.x-b.x)<=2.2&&Math.abs(point.z-b.z)<=2.92);
    if(!sleep && i<0)return;
    lastSpring=G.simT;
    const bed=beds[i], bank=!sleep && !!bed.x;
    let lift,pts,call,accent;
    if(sleep){
      RUN.nap++;
      lift=6.65;pts=1800;call='POWER NAP';accent='#fff1ac';
    }else{
      RUN.boosts++;
      const fresh=!(RUN.bedMask & (1<<i));
      if(fresh)RUN.bedCount++;
      RUN.bedMask|=1<<i;
      if(bank)RUN.banks++;
      lift=(bank?7.3:8.6)*Math.max(.55,1-(RUN.boosts-1)*.105);
      pts=fresh?450*RUN.bedCount:200;
      call=bank?'BANK SHOT':'ORBIT ×'+RUN.boosts;
      accent=bank?(bed.x>0?'#6dffef':'#ff80c5'):'#ffdf52';
    }
    const slow=Mutators.gravity()>-7;
    if(slow)lift*=.77;
    const center=RB.chest.linvel();
    const nx=bank?-Math.sign(bed.x)*3.5:clamp(center.x*.79,-3,3);
    // Redirect off the last row. Earlier beds carry the rider one row
    // forward. Retain some angular momentum so poses can link across beds.
    const nz=sleep ? -2.9 : (bed.row===3?-1:1)*(slow?2.9:4.45);
    for(const k of ORDER) {
      const body=RB[k],v=body.linvel();
      body.setLinvel({x:nx+clamp(v.x-center.x,-4,4)*.35,y:lift+clamp(v.y-center.y,-4,4)*.28,z:nz+clamp(v.z-center.z,-4,4)*.38},true);
    }
    Aerial.refill(.86);
    pay(pts);
    spawnText(point.clone().add(V3(0,1.35,0)),call,'+'+fmt(pts),accent,true);
    SFX.play('foam',{rate:sleep?.86:1.12,gain:.39,cool:.22});
    if(AU.ctx)AU.tone('sine',125,440+RUN.boosts*90,.155,.22);
    Crowd.hype(.065);
    if(!sleep&&RUN.boosts===1)HUD.pop('AIR CONTROL REFILLED','Steer to a fresh bed for more points');
  }
  function report(){
    if(!RUN?.parkBonus)return '';
    const line=activeCourse.id==='trampoline'?
      RUN.boosts+' jumps · '+RUN.bedCount+' beds · '+RUN.banks+' banks':
      RUN.stacks+'/4 bookcases · '+RUN.chairs+' chairs'+(RUN.nap?' · Power nap':'');
    return '<p class="lane-score"><b>'+line+'</b> · +'+fmt(RUN.parkBonus)+' pts</p>';
  }

  function course(orbit) {
    return {
      id:orbit?'trampoline':'furniture',name:orbit?'Orbit Trampoline Park':'Flat Pack Furniture',
      start:V3(0,4.3,-20),lip,lipName:orbit?'jump ramp':'delivery chute',
      bed:orbit?'amb_skate':'mall_amb',rideRamps:true,launchChute:true,huckBack:3.2,huckForward:.45,huckWidth:6,
      huckLift:[2.45,.7],bailLift:[1.15,.3],crowdRows:orbit?[7.82,9.23,10.64]:[6.46,7.47],crowdReach:23,
      previewTarget:V3(0,1,8),previewYaw:.25,previewPitch:orbit?.5:.32,previewDist:17,
      build:orbit?orbitPark:showroom,groundAt,reset,riderHit:jump,step:orbit?undefined:furnitureStep,
      aimTip:orbit?'Bail on orange · Gold lifts you · Side beds bank inward':'Try 75% · Bail on orange · Tip the bookcases',
    };
  }
  COURSES.trampoline=course(true);
  COURSES.furniture=course(false);
  return {report};
})();
