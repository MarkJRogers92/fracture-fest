// Dimensions are in the original model's bind space, in metres. These are
// deliberately asymmetric. Ruby, Pops and Zero already have one eye shut.
// mouth = [x, y, half-width, half-height, slope, resting openness, depth gate]
// eye = [centre x, centre y, half-width, half-height, slope]
const faces = {
  crew: {mouth:[.008,1.430,.068,.031,.08,.14,.047],
    eyes:[[-.053,1.571,.043,.034,.06],[.068,1.579,.042,.034,.06]], depth:.112,
    period:2.25, pace:4.35, look:1, panic:1, give:.50},
  zero: {mouth:[.021,1.533,.058,.024,.17,.36,.038],
    eyes:[[-.039,1.640,.025,.007,.14],[.046,1.661,.023,.018,.10]], depth:.071,
    period:4.66, pace:2.3, look:.55, panic:.92, give:.88, say:.55},
  punk: {mouth:[.009,1.544,.072,.049,.08,.68,.028],
    eyes:[[-.053,1.638,.032,.006,-.12],[.058,1.650,.029,.018,.31]], depth:.091,
    period:3.46, pace:3.75, look:.85, panic:.74, give:1, seal:.15},
  gram: {mouth:[.040,1.442,.043,.015,.35,.09,.115],
    eyes:[[-.045,1.525,.029,.013,-.28],[.059,1.550,.029,.012,.40]], depth:.125,
    period:5.64, pace:1.86, look:.31, panic:.44, give:.33},
  pops: {mouth:[.007,1.470,.082,.051,.03,.66,.035],
    eyes:[[-.061,1.596,.036,.006,-.18],[.073,1.605,.039,.018,.46]], depth:.125,
    period:3.95, pace:2.55, look:.49, panic:.82, give:.86},
  disco: {mouth:[.017,1.467,.053,.022,.21,.30,.105],
    eyes:[[-.045,1.522,.038,.021,.15],[.061,1.536,.038,.021,.15]], depth:.112,
    period:4.17, pace:3.15, look:.67, panic:.66, give:.30},
  meshy: {mouth:[-.002,1.472,.058,.016,.08,.33,.063],
    eyes:[[-.048,1.563,.030,.027,-.04],[.047,1.563,.030,.027,.04]], depth:.069,
    period:3.63, pace:2.38, look:.62, panic:1, give:.65},
  patient: {mouth:[0,1.526,.029,.009,0,.02,.04],
    eyes:[[-.043,1.589,.022,.021,0],[.043,1.589,.022,.021,0]], depth:.048,
    period:3.07, pace:2.14, look:.69, panic:1, give:.36},
};
// Per-rider acting. lag staggers timing (s), lead is the dominant side
// (0 left, 1 right), cock is the anticipation brow, flutter the panic brow,
// wince the impact squeeze and sigh the post-run relief.
const acting = {
  crew: {lag:0, lead:1, cock:.34, flutter:.22, wince:.42, sigh:.40},
  zero: {lag:.31, lead:0, cock:.18, flutter:.12, wince:.30, sigh:.22},
  punk: {lag:.17, lead:1, cock:.46, flutter:.08, wince:.20, sigh:.55},
  gram: {lag:.58, lead:0, cock:.12, flutter:.30, wince:.48, sigh:.30},
  pops: {lag:.44, lead:1, cock:.22, flutter:.18, wince:.36, sigh:.48},
  disco: {lag:.09, lead:0, cock:.40, flutter:.10, wince:.26, sigh:.60},
  meshy: {lag:.26, lead:1, cock:.28, flutter:.20, wince:.38, sigh:.35},
  patient: {lag:.37, lead:0, cock:.15, flutter:.26, wince:.44, sigh:.25},
};
const sat = x => Math.max(0, Math.min(1,x));
const smooth = (a,b,x) => {const y=sat((x-a)/(b-a));return y*y*(3-2*y)};
const bubble = (r,inner=.25) => 1-smooth(inner,1,Math.abs(r));
const mix = (a,b,w) => a+(b-a)*w;
export const faceProfile = id => faces[id] || faces.meshy;

