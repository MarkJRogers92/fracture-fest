// The sets share a three-stamp collection. In each row: first reaction,
// follow-up, hidden ending, then a lead for the player.
export const features = {
  barn: ['Forklift certified','Loading breach','Soda liability','Tip a shelf to start the forklift','Topple the soda machine and time a rebound.'],
  wedding: ['Cake delivery','Drop the bass','Open bar','Dislodge the cake to send the dessert cart into the DJ','Land an air trick and spill champagne.'],
  bowling: ['Ball return','Reverse sweep','Lane violation','Tip three pins to fire the return balls','Hit the return with your rider for a trip back up the lane.'],
  mall: ['Flash sale','Cart avalanche','No refunds','Hit the sale display or splash into the fountain','Hit food court furniture with both a runaway cart and the rider.']
};
// The smaller sets use the objects already in each venue. The second beat
// always needs more movement, or a second landing, after the first.
export const otherSets = {
  plaza:['Press run','Extra edition','Stop the presses','Newsstand','roll'],
  'loading-dock':['Misdelivery','Express freight','Return postage','Export crate','rebound'],
  skatepark:['On the record','Tracking shot','Director down','Track camera','flip'],
  garage:['Expired meter','Tow away zone','Booted','Pay station','roll'],
  carwash:['Pre-soak','Deluxe wash','Free wax','Foam pump','pose'],
  ramp:['Incoming','Code brown','Double shift','Supply case','rebound'],
  airport:['Unclaimed','Gate change','Upgrade denied','Lost baggage','pose'],
  furniture:['Some assembly','Shelf life','Allen key witness','bookcase','rebound'],
  trampoline:['First orbit','Gravity assist','Space program','spring bed','flip'],
  splash:['Undertow','High tide','Deep end','pool float','pose'],
  midway:['Rigged game','Prize avalanche','County injunction','prize block','rebound'],
  putt:['Fore','Bank holiday','Unplayable lie','golf ball','flip'],
  royal:['Cold streak','House money','Comped buffet','chip stack','roll'],
  cinema:['Previews','Feature presentation','Post credits','popcorn tub','pose'],
  picnic:['Cooler run','Potluck','Health inspector','cooler','flip'],
  superstore:['Doorbuster','Store credit','Extended warranty','TV box','rebound'],
  court:['Objection','Mistrial','Class action','case file','roll'],
  cruise:['All aboard','Rough seas','No lifeboats','buffet trolley','pose'],
  studio:['Action','Print it','Final cut','set panel','roll'],
  site:['Hard hat','Overtime','Zero days','barrel','pose'],
  village:['Early bird','Lights out','Bingo riot','shuffle puck','rebound'],
  scrapyard:['Spare parts','Tread lightly','Salvage title','spare tire','rebound'],
  lodge:['Snow day','Lift ticket','Black diamond','sled','flip'],
  museum:['Lab partner','Split the atom','Peer review','atom','pose'],
  funeral:['Late arrival','Double booking','Family discount','flower stand','roll']
};
export const stages = ['Break the striped wall','Tip the tall shelf','Ride the fallen shelf'];
export const approach = ['Aim straight. Keep the cart low to break through.','The middle is open. Send the cart straight into the shelf.','A low push catches the ramp. Steer into the chain reaction.'];
export function progress(input) {
  const data = Object.create(null);
  for (const id of [...Object.keys(features), ...Object.keys(otherSets)]) {
    const o = input?.[id];
    data[id] = {mask:[1,3,7].includes(o?.mask)?o.mask:0,
      best:Number.isSafeInteger(o?.best)&&o.best>0?o.best:0};
  }
  return data;
}
export function result(prior, score, advanced, stage) {
  const last = prior.length === 2;
  const perfect = last && advanced && prior.every(p=>p.hit);
  const bonus = (advanced ? [2500,5000,7500][stage] : 0) + (perfect ? 10000 : 0);
  const sum = prior.reduce((s,p)=>s+p.score+p.bonus,score+bonus);
  return {score,bonus,sum,hit:advanced,last,perfect,next:Math.min(2,stage+Number(advanced))};
}
