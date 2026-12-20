// Each call has two parts written for the same incident and announcer.
// Kit does live play by play. June has the claim open before the replay airs.
// Keep compositions finite so that testing can inspect every possible reading.
export const voices = ['Kit Rush','June Park'];
const calls = {};
function card(topic,kitOpen,kitClose,juneOpen,juneClose) {
  calls[topic] = [[kitOpen,kitClose],[juneOpen,juneClose]].map(pair=>pair.map(text=>text.split('|')));
}
card('plaza',
  'We’re live at City Hall.|Big day for local government!|The council is on its feet!',
  'They finally got a motion to pass.|Even the pigeons want a recount.|That’s one way to get on the ballot.|The mayor just swallowed his gum.',
  'I checked the city budget.|The clerk called.|I have the minutes.',
  'Apparently we own those stairs.|Public works has requested a spatula.|They’ve rezoned the steps for mixed use.|The steps are now a dependent.');
card('loading-dock',
  'Rush delivery!|That’s freight, folks!|All eyes on the loading bay!',
  'Somebody scan that man.|The forklift just backed away slowly.|He came with his own packing peanuts.|I’ve seen better landings by a pallet.',
  'I pulled the manifest.|I spoke to dispatch.|Your tracking just updated.',
  'The driver left you with a neighbor.|We’ll need a signature from both shoes.|That end was supposed to stay up.|You’ve been marked perishable.');
card('skatepark',
  'The locals are filming!|Big moment at the park!|The kids have a verdict!',
  'They’re calling it a 360 copay.|An eight-year-old just retired you.|One of them just unlearned a trick.|A scooter kid offered you lessons.',
  'I checked the waiver.|The park called.|I asked the instructor.',
  'Nobody signed up for adult beginners.|The helmet gets its own insurance.|You’re too old for a juice box.|They do have a class on stopping.');
card('garage',
  'What an entrance on level five!|The valet drops the keys!|The whole garage heard that!',
  'A sedan just rolled up its windows.|Even the ramp wants a cigarette.|And the award goes to the concrete!|A car alarm’s trying to harmonize.',
  'I found your parking stub.|I checked with the booth.|We’ve reviewed the garage tape.',
  'The gate only takes exact change.|You’re still on the clock.|Validation was for the car.|They’ve billed you for two spaces.');
card('carwash',
  'All that for ten bucks!|The brushes are loving it!|Welcome to Suds City!',
  'That’s a whole lot of undercarriage.|The wax guy just took off his ring.|We may have to blur the rinse cycle.|He’s got that new hip smell.',
  'I read the wash menu.|I called the attendant.|I checked the receipt.',
  'Your dignity is dry-clean only.|The deluxe package requires pants.|It says nothing about a happy ending.|You missed a spot behind the spleen.');
card('ramp',
  'Right outside the ER!|That’s home field advantage!|The doctors are watching!',
  'The stretcher barely got warmed up.|The intern just made varsity.|They’ve put a revolving door on triage.|I see a nurse timing the commute.',
  'I spoke to admissions.|Your chart came through.|Billing left a message.',
  'You can check out once you check in.|The ramp is a separate provider.|They’ve put your name on a chair.|This counts as curbside pickup.');
card('mall',
  'The food court goes wild!|An absolute mall classic!|Listen to that atrium!',
  'A pretzel just came untwisted.|The mannequin flinched first.|The fountain wants its quarter back.|One guy kept eating his corn dog.',
  'I’ve got the mall directory.|Security called.|I saved your receipt.',
  'Returns are upstairs, naturally.|Your good shoe is at the perfume counter.|The kiosk sells cases for that.|You’re a seasonal display now.');
card('airport',
  'Touchdown at baggage claim!|The whole terminal gasped!|Put that on the arrivals board!',
  'A suitcase just tipped the skycap.|He’s cleared to wander the concourse.|Two pilots are asking for the footage.|That’s a middle seat landing.',
  'I checked the tag.|I’ve heard from the airline.|We’ve located your reservation.',
  'Your pants are connecting through Dallas.|Your dignity flew standby.|You’ll need to gate-check that limp.|The voucher covers one small coffee.');
