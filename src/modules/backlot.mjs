// Arcade's sports desk. Only bounded, measured values cross the save boundary.
// The company cast can moonlight here, without changing a film's budget or bookings.
import {talent} from './studio.mjs';

export const sponsors=[
  {name:'Uncle Al’s Mats',spot:5,goal:'Perfect bail',tip:'Bail when the strip turns orange.',pay:3,hit:r=>!!r.huck},
  {name:'Flexi Cast',spot:1,goal:'Rebound once',tip:'Release Pose before impact, then tap it on the cue.',pay:5,hit:r=>r.style?.rebounds>0},
  {name:'Zipper Pants',spot:4,goal:'Finish an air trick',tip:'Hold Flail and a direction for a full turn.',pay:6,hit:r=>r.tricks?.length>0}
];
export const covers=[
  ['jackpot','Local rider breaks the bank. Teller unharmed.','Score at least 35,000 in one crash.',r=>r.score>=35000],
  ['flight','Air traffic asks for a flight plan','Stay airborne for two seconds.',r=>r.air>=2],
  ['double','Rider sticks two landings. Neither on purpose.','Earn two finishers in one crash.',r=>r.finishers>=2],
  ['dent','Insurance office boarded up from inside','Cause $15,000 in property damage.',r=>r.damage>=15000],
  ['retire','Professional stunt team beaten by shopper','Beat all six performers at a single venue.',r=>r.win&&r.wins===talent.length],
  ['suit','Case dismissed. Court keeps the tape.','Close a lawsuit with two low-bill runs.',r=>r.closed],
  ['ad','Local celebrity now available in three sizes','Earn a payout from each sponsor.',r=>r.clients===sponsors.length],
  ['flip','Gravity appeals. Rider requests a second hearing.','Rebound and finish an air trick in the same run.',r=>r.rebound&&r.trick],
  ['secret','Witnesses insist this was not in the brochure','Discover a secret reaction.',r=>r.secret],
  ['tour','Area performer no longer welcome in ten zip codes','Win a cast challenge at ten venues.',r=>r.winsAway>=10]
];
const count=(v,max=1e9)=>Number.isSafeInteger(v)&&v>=0&&v<=max?v:0;
const brand=n=>Number.isInteger(n)&&n>=0&&n<sponsors.length?n:-1;
const venue=v=>{
  const visits=count(v?.visits),wins=Math.min(visits,count(v?.wins));
  return {visits,wins,losses:Math.min(visits-wins,count(v?.losses)),peak:count(v?.peak,1e12),claims:Math.min(visits,count(v?.claims))};
};
export function restore(raw,courses){
  let d;
  try{if(typeof raw==='string'&&raw.length<=24000)d=JSON.parse(raw)}catch{}
  const archives={};
  for(const [key] of covers){
    const item=d?.archives?.[key];
    if(item&&courses.includes(item.course)&&count(item.t,8.64e15))
      archives[key]={course:item.course,t:item.t,score:count(item.score,1e12)};
  }
  return {
    sponsor:brand(d?.sponsor),payouts:sponsors.map((_,i)=>count(d?.payouts?.[i])),
    venues:Object.fromEntries(courses.filter(id=>d?.venues?.[id]).map(id=>[id,venue(d.venues[id])])),
    claims:count(d?.claims),cases:count(d?.cases),open:count(d?.open,2),archives,
    plaintiff:courses.includes(d?.plaintiff)?d.plaintiff:null
  };
}
export function challenger(data,id) {
  const v=venue(data.venues[id]);
  // Losses gradually lower the bar without changing who issued the challenge.
  const slot=(Array.from(id).reduce((n,c)=>n+c.charCodeAt(0),0)+v.wins)%talent.length;
  const target=Math.max(4500,8000+2500*Math.min(7,v.wins)-Math.floor(v.losses/2)*1500);
  return {...v,slot,target,name:talent[slot][0]};
}
export const premium=d=>95+145*d.claims+600*(d.open?1:0);
export function settle(d,id,run,points,time){
  const {slot,target,name,...v}=challenger(d,id);
  const score=count(Math.round(points),1e12),win=score>=target;
  v.visits++; v.peak=Math.max(score,v.peak);
  if(win){v.wins++;v.losses=0}else v.losses++;
  const damage=count(Math.round(run.property?.total||0),1e12);
  const medical=count(Math.round(run.bill||0),1e12)+4150;
  const claim=medical>=80000||damage>=10000;
  let closed=false;
  if(claim){
    v.claims++; d.claims++;
    if(!d.open){d.cases++;d.plaintiff=id}
    d.open=2;
  }else if(d.open){closed=--d.open===0}
  d.venues[id]=v;
  const client=sponsors[d.sponsor],paid=!!client?.hit(run);
  if(paid)d.payouts[d.sponsor]++;
  const stats={score,win,secret:!!(run.reaction?.mask&4),winsAway:Object.values(d.venues).filter(v=>v.wins).length,
    wins:v.wins,damage,closed,air:run.maxAir||0,finishers:run.finales?.length||0,
    clients:d.payouts.filter(n=>n>0).length,rebound:run.style?.rebounds>0,trick:run.tricks?.length>0};
  const fresh=[];
  for(const [key,,,test] of covers){
    if(d.archives[key]||!test(stats))continue;
    d.archives[key]={course:id,t:time,score};fresh.push(key);
  }
  return {slot,name,target,win,claim,closed,fresh,score,brand:d.sponsor,
    sponsorPay:paid?client.pay:0,rivalPay:win?4:0};
}


// A local angle for a completed set piece. Rotate through the regular edition
// again after the discovery, so the same front page won't follow every retry.
const wire={
  barn:'Warehouse hires forklift driver effective immediately',
  wedding:'DJ takes “drop the bass” personally',
  bowling:'League calls emergency vote on which way to bowl',
  mall:'Shopping carts storm food court in search of quarters',
  plaza:'Newspaper reports its own untimely demise',
  'loading-dock':'Package delivered to every address at once',
  skatepark:'Camera crew files claim for extreme close-up',
  garage:'Officials blame pay station pileup on exact change',
  carwash:'Premium wash now includes complimentary concussion',
  ramp:'Hospital moves check-in desk outdoors',
  airport:'Unclaimed luggage identifies itself',
  furniture:'Showroom now selling fully disassembled chairs',
  trampoline:'Park announces new maximum altitude',
  splash:'Pool staff issue inland flood warning',
  midway:'Prize counter moves three feet closer to parking lot',
  putt:'Par for the course raised to five ambulances',
  royal:'Casino reports unscheduled redistribution of chips',
  cinema:'Management confirms popcorn now available in every seat',
  picnic:'Coolers leave barbecue early',
  superstore:'Televisions now half off. Both halves available.',
  court:'Clerk confirms case files have been thrown out',
  cruise:'Buffet switches to table service at high speed',
  studio:'Saloon scene wraps early after wall goes off script',
  site:'Construction crew begins rebuilding construction site',
  village:'Shuffleboard finals postponed until further notice',
  scrapyard:'Scrap dealer makes a mint selling slightly used rims',
  lodge:'Local skier takes the chairlift down for once',
  museum:'Field trip proves gravity still works',
  funeral:'Procession moves ahead of schedule'
};
export function headline(run,visits){
  const r=run.reaction;
  if(!(r?.mask&2)||!Object.hasOwn(wire,r.id))return '';
  if(r.fresh&4)return ['Safety footage disappears under mysterious circumstances',
    'Local expert admits nobody had tried that before','Management begs witnesses to stop clapping'][visits%3];
  return r.fresh&2||visits%3===1?wire[r.id]:'';
}
