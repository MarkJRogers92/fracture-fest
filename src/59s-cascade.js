// ================= COLLATERAL DAMAGE =================
// These light breakaways sample actual body motion and force events. Transfer
// energy along a row, with losses and travel time, without applying anything
// back to the original world. Its score, saved ghosts and competitive runs
// must remain comparable. Seeking a replay only evaluates the recorded debris.
const Cascade = (() => {
  const ink=0x162943, steel=0x596776, snow=0xfff9ea, gold=0xffb81a, mint=0x16cec6, red=0xe93755, blue=0x247cdd;
  // Each line is [centre x, z, length, spacing, elevation above terrain].
  // Keep clear of structural colliders, common set-dressing slots and signage.
  const sets = {
    plaza: {title:'EXTRA!', name:'Newsstand', cost:820, h:1.17, rows:[[-1.7,8.05,3,.83],[.12,14.37,6,.87],[-1.2,18.89,5,.82]]},
    'loading-dock': {title:'FRAGILE', name:'Export crate', cost:1580, h:1.02, rows:[[.11,5.8,5,1.02],[-.2,13.43,6,1.02],[-.7,21.6,4,1.02]]},
    skatepark: {title:'SK8 TV', name:'Track camera', cost:2450, h:1.03, rows:[[.45,7.96,5,1.24],[-.14,13.93,6,1.23],[.38,18.4,4,1.1]]},
    garage: {title:'P5 PAY', name:'Pay station', cost:3150, h:1.24, rows:[[0,4.46,5,.9],[0,12.91,6,1.04],[0,21.32,6,1.05]]},
    carwash: {title:'SUDS', name:'Foam pump', cost:1220, h:1.04, rows:[[0,7.6,6,1.11],[0,17.6,5,1.03],[0,32.93,5,1.09]]},
    ramp: {title:'RUSH', name:'Supply case', cost:710, h:.85, rows:[[0,33.6,5,.9],[0,38.45,6,.98],[-.32,43.05,5,1.03]]},
    mall: {title:'50% OFF', name:'Pop-up kiosk', cost:1980, h:1.53, rows:[[0,6.46,4,1.2],[.25,14.91,3,1.18],[.1,24.56,5,1.2]]},
    airport: {title:'PRIORITY', name:'Lost baggage', cost:1750, h:1.15, rows:[[0,9.57,5,.93],[0,17.24,6,.93],[0,22.53,5,.93]]},
    bowling: {title:'RACK 07', name:'Ball return', cost:2110, h:.83, rows:[[-3.21,5.4,1],[3.21,5.4,1],[0,14.6,7,.93]]},
    barn: {title:'FIZZ!', name:'Soda endcap', cost:1190, h:1.14, rows:[[0,4.75,5,.98],[0,10.3,5,.98],[0,16.39,5,.98]]},
  };
  const caption=document.createElement('span');
  caption.id='ff-property';
  caption.hidden=true;
  // Reuse the label's existing line. No extra rows above a phone's landing cue.
  const css=document.createElement('style');
  css.textContent=`
    #ff-property {font:900 11px/1 Inter,sans-serif;letter-spacing:.015em;color:#ffe178}
    @media(max-width:520px),(max-height:530px){#ff-property{font-size:10px;letter-spacing:0}}
    .ff-claim {margin:8px 0 5px; background:#feeebe; border-left:4px solid #dc8521; color:#2a303b; font-size:13px; border-radius:3px}
    .ff-claim summary {cursor:pointer; padding:8px 10px; font-weight:750}
    .ff-claim b {font-variant-numeric:tabular-nums}
    .ff-claim .bill-list {padding:0 12px 7px}
    .ff-claim .bill-list div {display:flex; justify-content:space-between; gap:6px; padding:3px 0; border-top:1px dashed #76551f55}
    .ff-claim small {display:block;margin-top:4px;font-size:12px}
  `;
  document.head.append(css);
  const painted=std(0xffffff,.61,.06);
  const labelMat=new THREE.MeshBasicMaterial({toneMapped:false, ...INK_DEPTH});
  // Batches are pooled across all venues and repeated restarts. The maximum
  // live layout is 17 pieces of furniture, each with up to 15 parts.
  function batch(name, geo, material, size) {
    const mesh=new THREE.InstancedMesh(geo,material,size);
    mesh.name='claims-'+name;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0,new THREE.Color(0xffffff));
    mesh.count=0; mesh.visible=false; mesh.frustumCulled=false;
    scene.add(mesh);
    return mesh;
  }
  const box=batch('panels',new THREE.BoxGeometry(),painted,300);
  const ball=batch('round',new THREE.SphereGeometry(.5,10,7),painted,130);
  const plate=batch('tickets',new THREE.PlaneGeometry().rotateY(Math.PI),labelMat,20);
  const pools=[box,ball,plate];
  const marks=new Map();
  function sign(title) {
    if(!marks.has(title)) marks.set(title,makeTex(256,80,(g,w,h)=>{
      g.fillStyle='#132443'; g.fillRect(0,0,w,h);
      g.fillStyle='#ffe03b'; g.fillRect(5,5,66,70);
      g.fillStyle='#172743'; g.beginPath();
      for (const [x,y] of [[34,11],[61,11],[42,33],[58,33],[20,69],[31,45],[15,45]]) g.lineTo(x,y);
      g.fill();
      g.font='42px Bungee, sans-serif';g.textAlign='center';g.textBaseline='middle';
      g.fillStyle='#fff7d2';g.fillText(title,162,42,157);
    }));
    return marks.get(title);
  }

  // All scale values are metres. Each measured part, including fragile
  // contents, has a separate centre of mass and a stable local index.
  function model(id,x,y,z,i) {
    const parts=[],c=[red,blue,mint,gold][i%4];
    function put(dx,h,dz,w,b,d,color,batch=box) {
      parts.push({p:V3(x+dx,y+h,z+dz),size:V3(w,b,d),color:new THREE.Color(color),batch});
    }
    const tag=(h,z,w)=>put(0,h,z,w,.31*w,1,0xffffff,plate);
    const orb=(x,y,z,w,tint)=>put(x,y,z,w,w,w,tint,ball);
    const bar=(h,w,d,t)=>put(0,h,0,w,.063,d,t);
    switch(id) {
      case 'plaza':
        bar(.042,.6,.44,ink);
        put(0,.26,0,.31,.42,.28,steel);
        put(0,.8,.19,.66,.7,.09,c);
        for(const s of [-1,1]) put(s*.31,.775,0,.057,.65,.44,c);
        bar(.49,.62,.45,c);
        for(let j=0;j<5;j++) put(0,.55+j*.051,-.04,.52,.045,.34,j%2?snow:0xe2ddc8);
        put(0,.959,-.207,.639,.29,.057,ink);
        tag(.96,-.246,.596);
        bar(1.138,.68,.49,c);
        break;
      case 'loading-dock':
        for(const s of [-1,1]) {
          put(s*.416,.52,0,.06,.918,.74,0xa96538);
          put(0,.52,s*.34,.78,.918,.06,0xc68242);
          put(s*.241,.51,-.389,.05,.91,.04,steel);
        }
        for(let j=0;j<4;j++) put(j%2?.16:-.16,.26+.39*(j>>1),0,.298,.348,.53,[red,blue,gold,mint][j]);
        for(const h of [.04,.99])bar(h,.94,.79,0xe0ab62);
        tag(.56,-.418,.73);
        break;
      case 'skatepark':
        bar(.046,.64,.43,ink);
        for(const s of [-1,1]) put(s*.21,.322,0,.048,.56,.071,steel);
        put(0,.57,-.02,.74,.28,.22,c);
        tag(.57,-.141,.68);
        put(0,.86,.01,.43,.28,.48,ink);
        put(0,.846,-.242,.25,.249,.076,snow);
        orb(0,.85,-.28,.208,blue);
        orb(.19,1.012,.02,.11,red);
        break;
      case 'garage':
        bar(.047,.58,.42,ink);
        put(0,.48,0,.16,.84,.15,steel);
        put(0,.956,0,.58,.57,.315,0x243856);
        bar(1.23,.62,.369,gold);
        tag(1.08,-.17,.535);
        put(0,.858,-.165,.422,.113,.024,mint);
        put(-.16,.752,-.166,.086,.052,.024,red);
        for(let j=0;j<4;j++)orb(.17-.044*j,.88,0,.063,gold);
        break;
      case 'carwash':
        bar(.046,.69,.6,steel);
        put(0,.435,0,.662,.733,.514,i%2?mint:blue);
        bar(.778,.719,.55,snow);
        put(0,.894,0,.238,.227,.225,steel);
        put(0,.985,-.099,.32,.12,.381,ink);
        tag(.573,-.278,.617);
        for(let j=0;j<8;j++) orb((j%4-1.5)*.09,.72+.109*(j>>2),.1,.16+j*.024,[snow,0x86e5f9,0xb9ffee][j%3]);
        break;
      case 'ramp':
        bar(.085,.718,.5,steel);
        put(0,.358,0,.712,.519,.48,snow);
        bar(.61,.75,.5,mint);
        put(0,.211,-.25,.329,.068,.042,red);
        put(0,.22,-.249,.072,.208,.046,red);
        tag(.469,-.263,.584);
        for(let j=0;j<3;j++)put(.184*(j-1),.722,0,.161,.163,.28,j===1?mint:snow);
        break;
      case 'mall':
        bar(.061,1.03,.626,ink);
        put(0,.358,0,1,.578,.561,i%2?red:mint);
        bar(.645,1.077,.641,snow);
        for(const s of [-1,1]) put(s*.453,1.065,.232,.055,.82,.055,ink);
        for(let j=0;j<4;j++) put((j-1.5)*.219,.795,-.062,.197,.251,.239,[gold,blue,red,mint][j]);
        bar(1.414,1.103,.696,ink);
        for(let j=0;j<4;j++) put((j-1.5)*.274,1.473,0,.268,.083,.689,j%2?snow:red);
        tag(1.302,-.359,1.016);
        break;
      case 'airport':
        for(let j=0;j<3;j++) {
          put(0,.184+.37*j,0,.779,.354,.547,[blue,red,gold,mint][(i+j)%4]);
          put(0,.184+.37*j,0,.157,.367,.562,ink);
          put(.19,.184+.37*j,-.282,.113,.166,.029,snow);
        }
        tag(.933,-.306,.617);
        break;
      case 'bowling':
        bar(.081,.82,.61,ink);
        for(const s of [-1,1]) put(s*.324,.331,0,.109,.449,.563,0x643ba2);
        bar(.554,.845,.502,i%2?mint:red);
        tag(.371,-.292,.693);
        for(let j=0;j<2;j++) orb(j?.203:-.203,.763,0,.36,[red,blue,mint,gold][(i+j)%4]);
        break;
      case 'barn':
        put(0,.183,0,.844,.336,.588,i%2?red:blue);
        tag(.193,-.308,.782);
        bar(.354,.885,.592,gold);
        for(let j=0;j<6;j++) {
          const row=j<3?0:j<5?1:2;
          const u=j<3?j-1:j<5?j-3.5:0;
          put(u*.252,.516+row*.248,0,.226,.23,.356,[mint,gold,red][row]);
          put(u*.252,.599+row*.248,-.18,.227,.037,.024,snow);
        }
        break;
    }
    return parts;
  }

  // The top is two hinged leaves. Direct rider contact is kept separate
  // from a cart sliding into it, so a cart alone cannot earn a finisher.
  function folding(x,y,z) {
    const parts=[];
    function add(x0,h,z0,w,b,d,tint) {
      parts.push({p:V3(x+x0,y+h,z+z0),size:V3(w,b,d),color:new THREE.Color(tint),batch:box});
    }
    for(const s of [-1,1]) {
      add(.505*s,.787,0,1,.092,.82,snow);
      add(.505*s,.723,0,1,.039,.8,blue);
      add(.79*s,.046,0,.072,.064,.67,steel);
      for(const d of [-1,1]) add(.79*s,.392,.297*d,.056,.649,.055,steel);
      add(.785*s,.39,0,.052,.063,.56,steel);
    }
    for(let j=0;j<3;j++) add(.36*(j-1),.926,.08,.102,.178,.109,j===1?blue:red);
    return parts;
  }
  const furniture=new Map();
  function layout(id, aisle=false) {
    const key=aisle?id+'-aisle':id;
    if(furniture.has(key)) return furniture.get(key);
    const list=[],spec=sets[id];
    for(const [row,[x0,z,count,space=0]] of spec.rows.entries()) {
      for(let j=0;j<count;j++) {
        // Leave the centre open for the forklift and the sale display.
        // Retain the original furniture order for damage logs and replays.
        const x=aisle&&id==='barn'&&row===1 ? [-3.46,-2.48,-1.5,1.5,2.48][j]
          :aisle&&id==='mall'&&row===0 ? [-2.8,-1.6,1.6,2.8][j]
          :x0+(j-(count-1)/2)*space;
        const y=groundAt(x,z)+.012;
        list.push({x,y,z,row,h:spec.h,width:(space||.86)*.44,depth:.32,parts:model(id,x,y,z,list.length)});
      }
    }
    if(id==='plaza'||id==='skatepark') {
      const x=id==='plaza'?-1.05:.4,z=id==='plaza'?10.39:10.66,y=groundAt(x,z)+.01;
      list.push({x,y,z,row:-1,h:.855,width:1,depth:.41,parts:folding(x,y,z)});
    }
    furniture.set(key,list);
    return list;
  }
  // Store only the roof/glazing vertex ranges inside the parked-car batches.
  // No additional draw calls, no altered colliders. Return to stock from the
  // recorded vertex heights when the player seeks backwards or leaves Arcade.
  const roofs=new Map();
  function bindCabins(group,list) {
    let offset=0;
    for(const g of list) {
      const car=g.userData.parked, p=g.attributes.position;
      if(car) {
        let entry=roofs.get(car.index);
        if(!entry) { entry={car,segments:[],amount:0}; roofs.set(car.index,entry); }
        const heights=[];
        for(let j=0;j<p.count;j++) {
          const y=p.getY(j);
          if(y>1.04) heights.push([offset+j,y,(y-1.04)*.68]);
        }
        if(heights.length) entry.segments.push({attr:group.geometry.attributes.position,heights});
      }
      offset+=p.count;
    }
  }
  function roofsAt(log,t) {
    if(!roofs.size) return;
    for(const [id,r] of roofs) {
      const event=log?.cars?.[id], tau=event?t-event.at:-1;
      const amount=tau<0?0:Math.min(1,tau*13)*event.force;
      if(amount!==r.amount) {
        for(const {attr,heights} of r.segments) {
          for(const [index,y,d] of heights) attr.setY(index,y-amount*d);
          attr.needsUpdate=true;
        }
        r.amount=amount;
      }
      // The wave of nearby alarms uses existing lamps. Reduce motion keeps
      // the indicators steady. No repeated horn samples triggered by seeking.
      const when=log?.alarms?.[id];
      if(log) for(const l of r.car.lights) {
        const age=t-when;
        l.material.emissiveIntensity=age>=0&&age<4
          ? settings.motion?.43:(Math.sin(age*9)+1)*.49+.04 :l.userData.base;
      } else if(r.lit) {
        for(const l of r.car.lights) l.material.emissiveIntensity=l.userData.base;
      }
      r.lit=!!log;
    }
  }
  let log=null,list=[],ticket=null,waiting=[],previous={},lastDraw=null;
  function hide() {
    if(log?.id==='garage') roofsAt(null,0);
    log=null; list=[]; ticket=null; waiting=[]; previous={}; lastDraw=null;
    caption.hidden=true; caption.remove();
    for(const b of pools) {b.count=0;b.visible=false;}
  }
  function reset() {
    hide();
    RUN.property=null;
    if(!RUN.style||Circuit.active||StuntSchool.current||LaneParty.active||!Object.hasOwn(sets,activeCourse.id)) return;
    const id=activeCourse.id;
    ticket=RUN.property={total:0,hits:0,best:0,last:'',items:[],table:false};
    const aisle=!!RUN.reaction&&(id==='barn'||id==='mall');
    list=layout(id,aisle);
    log={id,aisle,breaking:[],cars:{},alarms:{},count:0};
    update();
  }

  function bill(name,cost) {
    const items=ticket.items,prev=items.at(-1);
    const chain=prev&&G.simT-prev.at<=1.15?prev.chain+1:1;
    ticket.total+=cost;
    ticket.hits++;
    ticket.last=name;
    ticket.best=Math.max(ticket.best,chain);
    items.push({name,cost,at:G.simT,chain});
    if(!caption.parentNode) $('scorelbl').append(caption);
    caption.textContent=' · $'+fmt(ticket.total)+' damage';
    caption.hidden=false;
  }
  function damageCar(car,speed,p) {
    const i=car.index;
    if(log.cars[i])return;
    // Dent on impact and wake the nearest car alarms in order of distance.
    const at=G.simT;
    const force=clamp((speed-3)/8,.29,1);
    log.cars[i]={at,force,x:p.x,y:p.y,z:p.z};
    log.alarms[i]=at;
    const struck=roofs.get(i)?.car;
    if(struck) for(const [j,{car:other}] of roofs) {
      const d=Math.hypot(struck.x-other.x,struck.z-other.z);
      if(d<7) log.alarms[j]=Math.min(log.alarms[j]??Infinity,at+d*.075);
    }
    bill('Car bodywork',Math.round(16+35*force)*100);
    SFX.play('glass',{gain:.43,rate:.87,cool:.19});
    log.count++;
  }

  // Every original prop, pane and merchandise item can be charged once.
  // Consult the existing counters so repeats cannot score by bouncing.
  function stock() {
    const add=(key,count,name,cost)=>{
      if(!count||previous[key]===count)return;
      for(let i=previous[key]||0;i<count;i++) bill(name,cost);
      previous[key]=count;
    };
    add('stock',RUN.wrecks,'Broken fixture',490);
    add('glass',RUN.glass?.size,'Glazing',1750);
    if(log.id==='barn') {
      add('rack',RUN.barnShelves,'Warehouse shelving',2190);
      add('goods',RUN.barnGoods,'Spoiled merchandise',120);
      add('vend',+RUN.barnVend,'Vending machine',3150);
    }
    if(RUN.dress?.sign) add('sign',1,'Caution sign',45);
  }
  function impact(surf,speed,p) {
    if(!log||RUN?.property!==ticket||Replay.active||!(speed>=3)) return;
    if(surf?.car&&log.id==='garage') damageCar(surf.car,speed,p);
    if(!previous.vehicle&&(surf?.moving||surf?.horn||surf?.ambulance)){
      previous.vehicle=true;bill(surf.name,3200);
    }
    // A heavy impact nearby can tip a light bank of signs or a pump. It
    // cannot earn the folding-table stunt. Ignore any impacts on the deck.
    if(p.z<activeCourse.lip||speed<5)return;
    const radius=clamp(speed*.158,.88,2.85);
    let nearest=-1,d2=radius*radius;
    for(let i=0;i<list.length;i++) {
      const a=list[i];
      if(log.breaking[i]||a.row<0)continue;
      const dist2=(a.x-p.x)**2+(a.z-p.z)**2+(a.y+a.h*.45-p.y)**2;
      if(dist2<d2) {nearest=i;d2=dist2;}
    }
    if(nearest<0)return;
    const a=list[nearest],d=Math.max(.09,Math.sqrt(d2));
    topple(nearest,speed*.76,(a.x-p.x)/d,(a.z-p.z)/d,false);
  }
  // Transfer a finite impulse to the immediate neighbours only. Either
  // direction may be interrupted by an independent strike. A newly broken
  // piece can never feed its own predecessor or pay the bill twice.
  function topple(i,power,dx,dz,rider) {
    if(log.breaking[i])return;
    const a=list[i],spec=sets[log.id],table=a.row<0;
    const strength=clamp(power,2,20);
    log.breaking[i]={at:G.simT,strength,dx,dz};
    log.count++;
    if(table&&rider)ticket.table=true;
    bill(table?'Folding table':spec.name,table?360:spec.cost);
    const chain=ticket.items.at(-1).chain;
    if(!settings.motion&&(chain===3||chain===6||chain===10)) {
      spawnText(V3(a.x,a.y+a.h+.2,a.z),'PILEUP ×'+chain,'$'+fmt(ticket.total)+' damage','#ffb625');
    }
    SFX.play(table?'bench':log.id==='carwash'?'foam':'crack2',{rate:.85+Math.min(chain,6)*.065,gain:.34,cool:.085});
    if(table||strength<3.6)return;
    for(const dir of [-1,1]){
      const j=i+dir,b=list[j];
      if(!b||b.row!==a.row||log.breaking[j]) continue;
      waiting.push({i:j,at:G.simT+(Math.abs(a.x-b.x)/(.24*strength+5.8)),dx:dir,dz:dz*.38,power:strength*.76});
    }
  }
  // Thin interactions use the same 120 Hz clock as Rapier. Limit work to a
  // short interval around each row, and process rider contact before the cart.
  function touch(body,r,rider) {
    const p=body.translation();
    if(p.z<list[0].z-1.1)return;
    for(let i=0;i<list.length;i++) {
      const a=list[i];
      if(log.breaking[i]||Math.abs(p.z-a.z)>a.depth+r||Math.abs(p.x-a.x)>a.width+r||p.y>a.y+a.h+r||p.y<a.y-r)continue;
      const v=body.linvel(),speed=Math.hypot(v.x,v.y,v.z);
      if(speed<1.75)continue;
      topple(i,speed,clamp(v.x/speed,-1,1),clamp(v.z/speed,-1,1),rider);
    }
  }
  function step() {
    if(!log||RUN?.property!==ticket||Replay.active)return;
    stock();
    if(G.state==='ragdoll'||G.state==='rolling'){
      if(!G.riderAttached) {
        touch(RB.chest,.23,true);touch(RB.pelvis,.21,true);
        touch(RB.head,.15,true);touch(RB.footL,.16,true);touch(RB.footR,.16,true);
      }
      touch(cartBody,.45,false);
    }
    for(let j=waiting.length-1;j>=0;j--) {
      const e=waiting[j];
      if(e.at>G.simT)continue;
      waiting.splice(j,1);
      topple(e.i,e.power,e.dx,e.dz,false);
    }
  }

  // Motion is derived from contact time, so scrubbing does not step a
  // second solver. Gravity to first impact, then a damped bounce and slide.
  const pt=V3(), scale=V3(), q=new THREE.Quaternion(), spin=new THREE.Euler(), mat=new THREE.Matrix4();
  const impulses=new WeakMap();
  function flights(id,i,parts,e) {
    let baked=impulses.get(e);
    if(baked)return baked;
    const rand=seededRandom('FF:debris:'+id+':'+i);
    baked=parts.map(({p,size,batch},index)=>{
      const wash=id==='carwash'&&batch===ball;
      const fast=id==='bowling'&&batch===ball;
      const energy=Math.min(1,e.strength/11);
      const vx=e.dx*(1.1+2.6*energy)+(rand()-.5)*(2.4+3*energy);
      const vz=fast?-4.5-rand()*2.5:e.dz*(1.5+energy*2.5)+(rand()-.45)*3.9;
      const vy=wash?4.6+rand()*3.1:1.2+rand()*(1.5+energy*2);
      // Always settle on the broadest face. Tags detach and flutter away.
      const thin=Math.min(size.x,size.y,size.z), h=.012+thin/2+index*.0019;
      const turn=size.z===thin?Math.PI*.5:0, tilt=!turn&&size.x===thin?Math.PI*.5:0;
      let t=1,floor=0;
      for(let j=0;j<2;j++) {
        const reach=(1-Math.exp(-.74*t))/.74;
        floor=(groundAt(p.x+vx*reach,p.z+vz*reach)||0)+h;
        t=(vy+Math.sqrt(vy*vy+19.62*Math.max(0,p.y-floor)))/9.81;
      }
      const bounce=(fast?.57:.25)*Math.max(1,9.81*t-vy);
      return {vx,vy,vz,t,turn,tilt,bounce,floor,settle:t+2*bounce/9.81,
        pitch:(rand()-.5)*13,yaw:(rand()-.5)*10,roll:(rand()-.5)*11,wash,fast};
    });
    impulses.set(e,baked);
    return baked;
  }
  const shutter=new THREE.Color(0xadf3ff);
  function place(mesh,color) {
    if(mesh.count>=mesh.instanceMatrix.count)return;
    mat.compose(pt,q,scale);
    mesh.setMatrixAt(mesh.count,mat);
    mesh.setColorAt(mesh.count++,color);
  }
  function brokenGlass(event,t) {
    const age=t-event.at;
    if(age<0||settings.motion||age>1.21)return;
    for(let i=0;i<16;i++) {
      const a=2.4*i, v=1+(i%5)*.46;
      const y=Math.max(.7,event.y)+age*(1.4+i*.126)-4.905*age*age;
      if(y<.02)continue;
      pt.set(event.x+Math.cos(a)*v*age,y,event.z+Math.sin(a)*v*age);
      scale.set(.034+.013*(i%5),.013,.083);
      q.setFromEuler(spin.set(age*11,a,age*8));
      place(box,shutter);
    }
  }
  function play(record,t) {
    if(!record||record.id!==activeCourse.id) {
      if(lastDraw) {
        for(const m of pools){m.visible=false;m.count=0;}
        roofsAt(null,t);
        lastDraw=null;
      }
      return;
    }
    // Do not rewrite buffers on quiet frames. Backward seeks invalidate
    // even once the live animation has come fully to rest.
    if(lastDraw?.record===record&&lastDraw.count===record.count&&lastDraw.motion===settings.motion&&
      (lastDraw.time===t||t>lastDraw.time&&lastDraw.still))return;
    const fixtures=layout(record.id,record.aisle);
    labelMat.map=sign(sets[record.id].title);
    let still=true;
    for(const m of pools)m.count=0;
    if(record.id==='garage') {
      roofsAt(record,t);
      for(const e of Object.values(record.cars)){
        if(t<e.at+5) still=false;
        brokenGlass(e,t);
      }
    }
    for(let i=0;i<fixtures.length;i++) {
      const a=fixtures[i],event=record.breaking[i],age=event?t-event.at:-1;
      const moves=age>=0?flights(record.id,i,a.parts,event):null;
      if(event&&age<2.4)still=false;
      for(let j=0;j<a.parts.length;j++){
        const part=a.parts[j];
        pt.copy(part.p); scale.copy(part.size); q.identity();
        if(moves) {
          // A sticker coming free of the supporting panel must not hover.
          if(part.batch===plate)continue;
          const m=moves[j];
          if(settings.motion&&m.wash)continue;
          if(m.wash&&age>1.36)continue;
          const u=settings.motion?m.settle:Math.min(age,m.settle);
          const after=Math.max(0,u-m.t);
          const reach=(1-Math.exp(-.74*u))/.74;
          // A runaway bowling ball rolls back out of the rack after landing.
          const roll=m.fast&&!settings.motion?1.52*(1-Math.exp(-Math.max(0,age-m.settle)*1.63)):0;
          if(m.fast&&age<4.2)still=false;
          pt.x+=m.vx*(reach+roll*.49);
          pt.z+=m.vz*(reach+roll);
          pt.y=u<m.t?Math.max(m.floor,part.p.y+m.vy*u-4.905*u*u):m.floor+m.bounce*after-4.905*after*after;
          const drop=clamp((m.settle-u)/.32,0,1);
          q.setFromEuler(spin.set(m.pitch*u*drop+m.turn*(1-drop),m.yaw*u,m.roll*u*drop+m.tilt*(1-drop),'YXZ'));
          if(m.wash)scale.multiplyScalar(Math.max(.01,Math.min(1,(1.36-age)*3.2)));
        }
        place(part.batch,part.color);
      }
    }
    for(const m of pools){
      // InstancedMesh caches its raycast bounds across setMatrixAt calls.
      // Recompute lazily on the next replay camera query.
      m.boundingSphere=null;
      m.visible=m.count>0;
      m.instanceMatrix.needsUpdate=true;
      m.instanceColor.needsUpdate=true;
    }
    lastDraw={record,count:record.count,still,time:t,motion:settings.motion};
  }
  function update(t=G.simT){play(RUN?.property===ticket?log:null,t);}
  function snapshot(){return RUN?.property===ticket?log:null;}
  function sideDoor(name,cost) {
    if(ticket && ticket===RUN?.property)bill(name,cost);
  }
  function report() {
    if(!ticket||ticket!==RUN?.property)return '';
    if(!ticket.hits)return '<details class="ff-claim"><summary>Property damage $0</summary><div class="bill-list">Hit a yellow lightning sign to start a pileup.</div></details>';
    const route=RUN.backlot;
    const room=route?'<div><span>'+route.name+(route.boosted?' · launch':' · open')+'</span><b>+'+fmt(route.points)+' pts</b></div>':'';
    const rows=new Map();
    for(const {name,cost} of ticket.items){
      if(!rows.has(name))rows.set(name,{count:0,cost:0});
      const item=rows.get(name);item.count++;item.cost+=cost;
    }
    return `<details class="ff-claim"><summary>Property damage <b>$${fmt(ticket.total)}</b></summary><div class="bill-list">${room}${ticket.best>1?'<b>Best chain · '+ticket.best+' linked</b>':''}${Array.from(rows,([name,r])=>`<div><span>${name} × ${r.count}</span><b>$${fmt(r.cost)}</b></div>`).join('')}<small>Separate from your hospital bill and score. Hit the yellow lightning signs to chain more damage.</small></div></details>`;
  }
  return { reset, step, impact, hide, snapshot, play, update, report, bindCabins, sideDoor, occluders:pools };
})();
