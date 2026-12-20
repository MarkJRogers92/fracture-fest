// Every condition works on the actual run, independent of the replay UI.
export const finales = [
 ['Self Checkout','Get hit by your own cart after bailing.',r=>r.cartContact],
 ['The Chiropractor','Land a backflip into a folding table or food court table.',r=>r.backTable],
 ['Express Checkout','Send the cart through a display window.',r=>r.cartGlass],
 ['The 401(k)','Run up $10,000 of property damage.',r=>r.property?.total>=10000],
 ['The Lawsuit','Slide two metres on a wet set and tip the sign.',r=>r.dress?.slide>=2&&r.dress?.sign],
 ['Nothing to See Here','Bail, fly for a second and escape with no diagnoses.',r=>r.huck&&r.maxAir>=1&&!r.injuries.length],
 ['All Sales Final','Start a cascade of four or more objects.',r=>r.property?.best>=4],
 ['The Split','Hit at least six pins and land a pose.',r=>r.pinCount>=6&&r.style.poses],
 ['Frequent Flyer','Finish a trick, rebound and land a second pose.',r=>r.tricks.length&&r.style.rebounds&&r.style.poses>=2],
 ['On the House','Score a perfect bail and a merchandise bonus on a road trip course.',r=>r.huck&&r.trip?.seen.size],
 ['Clean Sweep','Bank a roll against a different surface after impact.',r=>r.aftertouch?.banks],
 ['False Advertising','Break a glass pane without a single fracture.',r=>r.glass.size&&!r.fractures]
];
export const rivalBoard=[
 ['Marty “The Deductible” Diaz','plaza',12000,'On the steps, bail on orange and tuck.'],
 ['Dot Delaney','bowling',17000,'Split the pins with a smooth, straight launch.'],
 ['Ronnie Receipts','barn',23000,'Knock down a shelf and the soda machine.'],
 ['June “No Comment” Park','mall',32000,'Hold a dive toward the window at the back.']
];
export function edition(r,score){
 const bits=[
   r.finales[0]&&r.finales[0]+' takes top billing',
   r.cartContact&&'Empty cart comes back for the last word',
   r.strike&&'Bowling league asks for a moment of silence',
   r.pinCount>=3&&'Pinsetter files for early retirement',
   r.property?.total>=5000&&'Local insurer changes phone number',
   r.trip?.jet&&'Backyard physics makes a big splash',
   r.barnShelves&&'Sale items now available on floor',
   r.style.rebounds&&'Gravity appeals ruling, loses twice',
   r.maxAir>2&&'Witnesses report low-flying patient',
   !r.injuries.length&&'Emergency room gets an unexpected break',
   r.glass.size&&'Glass ceiling replaced with actual sky',
   r.fractures>=5&&'Orthopedic wing orders extra chairs',
   score>25000&&'Area stunt breaks hospital calculator',
   r.huck&&'Perfect takeoff, disputed landing',
   r.bailTiming?.early&&'Local rider leaves before the opening act',
   r.bailTiming&&!r.bailTiming.early&&'Last-minute exit rattles spectators',
   score<2500?'Neighbors ask if that was it':'Witnesses claim the cart started it'
 ].filter(Boolean);
 return bits[r.finales.length?0:Math.abs(score)%bits.length];
}
export function parseDare(code,chairs,courses,modIds,slotCount,propCount=4){
  if(typeof code!=='string'||code.length>780||!/^#ff190=[a-zA-Z0-9_-]+$/.test(code))return null;
  try{
    const p=JSON.parse(atob(code.slice(7).replace(/-/g,'+').replace(/_/g,'/')));
    if(!Array.isArray(p)||p.length!==7)return null;
    const [kind,c,ride,mods,dress,theme,goal]=p;
    if(!Number.isSafeInteger(goal)||goal<1||goal>1e10)return null;
    if(kind==='tour'){
      if(typeof c!=='string'||!/^[A-Z0-9]{1,12}$/.test(c)||!Array.isArray(ride)||ride.length>4||ride.some(x=>!['chiro','lastCall','hazard','overtime'].includes(x))||new Set(ride).size!==ride.length||![1,2,3,4,5].includes(mods)||!Number.isInteger(dress)||dress<1||dress>999||theme!==0)return null;
      return {kind,seed:c,unlocks:ride,rules:mods,leg:dress,goal};
    }
    if(!['score','bill'].includes(kind)||!courses.includes(c)||!chairs.includes(ride)||(c==='ramp'&&ride!=='wheelchair')||![1,0].includes(theme))return null;
    if(!Array.isArray(mods)||mods.length>modIds.length||mods.some(m=>!modIds.includes(m))||new Set(mods).size!==mods.length)return null;
    if(!Array.isArray(dress)||dress.length!==slotCount(c)||dress.some(n=>!Number.isInteger(n)||n<0||n>=propCount))return null;
    return {kind,c,ride,mods,dress,theme,goal};
  }catch{return null}
}
export const encodeDare=fields=>'#ff190='+btoa(JSON.stringify(fields)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
