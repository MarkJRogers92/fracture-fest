// A single card per rig. The geometry and impulses belong to the live world.
// z locates the swing plane in the open space before the venue's targets.
export const chainSets = {
  site:       { name:'Steel rain', cargo:'Pipe rack', kind:'pipe', color:0xffb523, z:8.29, side:-1, speed:1.12 },
  scrapyard:  { name:'Rubber avalanche', cargo:'Tire tower', kind:'tire', color:0xff6742, z:7.36, side:1, speed:1.23 },
  lodge:      { name:'Whiteout', cargo:'Snowballs', kind:'snow', color:0x46cafa, z:7.25, side:-1, speed:1.02 },
  museum:     { name:'Meteor shower', cargo:'Meteorites', kind:'rock', color:0x66eedb, z:7.36, side:1, speed:1.04 },
  superstore: { name:'Sold out', cargo:'Vending machines', kind:'soda', color:0xff5979, z:8.42, side:-1, speed:1.28 },
  studio:     { name:'Cut the lights', cargo:'Stage lights', kind:'lamp', color:0xeab3ff, z:8.74, side:1, speed:1.16 },
};

export function newChain(id) {
  if (!Object.hasOwn(chainSets,id)) return null;
  return {id, events:[], best:0, points:0, hitBy:[], paid:new Set()};
}

// One award per component, including a single return hit per moving body.
// A score belongs to simulation time even when cinematic playback slows down.
export function linkChain(run, key, name, base, at, position) {
  if (run.paid.has(key)) return null;
  run.paid.add(key);
  const prev = run.events.at(-1);
  const count = prev && at-prev.at <= 1.4 ? prev.count+1 : 1;
  const mult = Math.min(5, count);
  const event = {key, name, at, count, mult, points:base*mult,
    position:{x:position.x,y:position.y,z:position.z}};
  run.events.push(event);
  run.best = Math.max(run.best,count);
  run.points += event.points;
  return event;
}

// Map the strongest sequence onto recorded time. The X-ray can stretch a
// fraction of a physics second over several seconds of footage.
export function chainCut(run,frames) {
  if (!run || run.best < 2 || !frames.length) return null;
  const last = run.events.findIndex(e=>e.count===run.best);
  const cues = run.events.slice(last+1-run.best,last+1).map(e=>{
    const frame=frames.find(f=>f.sim>=e.at) ?? frames.at(-1);
    return {...e,time:frame.time};
  });
  const peak = cues.find(e=>e.key==='return:ball') || cues.find(e=>e.key==='pier') || cues.at(-1);
  return {name:chainSets[run.id].name,cues,peak,low:Math.max(0,cues[0].time-.52),
    high:Math.min(frames.at(-1).time,cues.at(-1).time+1.28)};
}