card('bowling',
  'Gutterball is on its feet!|Big night on the lanes!|Listen to those league guys!',
  'A rental shoe just came untied.|The pins want an instant replay.|I’ve never seen a hot dog bounce.|Somebody get that man a team shirt.',
  'I asked at the counter.|The league called.|I found the lane rules.',
  'Please put yourself back in the rack.|The shoes are sprayed after every use.|Outside balls are discouraged.|This is why we charge by the hour.');
card('barn',
  'What a trip to Bulk Barn!|The sample lady is cheering!|Listen to that checkout line!',
  'A forklift is asking for an autograph.|I can hear twelve packs of applause.|He’s made the centerfold of the circular.|I think that pallet just proposed.',
  'I spoke with membership.|The manager called.|I checked the weekly ad.',
  'You have to buy the bruises by the dozen.|You can split the bill with a church.|The ice comes in sixty-pound bags.|You’re getting a flatbed to your car.');
card('trampoline',
  'Welcome to Orbit!|The spring crew is on its feet!|The sock counter goes wild!',
  'I can hear a stomach filing for divorce.|We’ve got a visual on his lunch.|Even the foam cubes look nervous.|My popcorn just went weightless.',
  'The front desk called.|I’ve read the Orbit waiver.|I asked the birthday host.',
  'You still owe four dollars for socks.|Airspace above the net costs extra.|Lunch cannot be returned that way.|You’ve aged out of the foam pit.');
card('furniture',
  'Welcome to the showroom!|Flat Pack goes wild!|What a furniture debut!',
  'Somebody save the little wrench!|A couch cushion just coughed up change.|He’s the missing piece of the sectional.|The ottoman’s asked for a trade.',
  'I checked the instructions.|I’ve got the assembly sheet.|A sales associate called.',
  'You appear to be part B.|They found your Allen key in a weird spot.|Assembly requires two adults.|They billed your back as a lumbar option.');
card('splash',
  'Undertow is open!|The lifeguard drops the whistle!|What a day at the waterpark!',
  'The lazy river just picked up the pace.|Somebody catch that pair of trunks.|We’ll need a bigger towel.|The wave pool wants to see that again.',
  'I found the pool rules.|The cabana is on line two.|The lifeguard called.',
  'That wristband is all-inclusive.|Nobody has claimed the floating shorts.|Your locker key is in the filter.|The towel deposit is gone.');
card('midway',
  'Tilt County goes bananas!|What a night on the midway!|The carnies are applauding!',
  'A stuffed bear just closed its eyes.|That funnel cake has left the building.|I can see the Ferris wheel blushing.|Somebody ring that damn bell!',
  'I asked the ride operator.|The ticket booth called.|The fair board has ruled.',
  'You’re tall enough, give or take an inch.|That’ll be six more tickets.|You qualify for a very small fish.|No exchanges on livestock.');
card('putt',
  'Drama on thirteen!|The gallery breaks its silence!|A roar at Last Putt!',
  'That windmill needs a minute.|The pencil just snapped in half.|The kid with the blue ball saw it all.|Even the plastic alligator is clapping.',
  'I checked your scorecard.|I spoke with the marshal.|The clubhouse called.',
  'You can take a drop from the shrubbery.|The little pencil is a rental.|The clown’s mouth is out of bounds.|Your ass is technically a hazard.');
card('royal',
  'The house is sweating!|Lucky Break goes wild!|High drama on the casino floor!',
  'We’ve got action on the replay!|The dealer just folded his vest.|A slot machine spat out its gum.|That’s the loudest suit in the house.',
  'The pit boss called.|I checked your player card.|I talked to the cage.',
  'You’ve earned half a shrimp cocktail.|That’s an odd place to keep a chip.|The buffet has cut you off.|The house accepts collateral, sadly.');
