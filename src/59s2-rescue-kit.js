// Crash & Rescue. The planner samples the recorded pose clock, then materializes
// the chosen equipment in the duplicate world only. The original stays untouched.
const RescueKit=(()=>{
  const KEY='ff-crash-rescue-v1', BUDGET=6;
  const list=[
    {id:'mat',name:'Air mat',cost:2,w:3.8,d:3.6,h:.64,hard:.47,rebound:0,drag:5,tint:'#79f3cf',
     hint:'Cushions a landing. Center it on the first impact.',art:'M3 14l13-6 13 6-13 6zM3 14v5l13 6 13-6v-5M16 20v5M11 11l13 5'},
    {id:'net',name:'Net',cost:3,w:5,d:4,h:2.6,hard:.36,rebound:.04,drag:17,tint:'#80d5ff',
     hint:'Catches a fall high above obstacles. Set it just before impact.',art:'M4 6v21M28 6v21M4 8Q16 26 28 8M4 14Q16 32 28 14M10 14v6M16 17v6M22 14v6'},
    {id:'foam',name:'Foam',cost:1,w:3.6,d:3.1,h:3,drag:3.5,tint:'#eee7ff',
     hint:'A spray slows the rider. Layer it over a mat or net.',art:'M7 30v-8l-3-3 4-4 4 4-2 3v8M11 15q4-9 13-7M18 13h1m6 2h1m-5 5h1M15 6h1m11 5h1'},
    {id:'spring',name:'Trampoline',cost:2,w:3.5,d:3.5,h:1,hard:.42,rebound:.83,drag:0,tint:'#ffbd59',
     hint:'Bounces you over trouble. Plan the second landing too.',art:'M3 20c0-5 26-5 26 0s-26 5-26 0M6 22v6m20-6v6M16 13V3m-5 5 5-5 5 5'},
    {id:'van',name:'Rescue van',cost:4,w:5,d:2.6,h:2,hard:.32,rebound:.03,drag:14,tint:'#ff879a',
     hint:'The padded roof drives across your path at the selected time.',art:'M2 23V9h18v4h6l4 6v4h-3m-5 0H11m-6 0H2M11 12v8m-4-4h8M10 24a3 3 0 1 1-6 0 3 3 0 1 1 6 0M27 24a3 3 0 1 1-6 0 3 3 0 1 1 6 0'},
    {id:'duck',name:'Giant duck',cost:5,w:5.8,d:5.8,h:2.95,hard:.23,rebound:.08,drag:23,tint:'#ffe064',
     hint:'The giant inflatable cushions a wide area. Aim for its belly.',art:'M4 15q7 6 12 1a7 7 0 1 1 12-5l3 3-6 1q2 15-14 12Q1 25 4 15M23 9h.4M9 20q4 5 9 1'}
  ];
  const symbol=k=>`<svg viewBox="0 0 32 32" width="31" height="31" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="${k.art}"/></svg>`;
  const memory={};
  function records(){
    let data;
    try{data=JSON.parse(localStorage.getItem(KEY));}catch{}
    const all={};
    for(const id of Object.keys(COURSES)){
      const v=data?.[id];
      const valid=n=>Number.isSafeInteger(n)&&n>=0&&n<1e12?n:0;
      all[id]={score:Math.max(valid(v?.score),memory[id]?.score||0),stars:Math.max(Math.min(3,valid(v?.stars)),memory[id]?.stars||0)};
    }
    return all;
  }
  function outcome(points,damage,rescue) {
    const fraction=clamp((damage-rescue)/Math.max(1,damage),0,1);
    const stars=fraction>=.75?3:fraction>=.4?2:fraction>0?1:0;
    const bonus=Math.round(points*fraction);
    return {stars,bonus,score:stars?points+bonus:0};
  }
  function bank(id,result){
    const all=records(),p=all[id];
    const score=Math.max(result.score,p.score),stars=Math.max(result.stars,p.stars);
    const record=score>p.score;
    if(record||stars>p.stars){
      all[id]=memory[id]={score,stars};
      try{localStorage.setItem(KEY,JSON.stringify(all));}
      catch{return 'Best this session · '+fmt(score);}
    }
    return (record?'New best':'Course best')+' · '+fmt(score);
  }
  const ribbon=n=>'★'.repeat(n)+'☆'.repeat(3-n);
  const menu=document.createElement('dialog');
  menu.id='rk-brief';menu.setAttribute('aria-labelledby','rk-title');document.body.append(menu);
  menu.addEventListener('keydown',e=>e.stopPropagation());
  function open(start){
    if(G.state!=='title'||menu.open)return;
    const all=records(),p=all[Home.course.id],total=Object.values(all).reduce((a,r)=>a+r.stars,0);
    menu.innerHTML=`<header><div><small>Two takes · One rider</small><h2 id="rk-title">Crash &amp; Rescue</h2></div><button data-back>Back</button></header>
      <div class="rk-track"><b>${Home.course.name}</b><div>${ribbon(p.stars)} &nbsp; Best ${fmt(p.score)}</div></div>
      <ol><li><b>Crash for points</b>Charge to about 80% and bail on orange. The rougher the ride, the bigger the opportunity.</li>
      <li><b>Plan the save</b>Choose Plan rescue on the report. Spend up to six tokens on gear along the red path.</li>
      <li><b>Beat your own crash</b>Steer and brace on green. Prevent half the damage to add 50% to your course score. You must improve to qualify.</li></ol>
      <footer><span>${total} / ${Object.keys(all).length*3} stars<br>across all courses</span><button class="rk-go" id="rk-launch">Start crash</button></footer>`;
    menu.querySelector('[data-back]').onclick=()=>menu.close();
    $('rk-launch').onclick=()=>{menu.close();start();};
    menu.showModal();$('rk-launch').focus();
  }
  function menuPad(pad,pressed,just) {
    UI.pad(pad,pressed,just);
    if(just(0)) UI.press();
    else if(just(1)||just(9))menu.close();
  }
  function install(host,leave,deploy){
    const node=document.createElement('div');
    node.id='rk-editor';node.hidden=true;
    node.innerHTML=`<div class="rk-board"><header><div><small>Take 2 · ${BUDGET} tokens per rescue</small><h2>Plan the save</h2></div><button id="rk-back">Report</button></header>
    <div class="rk-grid">
      <section><div class="rk-legend"><b>Original flight</b><span>◆ Impact</span></div>
        <canvas id="rk-route" width="880" height="340" aria-label="Flight timeline. Drag left or right to position equipment, or use the time slider below."></canvas>
        <label for="rk-time">Along path <output id="rk-t"></output></label>
        <input type="range" id="rk-time" min="0" max="4" step=".05" aria-label="Position along original flight">
        <label for="rk-side">Side offset <output id="rk-x"></output></label>
        <input type="range" id="rk-side" min="-4" max="4" step=".25" aria-label="Side offset in metres">
        <div class="rk-row"><button id="rk-first">First hit</button><button id="rk-peak">Worst hit</button><button id="rk-undo">Undo</button></div>
      </section>
      <section><div class="rk-legend"><b>Rescue gear</b><output id="rk-left"></output></div>
        <div class="rk-items">${list.map((k,i)=>`<button data-kit="${i}" style="--rk:${k.tint}">${symbol(k)}<b>${k.name}</b><i>${k.cost}</i></button>`).join('')}</div>
        <div id="rk-tip" role="status"></div>
        <div class="rk-row"><button id="rk-place">Place air mat</button><button id="rk-run" class="rk-go">Rescue</button></div>
      </section>
    </div></div>`;
    host.append(node);
    $('rk-back').onclick=leave;
    $('rk-run').onclick=()=>deploy(plan.items.slice());
    $('rk-undo').onclick=()=>{plan.items.pop();refresh();};
    $('rk-first').onclick=()=>snap(plan.first);
    $('rk-peak').onclick=()=>snap(plan.peak);
    for(const b of node.querySelectorAll('[data-kit]')) b.onclick=()=>{plan.sel=+b.dataset.kit;if(plan.anchor!=null)snap(plan.anchor);else refresh();};
    for(const id of ['rk-time','rk-side'])$(id).oninput=()=>{plan.anchor=null;refresh();};
    $('rk-place').onclick=()=>{
      if(!plan.item||blocked(plan.item))return;
      plan.items.push(plan.item);refresh(true);
      if($('rk-place').disabled)$('rk-run').focus({preventScroll:true});
    };
    const route=$('rk-route');
    function drag(e){
      const r=route.getBoundingClientRect();plan.anchor=null;
      $('rk-time').value=clamp((e.clientX-r.left)/r.width,0,1)*4; refresh();
    }
    route.onpointerdown=e=>{e.preventDefault();route.setPointerCapture(e.pointerId);drag(e);};
    route.onpointermove=e=>{if(route.hasPointerCapture(e.pointerId))drag(e);};
  }
  let plan=null;
  const side=(n)=>n===0?'Center':Math.abs(n)+' m '+(n<0?'left':'right');
  const left=()=>BUDGET-plan.items.reduce((a,v)=>a+v.k.cost,0);
  function snap(t){
    // A high rescue surface meets the fall before the rider hits pavement.
    // Snap to that crossing. Manually dragged positions stay where selected.
    plan.anchor=t;
    const k=list[plan.sel];
    if(k.h>1&&k.id!=='foam'){
      const top=surface(plan.read(t))+k.h+.38;
      for(let s=t;s>Math.max(0,t-.5);s-=.025){
        if(plan.read(s).y>=top){t=s;break;}
      }
    }
    $('rk-time').value=t;$('rk-side').value=0;refresh();
  }
  function edit(s,read){
    const path=Array.from({length:81},(_,i)=>read(i/20));
    plan={first:clamp(s.firstHit,0,4),peak:clamp(s.peakTime,0,4),path,sel:0,items:s.items.slice(),read};
    $('rk-editor').hidden=false; $('rk-editor').scrollTop=0;
    snap(plan.first);$('rk-editor').querySelector('[data-kit]').focus({preventScroll:true});
  }
  function surface(p) {
    const y=groundAt(p.x,p.z);
    return Number.isFinite(y)&&y>-4?y:Math.max(0,p.y-1.2);
  }
  function blocked(item){
    const {k,x,z}=item;
    if(left()<k.cost)return 'Not enough tokens. Undo or start the rescue.';
    if(plan.items.some(q=> (q.k.id==='foam')===(k.id==='foam')&&Math.abs(q.x-x)<(q.k.w+k.w)*.46&&Math.abs(q.z-z)<(q.k.d+k.d)*.46))
      return 'Gear here already. Move along the path or try foam.';
    return '';
  }
  function refresh(placed=false){
    const k=list[plan.sel],t=+$('rk-time').value,offset=+$('rk-side').value;
    const p=plan.read(t);p.x-=offset;
    const item=plan.item={k,t,offset,x:p.x,z:p.z,y:surface(p)};
    const remaining=left(),problem=blocked(item);
    $('rk-t').textContent=t.toFixed(2)+' s';
    $('rk-x').textContent=side(offset);
    $('rk-left').textContent=remaining+' / '+BUDGET+' left';
    $('rk-undo').disabled=!plan.items.length;
    $('rk-place').disabled=!!problem;
    $('rk-place').textContent='Place '+k.name.toLowerCase();
    $('rk-run').textContent=plan.items.length?'Start rescue':'Skip gear →';
    $('rk-tip').textContent=placed?'Placed '+plan.items.map(q=>q.k.name).join(' + ')+'. '+(remaining?'Add gear or start the rescue.':'Ready for take two!'):problem||k.hint;
    for(const btn of $('rk-editor').querySelectorAll('[data-kit]')){
      const i=+btn.dataset.kit;
      btn.setAttribute('aria-pressed',i===plan.sel);
      btn.disabled=list[i].cost>remaining;
    }
    draw(t,item,!!problem);
  }
  function draw(t,item,blocked){
    const ctx=$('rk-route').getContext('2d'),w=880,h=340,high=Math.max(3,...plan.path.map(p=>p.y))+1;
    const low=Math.min(...plan.path.map(surface),0)-.5;
    const x=s=>15+(w-30)*s/4,y=p=>h-40-(p-low)/(high-low)*(h-62);
    ctx.fillStyle='#07172b';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#193756';ctx.lineWidth=1;
    for(let i=0;i<10;i++){
      ctx.beginPath();ctx.moveTo(0,i*34);ctx.lineTo(w,i*34);ctx.moveTo(x(i*.5),0);ctx.lineTo(x(i*.5),h);ctx.stroke();
    }
    function line(read,color,fill=false){
      ctx.strokeStyle=color;ctx.lineWidth=5;ctx.beginPath();
      plan.path.forEach((p,i)=>ctx.lineTo(x(i/20),y(read(p))));
      ctx.stroke();
      if(fill){ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.fillStyle='#1c3850';ctx.fill();}
    }
    line(surface,'#3d607a',true);line(p=>p.y,'#ff7a8e');
    for(const s of [plan.first,plan.peak]){
      const dx=x(s),dy=y(plan.read(s).y);
      ctx.fillStyle='#ff879a';ctx.beginPath();ctx.moveTo(dx-13,dy);ctx.lineTo(dx,dy-13);ctx.lineTo(dx+13,dy);ctx.lineTo(dx,dy+13);ctx.fill();
    }
    ctx.fillStyle='#d5edff';ctx.font='bold 25px Inter';ctx.textAlign='center';
    for(let i=0;i<=4;i++)ctx.fillText(i+'s',clamp(x(i),25,w-25),h-9);
    function mark(q,i){
      const dx=x(q.t),dy=y(q.y+q.k.h);
      ctx.globalAlpha=i?1:.66;ctx.lineWidth=5;ctx.strokeStyle=ctx.fillStyle=q.k.tint;
      ctx.fillRect(dx-25,dy,50,10);
      ctx.beginPath();ctx.moveTo(dx,dy);ctx.lineTo(dx,y(q.y));ctx.stroke();
      if(i){
        const top=clamp(dy-24-i*3,20,h-40);
        const both=plan.items.some((p,j)=>j!==i-1&&Math.abs(p.t-q.t)<.16);
        const cx=both?clamp(dx+(q.k.id==='foam'?22:-22),19,w-19):dx;
        ctx.beginPath();ctx.arc(cx,top,18,0,Math.PI*2);ctx.fill();ctx.fillStyle='#09152e';ctx.fillText(i,cx,top+8);
      }
      ctx.globalAlpha=1;
    }
    if(!blocked)mark(item,0);
    plan.items.forEach((q,i)=>mark(q,i+1));
    ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.setLineDash([8,7]);ctx.beginPath();ctx.moveTo(x(t),0);ctx.lineTo(x(t),h-35);ctx.stroke();ctx.setLineDash([]);
  }

  // Equipment uses only rider collision masks. Obstacles and the old cart
  // continue their original trajectories. The van crosses the selected point
  // on the original clock, so a deflected rider can still miss it.
  function vanX(item,time){return item.x-2.6*clamp(time-item.t,-1.6,1.6);}
  function model(q){
    const group=new THREE.Group(),{id,w,h,d}=q.k;
    const ink=0x152741,white=0xf3fbfe,red=0xff455a,mint=0x4fe8b1,orange=0xff8838,yellow=0xffc52d;
    const materials=new Map();
    function mesh(geo,x,y,z,c) {
      if(!materials.has(c))materials.set(c,new THREE.MeshStandardMaterial({color:c,roughness:.68}));
      const m=new THREE.Mesh(geo,materials.get(c));m.position.set(x,y,z);
      group.add(m);return m;
    }
    const box=(x,y,z,a,b,c,col)=>mesh(new THREE.BoxGeometry(a,b,c),x,y,z,col);
    const ball=(x,y,z,a,b,c,col)=>{const m=mesh(new THREE.SphereGeometry(1,18,12),x,y,z,col);m.scale.set(a,b,c);return m;};
    const tire=(x,y,z,r,s,col)=>mesh(new THREE.CylinderGeometry(r,r,s,16),x,y,z,col);
    const ring=(y,r,s,col)=>{const m=mesh(new THREE.TorusGeometry(r,s,8,32),0,y,0,col);m.rotation.x=Math.PI/2;return m;};
    const cross=(y,c)=>{box(0,y,0,1.4,.03,.42,c);box(0,y+.005,0,.42,.03,1.4,c);};
    if(id==='mat'){
      box(0,h*.5,0,w-.2,h,d-.2,0x098c80);
      box(0,h,0,w-.28,.07,d-.32,mint);
      for(const i of [-1,1]){
        box(0,h*.58,i*(d/2-.08),w,.39,.24,0x12b69d);
        box(i*(w/2-.08),h*.58,0,.24,.39,d-.1,0x12b69d);
        for(const s of [-1,1])box(i*w*.36,h*.5,s*(d/2-.08),.18,.47,.28,white);
      }
      cross(h+.045,white);
    }else if(id==='net'){
      for(const i of [-1,1]){
        box(i*w*.5,h,0,.15,.15,d,0x4388ff);box(0,h,i*d*.5,w,.15,.15,0x4388ff);
        for(const s of [-1,1]){
          box(i*w*.5,h*.5,s*d*.5,.12,h,.12,ink);
          box(i*w*.5,h-.2,s*d*.5,.21,.54,.21,yellow);
        }
      }
      for(let i=-6;i<=6;i++)box(i*w/14,h,0,.028,.027,d,0xa0eaff);
      for(let i=-5;i<=5;i++)box(0,h,i*d/12,w,.027,.028,0xa0eaff);
    }else if(id==='foam'){
      for(const i of [-1,1]){
        const base=i*(w/2+.06);
        box(base,.2,0,.34,.4,.8,ink);
        box(base,.39,0,.38,.13,.85,orange);
        tire(base,.62,0,.175,.44,0x829ed3).rotation.z=.46*i;
      }
      q.bubbles=[];
      for(let i=0;i<32;i++){
        const m=ball(0,0,0,.1,.1,.1,i%2?white:0xafdeff);
        q.bubbles.push(m);
      }
    }else if(id==='spring'){
      for(let i=0;i<8;i++)tire(1.48*Math.cos(i*Math.PI/4),h*.5,1.48*Math.sin(i*Math.PI/4),.058,h,0x8292a6);
      tire(0,h-.05,0,w*.45,.09,ink);
      ring(h,1.60,.146,orange);ring(h+.006,.86,.022,white);
      for(let i=0;i<2;i++)box(0,h+.008,0,.095,.009,1.03,yellow).rotation.y=i*Math.PI/2+.78;
    }else if(id==='van'){
      box(0,.96,0,w-1,.99,d-.22,white);
      box(.51,1.34,0,w-1.11,1.06,d-.24,white);
      box(-1.96,.79,0,1.04,.64,d-.29,red);
      box(-1.32,1.36,0,1.25,.66,d-.31,ink);
      box(0,h-.1,0,w,.21,d,mint);
      cross(h+.025,white); q.wheels=[];
      for(const i of [-1,1]){
        box(.65,.89,i*(d/2-.1),3.64,.15,.04,red);
        box(.83,1.39,i*(d/2-.1),.67,.22,.04,red);
        box(.83,1.39,i*(d/2-.1),.22,.67,.047,red);
        box(-2.49,.9,i*.8,.1,.2,.42,yellow);
        box(-1.47,1.78,i*.62,.44,.19,.52,i===1?red:0x267bff);
        for(const x of [-1.55,1.59]){
          tire(x,.43,i*1.14,.44,.25,ink).rotation.x=Math.PI/2;
          tire(x,.43,i*1.27,.23,.03,white).rotation.x=Math.PI/2;
          q.wheels.push(box(x,.43,i*1.29,.06,.38,.02,ink));
        }
      }
    }else{
      ball(0,1.48,0,2.9,1.48,2.9,yellow);
      ring(1.2,2.83,.16,orange);
      ball(1.64,3.1,.16,1.04,1.13,.98,yellow);
      ball(1.22,2.84,-.72,.7,.22,.81,orange);
      for(const i of [-1,1]){
        ball(1.64+i*.51,3.42,-.56,.21,.27,.2,white);
        ball(1.57+i*.51,3.45,-.68,.11,.16,.12,ink);
        ball(i*1.28,1.7,-2.08,1.02,.53,.41,0xffe659).rotation.z=i*.32;
      }
      ball(1.73,4.01,.13,.92,.16,.92,ink);
      ball(1.73,4.13,.13,.75,.32,.75,white);
      box(1.73,4.15,-.59,.43,.14,.075,red);
      box(1.73,4.15,-.59,.14,.43,.08,red);
    }
    group.position.set(q.x,q.y,q.z);scene.add(group);return group;
  }
  const riderMask=()=>groups(GRP.WORLD,GRP.RIDER);
  function attach(b,items){
    b.devices=[];b.cushions=new Map();
    for(const item of items){
      const q={...item},k=q.k;
      b.devices.push(q);
      q.group=model(q);
      if(k.id==='foam')continue;
      const van=k.id==='van';
      const body=van?RAPIER.RigidBodyDesc.kinematicPositionBased():RAPIER.RigidBodyDesc.fixed();
      q.body=b.copy.createRigidBody(body.setTranslation(van?vanX(q,0):q.x,q.y,q.z));
      const cd=k.id==='spring'?RAPIER.ColliderDesc.cylinder(.075,k.w*.5):
        k.id==='duck'?RAPIER.ColliderDesc.cylinder(.15,k.w*.45):
        RAPIER.ColliderDesc.roundCuboid(k.w*.5-.05,.07,k.d*.5-.05,.05);
      const half=k.id==='spring'?.075:k.id==='duck'?.15:.12;
      const c=b.copy.createCollider(cd.setTranslation(0,k.h-half,0)
        .setFriction(k.id==='net'?1.2:.58).setCollisionGroups(0)
        .setRestitution(k.rebound).setRestitutionCombineRule(k.rebound?RAPIER.CoefficientCombineRule.Max:RAPIER.CoefficientCombineRule.Min)
        .setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(1),q.body);
      q.collider=c;b.cushions.set(c.handle,q);
    }
    paint(b);
  }
  function remove(b){
    for(const q of b?.devices||[]){
      const mats=new Set();
      q.group.removeFromParent();
      q.group.traverse(o=>{if(o.isMesh){o.geometry.dispose();mats.add(o.material);}});
      mats.forEach(m=>m.dispose());
    }
    if(b)b.devices=null;
    plan=null;
  }
  function paint(b){
    for(const q of b.devices||[]){
      if(q.wheels){
        q.group.position.x=vanX(q,b.t);
        for(const w of q.wheels)w.rotation.z=-q.group.position.x/.43;
      }
      if(q.bubbles)q.bubbles.forEach((m,i)=>{
        const f=(i/32+(settings.motion?0:b.t*1.4))%1;
        m.position.set((i%2?1:-1)*(1.83-3.5*f),.69+f*(1-f)*8.7,Math.sin(6.94*i)*f*1.4);
        m.scale.setScalar(.055+.115*f);
      });
      if(q.hit!=null&&!settings.motion&&!q.wheels&&!q.bubbles){
        q.group.scale.y=1-.11*Math.sin(clamp((b.t-q.hit)*3.9,0,1)*Math.PI);
      }
    }
  }
  function contact(b,device){
    if(device.hit!=null)return;
    device.hit=b.t;UI.sound('step');
    $('rk-contact').textContent='✓ '+device.k.name;
  }
  function step(b,dt){
    if(!b.devices?.length)return;
    for(const q of b.devices){
      const k=q.k,van=k.id==='van',foam=k.id==='foam';
      const x=van?vanX(q,b.t+dt):q.x;
      if(van)q.body.setNextKinematicTranslation({x,y:q.y,z:q.z});
      const top=q.y+k.h, radius=k.w*(k.id==='duck'?.45:.5);
      const beneath=p=>Math.abs(p.x-x)<radius+.12&&Math.abs(p.z-q.z)<k.d*.5+.12;
      // Don't create an intersecting platform inside the ragdoll at release.
      // It arms on an unobstructed frame and only reacts to the rider.
      if(!foam&&!q.armed){
        if(ORDER.some(key=>{const p=b.rider[key].translation();return beneath(p)&&Math.abs(p.y-top)<.55;}))continue;
        q.collider.setCollisionGroups(riderMask());q.armed=true;
      }
      if(!k.drag)continue;
      // Foam jets and the cushion above each soft surface slow the incoming
      // mass. The Rapier contact itself supplies support and rebound.
      const drag=Math.exp(-k.drag*dt);
      for(const key of ORDER){
        const body=b.rider[key],p=body.translation();
        if(!beneath(p)||p.y>top+(foam?0:.36)||p.y<(foam?q.y:top-.02))continue;
        if(k.id==='duck'&&Math.hypot(p.x-x,p.z-q.z)>radius)continue;
        if(foam)contact(b,q);
        const v=body.linvel();
        body.setLinvel({x:v.x*drag,y:v.y<0?v.y*drag:v.y,z:v.z*drag},true);
      }
    }
  }
  function floor(b,x,z,t){
    let y=groundAt(x,z);
    for(const q of b.devices){
      if(!q.armed)continue;
      const cx=q.wheels?vanX(q,b.t+t):q.x;
      if(Math.abs(x-cx)>q.k.w*.5||Math.abs(z-q.z)>q.k.d*.5)continue;
      if(q.k.id==='duck'&&Math.hypot(x-cx,z-q.z)>q.k.w*.45)continue;
      y=Math.max(y,q.y+q.k.h);
    }
    return y;
  }
  function result(b,s){
    const points=s.score;
    const {stars,bonus,score}=outcome(points,s.damage,b.damage);
    const best=bank(activeCourse.id,{stars,score});
    const el=$('rk-result');
    el.hidden=false;
    const hits=b.devices?.filter(q=>q.hit!=null)||[];
    el.innerHTML=`<div><b>${score?fmt(score)+' pts':'No combined score'}</b> <span>${ribbon(stars)}</span></div>
      <small>${score?fmt(points)+' crash + '+fmt(bonus)+' saved':'Reduce damage to qualify'} · ${best}</small>${s.items.length?`<small>${hits.length?hits.map(q=>q.k.name).join(' + ')+' connected':'Missed the gear. Move it closer to your landing.'}</small>`:''}`;
  }

  const css=document.createElement('style');
  css.textContent=`
    #rk-brief,#rk-editor .rk-board{box-sizing:border-box;margin:auto;background:radial-gradient(110% 100% at 15% -23%,#1b5852,#112238 55%,#0b172a);box-shadow:0 20px 70px #0007;border-radius:18px;color:#f3fcff;border:1px solid #4a7890;font:600 15px/1.35 Inter,sans-serif;padding:clamp(12px,2.2vw,22px)}
    #rk-brief{width:min(480px,95vw);max-height:95dvh;overflow:auto;overscroll-behavior:contain}
    #rk-brief::backdrop{background:#081020c9}
    #rk-brief header,#rk-brief footer,#rk-editor :is(header,.rk-row,label,.rk-legend){display:flex;gap:7px;align-items:center;justify-content:space-between}
    #rk-brief small,#rk-editor small{text-transform:uppercase;letter-spacing:.09em;font-weight:800;color:#8ef7dc;font-size:11px}
    #rk-brief h2,#rk-editor h2{color:white;font:400 clamp(17px,4.9vw,26px)/1.17 Bungee,sans-serif;margin:4px 0;text-align:left}
    #rk-brief button{border-radius:9px;border:1px solid #6684a5;background:#20324d;color:#fbfdff;cursor:pointer;padding:10px 14px;min-height:43px;font:800 14px Inter}
    #rk-brief button:focus-visible{outline:3px solid #ffe57e;outline-offset:3px}
    #rk-brief .rk-track{border-left:4px solid #ffca54;border-radius:5px;background:#1c3850;padding:10px 13px;margin:15px 0}
    #rk-brief .rk-track b{font-size:17px}
    #rk-brief .rk-track div,#rk-result span{color:#ffd963;font-weight:800}
    #rk-brief ol{list-style:none;padding:0;counter-reset:brief}
    #rk-brief li{font:500 14px/1.4 Inter;color:#d7e5f9;padding-left:42px;margin:15px 0;position:relative}
    #rk-brief li b{font-weight:800;font-size:15px;color:white;display:block}
    #rk-brief li::before{counter-increment:brief;content:counter(brief);font:400 16px/32px Bungee,sans-serif;background:#234959;color:#8ff3d8;text-align:center;border-radius:50%;width:32px;height:32px;position:absolute;left:0;top:3px}
    #rk-brief footer{padding-top:14px;border-top:1px solid #274767;font-size:13px;color:#a8c0d8}
    #dt-game #rk-run,#rk-brief #rk-launch,#dt-game #rk-edit{background:#8df3d5;color:#071b2a;border-color:#bdffeb}
    #rk-brief #rk-launch{font:400 15px Bungee;box-shadow:0 4px #248880}
    #rk-editor{position:absolute;inset:0;display:flex;align-items:safe center;justify-content:center;overflow:auto;overscroll-behavior:contain;padding:8px;background:#030c1dcf;touch-action:pan-y}
    #rk-editor .rk-board{width:min(100%,860px);margin:auto}
    #rk-editor .rk-grid{display:grid;grid-template-columns:1.03fr 1fr;gap:15px}
    #rk-editor section{min-width:0;display:flex;flex-direction:column;align-items:stretch}
    #rk-editor .rk-legend{margin:13px 0 7px;font-size:14px}
    #rk-editor .rk-legend span{color:#ff94a3;font-size:13px}
    #rk-editor canvas{width:100%;height:auto;border:1px solid #3a526c;border-radius:9px;touch-action:none;cursor:crosshair}
    #rk-editor label{margin-top:5px;font-size:13px}
    #rk-editor input{display:block;margin:0;width:100%;height:31px;accent-color:#8df3d5;cursor:pointer}
    #rk-editor output{color:#a5dcff;font-weight:800;font-size:13px}
    #rk-editor #rk-left{color:#ffe391}
    #rk-editor .rk-row{margin-top:auto}
    #rk-editor .rk-row button{flex:1;padding:6px}
    #rk-editor .rk-items{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
    #rk-editor .rk-items button{border:1px solid #365779;position:relative;display:grid;align-content:center;justify-items:center;gap:6px;margin:0;min-width:0;min-height:79px;padding:8px 1px;background:#172d49}
    #rk-editor .rk-items b{font-size:clamp(11px,3vw,13px);font-weight:800}
    #rk-editor .rk-items svg{color:var(--rk)}
    #rk-editor .rk-items i{font:800 12px/18px Inter;background:#ffe391;width:18px;border-radius:9px;position:absolute;right:5px;top:5px;color:#0c1e39}
    #rk-editor #rk-tip{margin:12px 0;line-height:1.37;min-height:2.8em;font-size:14px;color:#d2e6fa}
    #rk-editor .rk-items [aria-pressed=true]{border-color:var(--rk);background:#22485a;box-shadow:inset 0 0 0 1px var(--rk)}
    #rk-editor button:disabled{opacity:.52;cursor:default}
    #dt-game #rk-place{background:#ffc74d;color:#201702;border-color:#ffe7a5}
    #dt-game #rk-edit{display:block;margin-top:6px}
    #rk-contact:not(:empty){display:block;margin-top:2px;color:#8ef7dc;font-size:12px}
    #rk-result{margin:10px 0 4px;border:1px solid #245269;background:#102d40;line-height:1.65;padding:8px;border-radius:8px}
    #rk-result b{font:400 18px Bungee,sans-serif;color:#8df3d5}
    #rk-result small{display:block;font:600 13px/1.45 Inter;color:#d8eeff}
    #dt-game #rk-plans{background:#274557}
    #dt-top aside{display:flex;flex-direction:column;align-items:stretch}
    @media(max-width:650px){
      #rk-editor .rk-grid{grid-template-columns:1fr;gap:0}
      #rk-editor .rk-items button{min-height:58px;padding:6px 1px;gap:3px}
      #rk-editor #rk-tip{font-size:13px;margin:7px 0}
      #rk-editor h2{font-size:18px}
      #rk-editor .rk-items svg{width:27px;height:27px}
      #rk-editor .rk-row button{font-size:12px}
      #rk-editor .rk-legend{margin:8px 0 5px}
      #rk-editor .rk-row{padding-top:3px}
      #rk-editor input{height:27px}
      #rk-editor .rk-items i{right:3px;top:3px}
      #rk-editor :is(label,output){font-size:12px}
    }
    @media(max-width:579px) and (max-height:650px){
      #rk-editor .rk-board{padding:9px}
      #rk-editor header small{display:none}
      #rk-editor canvas{height:70px}
      #rk-editor .rk-legend{margin:4px 0}
      #rk-editor #rk-tip{margin:5px 0}
    }
    @media(max-height:525px) and (min-width:580px){
      #rk-editor{padding:4px}
      #rk-editor .rk-grid{grid-template-columns:1fr 1fr;gap:10px}
      #rk-editor .rk-board{padding:8px 11px}
      #rk-editor header small{display:none}
      #rk-editor h2{font-size:17px}
      #rk-editor .rk-legend{margin:2px 0}
      #rk-editor .rk-row button,#rk-editor header button{min-height:33px;font-size:12px;padding:5px 8px}
      #rk-editor .rk-items button{min-height:55px;gap:3px;padding:5px 1px}
      #rk-editor #rk-tip{font-size:12px;margin:5px 0}
      #rk-editor canvas{max-height:107px}
      #rk-editor input{height:22px}
      #rk-editor .rk-items svg{width:27px;height:27px}
      #rk-editor .rk-items b{font-size:11px}
      #rk-result{padding:3px;margin:3px}
      #rk-result b{font-size:14px}
    }
  `;
  document.head.append(css);
  return {install,open,menuPad,get menuOpen(){return menu.open;},edit,attach,remove,paint,step,floor,contact,result};
})();