// Bake four small sets of displacement weights once. Each channel is a
// sculpting control, not another bone. The visible mesh and ink outline share
// the same buffers, keeping seams joined while the skeleton is in free fall.
export function bindExpressions(id, position, add) {
  const profile = faceProfile(id);
  const [mx,my,mw,mh,slope,,depth] = profile.mouth;
  const mouth = new Float32Array(position.count*4), upper = new Float32Array(mouth.length);
  const flex = new Float32Array(mouth.length);
  for (let i=0; i<position.count; i++) {
    const j=i*4,x=position.getX(i),y=position.getY(i),z=position.getZ(i),ax=Math.abs(x);
    // A loose shirt and belly lag behind the chest. Fade before the belt and sleeves.
    flex[j+3]=bubble(ax/.235)*bubble((y-1.10)/.238)*smooth(.015,.125,z);
    if (y < 1.305 || ax>.40) continue;
    const [ex,ey,ew,eh,tilt] = profile.eyes[x<0?0:1];
    const dx=(x-ex)/ew, dy=(y-ey-tilt*(x-ex))/eh;
    const front=smooth(profile.depth-.02,profile.depth+.013,z);
    const u=(x-mx)/mw,v=(y-my-slope*(x-mx))/mh;
    const face=smooth(depth,depth+.037,z);
    const lip=face*bubble(u/1.55,.50)*bubble(v/(1.65+.025/mh),.47);
    // The bottom teeth and chin travel together. Keep an open smile from
    // inverting at the closed end of the range.
    const jaw=face*bubble(u/1.76,.42)*bubble((y-my+.045)/.134,.56);
    const drop=id==='zero' ? .054:id==='meshy' ? .036:Math.max(.020,mh*1.55);
    mouth[j] = -drop*jaw*(1-smooth(-1.16,.73,v)) + .006*lip*smooth(.04,1,v);
    // Zero's moustache meets his bottom lip from above. Lift the upper
    // edge as the jaw drops so the words are visible in the chase camera.
    if(id==='zero') mouth[j] += .024*smooth(.5,1.2,v)*bubble((y-1.577)/.049)*face*bubble(u/1.6);
    mouth[j+1] = -(x-mx)*lip*.31;
    mouth[j+2] = lip*smooth(.14,.88,Math.abs(u))*.014;
    mouth[j+3] = face*bubble((ax-mw*.93)/.062)*bubble((y-my-.035)/.059);
    const eyelid=front*bubble(dx/1.42,.5)*bubble(dy/1.77,.61);
    const glasses=id==='gram'||id==='disco';
    const mobile=!glasses && id!=='crew' && eh>.008;
    upper[j]=front*bubble(dx/1.87)*bubble((y-ey-.043-tilt*(x-ex)*.42)/.042);
    upper[j+1]=mobile ? eyelid : 0;
    upper[j+2]=mobile ? -dy*eh*eyelid*.75 : 0;
    upper[j+3]=front*bubble((ax-.074)/.077)*bubble((y-ey+.042)/.053);
    // Loose parts are blended into their attachment points. Glasses move
    // together, hair trails the head, facial hair mostly moves vertically.
    const high=smooth(ey+.049,ey+.143,y);
    let hair=high*.55, frames=0, beard=0;
    if(id==='meshy') hair=Math.max(high*.64,smooth(.092,.145,ax)*smooth(1.39,1.48,y)*(1-smooth(.03,.1,z)));
    if(id==='punk') hair=Math.max(high*.35,smooth(.09,.205,ax)*smooth(1.455,1.535,y));
    if(id==='zero') {
      hair=Math.max(high*.5,smooth(.105,.196,ax)*smooth(1.37,1.54,y)*(1-smooth(.008,.115,z)));
      beard=smooth(.095,.158,z)*bubble((y-1.57-.11*x)/.048)*bubble(ax/.149,.7);
    }
    if(id==='pops') {hair=smooth(.122,.194,ax)*smooth(1.39,1.58,y);beard=bubble((y-1.419)/.065)*face;}
    if(id==='gram') hair=Math.max(high*.46,smooth(.136,.227,ax)*smooth(1.42,1.55,y));
    if(id==='crew'||glasses) frames=front*bubble((y-ey-.085*x)/.092,.56)*bubble(ax/.16,.7);
    if(id==='disco') hair=Math.max(high*.55,smooth(.112,.21,ax)*smooth(1.54,1.65,y)*.75);
    flex[j]=hair;flex[j+1]=frames;flex[j+2]=beard;
  }
  add('ffLips',mouth); add('ffEyes',upper); add('ffFlex',flex);
}

// Nine Rhubarb poses: rest, closed, teeth, mid, wide, rounded, pursed,
// lower-lip bite and tongue. Interpolate into the next consonant or vowel.
const speech = [[.04,0,0],[0,.18,0],[.17,0,.46],[.51,.03,.26],[1,0,.12],
  [.62,.65,0],[.27,1,0],[.11,.23,.66],[.41,.14,.22]];