card('cinema',
  'The Roxy erupts!|What an opening weekend!|The balcony wants more!',
  'Somebody give that seat a producer credit.|I’d watch that in slow motion.|An usher just gave it two thumbs up.|That’s going in the red band trailer.',
  'I checked your ticket.|The projectionist called.|I spoke with concessions.',
  'Your seat is still in the upright position.|That butter is legally a lubricant.|The matinee crowd has seen enough.|You’ve been recast as a sound effect.');
card('picnic',
  'Backyard history!|Briar Lane is on its feet!|The neighbors loved that!',
  'The grill guy just dropped his tongs.|Two dads have taken off their sandals.|That dog’s gonna need a bigger stick.|Somebody cover the potato salad!',
  'The host just texted.|I spoke to the neighbors.|Your uncle left a message.',
  'You’re bringing paper plates next year.|The folding chairs are rentals.|Nobody knows whose cooler that is.|The dog will return your shoe eventually.');

// Incidents from this run. A call is only eligible if the corresponding
// event actually occurred. Keep every opening compatible with all four endings.
card('payday',
  'That’s five figures in damage!|Ten grand and counting!|Look at that property bill!',
  'Call my brother. He does drywall.|We’ve gone from sports to real estate.|The adjuster just dropped his sandwich.|Somewhere a contractor bought a boat.',
  'I totaled the claim.|I opened a second spreadsheet.|I ran it past accounting.',
  'We’re pricing you by the acre.|You’re gonna need a bigger deductible.|The printer has requested a union.|This qualifies as urban renewal.');
card('chain',
  'One goes, they all go!|An absolute cascade!|Keep that chain going!',
  'I can hear a building inspector crying.|Even the debris is taking a bow.|Get that last one a stunt double.|That’s a conga line of bad decisions.',
  'I watched the chain reaction.|I’ve got the second impact.|I’ve seen the slow motion.',
  'You can only claim one accident.|We bill by the domino.|Apparently those were load-bearing.|The warranty ended on contact.');
card('finale',
  'What a finisher!|Put that finish on a poster!|There’s the signature move!',
  'Get me that on a commemorative plate.|We’ll have to retire those pants.|That’s going straight to late night.|A sports drink just bought the rights.',
  'Your finisher has a name.|The judges like your finish.|That move is on file.',
  'I’d like to change mine.|Legal wants a word with you.|I’ve redacted it for daytime TV.|I can get it on a medical bracelet.');
card('cargo',
  'Look at that stuff fly!|We’ve got loose cargo!|A beautiful scatter!',
  'I see a side hustle in moving.|The crowd’s taking home souvenirs.|One of those got a better score.|Our camera guy’s hiding under a jacket.',
  'I have the inventory.|We found the missing stock.|I spoke with receiving.',
  'It’s all gently used now.|You’ve invented reverse packing.|We’ll need the original boxes.|Do you have anything to declare?');
card('clean',
  'No injuries!|A clean chart!|Nothing on the X-ray!',
  'The intern owes me twenty bucks.|The crowd is checking for wires.|Our skeleton graphic went home early.|That’s some industrial grade luck.',
  'Your chart is blank.|The doctor found nothing.|The scan looks clean.',
  'The pen works. I checked twice.|Please be more specific next time.|We’ve cancelled the group discount.|The hospital gift shop will survive.');
card('hurt',
  'Right in the everything!|I felt that up here!|Oof, turn the volume down!',
  'The crowd just grabbed its own ass.|I think my chair needs a minute.|That sound’s going on my answering machine.|I see a dentist shopping for rims.',
  'I checked the X-ray.|The radiologist called.|I’ve seen your chart.',
  'The little arrow means you’re here.|I’ve circled the expensive bit.|Try turning it off and on again.|You’re going to feel that on payday.');
