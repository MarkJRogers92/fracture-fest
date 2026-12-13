// All studio prices are integer dollars. A season is a deterministic slate with
// two bids per day. A booked take is restorable even if a tab is closed in air.
export const DAYS=8, TARGET=6;
export const talent=[
 ['Jo Powers','Pilot','+$3,000 for a perfect bail','I have a good feeling about the sidewalk.',0,'#18bdba',r=>r.huck?3000:0],
 ['Hank Fender','Fall guy','Half the medical copay','The waiting room has my mug.',0,'#ff7758',()=>0],
 ['Ty Quill','Acrobat','+$6,000 for a full air trick','Did someone order a rollover?',7200,'#99a1ff',r=>r.tricks?.length?6000:0],
 ['Maxine Steel','Veteran','Recovers completely between jobs','Call me when the floor is ready.',8300,'#ffbf35',()=>0],
 ['Flo Banks','Demolition','+$5,000 for $2,000 in property damage','Was that a load-bearing pretzel cart?',9000,'#ff76a9',r=>r.property?.total>=2000?5000:0],
 ['Oz Vega','Showboat','+$2,500 per pose, up to $7,500','My good side is both.',11500,'#a5d457',r=>2500*Math.min(3,r.style?.poses||0)]
];
export const rooms=[
 ['Casting office','Start each season with $4,000 more per level.'],
 ['First aid','Cut medical copays by 15% per level.'],
 ['Sales desk','Add $1,000 per level to every successful job.']
];
export const sponsors=[
 ['Dent & Sons','A local body shop wants repeat customers.','One of our best dents.'],
 ['Ground Control','An energy drink with a very short warranty.','The can made it.'],
 ['Uncle Mel’s Mattress','The demonstration model is still in transit.','Beautiful. Now do it with the mattress.'],
 ['Misstep Mutual','They want to film the part they don’t cover.','Put that in the exclusions.'],
 ['Rent-A-Wreckage','A disaster movie needs a cheaper meteor.','We’re keeping the sound.'],
 ['Sole Survivor','They only need one shoe back.','That’ll sell the left one.'],
 ['Posture Plus','A chiropractor needs a convincing before shot.','We’re booked through August.'],
 ['Take Two Pictures','The premiere is tonight. The lead just quit.','The Academy has been notified.']
];
export const events=[
 ['A local hero','Your crew makes the morning news. Take a paid interview or plug the movie?', ['Take $4,000',4000,0],['Earn 1 reputation',0,1]],
 ['Overtime','The night crew can build a second camera rig. Get a $5,000 appearance fee or double the next success fee?', ['Take $5,000',5000,0],['Double next fee',0,0,'double']],
 ['Sick day','The cast has been sleeping in the van. Do a paid cameo or give everyone a real day off?', ['Take $3,500',3500,0],['Heal the cast',0,0,'heal']],
 ['Late checkout','A motel offers free lodging. Keep the travel budget or trade it for insurance?', ['Take $2,500',2500,0],['Cover next copay',0,0,'cover']],
 ['The edit','The director wants the bloopers. Sell them to cable or save them for the festival?', ['Take $6,000',6000,0],['Earn 1 reputation',0,1]],
 ['Product placement','A soda company wants its logo on the cart. Take cash or demand a cut of the ad?', ['Take $6,500',6500,0],['Double next fee',0,0,'double']]
];
const venues=['plaza','loading-dock','skatepark','garage','carwash','mall','airport','bowling','barn','trampoline','furniture','splash','midway','putt','royal','cinema','picnic'];
const goals={
 air:['Stay airborne','s','Push near full power. Bail on orange for extra lift.',r=>Math.floor((r.maxAir||0)*100)/100],
 points:['Score',' pts','Try 85% power. Bail on orange and aim for props.',(r,score)=>score],
 pose:['Hold an air pose','','Bail on orange. Hold Pose in the air for at least a beat.',r=>r.style?.poses||0],
 bail:['Perfect bail','','Tap Bail as the strip turns orange.',r=>+!!r.huck],
 flip:['Finish a flip or roll','','Hold Flail and a direction in the air for a full turn.',r=>r.tricks?.length||0],
 rebound:['Rebound once','','Release Pose before landing. Tap Bounce on impact.',r=>r.style?.rebounds||0],
 smash:['Break',' props','Aim for a yellow lightning sign to start a chain.',r=>r.property?.hits||0]
};
export function fresh(){
 return {levels:[0,0,0],reels:0,films:0,wins:0,best:0,tour:null};
}
const integer=(v,max,min=0)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
export function restore(value){
 let data;
 try {data=JSON.parse(value)}catch{return fresh()}
 if(!data||!Array.isArray(data.levels)||data.levels.length!==3||!data.levels.every(l=>integer(l,3))||
   !['reels','films','wins','best'].every(k=>integer(data[k],1e10)))return fresh();
 const t=data.tour;
 if(!t)return data;
 const cast=Array.isArray(t.cast)&&t.cast.length===talent.length&&t.cast.every((c,i)=>
    (!c&&i>1)||(c&&integer(c.wear,4)&&integer(c.hits,8)));
 const valid=cast&&t.cast.some(c=>c?.wear<4)&&integer(t.day,DAYS,1)&&integer(t.seed,999999)&&integer(t.rep,30)&&integer(t.cash,1e7,-1e6)
   &&integer(t.sold,8)&&integer(t.event,events.length-1,-1)&&['','double','cover'].includes(t.perk)
   &&['','win','closed','flop'].includes(t.ending)&&integer(t.paid,40)
   &&(!t.booked||(!t.ending&&t.event===-1&&integer(t.booked.side,1)&&integer(t.booked.id,talent.length-1)&&t.cast[t.booked.id]?.wear<4));
 if(!valid)data.tour=null;
 return data;
}
const rookie=()=>({wear:0,hits:0});
export function begin(d,seed){
 if(d.tour&&!d.tour.ending)return;
 d.tour={day:1,seed,cash:22000+d.levels[0]*4000,rep:0,sold:0,perk:'',event:-1,
   cast:talent.map((_,id)=>id<2?rookie():null),booked:null,ending:'',paid:0};
}
export function bids(t){
 const final=t.day===DAYS;
 const roll=n=>Math.abs(Math.imul(t.seed+1,1597334677)^Math.imul(t.day*9+n,747796405))>>>0;
 return [0,1].map(side=>{
  const hard=side===1;
  let venue=venues[(roll(1)%venues.length+side*7)%venues.length];
  const easy=['points','bail','pose','points','bail'], bold=['flip','rebound','points','smash','air'];
  let id=hard?bold[roll(2)%bold.length]:easy[roll(3)%easy.length];
  if(t.day===1){venue=hard?'skatepark':'plaza';id=hard?'bail':'air'}
  if(id==='smash')venue=['plaza','mall','airport','barn'][roll(4)%4];
  if(id==='air'&&hard)venue=['trampoline','plaza','carwash'][roll(4)%3];
  if(final){venue=hard?'skatepark':'plaza';id=hard?'flip':'points'}
  const target=id==='air'?(hard?1.5:.7):id==='points'?(hard?14000:final?10000:2500+t.day*600):id==='smash'?3:1;
  const [verb,unit,hint,value]=goals[id],client=final?7:(roll(0)+side*3)%7;
  return {side,venue,id,target,client,hint,value,
    label:unit?verb+' '+target.toLocaleString('en-US')+unit:verb,
    rep:hard?2:1,fee:(final?hard?48000:28000:hard?19000+t.day*1200:9500+t.day*600)*(t.perk==='double'?2:1),
    cost:hard?7000:3500};
 });
}
const office=t=>t&&!t.ending&&!t.booked&&t.event===-1;
export function hire(d,id){
 const t=d.tour;
 if(!office(t)||!integer(id,talent.length-1,2)||t.cast[id]||t.cash<=talent[id][4])return false;
 t.cash-=talent[id][4];t.cast[id]=rookie();return true;
}
export function choose(d,n){
 const t=d.tour;
 if(!t||t.ending||t.booked||t.event<0||!integer(n,1))return false;
 const [,cash,rep,perk]=events[t.event][n+2];
 t.cash+=cash;t.rep+=rep;t.event=-1;
 if(perk==='heal'){for(const c of t.cast)if(c)c.wear=0}
 else t.perk=perk||'';
 return true;
}
export function upgrade(d,id){
 if(!integer(id,2)||d.tour?.booked)return false;
 const cost=d.levels[id]+1;
 if(cost>3||d.reels<cost)return false;
 d.reels-=cost;d.levels[id]++;return true;
}
export function book(d,side,id){
 const t=d.tour;
 if(!office(t)||!integer(side,1)||!integer(id,talent.length-1)||!(t.cast[id]?.wear<4))return false;
 t.booked={side,id};return true;
}
export function settle(d,r,score){
 const t=d.tour;
 if(!t?.booked||t.ending)return;
 const {side,id}=t.booked,job=bids(t)[side],actor=t.cast[id];
 t.booked=null;
 const value=job.value(r,score),hit=value>=job.target;
 const gross=hit?job.fee+d.levels[2]*1000:0;
 const extra=talent[id][6](r),streak=hit?actor.hits*500:0;
 const medical=t.perk==='cover'?0:Math.round(Math.min(6000,(r.bill+4150)*.05)*(actor.wear>=2?1.5:1)*(id===1?.5:1)*(1-d.levels[1]*.15));
 const net=gross+extra+streak-medical-job.cost;
 t.cash+=net;t.perk='';
 if(hit){t.sold++;t.rep+=job.rep;actor.hits++}
 for(const c of t.cast)if(c&&c!==actor)c.wear=Math.max(0,c.wear-2);
 actor.wear=id===3?0:Math.min(4,actor.wear+(r.fractures>=3?3:r.injuries.length?2:1));
 if(t.cash<=0)t.ending='closed';
 else if(t.day===DAYS)t.ending=hit&&t.rep>=TARGET?'win':'flop';
 if(t.ending){
   d.films++;if(t.ending==='win')d.wins++;
   d.best=Math.max(d.best,t.cash);
   t.paid=Math.floor(t.sold/2)+(t.ending==='win'?3:0);
   d.reels+=t.paid;
 }else{
   if(t.day%2===0)t.event=(t.seed%events.length+t.day/2-1)%events.length;
   t.day++;
 }
 return {value,hit,gross,extra,streak,medical,net};
}
