import {chainSets, newChain, linkChain} from './modules/chain.mjs';

// All moving pieces are normal props, so body sync, X-rays, seeking and
// exports see the very same transforms. Only the active rig enters the world.
const ChainReaction=(()=>{
  const ink=0x172132, steel=0x82919d, ivory=0xfff1c8, orange=0xff5c2a;
  const cache=new Map(), paints=new Map();
  const cube=new THREE.BoxGeometry(), sphere=new THREE.SphereGeometry(1,20,14);
  const barrel=new THREE.CylinderGeometry(1,1,1,20), rock=new THREE.IcosahedronGeometry(1,1);
  const hoop=new THREE.TorusGeometry(.43,.18,8,20);
  let live=null;
  function part(g,geo,c,x,y,z,w,h,d,rx=0,rz=0){
    if(!paints.has(c))paints.set(c,std(c,.54,c===steel?.5:.08));
    const m=new THREE.Mesh(geo,paints.get(c));
    m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.set(rx,0,rz);
    m.castShadow=m.receiveShadow=true;g.add(m);
    return m;
  }
  const box=(g,x,y,z,w,h,d,color,rx,rz)=>part(g,cube,color,x,y,z,w,h,d,rx,rz);
  const drum=(g,x,y,z,r,h,c,rx=0,rz=0)=>part(g,barrel,c,x,y,z,r,h,r,rx,rz);
  function stamp(g,text,tint,y,z,w,h){
    const map=makeTex(512,128,(c,W,H)=>{
      c.fillStyle='#131e30';c.fillRect(0,0,W,H);
      c.strokeStyle='#'+tint.toString(16).padStart(6,'0');c.lineWidth=9;c.strokeRect(6,6,W-12,H-12);
      c.fillStyle='#fff5d6';c.font='80px Bungee, sans-serif';c.textAlign='center';c.textBaseline='middle';
      c.fillText(text,W/2,H/2+3,W-33);
    });
    const label=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map,toneMapped:false}));
    label.rotation.y=Math.PI;label.position.set(0,y,z);g.add(label);
  }
  function stripe(g,y,z,width,color){
    for(let i=-3;i<=3;i++)box(g,i*width/8,y,z,width*.056,.21,.022,i%2?ink:color,0,-.48);
  }
  function cargo(g,kind,color,i){
    switch(kind){
      case 'pipe':
        drum(g,0,0,0,.41,2.06,steel,0,Math.PI/2);
        for(const s of [-1,1]){
          drum(g,.77*s,0,0,.427,.11,color,0,Math.PI/2);
          drum(g,1.034*s,0,0,.32,.01,ink,0,Math.PI/2);
        }
        break;
      case 'tire':
        part(g,hoop,0x262939,0,0,0,1,1,1);
        drum(g,0,0,0,.31,.26,steel,Math.PI/2);
        drum(g,0,0,-.14,.16,.045,ink,Math.PI/2);
        for(let j=0;j<12;j++){
          const a=j*Math.PI/6;
          box(g,.59*Math.sin(a),.59*Math.cos(a),0,.135,.07,.27,ink,0,-a);
        }
        break;
      case 'snow':
        part(g,sphere,0xedfbff,0,0,0,.61,.61,.61);
        for(let j=0;j<3;j++)part(g,rock,0xb2e3fc,.31*(j-1),.39,-.24,.19,.17,.22);
        break;
      case 'rock':
        part(g,rock,i%2?0xa14927:0x503d42,0,0,0,.65,.63,.62,.24,i*.87);
        for(let j=0;j<4;j++)part(g,rock,j%2?orange:0xffb352,.34*Math.sin(j*2),.35*Math.cos(j*2),-.48,.13,.095,.09);
        break;
      case 'lamp':
        box(g,0,0,0,1.2,1.02,.76,ink);
        for(const s of [-1,1])box(g,s*.54,0,0,.085,1.13,.81,steel);
        drum(g,0,0,-.38,.46,.25,steel,Math.PI/2);
        drum(g,0,0,-.51,.41,.035,i%2?0xffdd74:color,Math.PI/2);
        box(g,0,.57,0,1.16,.08,.15,ink);
        break;
      case 'soda':
        box(g,0,0,0,1.18,1.94,.87,i%2?0x1886aa:0xc92e48);
        box(g,0,-.08,-.445,1.04,1.52,.05,ink);
        stamp(g,'FIZZ!',color,.78,-.476,1.03,.28);
        for(let row=0;row<3;row++)for(let k=0;k<4;k++)drum(g,k*.23-.35,.42-.31*row,-.48,.084,.21,[color,0xffb42a,0x66edc1,ivory][k]);
        box(g,0,-.59,-.476,.67,.12,.03,steel);
        break;
    }
  }
  function rig(id){
    if(cache.has(id))return cache.get(id);
    const set=chainSets[id],{color,z,side,kind}=set;
    const group=new THREE.Group(),pieces=[];
    group.userData.chainRig=true;
    group.name='Chain Reaction / '+set.name;
    function add(key,name,x,y,z,shape,mass,draw,angle=0){
      const mesh=new THREE.Group();
      mesh.name='Chain / '+key;draw(mesh);
      group.add(mesh);pieces.push({key,name,x,y,z,shape,mass,mesh,angle});
    }
    const deckY=id==='site'?1.54:.84;
    for(let i=0;i<4;i++){
      const x=(i-1.5)*1.55;
      add('tile'+i,'Breakaway floor',x,deckY,-.27,[1.53,.17,4.59],6,g=>{
        box(g,0,0,0,1.53,.16,4.59,0x405263);
        for(const side of [-1,1]){
          box(g,side*.70,.081,0,.08,.02,4.52,color);
          for(let j=0;j<3;j++)box(g,side*.27,.086,j*1.2-1.32,.65,.025,.13,ivory,0,0).rotation.y=side*.54;
        }
      });
      for(const end of [-1,1])box(group,x,(deckY-.09)/2,end*1.85-.27,.12,deckY-.09,.12,ink);
    }
    add('trip','Release beam',0,deckY+.46,1.78,[5.8,.69,.24],7,g=>{
      box(g,0,0,0,5.8,.69,.24,color);
      for(const s of [-1,1])for(let n=0;n<4;n++)box(g,s*(1.47+n*.36),0,-.125,.17,.65,.02,ink,0,-.38);
      stamp(g,'BREAK HERE',color,0,-.142,2.38,.62);
    });
    // The joint's second anchor sits directly above the ball in local space.
    // The cable therefore stays taut through a rebound and every replay seek.
    const len=5.55, top=6.98, angle=side*.95;
    for(const s of [-1,1]){
      box(group,s*6,top/2,z,.23,top,.25,steel);
      box(group,s*6,.7,z,.42,1.4,.42,color);
    }
    box(group,0,top+.13,z,12.25,.24,.32,ink);
    box(group,0,top+.17,z-.19,12,.08,.045,color);
    box(group,0,top,z,.6,.46,.5,color);
    add('ball','Wrecking ball',len*Math.sin(angle),top-len*Math.cos(angle),z,.99,115,g=>{
      part(g,sphere,0x263348,0,0,0,.99,.99,.99);
      drum(g,0,0,0,1,.23,color);
      for(const s of [-1,1])drum(g,0,.21*s,0,.978,.054,steel);
      drum(g,0,3.2,0,.055,4.64,ink);
      for(let j=0;j<10;j++)drum(g,0,1.12+.45*j,0,.09,.17,steel);
      drum(g,0,1,0,.23,.28,steel);
    },angle);
    add('pier','Load-bearing post',0,1.89,z+.74,[.56,3.78,.74],11,g=>{
      box(g,0,0,0,.46,3.78,.72,color);
      for(const y of [-1.67,-.67,.67,1.67])box(g,0,y,0,.55,.18,.74,ink);
      stamp(g,'X',orange,0,-.385,.46,.5);
    });
    // Leave the swing plane clear until the ball reaches the post.
    for(const s of [-1,1]){
      add('wing'+s,'Catwalk',1.61*s,3.92,z+1.83,[3.2,.24,1.5],13,g=>{
        box(g,0,0,0,3.2,.23,1.5,steel);
        box(g,0,0,-.744,3.2,.24,.05,ink);stripe(g,0,-.78,3.16,color);
      });
      add('sign'+s,'Overhead sign',1.61*s,3.15,z+1.12,[3.18,1.18,.16],7,g=>{
        box(g,0,0,0,3.18,1.18,.16,ink);
        stamp(g,s<0?'DANGER':set.name.toUpperCase(),color,0,-.092,3.14,1.13);
      });
    }
    const shape=kind==='pipe'?[2.09,.86,.86]:kind==='soda'?[1.18,1.94,1.1]:kind==='lamp'?[1.2,1.18,1.05]:.62;
    const height=Array.isArray(shape)?shape[1]:2*shape;
    const count=kind==='pipe'?2:4;
    for(let i=0;i<count;i++){
      add('load'+i,set.cargo,(i-(count-1)/2)*(count===2?2.46:1.47),4.07+height/2,z+1.83,shape,
        kind==='snow'?5:kind==='soda'?21:12,g=>cargo(g,kind,color,i));
    }
    scene.add(group);
    Warm.soon();
    const layout={group,pieces,top,len};cache.set(id,layout);return layout;
  }

  function arm(){
    if(Mutators.has('chain')&&!isSafety())RUN.demolition=newChain(activeCourse.id);
  }
  function setup(){
    if(live)live.group.visible=false;
    live=null;
    const run=RUN?.demolition;
    if(!run || run.id!==activeCourse.id || !Mutators.has('chain'))return;
    const layout=rig(run.id);
    layout.group.visible=true;
    live={...layout,run,items:new Map(),handles:new Map(),impacts:[],pending:[],loose:new Map(),speedSquared:new Map()};
    for(const p of layout.pieces){
      const {x,y,z,mesh,key,shape,mass,name}=p;
      mesh.visible=true;mesh.position.set(x,y,z);mesh.rotation.set(0,0,p.angle);
      const b=world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x,y,z)
        .setRotation(mesh.quaternion).setCcdEnabled(true).setLinearDamping(.055).setAngularDamping(.19));
      const desc=typeof shape==='number'?RAPIER.ColliderDesc.ball(shape):RAPIER.ColliderDesc.cuboid(...shape.map(n=>n/2));
      desc.setMass(mass).setFriction(.44).setRestitution(key==='ball'?.5:key.startsWith('load')?.37:.18)
        .setCollisionGroups(groups(GRP.PROPS,0xffff)).setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS)
        .setContactForceEventThreshold(130);
      const col=world.createCollider(desc,b);
      const surf={name,hard:key==='ball'?1.15:key.startsWith('tile')?.67:.85,metal:true};
      surfByHandle.set(col.handle,surf);
      propBodies.push({b,mesh,pr:{surf,pos:mesh.position.clone(),setPiece:true}});
      live.handles.set(col.handle,key);live.items.set(key,b);
    }
  }
  function beforeStep(){
    if(!live)return;
    for(const key of live.loose.keys()){
      const v=live.items.get(key).linvel();
      live.speedSquared.set(key,v.x*v.x+v.y*v.y+v.z*v.z);
    }
  }
  // Capture contact data in Rapier's borrowed callback. Do not change a body
  // or create a joint until the queue is drained.
  function contact(a,b,force){
    if(!live||Replay.active||G.state==='settle'||live.run!==RUN?.demolition||force<175)return;
    for(const [here,other] of [[a,b],[b,a]]){
      const key=live.handles.get(here);
      if(!key)continue;
      const rider=riderByHandle.has(other),direct=rider||cartHandles.has(other);
      const source=live.handles.get(other);
      if(!direct&&!live.loose.has(source)&&!live.loose.has(key))continue;
      live.impacts.push({key,rider,direct,source,force,loose:live.loose.has(key),surface:surfByHandle.get(other)?.name});
    }
  }
  function award(key,bodyKey,name,base){
    const p=live.items.get(bodyKey).translation();
    const e=linkChain(live.run,key,name,base,G.simT,p);
    if(!e)return;
    RUN.score+=e.points;
    $('scorelbl').textContent='CHAIN ×'+e.mult+' · +'+fmt(live.run.points);
    HUD.card(name.toUpperCase(),'Chain ×'+e.mult,'#ffe16d',e.points,1);
    if(!settings.motion){
      spawnText(V3(p.x,p.y+.65,p.z),name.toUpperCase(),'×'+e.mult+'  +'+fmt(e.points),'#ffe16d',true);
      spawnDust(V3(p.x,p.y,p.z),5,3.3,chainSets[live.run.id].color);
    }
    SFX.play(key==='pier'?'bench':'crack2',{rate:.85+.08*e.mult,gain:.45,cool:.09});
    Crowd.hype(.045);
  }
  function free(key,x,y,z,turn){
    if(live.loose.has(key))return;
    const b=live.items.get(key);
    live.loose.set(key,G.simT);b.setBodyType(RAPIER.RigidBodyType.Dynamic,true);
    b.setLinvel({x,y,z},true);b.setAngvel({x:turn,y:turn*.28,z:turn*.23},true);
    return b;
  }
  function swing(){
    if(live.loose.has('ball'))return;
    const {z,side,speed}=chainSets[live.run.id];
    const pivot=world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0,live.top,z));
    const ball=free('ball',0,0,0,0),p=ball.translation(),omega=-side*speed;
    world.createImpulseJoint(RAPIER.JointData.revolute({x:0,y:0,z:0},{x:0,y:live.len,z:0},{x:0,y:0,z:1}),pivot,ball,true);
    ball.setAngvel({x:0,y:0,z:omega},true);
    ball.setLinvel({x:omega*(live.top-p.y),y:omega*p.x,z:0},true);
    award('ball','ball','Ball released',300);
  }
  function trip(key){
    if(live.loose.has('trip'))return;
    free('trip',0,1.3,6,-3);
    award('trip',key,'Floor breach',250);
    const first=key.startsWith('tile')?Number(key.at(-1)):1;
    for(let i=0;i<4;i++)live.pending.push({at:G.simT+.056*Math.abs(first-i),key:'tile'+i});
    swing();
  }
  function collapse(){
    if(live.loose.has('pier'))return;
    const set=chainSets[live.run.id];
    free('pier',-set.side*4,1.2,2,2.8);
    award('pier','pier',set.name,600);
    swing(); // A direct strike on the post also releases the hoist.
    for(const s of [-1,1]){
      free('sign'+s,1.4*s,-1,-2.6,-2*s);
      free('wing'+s,3.7*s,-1,1.85,2.5*s);
    }
    const kick={pipe:[1,3.9],snow:[3,5.7],soda:[.5,2],lamp:[2.2,3.1],rock:[1.4,4.8],tire:[2,5.1]}[set.kind];
    for(const key of live.items.keys())if(key.startsWith('load')){
      const n=Number(key.at(-1)),s=n%2?1:-1;
      free(key,s*kick[0],.46+n*.25,(n===1?-1:1)*kick[1],(n+1)*1.3*s);
    }
  }
  function step(){
    if(!live||Replay.active||G.state==='settle'||live.run!==RUN?.demolition)return;
    for(const {key,rider,direct,source,force,loose,surface} of live.impacts){
      if((direct||live.loose.has(source))&&force>=320){
        if(key==='trip'||key.startsWith('tile'))trip(key);
        if(key==='pier'||key.startsWith('sign')||key.startsWith('wing'))collapse();
      }
      // Reject resting stacks. Their combined weight can exceed the force
      // threshold even with no impact. Require 2 m/s before contact.
      if(!loose||force<470||!(live.speedSquared.get(key)>2**2))continue;
      // The initial contact can persist over several solver steps. Only
      // a moving piece, after release, can deliver a second blow.
      if(rider&&!G.riderAttached&&G.simT-live.loose.get(key)>.09&&!live.run.paid.has('return:'+key)){
        live.run.hitBy.push(key);
        award('return:'+key,key,key==='ball'?'Wrecking ball hit':'Debris hit',key==='ball'?900:350);
      }
      if(!direct&&!source&&surface){
        if(key.startsWith('load'))award('cargo',key,chainSets[live.run.id].cargo,400);
        if(key.startsWith('sign'))award('sign',key,'Sign down',300);
      }
    }
    live.impacts.length=0;
    for(let i=live.pending.length-1;i>=0;i--){
      const {at,key}=live.pending[i];if(G.simT<at)continue;
      live.pending.splice(i,1);
      const s=Number(key.at(-1))-1.5;
      free(key,s*.88,-1.4,.4,s*.8);
    }
  }
  function report(){
    const r=RUN?.demolition;if(!r)return '';
    if(!r.events.length)return '<p class="lane-score">No chain · Aim straight at the striped beam and stay in the cart.</p>';
    return '<details class="ff-claim"><summary><b>'+chainSets[r.id].name+' · '+r.best+' linked</b> · +'+fmt(r.points)+' pts</summary><div class="bill-list">'+
      r.events.map(e=>'<div><span>'+e.name+' ×'+e.mult+'</span><b>+'+fmt(e.points)+'</b></div>').join('')+
      '<small>Each hit counts once. Link within 1.4 seconds for up to 5×.</small></div></details>';
  }
  return {arm,setup,beforeStep,contact,step,report,sets:chainSets,get rig(){return live?.group}};
})();