card('ward',
  'Five fractures or more!|That’s a lot of breaks!|The bone count’s going up!',
  'We just ran out of little red arrows.|The skeleton guy’s on his second marker.|That’s a whole damn percussion section.|Get this patient a punch card.',
  'We counted the fractures.|I checked all those breaks.|I called orthopedics.',
  'You qualify for bulk pricing.|You’re now a group appointment.|The cast guy’s coming in on Sunday.|They’re naming the new wing after you.');
card('perfect',
  'Perfect bail!|Right on the lip!|Timing like a Swiss watch!',
  'That was the last sensible decision.|Look how happy that empty ride is.|I’m giving the thumbs a ten.|The judges didn’t even have to rewind.',
  'I checked the release time.|Your timing was perfect.|We reviewed the bail.',
  'That was the easy part.|You get partial credit for punctuality.|I’ll put it in your good column.|I see the plan ended there.');
card('early',
  'Early exit!|That bail came quick!|A little ahead of schedule!',
  'Nobody tell his date.|The edge is still waiting for a turn.|The camera crew was still at lunch.|We hadn’t even started the countdown.',
  'You went a little early.|You bailed before the mark.|That was premature.',
  'There’s a pamphlet for that.|Your ride would like some space.|Maybe think about baseball.|You could’ve stayed for the credits.');
card('late',
  'That was a late bail!|A little late off the ride!|We’ve missed the window!',
  'The drummer’s already on the next song.|Even the slow motion got impatient.|That thumb was on a coffee break.|The band had packed up and left.',
  'That bail was overdue.|You missed the release window.|You left a little late.',
  'A fee has been applied.|The delay is coming out of lunch.|I can backdate the form a little.|You’ll need to rebook the exit.');
card('air',
  'Still up there!|Look at that hang time!|We’ve broken cloud cover!',
  'Somebody get a net under my lunch.|That’s a layover in coach.|The pigeons have requested a meeting.|My ears just popped.',
  'I checked your flight time.|That was a long flight.|The tower left a message.',
  'The peanuts are eight dollars.|That airspace is a separate plan.|You might owe taxes in another state.|You’ve got enough miles for a tote bag.');
card('boing',
  'Right back up!|That’s a rebound!|We’ve got a second launch!',
  'The floor sent it back with postage.|That’s a two-for-one special.|Gravity’s asking for a rematch.|The judges put their coats back down.',
  'I’ve seen the bounce.|We reviewed the rebound.|You went back for seconds.',
  'That counts as a return visit.|The second landing costs extra.|We don’t validate reentry.|Your coins fell out on the first one.');
card('trick',
  'A full turn!|We’ve got rotation!|Look at that spin!',
  'My chili dog went the other way.|The camera operator just sat down.|Put that on a ceiling fan.|Even the wheel’s taking notes.',
  'I counted the turns.|I saw that trick.|We reviewed the rotation.',
  'Your pockets are empty now.|We found your keys in the cheap seats.|That’s not what spin class means.|Your watch has changed time zones.');
card('roll',
  'An extra hit off the roll!|And another one on the ground!|The follow-up connects!',
  'My playbook ends at the first thud.|A rug salesman just offered a contract.|Look who’s making their own fun!|Rolling over’s the easy part.',
  'I’ve logged the follow-up.|I checked the second contact.|I saw that roll.',
  'That visit needed a referral.|We can fit it on the same receipt.|I’ll need both surfaces to sign.|You can’t list the ground as a friend.');
card('cart',
  'The ride strikes back!|Here comes the cart!|The cart wants a word!',
  'That’s personal, folks.|I knew those wheels were up to something.|We’re going to need separate interviews.|That’s the loyalty program in action.',
  'The cart made contact.|I spoke to the cart.|I saw your little reunion.',
  'You’re both claiming right of way.|One of you needs to wear a bell.|I’ve put you down as acquaintances.|The relationship appears mutual.');
