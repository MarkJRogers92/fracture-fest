// Observe the last run and resize only on a scene boundary. Do not interpret
// tab changes, screenshots, replay or slow simulation time as GPU pressure.
const AutoVideo=(()=>{
  const caps=[.72,.85,1,1.15,1.32,1.48];
  let level=3,frames=[],good=0,old='',skip=12;
  function sample(ms) {
    if(settings.quality!=='adaptive'||document.hidden||Replay.active||G.state!=='rolling'&&G.state!=='ragdoll'||ms<=0||ms>200)return;
    if(skip>0){skip--;return}
    if(frames.length<960)frames.push(ms);
  }
  function boundary(quality,force=false){
    if(quality!==old){frames=[];level=coarsePointer.matches?2:3;good=0;old=quality;force=true}
    if(quality!=='adaptive')return;
    const before=level;
    if(frames.length>=22){
      frames.sort((a,b)=>a-b);
      const mid=frames[frames.length>>1],tail=frames[Math.floor(frames.length*.8)];
      if(mid>23||tail>32){level=Math.max(0,level-(mid>35?2:1));good=0}
      else if(mid<17.8&&tail<20&&++good>=2){level=Math.min(caps.length-1,level+1);good=0}
      else if(mid>=17.8||tail>=20)good=0;
      frames=[];
    }
    skip=12;
    if(force||before!==level){
      const ratio=Math.min(devicePixelRatio,caps[level]);
      if(Math.abs(renderer.getPixelRatio()-ratio)>.001){renderer.setPixelRatio(ratio);syncRenderSize()}
      $('quality').querySelector('[value=adaptive]').textContent='Adaptive · '+Math.round(100*ratio)+'%';
    }
  }
  return {sample,boundary,get level(){return level}};
})();