const speechTap = new Float32Array(4);
function speechSample(track, seconds, out, envelope) {
  const t=seconds*100;
  let i=0;
  while(i+2<track.length && Math.floor(track[i+1]/10)<=t)i++;
  const start=Math.floor(track[i]/10), end=Math.floor(track[i+1]/10), mid=(start+end)*.5;
  let a, b, f;
  if (t<mid && i>0) {
    const prevMid=(Math.floor(track[i-1]/10)+start)*.5;
    a=track[i-1]%10; b=track[i]%10;
    f=smooth(Math.max(prevMid,start-4.5),Math.min(mid,start+4.5),t);
  } else if (t>=mid && i+2<track.length) {
    const nextMid=(end+Math.floor(track[i+2]/10))*.5;
    a=track[i]%10; b=track[i+1]%10;
    f=smooth(Math.max(mid,end-4.5),Math.min(nextMid,end+4.5),t);
  } else {
    a=track[i]%10; b=track[i+1]%10;
    f=smooth(Math.max(start,end-9),end,t);
  }
  // Give M, B and P a brief lip seal even between two loud vowels.
  if (a===1) f=sat((f-.15)/.85);
  else if (b===1) f=sat(f/.85);
  for(let n=0;n<3;n++)out[n]=mix(speech[a][n],speech[b][n],f);
  // A sustained shout can be classified as a single consonant. Use the
  // recording's loudness for stress and pauses, keeping lip closures intact.
  if (envelope) {
    const s=Math.floor(seconds*25), w=seconds*25-s;
    const level=n=>parseInt(envelope[n]||'0',16)/15;
    const power=mix(level(s),level(s+1),w);
    const force=n=>n===1||n===0?0:n===2 ? .59:.34;
    const push=mix(force(a),force(b),f);
    out[0]=sat((out[0]+push*power*power)*(.28+.82*smooth(.04,.68,power)));
    out[1]*=smooth(.05,.5,power);
  }
}
export function speechAt(track, seconds, out, envelope) {
  out.fill(0);
  if(!track || seconds<0 || seconds>=track.at(-1)/1000) return out;
  const limit=track.at(-1)/1000-1e-4;
  // Centre the filter on the audio clock so smoothing adds no delay.
  for (let frame=-1;frame<=1;frame++) {
    speechSample(track,Math.max(0,Math.min(limit,seconds+frame/60)),speechTap,envelope);
    for(let n=0;n<3;n++)out[n]+=speechTap[n]/3;
  }
  const t=seconds*100;
  out[3]=Math.min(smooth(0,5,t),smooth(0,8,Math.floor(track.at(-1)/10)-t));
  return out;
}

// A bounded damped spring in local head coordinates. Update once per simulation
// tick, never on a redraw or seek. kinematic bumps and collision kicks can add.
export class FollowThrough {
  constructor() { this.reset(); }
  reset() { this.x=this.y=this.vx=this.vy=0; }
  kick(x,y) {
    this.vx=Math.max(-48, Math.min(48,this.vx+x*29));
    this.vy=Math.max(-48, Math.min(48,this.vy+y*29));
  }
  step(dt, bank, bump) {
    const h=Math.max(0, Math.min(.05,dt))/3;
    for (let i=0;i<3;i++) {
      this.vx+=((-.26*bank-this.x)*310-14*this.vx)*h;
      this.vy+=((-.72*bump-this.y)*380-15*this.vy)*h;
      this.x=Math.max(-1,Math.min(1,this.x+this.vx*h));
      this.y=Math.max(-1,Math.min(1,this.y+this.vy*h));
    }
  }
}
// Uneven intervals with occasional double blinks. No gameplay RNG consumption.
export function blinkAt(time,period,side) {
  const pulse=d=>smooth(-.067,0,d)*(1-smooth(.023,.123,d));
  const t=time%(period*3)+side*.015;
  return Math.max(pulse(t-period*.58),pulse(t-period*1.83),
    pulse(t-period*1.83-.23)*.86,pulse(t-period*2.48));
}

