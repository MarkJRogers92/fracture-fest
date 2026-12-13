// Local round rules are independent of rendering. No player names or save data
// ever leave this device. The optional ghost link contains a single chest path.
export const paceHz=8, maxSamples=160;
export function challenge(run,score){
  const style=run.style?.moves||[], free=run.freestyle?.moves||[];
  return free.length ? ['free',free.at(-1)] : style.length ? ['style',style.at(-1)]
    :run.huck ? ['huck'] : ['score',Math.max(1,Math.floor(score*.8))];
}
export function matches(run,score,[type,id]){
  if(type==='free')return !!run.freestyle?.moves.includes(id);
  if(type==='style')return !!run.style?.moves.includes(id);
  if(type==='huck')return !!run.huck;
  return score>=id;
}
export const auctionPayout=(score,bid)=>score>=bid?bid/1000:0;
// Encode absolute positions in decimetres. Capture is capped at 20 seconds.
// A URL fragment is opt-in, editable and intended only for unranked matches.
export function encodeRace(course,score,points){
  if(!Number.isSafeInteger(score)||score<0||score>1e10||points.length<2||points.length>maxSamples)return '';
  const bytes=new Uint8Array(points.length*6),data=new DataView(bytes.buffer);
  for(let i=0;i<points.length;i++)for(let j=0;j<3;j++){
    const v=points[i][j];
    if(!Number.isFinite(v)||Math.abs(v)>500)return '';
    data.setInt16(i*6+2*j,Math.round(v*10));
  }
  return '#ffghost='+course+'.'+score+'.'+btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_');
}
export function decodeRace(hash,venues){
  if(typeof hash!=='string'||hash.length>1400)return null;
  const match=/^#ffghost=([a-z-]{1,28})\.(\d{1,11})\.([\w-]{16,1280})$/.exec(hash);
  if(!match||!venues.includes(match[1])||+match[2]>1e10||match[3].length%8)return null;
  const raw=atob(match[3].replaceAll('-','+').replaceAll('_','/'));
  const data=new DataView(Uint8Array.from(raw,c=>c.charCodeAt(0)).buffer);
  const points=[];
  for(let i=0;i<raw.length;i+=6){
    const p=[0,2,4].map(k=>data.getInt16(i+k)/10);
    if(p.some(v=>Math.abs(v)>500))return null;
    points.push(p);
  }
  return {course:match[1],score:+match[2],points};
}
export function order(players,leader,eliminations=false){
  const ids=players.map((_,i)=>(leader+i)%players.length);
  return eliminations ? ids.filter(i=>players[i].letters<5) : ids;
}
export function settleHeat(rows,type){
  if(type==='horse'){
    const setter=rows[0];
    const misses=rows.slice(1).filter(r=>!r.success).length;
    return rows.map(r=>r===setter?(misses?3:0):r.success?3:0);
  }
  const ranks=[...new Set(rows.map(r=>r.value))].sort((a,b)=>b-a);
  return rows.map(r=>r.value>0?Math.max(0,3-ranks.indexOf(r.value)):0);
}