card('strikeout',
  'All ten pins!|That’s a strike!|Clean sweep at Gutterball!',
  'Give that rack the night off.|Somebody bowl a turkey in his honor.|The league guys just put down their beers.|That deserves a really tiny trophy.',
  'All ten are down.|We confirmed your strike.|I checked the scoreboard.',
  'Your prize is a warm pitcher of soda.|You’re still returning the shoes.|That counts as your first date idea.|Please keep your fingers out of the return.');
card('won',
  'A Safety medal!|That’s a pass!|The judges say yes!',
  'The paramedics are going back to lunch.|The coach just ate the whistle.|I love a happy ending.|That’s gonna look great on the fridge.',
  'You’ve passed the trial.|I approved your medal.|Your result is official.',
  'Your parents can finally tell people.|I can get you a gold star at cost.|You’ve earned five minutes unsupervised.|Our congratulations come by mail.');
card('missed',
  'No medal this time!|The judges say try again!|That one’s staying off the podium!',
  'The podium can wait another round.|Plenty of tape left in the camera.|Get the coach a fresh pencil.|Our comeback montage starts here.',
  'I checked the trial rules.|We reviewed the attempt.|I can explain the verdict.',
  'There’s a punch card for retries.|Your practice form is on my desk.|You’ve qualified for more practice.|They’d like to see you again.');
card('bull',
  'Dead center!|Right on the bullseye!|That’s the sweet spot!',
  'That mat’s going on the tour bus.|Get that on a dartboard.|I think the foam just winked.|I could watch that all afternoon.',
  'You hit the center.|We checked the bullseye.|I measured the landing.',
  'The mat would like a raise.|I can expense a new cover.|I’ll have the dent framed.|Precision is surprisingly affordable.');
card('gold',
  'A gold medal!|Top marks for Safety!|Gold for the highlight reel!',
  'Stop the presses, we’ve got a responsible adult.|The champagne’s nonalcoholic!|Our insurance guy just did a cartwheel.|There goes the blooper budget.',
  'I checked your gold medal.|We certified the gold.|That’s an official gold.',
  'Please don’t test it with your teeth.|Your premium dropped a nickel.|It has no resale value.|We’ll deduct the ribbon from payroll.');
card('rerun',
  'Back at the scene!|Same venue, another take!|Our regular is back!',
  'Even the janitor knew the routine.|I’m starting to recognize the gum.|The crowd’s learning the words.|Somebody kept our seats warm.',
  'I recognize this address.|We were just here.|This location again.',
  'I left your file open.|I’ve stopped taking my coat off.|I’ll change the time on the last one.|The staff knows your coffee order.');
card('repeat',
  'Two perfect bails running!|Perfect timing again!|Back-to-back perfect releases!',
  'Is that thumb available for private lessons?|Get the stopwatch signed.|Somebody test that thumb for batteries.|I think we’ve got a metronome.',
  'That’s two perfect exits.|You timed it right again.|Another perfect release.',
  'I’d like to borrow you for my commute.|We can put that on your résumé.|The scheduler wants your number.|That’s almost a marketable skill.');
card('comeback',
  'Redemption!|From a miss to a medal!|What a recovery!',
  'Somebody cue the electric guitar!|The crowd’s tearing up the first scorecard.|We’ll cut the trailer right there.|Your coach finally unclenched.',
  'You passed on the retry.|I updated the failed trial.|That medal changes things.',
  'We can shred the first form.|I’ll tell the boss it was a rehearsal.|You can leave through the main door.|I’m marking this one final.');
card('higher',
  'More damage than last time!|A bigger bill on the rematch!|That repair estimate went up!',
  'A handyman just bought a second boat.|We’re keeping the local economy alive.|Even the cash register needs ice.|One more and they’ll build a toll road.',
  'Your second claim is bigger.|I revised the repair estimate.|Same place, more damage.',
  'I’m switching to the wide paper.|They’re sending a senior adjuster.|Our calculator just got hot.|You’ve earned a dedicated extension.');

