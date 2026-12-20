// FF TV · a local, seven-day sports desk. Each package contains measured positions
// and cart orientation only. No physics world, sound samples, names or image data.
const BadTV=(()=>{
  const KEY='ff-tv-v1', WEEK=7*24*60*60*1000, LIMIT=12, TICKS=55;
  const STRIDE=7+ORDER.length*3, N=TICKS*STRIDE, SIZE=Math.ceil(N*2/3)*4;
  const rides=['cart','wheelchair','chair','wagon','gurney','scooter'];
  const sponsors=[
    ['DENTAL EXPRESS','Two minutes to closing. Plenty of time.','#97ecdd','DE'],
    ['FLEXI CAST','Now available in his and hers.','#ffc54a','FX'],
    ['SIR CRUNCH','The only cereal with a deductible.','#ff9da3','SC'],
    ['BEND & BEND','Attorneys at fall. We saw the tape.','#85ceff','BB'],
    ['ZIPPER PANTS','Skip the scissors at the ER.','#ffce62','ZP'],
    ['UNCLE AL’S MATS','You missed us. Again.','#94ebcd','AM']
  ];
  let memory=[],fallback=false;
  function valid(r) {
    return r&&Number.isSafeInteger(r.date)&&r.date<=Date.now()&&Date.now()-r.date<WEEK&&
      typeof r.course==='string'&&Object.hasOwn(COURSES,r.course)&&rides.includes(r.ride)&&
      typeof r.safe==='boolean'&&typeof r.missed==='boolean'&&Number.isSafeInteger(r.score)&&r.score>=0&&r.score<=(r.safe?100:1e12)&&
      Number.isFinite(r.length)&&r.length>=.1&&r.length<=4.1&&
      Number.isSafeInteger(r.hits)&&r.hits>=0&&r.hits<=10000&&
      Number.isInteger(r.fun)&&r.fun>=0&&r.fun<=9999&&
      typeof r.data==='string'&&r.data.length===SIZE&&/^[A-Za-z0-9+/]+={0,2}$/.test(r.data);
  }
  const stat=(v,limit)=>Number.isFinite(v)&&v>=0&&v<=limit?v:0;
  // Store only a roster key and small counts. Older recordings continue to
  // use the anonymous interview and the original headline desk.
  const interviews={
    classic:['I used to be the only one doing this.','Same old job. New dents.','Keep the original parts, please.'],
    zero:['That’s how we park at the county fair.','I could do that blindfolded. Might’ve just done it.','Ma, did you get the whole thing?'],
    punk:['That was the sound check.','Tell the front row I want my boot back.','I usually get caught when I stage dive.'],
    crew:['I have a form for this. Several, actually.','That is exactly why I put up the sign.','Please initial next to the dent.'],
    gram:['Move over, I can do better.','I’ve taken worse hits on bingo night.','Somebody save my seat. I’m going again.'],
    pops:['That slope used to be steeper.','Hand me a wrench and give me a minute.','I told them to check that angle.'],
    disco:['I landed on the beat. Check the tape.','That was my good side until just now.','Hit the lights. I’ve got an encore.'],
    meshy:['Do I still get the free shirt?','I was waving at my ride home.','Can I get a copy for the guys at work?'],
    patient:['Leave the wristband on. I’ll be back.','I know a shortcut to the waiting room.','Tell the night shift I said hi.']
  };
  function previousVisit(r,clips){
    return clips.filter(x=>x.course===r.course&&x.safe===r.safe&&x.date<r.date)
      .sort((a,b)=>b.date-a.date)[0];
  }
  function deskCall(r,previous){
    if(r.safe||r.missed)return;
    if(r.tier>=5)return ['A compound fracture on the chart!','One frame was plenty, Kit.'];
    if(r.trick&&r.tier)return ['A scoring stunt and a fracture in one run!','We’ll put the points on the cast.'];
    if(r.targets>=3)return [fmt(r.targets)+' targets moved in one run!','They’re still looking for the first one.'];
    if(previous?.tier&&r.hits===0)return ['Back at the same venue and injury free!','I kept your usual room just in case.'];
    if(r.cost>=10000)return ['$'+fmt(r.cost)+' in property damage!','The receipt just came off the printer. It’s warm.'];
    if(r.tier)return ['That break earned a second look.','Our replay operator watched through his fingers.'];
    if(r.air>=1.7)return [r.air.toFixed(1)+' seconds in the air!','Long enough to change your mind.'];
  }
  function library(){
    if(fallback)return memory.filter(valid);
    try {
      const raw=localStorage.getItem(KEY);
      if(!raw||raw.length>175000)return [];
      const records=JSON.parse(raw);
      return Array.isArray(records)?records.slice(0,LIMIT).filter(valid).map(({course,date,safe,missed,ride,score,hits,fun,length,data,air,cost,at,force,spot,rider,tier,targets,trick})=>
        ({course,date,safe,missed,ride,score,hits,fun,length,data,
          rider:typeof rider==='string'&&Object.hasOwn(interviews,rider)?rider:undefined,tier:stat(tier,5),targets:stat(targets,1000),trick:trick===true,
          spot:Number.isInteger(spot)&&sponsors[spot]?spot:undefined,air:stat(air,120),cost:stat(cost,1e10),at:stat(at,length),force:stat(force,1e4)})):[];
    }catch{return [];}
  }
  function take(run) {
    const frames=run.frames;
    if(frames.length<3||run.end<.1||Tutorial.active||LaneParty.active||StuntSchool.current)return;
    const anchor=run.peak?.time??run.bestTrick?.time??run.end*.6;
    // Fit the worst fracture and the strongest hit into the same four
    // seconds when possible. The Impact Lab always seeks the real peak.
    const fracture=run.fracture, tier=fracture?.injury?.tier||0;
    const second=fracture?.time??run.bestTrick?.time;
    const paired=Number.isFinite(second)&&Math.abs(second-anchor)<=3.4;
    const lead=paired?clamp(anchor-2.3,Math.max(anchor,second)-3.7,Math.min(anchor,second)-.3):anchor-2.3;
    const start=Math.max(0,Math.min(run.end-4,lead));
    const length=Math.min(4,run.end-start);
    const raw=new Int16Array(N);
    let pos=0,last=0;
    const put=(v,scale=100)=>{raw[pos++]=clamp(Math.round(v*scale),-32767,32767);};
    const qa=new THREE.Quaternion(),qb=new THREE.Quaternion();
    for(let i=0;i<TICKS;i++) {
      const time=start+i*length/(TICKS-1);
      while(last<frames.length-2&&frames[last+1].time<time)last++;
      const a=frames[last],b=frames[last+1];
      const fraction=clamp((time-a.time)/Math.max(b.time-a.time,1e-6),0,1);
      const p=a.transforms,q=b.transforms;
      const vec=k=>{for(let j=0;j<3;j++)put(lerp(p[k+j],q[k+j],fraction));};
      vec(7);
      qa.fromArray(p,10).slerp(qb.fromArray(q,10),fraction);
      for(const v of qa.toArray())put(v,32767);
      for(let k=0;k<ORDER.length;k++)vec(14+k*7);
    }
    let data='';
    for (const byte of new Uint8Array(raw.buffer))data+=String.fromCharCode(byte);
    const score=run.safety?Math.max(0,Math.round(frames.at(-1).score)):Math.max(0,Math.round(run.total));
    const fun=Math.min(9999,Math.round((run.peak?.speed??0)*3+run.impacts.length*2+(run.bail&&run.bail.verdict!=='Perfect timing'?60:0)+
      (run.safety&&run.total===0?55:0)+(run.roll?.bank?50:0)));
    const entry={course:run.course,rider:run.rider,tier,targets:run.targets||0,trick:!!run.bestTrick,date:Date.now(),safe:run.safety,missed:run.safety&&run.total===0,ride:Vehicles.current.id,score,hits:run.injuries.length,fun,length,air:run.air||0,cost:run.cost||0,at:clamp(anchor-start,0,length),force:run.peak?.speed||0,data:btoa(data)};
    if(typeof RUN!=='undefined'&&RUN?.pressReceipt?.sponsorPay)entry.spot=PressClub.spot(RUN.pressReceipt.brand);
    if(!valid(entry))return;
    const recent=[entry,...library()];
    const keep=new Set([entry,...order(recent,false).slice(0,10),...order(recent,true).slice(0,2)]);
    memory=[...keep,...recent.filter(t=>!keep.has(t))].slice(0,LIMIT);
    try{localStorage.setItem(KEY,JSON.stringify(memory));}
    catch{fallback=true;}
  }
  function order(entries,fun){
    const metric=item=>fun?item.fun:item.missed?-1:(item.safe?item.score*500:item.score);
    return entries.slice().sort((a,b)=>metric(b)-metric(a)||b.date-a.date);
  }
  function decode(entry){
    try {
      const buf=Uint8Array.from(atob(entry.data),c=>c.charCodeAt(0));
      if(buf.byteLength!==2*N)return null;
      return new Int16Array(buf.buffer);
    }catch{return null;}
  }

  // Project the recorded ride into a compact telemetry display. No second
  // WebGL view, render targets or synchronous GPU readbacks are needed.
  const scratch=V3(),vector=V3(),cartQ=new THREE.Quaternion(),nextQ=new THREE.Quaternion();
  const gold='#ffce45',mint='#85f5ce',blue='#14335a',ink='#07192e';
  function ride(ctx,x,y,scale,q,id) {
    const project=(xx,yy,zz)=>{
      scratch.set(xx,yy,zz).applyQuaternion(q);
      return [x+scale*(scratch.z*.88+scratch.x*.48),y-scale*(scratch.y+scratch.z*.08-scratch.x*.13)];
    };
    const line=(nodes,color,width)=>{
      ctx.strokeStyle=color;ctx.lineWidth=Math.max(.9,scale*width);ctx.beginPath();
      nodes.forEach(v=>ctx.lineTo(...project(...v)));ctx.stroke();
    };
    const hoop=(x,y,z,r)=>{
      const [xx,yy]=project(x,y,z);
      ctx.beginPath();ctx.arc(xx,yy,scale*r,0,Math.PI*2);
      ctx.fillStyle=ink;ctx.fill();ctx.strokeStyle='#e2ebff';ctx.lineWidth=Math.max(1,scale*.029);ctx.stroke();
    };
    ctx.lineJoin='round';ctx.lineCap='round';
    for(const side of [-.28,.28]){
      const long=id==='gurney', caster=long?.65:.36, c=side<0?'#709cc6':'#d6edff';
      line([[side,.085,-caster],[side,.13,caster]],c,.042);
      line([[side,.11,-caster],[side,long?.78:.56,caster]],c,.036);
      hoop(side,.08,caster,.075);
      hoop(side,id==='wheelchair'?.28:.08,-caster,id==='wheelchair'?.28:.075);
      if(id==='cart'){
        line([[side,.96,-.52],[side,.46,-.43],[side,.46,.43],[side,.94,.46],[side,.94,-.52]],c,.041);
        for(let j=0;j<5;j++)line([[side,.46,-.36+j*.18],[side,.94,-.4+j*.19]],c,.014);
        line([[side,.65,-.46],[side,.65,.43]],c,.017);
      } else if(id==='scooter'){
        line([[side,.16,-.42],[side,.16,.45],[0,.95,.32],[side,.95,.32]],'#2ddbd0',.07);
        line([[side,.18,-.26],[side,.56,-.26],[side,.56,-.45],[side,.93,-.5]],c,.09);
      } else if(long){
        line([[side,.12,caster],[side,.78,-caster]],c,.04);
        line([[side,.8,-.92],[side,.8,.92]],gold,.14);
        if(side<0)line([[side,.8,-.75],[side,1.52,-.75],[side,1.52,-.57]],c,.037);
      } else if(id==='wagon'){
        line([[side,.43,-.6],[side,.43,.6]],'#fa6553',.37);
        line([[side,.47,.5],[side,.83,1.1]],gold,.05);
      } else {
        line([[side,.51,.36],[side,.51,-.25],[side,1.04,-.33]],mint,.11);
        line([[side,.51,-.25],[side,.12,-.36]],c,.044);
      }
    }
    if(id==='cart'){
      line([[-.28,.96,-.52],[.28,.96,-.52]],gold,.083);
      line([[-.28,.94,.46],[.28,.94,.46]],'#d6edff',.042);
      line([[-.28,.46,.43],[.28,.46,.43]],'#d6edff',.04);
    }
  }
  function text(ctx,words,x,y,size,color='#fff',max=800,bold=true) {
    ctx.font=bold?size+'px Bungee,system-ui':'800 '+size+'px Inter,sans-serif';
    ctx.fillStyle=color;ctx.fillText(words,x,y,max);
  }
  function grid(ctx,w,h,ox=0,oy=0){
    // Every redraw starts from the same pen settings. A prior cart frame
    // uses round caps, which otherwise change the grid on a rewind.
    ctx.lineJoin='miter';ctx.lineCap='butt';ctx.textAlign='left';
    ctx.fillStyle=ink;ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#33517680';ctx.lineWidth=1;ctx.beginPath();
    for(let x=ox%36;x<w;x+=36){ctx.moveTo(x,0);ctx.lineTo(x,h);}
    for(let y=oy%36;y<h;y+=36){ctx.moveTo(0,y);ctx.lineTo(w,y);}
    ctx.stroke();
  }
  function inset(active,attached) {
    const panel=$('tv-cart');
    if(!panel)return;
    const visible=active&&!attached&&cartGroup.visible;
    panel.hidden=!visible;
    if(!visible)return;
    const p=cartGroup.position,center=RV.chest.g.position;
    const ctx=panel.getContext('2d',{alpha:false,willReadFrequently:true});
    const ground=groundAt(p.x,p.z);
    const altitude=Number.isFinite(ground)?Math.max(0,p.y-ground):0;
    grid(ctx,352,198,-p.z*43,altitude*72);
    ctx.save();
    const y=156+altitude*62;
    ctx.fillStyle=blue;ctx.fillRect(0,y,352,48);
    ctx.fillStyle=mint;ctx.fillRect(0,y,352,3);
    ctx.lineWidth=4;ctx.setLineDash([12,10]);ctx.lineDashOffset=p.z*60;
    ctx.strokeStyle='#6a86a6';ctx.beginPath();ctx.moveTo(0,y+12);ctx.lineTo(352,y+12);ctx.stroke();
    ctx.restore();
    vector.set(0,.5,0).applyQuaternion(cartGroup.quaternion);
    const scale=Vehicles.current.id==='gurney'?75:101;
    ride(ctx,176-scale*(vector.z*.88+vector.x*.48),110+scale*(vector.y+vector.z*.08-vector.x*.13),scale,cartGroup.quaternion,Vehicles.current.id);
    ctx.fillStyle=gold;ctx.fillRect(0,0,352,36);
    text(ctx,Vehicles.current.label+' cam',11,26,22,ink,188);
    ctx.textAlign='right';text(ctx,p.distanceTo(center).toFixed(1)+' m gap',340,25,19,ink,139,false);ctx.textAlign='left';
  }
  function insetClip(ctx,cv) {
    const panel=$('tv-cart');
    if(!panel||panel.hidden)return;
    const portrait=cv.width<cv.height;
    const w=portrait?cv.width*.268:cv.width*.183,margin=.032*Math.min(cv.width,cv.height);
    ctx.drawImage(panel,cv.width-w-margin,margin,w,w*9/16);
  }

  // The weekly show is a motion study of the saved joints and ride. The
  // orthographic lens follows the rider. The gap meter tracks the ride if
  // it has left the frame. No WebGL context is needed to play this back.
  const parents=ORDER.map(id=>ORDER.indexOf(PARTS[id].parent));
  function deskArt(ctx,r,samples,t,at,count,fun) {
    const time=clamp(t/r.length,0,1)*(TICKS-1), tick=Math.min(TICKS-2,Math.floor(time));
    const a=tick*STRIDE, b=a+STRIDE, f=time-tick;
    const read=i=>lerp(samples[a+i],samples[b+i],f)/100;
    const wide=(x,z)=>x*.48+z*.88, high=(x,y,z)=>y+z*.08-x*.13;
    const hip=7,chest=10;
    const dx=read(0)-read(chest),dy=read(1)-read(chest+1),dz=read(2)-read(chest+2),gap=Math.hypot(dx,dy,dz);
    const px=wide(read(hip),read(hip+2)), py=high(read(hip),read(hip+1),read(hip+2));
    const scale=clamp(151/(1+gap*.06),106,142);
    const ox=420-scale*px,oy=294+scale*py;
    const project=(x,y,z)=>[ox+scale*wide(x,z),oy-scale*high(x,y,z)];
    const point=i=>project(read(i),read(i+1),read(i+2));
    grid(ctx,960,540,ox,oy);
    ctx.save();
    ctx.beginPath();ctx.rect(0,86,960,390);ctx.clip();
    const trace=(k,colour)=>{
      ctx.lineWidth=3.5;ctx.lineCap='round';ctx.strokeStyle=colour;
      ctx.setLineDash([4,12]);ctx.beginPath();
      for(let i=Math.max(0,tick-20);i<=tick;i++){
        const ix=i*STRIDE+k;
        ctx.lineTo(...project(samples[ix]/100,samples[ix+1]/100,samples[ix+2]/100));
      }
      ctx.lineTo(...point(k));ctx.stroke();ctx.setLineDash([]);
    };
    trace(0,'#b2e6ff8c');trace(hip,'#ffce4590');
    cartQ.fromArray(samples,a+3).normalize().slerp(nextQ.fromArray(samples,b+3).normalize(),f);
    const [cx,cy]=point(0);
    ride(ctx,cx,cy,scale,cartQ,r.ride);
    const circle=(p,r,col)=>{ctx.fillStyle=col;ctx.beginPath();ctx.arc(...p,r,0,Math.PI*2);ctx.fill();};
    const limb=(i,width,col)=>{
      const j=parents[i];
      if(j<0)return;
      const a=point(7+j*3),p=point(7+i*3);
      ctx.lineCap='round';ctx.strokeStyle=col;ctx.lineWidth=width*scale;
      ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...p);ctx.stroke();
    };
    // Rear limbs first. Each end cap is the actual recorded body centre.
    const order=[3,4,7,8,9,1,2,5,6,10,11,12];
    for(const i of order)limb(i,i===1?.34:.145,ink);
    for(const i of order){
      const far=ORDER[i].endsWith('L');
      const color=i===1?'#f85250':ORDER[i].startsWith('foot')?'#fefff6':
        i<7?(far?'#d69459':gold):(far?'#128aa2':mint);
      limb(i,i===1?.28:.097,color);
      if(i!==1&&i!==2)circle(point(7+i*3),.04*scale,'#eeffff');
    }
    const head=point(13);circle(head,.18*scale,ink);circle(head,.147*scale,gold);
    circle(head,.083*scale,blue);
    const gapX=cx<0?95:864;
    if(cx<-70||cx>1030){
      ctx.textAlign='center';
      text(ctx,(cx<0?'◀  ':'')+'RIDE'+(cx>0?'  ▶':''),gapX,270,25,'#d4edff',156,false);
    }
    ctx.restore();
    ctx.fillStyle=blue;ctx.fillRect(0,0,960,86);
    ctx.fillStyle=fun?'#ff907f':gold;ctx.fillRect(0,0,156,86);
    text(ctx,'FF TV',18,58,39,ink,123);
    text(ctx,COURSES[r.course].name,180,56,32,'#fff',550);
    ctx.textAlign='right';
    text(ctx,String(at+1).padStart(2,'0')+'   /   '+String(count).padStart(2,'0'),934,56,33,mint,167);ctx.textAlign='left';
    ctx.fillStyle='#102745';ctx.fillRect(0,476,960,64);
    text(ctx,r.safe?r.score+(r.missed?'% · missed':'% condition'):fmt(r.score)+' pts',24,520,29,gold,309);
    text(ctx,r.hits+' '+(r.hits===1?'diagnosis':'diagnoses'),359,519,27,'#eff6ff',280,false);
    ctx.textAlign='right';text(ctx,gap.toFixed(1)+' m gap',934,519,27,mint,240,false);ctx.textAlign='left';
  }
  function bumper(ctx,seed,elapsed=.4){
    const [name,line,tint,brand]=sponsors[seed%sponsors.length];
    grid(ctx,960,540);ctx.save();
    ctx.transform(1,-.05,-.1,1,24-730*Math.max(0,1-elapsed/.31)**3,32);
    ctx.fillStyle=tint;ctx.fillRect(-60,164,1090,154);
    ctx.fillStyle=ink;ctx.fillRect(72,182,126,119);
    text(ctx,brand,81,269,71,tint,105);
    text(ctx,'AN FF TV SPONSOR',93,132,32,tint,590);
    text(ctx,name,228,269,74,ink,654);
    text(ctx,line,92,393,38,'#ffffff',796,false);ctx.restore();
  }
  let modal,frame,state;
  const cancel=()=>{cancelAnimationFrame(frame);frame=0;};
  // Dialogue can only use facts kept in the seven-day cut. Never store a name,
  // injury history or external data in this small playback library.
  function podium(r,list){
    const top=key=>list.reduce((a,b)=>key(a.record)>=key(b.record)?a:b).record===r;
    if(r.safe&&!r.missed&&r.score>=90)return 'Employee of the Maim';
    if(r.cost&&top(x=>x.cost||0))return 'Most Expensive Run';
    if(r.hits>0&&top(x=>x.hits))return 'Group Discount';
    if(r.air>=1.2&&top(x=>x.air||0))return 'Cleared for Takeoff';
    if(top(x=>x.fun))return 'Worst Decision';
    return r.safe?'Damage Control':r.hits?'Frequent Faller':'Walked It Off';
  }
  function review(r,rows){
    const award=podium(r,rows);
    const q=$('tv-desk');
    const desk=[
      ['That landing just made my top ten.','Your top ten has thirty-seven entries.','I lost a contact lens. Both are still in.'],
      ['Show me a braver athlete.','Show me a cheaper insurance plan.','I thought the rail was decorative.'],
      ['A perfect line from here to the floor.','The floor has declined a rematch.','I’d like to thank my emergency contact.'],
      ['I was told he was a professional.','He is. He sells carpet.','Please blur this out at my office.'],
      ['This could be the start of a dynasty.','It’s the end of his pants.','I was trying to impress a woman in traffic.'],
      ['He’s got a real nose for the action.','He’s got a receipt for the new one.','I can taste my ringtone.'],
      ['Admit it, June. You loved that.','Kit, I was calling his mother.','I accept checks, cash and soup.'],
      ['I coached that technique myself.','We have your statement on tape, Kit.','Nobody told me about the second half of gravity.']
    ];
    const past=previousVisit(r,library());
    const [kit,june,rider]=r.safe&&!r.missed?['Safe and sound!','My first quiet shift all week.','Is it too late to call in healthy?']:
      r.missed?['That looked close!','To you, Kit. Not to the target.','I thought the green thing was optional.']:
      desk[(Math.floor(r.date/1000)+r.hits)%desk.length];
    const [lead,reply]=deskCall(r,past)||[kit,june];
    const delta=past?r.score-past.score:0;
    const previous=past?' • '+(delta>0?'+':'')+fmt(delta)+(r.safe?'%':' pts')+' vs previous visit':'';
    q.querySelector('b').textContent=award;
    q.querySelector('small').textContent=(r.cost?'$'+fmt(r.cost)+' property damage':r.hits+' diagnoses')+previous;
    const pair=$('tv-call');
    pair.textContent=settings.banter==='off'?'':('Kit — '+lead+'   June — '+reply);
    pair.hidden=!pair.textContent;
    const mic=$('tv-interview');
    mic.hidden=!pair.textContent;
    mic.onclick=()=>{
      play(false);
      const lines=interviews[r.rider];
      const quote=lines?lines[(r.score+r.hits)%lines.length]:rider;
      const name=lines?Roster.name(r.rider):null;
      pair.textContent=(name?'Rider · '+name:'Rider')+' — “'+quote+'”';
    };
    $('tv-exam').disabled=!(r.force>0);
    $('tv-exam').onclick=()=>{
      state.t=Math.max(0,r.at-.65);state.examine=true;play(true);
      pair.hidden=false;
      pair.textContent='Slow motion · '+r.force.toFixed(1)+' m/s closing speed at the hardest hit. '+(r.hits?'The report lists '+r.hits+(r.hits===1?' diagnosis.':' diagnoses.'):'No injuries recorded.');
    };
  }
  function render(){
    if(!state)return;
    const {ctx,list,index,fun,t,playing}=state;
    const row=list[index];
    if(!row)return;
    const r=row.record;
    if(t>r.length)bumper(ctx,r.spot??(Math.floor(r.date/1000)+index),settings.motion ? .4 : t-r.length);
    else deskArt(ctx,r,row.samples,t,index,list.length,fun);
    if(state.examine&&t<=r.length){
      ctx.fillStyle='#d23239';ctx.fillRect(0,88,340,53);
      text(ctx,'IMPACT LAB   /   ¼ SPEED',14,124,25,'#fff',302);
    }
    $('tv-time').value=Math.min(r.length,t);
    $('tv-play').textContent=playing?'Pause':t>r.length?'Replay':'Play';
  }
  function loop(now){
    if(!state||!state.playing||!modal.open)return;
    const r=state.list[state.index].record;
    if(!document.hidden)state.t+=Math.min(.08,(now-state.last)*.001)*(state.examine ? .25 : 1);
    if(state.examine&&state.t>=Math.min(r.at+.45,r.length)){
      state.examine=false;play(false);return
    }
    state.last=now;
    if(state.t>r.length+1.8){
      if(state.index+1<state.list.length)return change(state.index+1,true);
      state.playing=false;
      state.t=r.length;
    }
    render();
    if(state.playing)frame=requestAnimationFrame(loop);
  }
  function play(on){
    cancel();
    if(!state?.list.length)return;
    if(on&&state.t>=state.list[state.index].record.length)state.t=0;
    state.playing=on;state.last=performance.now();render();
    if(on)frame=requestAnimationFrame(loop);
  }
  function change(index,on){
    if(!state.list.length)return;
    state.index=(index+state.list.length)%state.list.length;
    const r=state.list[state.index].record;
    state.examine=false;review(r,state.list);
    $('tv-time').max=r.length;
    $('tv-status').textContent=(state.index+1)+' of '+state.list.length+'  ·  '+COURSES[r.course].name+'  ·  '+new Date(r.date).toLocaleDateString(undefined,{month:'short',day:'numeric'});
    state.t=on?0:r.length*.54;
    play(on);
  }
  function load(fun){
    cancel();
    $('tv-top').setAttribute('aria-pressed',String(!fun));$('tv-bloopers').setAttribute('aria-pressed',String(fun));
    const list=order(library(),fun).map(record=>({record,samples:decode(record)})).filter(e=>e.samples).slice(0,fun?5:10);
    state={index:0,t:0,playing:false,list,fun,ctx:$('tv-monitor').getContext('2d')};
    $('tv-desk').hidden=$('tv-monitor').hidden=$('tv-transport').hidden=!list.length;
    $('tv-back').disabled=$('tv-next').disabled=list.length<2;
    $('tv-about').textContent=fallback?'Storage is full. New clips last until you leave this page.':
      'Motion captured on this device over the past seven days. Your top ten and five bloopers.';
    if(list.length)change(0,!settings.motion);
    else $('tv-status').textContent='Finish an Arcade run or a Safety Trial to record the first cut.';
  }
  function create(){
    modal=document.createElement('dialog');
    modal.id='tv-studio';modal.setAttribute('aria-labelledby','tv-name');
    modal.innerHTML=`<header><h2 id="tv-name">FF TV <span>Week in review</span></h2><button type="button" id="tv-close">Close</button></header>
      <div class="channel"><button type="button" id="tv-top">Top ten</button><button type="button" id="tv-bloopers">Bloopers</button></div>
      <p id="tv-status" aria-live="polite"></p>
      <canvas id="tv-monitor" width="960" height="540" role="img" aria-label="Recorded rider and ride trajectories"></canvas>
      <div id="tv-transport">
        <input type="range" step="0.01" min="0" id="tv-time" aria-label="Clip position">
        <div><button type="button" id="tv-back">Previous</button><button type="button" id="tv-play" data-pad-default>Pause</button><button type="button" id="tv-next">Next</button></div>
      </div><section id="tv-desk"><b></b><small></small><p id="tv-call"></p><div class="channel"><button id="tv-exam">Impact lab · ¼×</button><button id="tv-interview">Interview</button></div></section><p id="tv-about"></p>`;
    const style=document.createElement('style');
    style.textContent=`
      #tv-studio{box-sizing:border-box;width:min(798px,96vw);max-width:none;max-height:95vh;max-height:95dvh;overflow:auto;
        margin:auto;background:#0b1b30;color:#fff;padding:clamp(9px,2vw,20px);border:1px solid #679acc;border-radius:14px;
        box-shadow:0 20px 60px #000a;font:700 15px/1.4 Inter,sans-serif}
      #tv-studio::backdrop{background:#031120dc}
      #tv-studio header,#tv-studio .channel,#tv-transport div{display:flex;align-items:center;justify-content:space-between;gap:6px}
      #tv-studio h2{margin:0;color:#ffce45;font:clamp(19px,4vw,31px)/1.1 Bungee,sans-serif}
      #tv-studio h2 span{display:inline-block;font-size:.65em;color:#fff}
      #tv-studio button{padding:6px 10px;min-height:42px;font:800 14px Inter,sans-serif;border:1px solid #4a698b;
        border-radius:8px;background:#192f4e;color:#eef5ff;cursor:pointer}
      #tv-studio .channel{margin-top:10px}
      #tv-studio .channel button,#tv-transport button{flex:1}
      #tv-studio button[aria-pressed=true],#tv-studio #tv-play{background:#85f5ce;color:#062733}
      #tv-studio button:hover:not(:disabled){border-color:#fff}
      #tv-studio button:disabled{opacity:.43;cursor:default}
      #tv-studio :focus-visible{outline:3px solid #ffcc45;outline-offset:2px}
      #tv-monitor{display:block;width:min(100%,102vh);width:min(100%,102dvh);height:auto;margin:auto;border:1px solid #3d638c;border-radius:4px}
      #tv-studio [hidden]{display:none!important}
      #tv-time{width:100%;accent-color:#ffce45;height:26px;cursor:pointer}
      #tv-studio p{margin:9px 0}
      #tv-studio #tv-desk{background:#142e48;border-left:4px solid #ffcd44;padding:9px 13px;margin-top:8px;font:600 14px/1.36 Inter,sans-serif}
      #tv-studio #tv-desk b{font:400 15px/1.22 Bungee;color:#ffcf50}
      #tv-studio #tv-desk small{display:block;color:#acdaec}
      #tv-studio #tv-desk p{margin:6px 0}
      #tv-studio #tv-about{color:#b3cee8;margin:9px 0 0;font-size:12px}
      @media(max-height:510px) and (min-width:580px){
        #tv-studio[open]{display:grid;grid-template-columns:minmax(0,1fr) minmax(222px,33%);align-content:start;gap:4px 12px;padding:9px}
        #tv-desk{grid-column:2}#tv-monitor{grid-row:1/8;grid-column:1;width:min(100%,146vh)}
        #tv-studio header,#tv-studio p,#tv-studio .channel,#tv-transport{grid-column:2;margin:0}
        #tv-studio h2 span{display:block}
        #tv-studio button{font-size:12px;padding:4px}
        #tv-studio #tv-status{font-size:12px}
      }`;
    document.head.append(style);document.body.append(modal);
    modal.addEventListener('close',()=>{if(!modal.open){cancel();state=null;}});
    modal.addEventListener('keydown',e=>{
      e.stopPropagation();
      if(e.code==='Escape'){e.preventDefault();modal.close();return;}
      if(!e.code.startsWith('Arrow')||e.target.id==='tv-time'&&['ArrowLeft','ArrowRight'].includes(e.code))return;
      e.preventDefault();UI.move(e.code==='ArrowRight'?1:e.code==='ArrowLeft'?-1:0,e.code==='ArrowDown'?1:e.code==='ArrowUp'?-1:0);
    });
    $('tv-top').onclick=()=>load(false);
    $('tv-bloopers').onclick=()=>load(true);
    $('tv-close').onclick=()=>modal.close();
    $('tv-next').onclick=()=>change(state.index+1,!settings.motion);
    $('tv-back').onclick=()=>change(state.index-1,!settings.motion);
    $('tv-play').onclick=()=>play(!state.playing);
    $('tv-time').oninput=e=>{state.examine=false;state.t=+e.currentTarget.value;play(false);};
  }
  function open(){
    if(!modal)create();
    if(modal.open)return;
    load(false);modal.showModal();
    ($(state.list.length?'tv-play':'tv-close')).focus({preventScroll:true});
  }
  function pad(pad,pressed,just){
    if(just(1))modal.close();
    else{UI.pad(pad,pressed,just);if(just(0)||just(9))UI.press();}
  }
  return {open,take,inset,insetClip,pad,get visible(){return !!modal?.open;}};
})();