// Four vec4s, in the same order as the shader uniforms. One reusable sample
// per character. Replay stores the final blended values alongside the pose.
export function perform(out,id,t,face,act,follow,line,reduced=false) {
  const p=faceProfile(id), neutral=p.mouth[5], scared=face==='scared', hurt=face==='pain', ko=face==='ko';
  const effort=act.x, guard=Math.max(hurt?1:0,act.y);
  const f=reduced||ko?0:1;
  const age=t*f, phase=age*p.pace, beat=Math.sin(phase);
  const glanceTime=age%(p.period*1.6);
  const dart=bubble((glanceTime-.51)/.42,.74)-bubble((glanceTime-1.59)/.33,.70);
  const quiver=id==='crew'?Math.sin(phase*4.1)*.115:0;
  const panic=scared?p.panic:0;
  const talking=ko?0:line[3];
  const startle=mix(neutral,1,panic);
  // say < 1 lifts the middle of the speech range for mouths hidden under hair
  // or a moustache; seal stops a mouth sculpted open from folding its lips
  // through each other when it closes.
  const spoken=Math.pow(line[0],p.say ?? 1);
  const open=ko ? .51:Math.max(p.seal ?? 0,mix(sat(mix(startle,.095,guard)+f*(quiver*.35+panic*.062*Math.sin(phase*5.4)
    +.031*beat)-effort*.095),spoken,talking));
  out[0]=open-neutral;
  out[1]=mix(ko ? .38:panic*(id==='punk' ? .04:.41),line[1],talking);
  out[2]=ko?-.37:mix(-.72*guard-.43*panic-.22*effort
    + f*(id==='gram' ? .36*dart:id==='punk' ? .32*beat:.14*beat),-.24*line[1],talking);
  out[3]=mix(guard,line[2],talking);
  out[4]=f*Math.max(-1,Math.min(1,act.w*1.65+p.look*(.66*dart+quiver+.08*Math.sin(phase*8))));
  out[5]=f*(.13*beat-.59*panic-.26*effort+.1*dart);
  for(let side=0;side<2;side++){
    const blink=f&&!scared?blinkAt(t,p.period,side):0;
    out[6+side]=ko?1:Math.max(blink,guard*(side ? .89:1),.22*effort);
    const sideSign=side?1:-1;
    out[12+side]=ko?-.16:Math.max(-1,Math.min(1,panic-.88*guard-.54*effort+
      sideSign*out[4]*.48+f*(quiver+.13*beat)+talking*open*.31));
  }
  const swing=id==='disco' && !scared && !hurt ? .33*Math.sin(phase*2):.12*Math.sin(phase);
  if(id==='gram') out[13]+=.47*f*dart;
  if(id==='pops') out[12]-=.29*f*beat;
  out[8]=f*p.give*(follow.x+swing+.22*panic*Math.sin(phase*4));
  out[9]=f*p.give*(follow.y+.17*Math.cos(phase*1.9)+quiver+.21*panic*Math.sin(phase*5.3));
  out[10]=f*(quiver+.26*beat+panic*.66*Math.sin(phase*6)+follow.y*.7);
  out[11]=f*(beat*(1-.74*effort)+effort*.82);
  out[14]=ko?-.52:.86*guard+effort*.41+out[10]*.26;
  if(ko){
    // A knockout is a single fixed pose with no live gaze or follow-through.
    out[3]=out[4]=out[5]=out[8]=out[9]=out[10]=out[11]=0;
  }else{
    // Acting rides on brows, lids and gaze. Speech keeps the mouth.
    const a=acting[id]||acting.meshy, tick=age+a.lag*f;
    const shock=f*smooth(.3,1,Math.hypot(follow.x,follow.y));
    const ready=hurt?0:effort*(1-panic), relief=face==='relief'?1-talking*.6:0;
    const breath=f*Math.sin(tick*1.3);
    for(let side=0;side<2;side++){
      const lead=side===a.lead, w=lead?1:.35;
      out[12+side]=Math.max(-1,Math.min(1,out[12+side]+ready*a.cock*(lead?1:-.45)
        +panic*a.flutter*f*Math.sin(tick*(9+3*a.lag)+side*1.9)
        -(hurt?1:shock)*a.wince*w+relief*a.sigh*(lead?.35:.1)*(1+.3*breath)));
      out[6+side]=Math.min(1,Math.max(out[6+side],ready*.28*w,shock*a.wince*w,
        relief*(.3+.06*breath)*(lead?.8:1)));
    }
    out[4]=Math.max(-1,Math.min(1,out[4]+panic*f*.18*Math.sin(tick*6.7)+relief*.12*(a.lead?1:-1)));
    out[2]+=relief*a.sigh*.6*(1-talking);
  }
  out[15]=open;
  return out;
}