card('superstore',
 'Doors opened at six!|It’s Black Friday!|What a bargain!',
 'He got there in two pieces.|His pants are half off.|They knocked forty percent off his height.|He’s the doorbuster.',
 'I checked the return policy.|Customer service called.|I’ve got his receipt.',
 'Put him back in the original box.|We can offer store credit.|The extended warranty was a dollar.|This counts as normal wear.');
card('court',
 'All rise!|Order in the court!|A motion from the floor!',
 'Maybe give him a minute.|The bailiff just lost a bet.|That’s a suspended sentence.|We’ve lost the court reporter.',
 'The judge has ruled.|I read the transcript.|Counsel has a point.',
 'He should have taken the stairs.|The floor will represent itself.|We can settle for six figures.|Gravity has an airtight case.');
card('cruise',
 'Welcome aboard!|Permission to land!|Captain on the deck!',
 'The buffet is fighting back.|He got the unlimited drink package.|His shorts are in international waters.|The shrimp saw it coming.',
 'Travel insurance rang.|I read your itinerary.|The captain left a note.',
 'The deductible is twelve knots.|We’ll dock whatever’s left.|The cabin is now a single.|Your luggage made it to Aruba.');
card('wedding',
 'Here comes the ride!|Make some noise!|What a reception!',
 'The groom’s mother saw this coming.|Somebody catch the trousers.|The best man just got promoted.|He’s taking the plunge literally.',
 'The planner has a question.|I checked the guest list.|The bride called.',
 'Who put him down for the split entrée?|This wasn’t on the registry.|His plus one is a paramedic.|The cake gets its own claim.');
card('studio',
 'Cut!|That’s a wrap!|We got the shot!',
 'His stunt double just called in sick.|The director wants it in French.|His wig needs a trailer.|That noise was the sound guy.',
 'The producer called.|I read his contract.|Payroll had a look.',
 'The sequel is a prequel now.|The credits roll better than he did.|We can fix the pants in post.|The trailer gets his parking space.');
card('site',
 'Hard hats on!|Lunch whistle!|Watch that first step!',
 'The foreman just swallowed his pencil.|Somebody clock him out.|He’s doing his own demolition.|The crane operator took the bus home.',
 'The site inspector rang.|I checked the work order.|A note from management.',
 'That voids the concrete warranty.|We’re back to zero days.|His boots are still on the clock.|He’s billed as loose material.');
card('village',
 'Five o’clock rush!|It’s bingo night!|Here comes the rookie!',
 'Edna just marked off hip.|The bridge club is losing it.|Gladys had him by three lengths.|The walkers want a rematch.',
 'I spoke to the board.|The committee has voted.|I checked the bylaws.',
 'No wheelies after pudding.|We’re raising the speed bumps.|He’s banned from chair yoga.|That’s a two-casserole injury.');
card('funeral',
 'A late arrival!|Look alive!|Quiet in the back!',
 'A man in row three just sat up.|He came dressed for the wrong service.|The organist hit a personal best.|Nobody knows which side he’s on.',
 'The director has a quote.|I checked the arrangements.|The family left a note.',
 'We can validate parking either way.|He was only here to drop off a pie.|The second one is half price.|Please stop calling it a test drive.');

card('scrapyard',
 'Big day at the crusher!|Look at that tread!|Copperhead goes wild!',
 'The spare just passed the original.|The rims want a second opinion.|A hubcap has taken the lead.|That tire still has a few miles left.',
 'I called the yard.|I weighed the cart.|I have the salvage quote.',
 'You’re worth more in parts.|They’ll throw in a new mirror.|The magnet gets a commission.|They only pay for the metal.');
card('lodge',
 'Here comes ski patrol!|Straight down the mountain!|What a day on the slopes!',
 'Someone catch that mitten.|A sled just qualified for nationals.|The lodge is out of ice.|The snowcat wants a head start.',
 'I checked the trail map.|I found the lift ticket.|I spoke to the instructor.',
 'You skipped the bunny hill.|Hot cocoa is extra.|We’ll send your skis on ahead.|That was the parking lot.');
