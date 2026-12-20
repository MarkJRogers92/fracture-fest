// After Hours is a detachable visual set. No colliders, score hooks or random draws
// from the game. A single venue owns the extra GPU resources, even after a long tour.
const Themes = (() => {
  const key = 'ff-after-hours-v1';
  let on = false, set = null, signature = '', clock = 0, pulse = 0;
  try { on = localStorage.getItem(key) === '1'; } catch {}
  // Name, electric accents, secondary accents, key, skylight, haze, printed sign and subline.
  const designs = {
    plaza: ['City rain',0x44edfc,0xf74892,0xa2c7ff,0x96c7ff,0x3a5f85,'NIGHT MARKET','RAIN OR SHINE'],
    'loading-dock': ['Night shift',0xffbb45,0x71f8fd,0xffca76,0x7999ce,0x24334d,'NIGHT SHIFT','BAY 03   /   RECEIVING'],
    skatepark: ['Block party',0xc5ff3d,0xff673e,0xffb381,0xbab7ff,0x87547b,'DROP IN','DRAINPIPE   /   OPEN JAM'],
    garage: ['Skyline sunset',0xff7658,0x64e2ff,0xff9556,0xddbcf4,0xb97775,'SKYLINE','P5   /   ROOFTOP'],
    carwash: ['Foam overload',0xff64dc,0x45faff,0xfdb1f0,0x9dc7ff,0x704e91,'FOAM PARTY','SUDS CITY   /   ALL NIGHT'],
    ramp: ['Night rounds',0x51f5ff,0xff566d,0xc0d1ff,0xa9cdff,0x304677,'MERCY','EMERGENCY   /   24 HRS'],
    mall: ['Holiday rush',0xffda81,0xf6454d,0xffda9a,0xd5ddff,0x453451,'HOLIDAY SALE','THE FINAL COUNTDOWN'],
    airport: ['Storm delay',0xffbd29,0x60eaff,0x99c5ff,0xabcafc,0x485b81,'DELAYED','ALL FLIGHTS   /   STORM'],
    bowling: ['Cosmic bowling',0xff38c7,0x42faff,0xcd94ff,0xb099ff,0x502883,'COSMIC','GUTTERBALL   /   AFTER DARK'],
    barn: ['Black Friday',0xff342f,0xffdd40,0xff9874,0xffdebd,0x50233c,'BLACK FRIDAY','BULK BARN   /   DOORBUSTERS'],
  };
  function mood(id) {
    const [,a,,sun,hemiSky,fog] = designs[id];
    const west = id==='garage' || id==='skatepark', storm = id==='plaza' || id==='airport';
    const base = Lighting.PRESETS[west?'sunset':'dusk'];
    return {...base, id, sun, hemiSky, fog, sunI: west?2.8:1.78, hemiI: west?1.2:1.4,
      dir:west?[-.65,.22,.74]:[-.42,.55,.74], hemiGround:id==='mall'?0x963b30:0x593e69,
      top:west?0x29175e:0x040c28, mid:west?0xda576f:id==='airport'?0x41516e:0x202052,
      fogSun:west?0xffae62:storm?0x6584a9:fog, fogD:storm?.011:.006, env:west?.49:.44,
      sunColor:west?[1,.5,.16]:[.37,.54,.84], cloudLit:west?[1,.59,.38]:[.17,.22,.36],
      cloudDark:west?[.25,.12,.29]:[.04,.05,.14], glow:.84, lit:.87, flare:west?.59:0,
      shade:0, exposure:id==='bowling'?1.06:1.14};
  }
  const button = document.createElement('button');
  button.type = 'button'; button.id = 'after-hours'; button.onclick = () => toggle();
  button.setAttribute('aria-label','After Hours scenery for Crash Arcade');
  const note = document.createElement('span'); note.id='night-scene';
  $('venue-change').append(note);
  $('course-tools').append(button);
  const sheet = document.createElement('style');
  sheet.textContent = `
    #title #after-hours{display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;
      margin:4px 0 10px;width:100%;padding:9px 12px;min-height:46px;border-radius:8px;border:1px solid #657c9c;
      color:#f6f7ff;background:linear-gradient(104deg,#122341,#261840);font:750 14px/1.2 Inter,sans-serif}
    @media(min-width:761px){
      #title #course-tools #after-hours{width:auto;flex:1;min-width:0;min-height:42px;padding:5px 9px}
    }
    #after-hours .night-art{flex:0 0 28px;width:28px;height:28px;color:#efdcff}
    #after-hours span{flex:auto;min-width:0}
    #after-hours small{display:block;font:550 12px/1.35 Inter,sans-serif;color:#c8d6e9;margin-top:3px}
    #after-hours strong{border-radius:20px;padding:6px 11px;color:white;background:#384763}
    #title #after-hours[aria-pressed=true]{border-color:#ccabff;background:linear-gradient(100deg,#172949,#4a2567)}
    #after-hours[aria-pressed=true] strong{background:#cdb3fd;color:#120c2f}
    #title #night-scene{position:absolute;left:9px;bottom:7px;max-width:36%;border-radius:4px;
      padding:4px 6px;background:#100d28ec;color:#f2e3ff;font:800 11px/1.18 Inter,sans-serif;pointer-events:none}
    #title #venue-change:has(#night-scene:not([hidden])) svg.venue{filter:hue-rotate(34deg) brightness(.76) saturate(1.4)}
    @media(max-width:480px){#title #night-scene{font-size:10px;left:5px;bottom:4px;padding:3px}}
  `;
  document.head.append(sheet);
  function sync() {
    const id = activeCourse.id, spec = designs[id];
    const allowed = !!spec && !isSafety() && !Career.viewing && !Career.active;
    const show = allowed && on;
    button.hidden = !allowed; note.hidden = !show;
    if (allowed) {
      button.setAttribute('aria-pressed',String(on));
      button.innerHTML = `<svg class="night-art" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><path d="M15 2a14 14 0 1 0 15 18A12 12 0 0 1 15 2M23 2l1.4 5L29 9l-4.6 1.4L23 15l-1.5-4.6L17 9l4.5-2z"/></svg><span>After Hours<small>${spec[0]} · Scenery only</small></span><strong>${on?'On':'Off'}</strong>`;
      note.textContent = spec[0];
    }
    const next = show ? [id, settings.quality, settings.motion].join('/') : '';
    if (signature === next) return;
    signature = next;
    if (set) {
      scene.remove(set.root);
      set.root.traverse(o => {
        o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose();
        if (o.isInstancedMesh) o.dispose();
      });
      set.restore?.();
      set = null;
    }
    Lighting.venueStyle(show ? mood(id) : null);
    clock = pulse = 0;
    if (show) {
      set = create(id, spec);
      scene.add(set.root);
      update(0);
    }
  }
  function apply(value, persist=true) {
    on = !!value;
    if (persist) try { localStorage.setItem(key,on?'1':'0'); } catch {}
    sync(); return on;
  }
  function toggle() { return apply(!on); }
  function create(id, [,a,b,,,,heading,sub]) {
    const root = new THREE.Group(); root.name = 'after-hours-'+id;
    const low = settings.quality==='performance' || settings.quality==='stable';
    const moving = !settings.motion && settings.quality!=='stable';
    const rng = seededRandom('night-'+id);
    const sign=[], lamps=[], built=[], pools=[];
    const ink=0x12162c, steel=0x374463, white=0xfff5dc, pi=Math.PI;
    const color = new THREE.Color();
    function part(bucket,geo,hex,intensity=1) {
      const g = geo.index?geo.toNonIndexed():geo;
      if (bucket !== sign) {
        color.setHex(hex).multiplyScalar(intensity);
        const rgb = new Float32Array(g.attributes.position.count*3);
        for (let i=0;i<rgb.length;i+=3) color.toArray(rgb,i);
        g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
        if (bucket===built) Look.bake(g);
      }
      bucket.push(g);
    }
    function box(x,y,z,w,h,d,c,lit=false,ry=0,rz=0) {
      part(lit?lamps:built,new THREE.BoxGeometry(w,h,d).rotateZ(rz).rotateY(ry).translate(x,y,z),c,lit?1.9:1);
    }
    function line(x,y,z,u,v,w,r,c,lit=false) {
      const end=V3(u-x,v-y,w-z),len=end.length();
      const q=new THREE.Quaternion().setFromUnitVectors(V3(0,1,0),end.normalize());
      part(lit?lamps:built,new THREE.CylinderGeometry(r,r,len,6).applyQuaternion(q).translate((u+x)/2,(v+y)/2,(w+z)/2),c,lit?2:1);
    }
    function bulb(x,y,z,r,c) {
      part(lamps,new THREE.OctahedronGeometry(r).translate(x,y,z),c,2.45);
    }
    function halo(x,y,z,w,h,c,k=.5,flat=true) {
      part(pools,new THREE.PlaneGeometry(w,h).rotateX(flat?-pi/2:0).translate(x,y,z),c,k);
    }
    function marquee(x,y,z,w,ry=pi,h=w*.31) {
      box(x,y,z,w+.16,h+.16,.14,ink,false,ry);
      const dx=Math.sin(ry),dz=Math.cos(ry);
      part(sign,new THREE.PlaneGeometry(w,h).rotateY(ry).translate(x+dx*.11,y,z+dz*.11));
      part(sign,new THREE.PlaneGeometry(w,h).rotateY(ry+pi).translate(x-dx*.11,y,z-dz*.11));
    }
    function string(x,y,z,u,w,n,dip,colors=[a,b,white]) {
      let prev = null;
      for(let i=0;i<=n;i++) {
        const p=i/n,q=[x+(u-x)*p,y-4*p*(1-p)*dip,z+(w-z)*p];
        if(prev) line(...prev,...q,.017,ink);
        bulb(q[0],q[1]-.057,q[2],.094,colors[i%colors.length]);
        prev=q;
      }
    }
    function flood(x,z,h,c,base=0) {
      box(x,base+h/2,z,.15,h,.15,steel);
      box(x,base+h,z,1.96,.92,.26,ink);
      for(const sx of [-.68,0,.68]) for(const dy of [-.2,.2])
        box(x+sx,base+h+dy,z,.56,.32,.31,c,true);
      halo(x,base+h,z-.2,5,4,c,.48,false);
      halo(x*.85,base+.03,z-1,10,8,c,.35);
    }
    let restore;
    for (const s of [-1,1]) {
      const c=s<0?a:b;
      if(id==='plaza') {
        flood(s*6.5,-7.5,4.1,c,4.8);
        flood(s*7.2,19,6,c);
        box(s*6.5,7.19,-7.5,.14,2.3,.14,steel);
        marquee(s*6.5,7.36,-7.62,3.8,pi+s*.28);
        for(const z of [-19,-13,-8,10,16,21]) {
          const y=(z<0?4.8:0)+.027;
          halo(s*4.6,y,z,3,9,c,.45);
          for(let j=0;j<11;j++) halo(s*(3.4+rng()*2),y,z-3+rng()*5,.15+rng()*.31,.33+rng()*.42,c,.56);
        }
      } else if(id==='loading-dock') {
        for(const z of [1,15,28]) flood(s*9.6,z,10,s===1?a:white);
        const x=s*7.9;
        for(let z=-19;z< -6;z+=1.12) box(x,4.844,z,.16,.05,.59,c,true);
        for(const z of [-7.4,24]) {
          const y=z<0?4.8:0;
          for(const d of [-1.64,1.64])box(s*6+d,y+2.2,z,.09,4.4,.09,steel);
          marquee(s*6,y+3.54,z,4.39);
        }
      } else if(id==='mall') {
        // Two three-tier evergreens trimmed in strings of faceted baubles.
        for(const [x,z,y,scale] of [[s*9.5,-23.1,5.2,.81],[s*8.8,8,0,1.12]]) {
          box(x,y+.46,z,.69,1.08,.69,0x543831);
          for(let j=0;j<3;j++) {
            const r=(1.62-j*.35)*scale,cy=y+(1.87+j*1.24)*scale;
            part(built,new THREE.ConeGeometry(r,2.5*scale,12).translate(x,cy,z),[0x084034,0x0c6446,0x167c4a][j]);
            for(let i=0;i<13;i++) {
              const t=i/13*pi*2+j*.31;
              bulb(x+Math.cos(t)*r*.9,cy-.9*scale,z+Math.sin(t)*r*.9,.114*scale,[a,b,white][i%3]);
            }
          }
          bulb(x,y+5.8*scale,z,.36*scale,a); halo(x,y+5.8*scale,z-.16,2,2,a,.7,false);
          for (let j=-1;j<=1;j++) {
            box(x+j*.94,y+.38,z-1.16,.81,.76,.83,j?b:0x1c967b);
            box(x+j*.94,y+.39,z-1.16,.16,.82,.88,a);
          }
        }
        string(s*8,9,-29,s*8,24,53,2.4);
        for (const z of [-16,1,20]) {
          line(s*6,11.3,z,s*6,8.1,z,.03,ink);
          marquee(s*6,8.35,z,4);
        }
        for(const z of [7,15,21]) halo(s*6,.042,z,6,6,a,.32);
      } else if(id==='garage') {
        for (let z=-22;z< -6;z+=2.14) box(s*8.78,5.26,z,.13,.11,1.76,c,true);
        for (const z of [8,36]) flood(s*21,z,9,white);
        for (const z of [18,30]) {
          box(s*20.95,2.88,z,.16,5.76,.16,steel);
          marquee(s*20.95,5.5,z,6,pi+s*.51);
        }
        // Rooftop neon chases the outer ramp, with the inner driving surface clear.
        line(s*8.64,5.91,-6,s*8.64,1.11,12,.053,c,true);
        for(let i=0;i<9;i++) {
          const x=s*(4+i*4.2),h=15+rng()*16,z=58+rng()*7;
          box(x,h/2,z,3.6,h,5,ink);
          box(x,h+.16,z,3.6,.24,5,c,true);
          for(let j=1;j<h-1;j+=2) if(rng()>.28) box(x,j,z-2.54,2.9,.39,.12,c,true);
        }
      } else if(id==='bowling') {
        for(let i=0;i<5;i++) {
          const z=-18+i*7.65,x=s*5.45,y=8.3+.85*Math.sin(i);
          line(x,11.9,z,x,y,z,.028,ink);
          part(lamps,new THREE.TorusGeometry(1.44,.07,5,36).translate(x,y,z),i%2?a:b,2.35);
          part(lamps,new THREE.TorusGeometry(1.09,.042,5,30).rotateX(.4).translate(x,y,z),i%2?b:a,1.88);
          bulb(x,y,z,.37,c);
          halo(x,y,z-.16,4,4,c,.45,false);
          halo(s*5,.043,z,6,6,c,.56);
        }
        for(let i=0;i<27;i++) bulb(s*3.52,.17,-1+i*.59,.076,i%2?a:b);
        for(const x of [s*4.9,s*8.1])line(x,11.9,-.63,x,9.4,-.63,.038,ink);
        marquee(s*6.5,9.37,-.63,4.64);
      } else if(id==='barn') {
        for(let i=0;i<5;i++) {
          const z=-20+i*9.2,x=s*5.34;
          for(const d of [-1.22,1.22])line(x+d,11.83,z,x+d,9.44,z,.025,ink);
          marquee(x,9.23,z,4.03);
          for(let j=-1;j<=1;j++)box(x+1.21*j,8.48,z,.92,.08,.18,j?b:a,true);
          halo(x,.042,z,6.1,8,c,.42);
        }
        for(const y of [2.75,5.03,7.38]) box(s*7.98,y,-3,.069,.107,52,c,true);
      } else if(id==='airport') {
        for (const z of [-20.1,-6.7,6.7,20.1]) {
          const x=s*6.42;
          for (const d of [-1.4,1.4]) line(x+d,14.2,z,x+d,8.9,z,.035,steel);
          marquee(x,9.03,z,4.84);
          for(let i=0;i<3;i++)box(x+(i-1)*1.39,8.08,z,1.21,.083,.12,a,true);
        }
        for(let z=-20;z<34;z+=2) {
          box(s*13.4,.13,z,.14,.18,.84,b,true);
          halo(s*13.4,.06,z,6,2.4,b,.31);
        }
      } else if(id==='carwash') {
        for (const z of [-18,-8,4,15,27]) {
          const x=s*5.71,y=6.4+Math.max(0,-z)*.23;
          box(x,y/2,z,.23,y,.23,ink);
          box(x-s*.144,y*.55,z,.12,y*.83,.15,c,true);
          part(lamps,new THREE.TorusGeometry(1.07,.103,6,28).translate(x,y,z),c,2.6);
          halo(x,y,z-.23,4,4,c,.54,false);
          halo(x,.042,z,7,11,c,.56);
          if(z===4||z===-18) marquee(x,y-2,z-.17,4,pi+s*.28);
        }
      } else if(id==='skatepark') {
        for(const z of [-7,20]) {
          flood(s*10,z,8.7,c,z<0?3.65:0);
          marquee(s*10,(z<0?3.65:0)+6.8,z-.16,5,pi+s*.34);
        }
        string(s*10,9.5,-7,s*10,20,25,2.6);
        for(let z=6;z<21;z+=1.08) box(s*2.8+3.1,.064,z,.17,.057,.74,c,true);
      } else if(id==='ramp') {
        for(const z of [-3,10,26,38]) {
          const x=s*5.05,y=z<10?8:6;
          box(x,y/2,z,.17,y,.17,steel);
          box(x,y,z,.39,2.07,.37,c,true);
          box(x,y,z-.06,2.05,.39,.37,c,true);
          halo(x,y,z-.32,4,4,c,.62,false);
          halo(x,.042,z,6,8,c,.49);
          if(z===-3||z===26)marquee(x,y-2,z-.18,3.8);
        }
      }
    }
    if(id==='plaza') {
      const pavement=Look.shaded(MAT.pavers);
      const {roughness,envMapIntensity}=pavement;
      pavement.roughness=.32; pavement.envMapIntensity=1.42;
      restore=()=>Object.assign(pavement,{roughness,envMapIntensity});
    }
    if(id==='mall') for(const z of [-18,-4,12,24]) string(-10,10.4,z,10,z,22,1.1);
    if(id==='skatepark') string(-10,10.2,-7,10,-7,19,.85);
    if(id==='barn') {
      for(const z of [-15,-1,12]) for(let i=0;i<16;i++) {
        const x=(i-7.5)*.86,y=10.5+.02*x*x;
        part(built,new THREE.ConeGeometry(.47,.99,3).rotateX(pi).translate(x,y,z),i%2?a:b);
      }
    }
    function batch(list,mat) {
      const mesh=new THREE.Mesh(mergeGeometries(list),mat);
      root.add(mesh);
      return mesh;
    }
    batch(built,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.58}));
    batch(lamps,new THREE.MeshBasicMaterial({vertexColors:true}));
    const canvas=document.createElement('canvas'); canvas.width=512;canvas.height=160;
    const ctx=canvas.getContext('2d'), tint='#'+a.toString(16).padStart(6,'0');
    ctx.fillStyle='#0a0b1c'; ctx.fillRect(0,0,512,160);
    ctx.strokeStyle=tint;ctx.lineWidth=6;ctx.strokeRect(6,6,500,148);
    ctx.fillStyle=tint;ctx.textAlign='center';ctx.font='66px Bungee, sans-serif';
    ctx.fillText(heading,256,90,466);
    ctx.font='900 24px Inter, sans-serif';ctx.fillStyle='#fff6df';ctx.fillText(sub,256,129,449);
    const map=new THREE.CanvasTexture(canvas); map.colorSpace=THREE.SRGBColorSpace;
    map.anisotropy=low?2:4;
    batch(sign,new THREE.MeshBasicMaterial({map, ...INK_DEPTH}));
    const flare=document.createElement('canvas'); flare.width=flare.height=64;
    const fx=flare.getContext('2d'),grad=fx.createRadialGradient(32,32,0,32,32,32);
    grad.addColorStop(0,'#fff'); grad.addColorStop(.5,'#ffffff39');grad.addColorStop(1,'#ffffff00');
    fx.fillStyle=grad; fx.fillRect(0,0,64,64);
    const spill=batch(pools,new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(flare),
      vertexColors:true,transparent:true,depthWrite:false,opacity:.82,blending:THREE.AdditiveBlending,...INK_DEPTH}));
    const weather=moving?particles(root,id,a,b,low):null;
    return {root,spill,weather,restore};
  }

  // One instanced draw for weather. Positions are deterministic in world space.
  // Rain stays outside the terminal glazing, and no sheet appears in the lens.
  function particles(root,id,a,b,low) {
    const rain=id==='plaza'||id==='airport', suds=id==='carwash', winter=id==='mall', glitter=id==='barn'||id==='skatepark';
    if(!rain&&!suds&&!winter&&!glitter&&id!=='bowling') return null;
    const rng=seededRandom('weather-'+id);
    const n=(rain?440:suds?180:112)*(low?.5:1);
    const shape = rain||glitter ? new THREE.PlaneGeometry(1,1) :
      suds?new THREE.IcosahedronGeometry(1):new THREE.OctahedronGeometry(1);
    const material=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:rain?.29:suds?.33:.64,
      side:rain||glitter?THREE.DoubleSide:THREE.FrontSide,blending:glitter?THREE.NormalBlending:THREE.AdditiveBlending});
    material.forceSinglePass=true;
    const mesh=new THREE.InstancedMesh(shape,material,n);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled=false;
    const particles=[];
    const tint=new THREE.Color(),dummy=new THREE.Object3D(),eye=V3();
    for(let i=0;i<n;i++) {
      let x=(rng()-.5)*(rain?29:20),z=rng()*42-20,y=0,hi=11;
      if(id==='airport') {
        if(i%3===0) {x=(rng()-.5)*27;z=34.5+rng()*6;}
        else {x=(i%2?1:-1)*(16.7+rng()*5); z=-29+rng()*58;}
        hi=15;
      } else if(id==='plaza') { y=groundAt(x,z); hi=15; }
      else if(suds) { x=(i%2?1:-1)*(2.6+rng()*3); z=-18+rng()*49;hi=9; }
      else if(winter) { x=(i%2?1:-1)*(4.5+rng()*4.5); z=-29+rng()*55; hi=10; y=z< -22?5.2:0; }
      else if(id==='bowling') { x=(i%2?1:-1)*(3.9+rng()*6);y=2.8;hi=11; }
      const spd=(rain?10.7:suds?1.24:winter?.59:.96)*(.7+rng()*.55);
      particles.push({x,z,y,hi,spd,offset:rng(),r:(suds?.14:glitter?.098:.049)*(.48+rng()*.72)});
      mesh.setColorAt(i,tint.setHex(rain?0x9ecbff:winter?0xe3f6ff:[a,b,0xffffff][i%3]));
    }
    root.add(mesh);
    function animate(t) {
      for(let i=0;i<n;i++) {
        const p=particles[i],h=p.hi-p.y;
        const f=(p.offset+t*p.spd/h)%1;
        const y=p.y+h*(suds||id==='bowling'?f:1-f);
        dummy.position.set(p.x+(rain?.54*f:Math.sin(t+i)*.41),y,p.z);
        eye.subVectors(camera.position,dummy.position);
        const fade=clamp((eye.lengthSq()-2)/12,0,1)*Math.min(1,f*8,(1-f)*8);
        const r=fade*p.r;
        if(rain) {
          dummy.rotation.set(0,Math.atan2(eye.x,eye.z),.08,'YXZ');
          dummy.scale.set(.023*fade,.49*fade,1);
        } else {
          dummy.rotation.set(i+t,2.3*i+t*1.3,i-2*t);
          dummy.scale.set(r,glitter?r*1.5:r,r);
        }
        dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
    return {animate,mesh};
  }
  function hit(v) {
    if(set && !settings.motion && settings.quality!=='stable' && v>4) pulse=Math.max(pulse,Math.min(1,(v-4)/9));
  }
  function update(dt) {
    if(!set) return;
    clock+=dt; pulse*=Math.exp(-3*dt);
    set.spill.material.opacity=.79+.19*pulse;
    set.weather?.animate(clock);
  }
  return {sync,set:apply,toggle,update,hit,get on(){return on;},get active(){return !!set;},
    get name(){return set?designs[activeCourse.id][0]:'';}};
})();