card('museum',
 'Science in action!|Field trip of the year!|That settles the debate!',
 'The third graders are taking notes.|Gravity wins again.|That’s going in the textbook.|The planetarium just saw stars.',
 'I read the plaque.|I asked the docent.|The lab sent its findings.',
 'We can rule out levitation.|The control group took the stairs.|The exhibit is hands only.|We’ll need a bigger bell jar.');

card('compound',
 'That one needs a close-up!|We have a big break!|Get the replay up!',
 'I heard it through my headphones.|Even the X-ray flinched.|Nobody in row five is chewing anymore.|Our sound guy just took off his headset.',
 'I spoke to radiology.|The pictures came back.|I checked the chart.',
 'That bone needs its own room.|The cast comes in two installments.|Your skeleton has filed for separation.|We’re going to need a longer clipboard.');
card('stuntCrash',
 'Full credit for the trick!|Count the stunt!|What a move up top!',
 'The bones want a recount.|The landing cost a little extra.|That cast is going on the trophy shelf.|One judge just held up an X-ray.',
 'I watched the stunt again.|I saw the judges’ cards.|The scores are in.',
 'You can sign the cast with a ten.|Style points won’t cover the splint.|I’ll put the trick on your chart.|Your bones preferred the rehearsal.');
card('hatTrick',
 'Three targets down already!|A whole row is moving!|Count those souvenirs!',
 'That cart just cleared inventory.|The cleanup crew is stretching.|We’re running out of things to hit.|You can hear the price tags coming off.',
 'I spoke to the floor manager.|I checked the stockroom.|We’ve counted the pieces.',
 'You’re our new returns department.|Everything is on the floor now.|The deposit is gone.|We’ll mail you the labels.');
card('comebackClean',
 'A clean return!|Look who walked away!|No damage on the chart!',
 'Our regular just broke the streak.|The stretcher went back empty.|I can see the nurse waving goodbye.|Even the shoes made it.',
 'I compared the two charts.|I pulled your last file.|We checked twice.',
 'Last time you needed a cast.|The old X-rays were yours after all.|We can cancel the usual order.|You’re getting harder to bill.');
card('personalBest',
 'A new course best!|That beats the old mark!|Move that name up the board!',
 'I hope somebody saved the tape.|The old record had a good run.|Even the cart deserves a little plaque.|The crowd is doing the math.',
 'I checked the scorebook.|I found the old record.|The numbers are official.',
 'I’ll update your permanent record.|I’m billing the difference.|You owe the old you an apology.|We’ll need fresh ink for that one.');
card('closeCall',
 'Straight through the finish!|That counts!|Look at that damage budget!',
 'A little less padding and we go home.|One more spill and it was over.|The green line never looked so good.|The judge has finally exhaled.',
 'I checked the trial result.|I saw the condition score.|The finish crew called.',
 'You passed by the skin of your knee.|We’ve used the last of the padding.|I’d frame that one very carefully.|You can stop holding your breath now.');

// Build just the eligible combinations at runtime. Cache text and speaker so
// callers can display the identical line again when reopening the same report.
const cache = new Map();
export function boothLines(topic) {
  if (!Object.hasOwn(calls,topic)) return [];
  if (!cache.has(topic)) cache.set(topic,calls[topic].flatMap(([opens,closes],who)=>
    opens.flatMap(open=>closes.map(close=>({speaker:voices[who],text:open+' '+close,topic,open,close})))));
  return cache.get(topic);
}
export const boothKeys = Object.keys(calls);

export function boothTopics(run,course,safety,last) {
  const events = [course, run.injuries?.length ? 'hurt' : 'clean'];
  if (run.injuries?.some(i=>i.fracture&&i.tier>=5)) events.push('compound');
  if (run.fractures>0 && run.tricks?.length) events.push('stuntCrash');
  if (run.trip?.seen?.size>=3) events.push('hatTrick');
  if (!safety && run.beatRecord) events.push('personalBest');
  if (safety?.passed && safety.budget>0 && safety.budget-safety.burden<=1) events.push('closeCall');
  if (run.fractures >= 5) events.push('ward');
  if (run.maxAir >= 1.7) events.push('air');
  if (run.trip?.score && run.trip.seen?.size) events.push('cargo');
  if (run.property?.total >= 10000) events.push('payday');
  if (run.property?.best >= 2 || run.smashChain?.best >= 2) events.push('chain');
  if (run.hits?.['Shopping cart']) events.push('cart');
  if (course === 'bowling' && run.strike) events.push('strikeout');
  if (run.aftertouch?.hits) events.push('roll');
  if (run.style?.rebounds) events.push('boing');
  if (run.tricks?.length) events.push('trick');
  if (run.finales?.length) events.push('finale');
  if (safety) {
    events.push(safety.passed ? 'won' : 'missed');
    if (run.safe?.target?.grade === 'bull') events.push('bull');
    if (safety.medal === 'Gold') events.push('gold');
  } else if (run.huck) events.push('perfect');
  else if (run.bailTiming) events.push(run.bailTiming.early ? 'early' : 'late');
  if (last?.course === course && last.safe === Boolean(safety)) {
    events.push('rerun');
    if(last.fractures>0 && run.injuries?.length===0) events.push('comebackClean');
    if (last.huck && run.huck) events.push('repeat');
    if (last.passed === false && safety?.passed) events.push('comeback');
    if (last.damage > 0 && run.property?.total > last.damage) events.push('higher');
  }
  return events;
}

export function makeBoothDeck(random=Math.random,age=()=>Infinity) {
  const history=new Map(), phrases=new Map(), shown=new WeakMap();
  let last, turn=0, speaker='', topic='';
  const choose=a=>a[Math.floor(random()*a.length)];
  // Every enabled report updates the callback facts, including those spoken
  // by a recorded voice. Never keep a Rapier world or full replay in history.
  return (run,course,safety=null,select=true)=>{
    let report=shown.get(run);
    if (!report) {
      report={keys:boothTopics(run,course,safety,last)};
      shown.set(run,report);
      last={course,fractures:run.fractures,safe:Boolean(safety),passed:safety?.passed,huck:run.huck,damage:run.property?.total||0};
    }
    if (!select) return null;
    if (report.call) return report.call;
    const lines=report.keys.flatMap(boothLines);
    const visits=l=>history.get(l.text)?.n || 0;
    const min=Math.min(...lines.map(visits));
    let pool=lines.filter(l=>visits(l)===min);
    const prefer=predicate=>{const subset=pool.filter(predicate);if(subset.length)pool=subset;};
    prefer(l=>age(l.text)===Infinity);
    prefer(l=>turn-(history.get(l.text)?.at??-100) >= 12);
    prefer(l=>turn-(phrases.get(l.close)??-100)>=7);
    prefer(l=>l.speaker!==speaker);
    prefer(l=>turn-(phrases.get(l.open)??-100)>=4);
    prefer(l=>l.topic!==topic);
    // Occasionally call back to a specific previous result. Otherwise
    // favor what just happened over a generic remark about the venue.
    if(random()<.5) prefer(l=>['repeat','comeback','higher','comebackClean'].includes(l.topic));
    prefer(l=>['compound','stuntCrash','hatTrick','personalBest','closeCall','comebackClean'].includes(l.topic));
    if(random()<.58) prefer(l=>![course,'hurt','clean','rerun'].includes(l.topic));
    const picked=choose(pool);
    topic=picked.topic;
    speaker=picked.speaker;
    history.set(picked.text,{n:min+1,at:turn});
    phrases.set(picked.open,turn);phrases.set(picked.close,turn++);
    report.call=picked;
    return picked;
  };
}
