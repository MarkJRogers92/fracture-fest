// Each quip is also a complete, speakable line. The byline stays on the paper.
const by = (speaker, ...quotes) => quotes.map(text => ({ speaker, text }));
export const banter = {
  plaza: [
    ...by('Rider',
      'I came down here to contest a parking ticket. How’s my case looking?',
      'I’ve been thrown down a lot of stairs, but never sober.',
      'I got my steps in. I’d like several of them taken back out.',
      'I locked eyes with a pigeon. He knew the whole time.'),
    ...by('City clerk',
      'For a copy of the incident report, come back upstairs.',
      'Motion to ban whatever the hell that was. All in favor?',
      'The mayor will cut the ribbon as soon as we get you untangled.',
      'Public comment is limited to three minutes, including the screaming.'),
    ...by('Witness',
      'The wedding photographer got the whole thing. They want you in the album.',
      'Every pigeon took off except one. He’s been through this before.',
      'My kid asked if that’s how babies are made. Close enough, honestly.',
      'The statue blinked. Swear to God.'),
  ],
  'loading-dock': [
    ...by('Dispatch',
      'Your delivery window is between nine and whenever that stops moving.',
      'Signature required. The driver says he’s already seen everything else.',
      'Marked as delivered. The photo is mostly ass.',
      'Please sign here, here, and anywhere you see a little outline of a man.'),
    ...by('Rider',
      'I thought getting forked at work would be a lot more fun.',
      'Does anybody else hear that beep when I back up now?',
      'I know a guy who can buff this out. He’s a very weird guy.',
      'I’d like to speak to whoever checked the box for loose cargo.'),
    ...by('Foreman',
      'Did you get certified on that, or was that the exam?',
      'Good news. We finally get to peel the zero off the safety sign.',
      'I’m gonna need that in writing. My boss thinks I’m drinking again.',
      'The union says we owe you a break. Poor choice of words.'),
  ],
  skatepark: [
    ...by('Local kid',
      'Sick. Can I have your stuff?',
      'We call that a hospital flip. Yours had a little more hospital.',
      'Do it again. My older sister missed it and she’s into disasters.',
      'My mom wants your mom’s number. I told her you’re like forty.'),
    ...by('Rider',
      'You try looking cool when a twelve-year-old calls you sir.',
      'I was going for a nosegrind. I should’ve looked up the second half.',
      'I got sponsored! It’s a dentist, but still.',
      'My shorts dropped in a full second before I did.'),
    ...by('Witness',
      'Somebody tell the kid with the guitar he doesn’t have to score the replay.',
      'First time I’ve seen the guy selling helmets take a victory lap.',
      'That little girl just did it backwards with a juice box.',
      'The judges want to know if that sound was part of the trick.'),
  ],
  garage: [
    ...by('Attendant',
      'You’re on level three. Your pants are on level two.',
      'There’s a button for assistance. Most people use a finger.',
      'The first fifteen minutes are free. I can see why you rushed.',
      'One more lap and I’m legally required to issue you plates.'),
    ...by('Rider',
      'I can still hear the little beep from when I locked my dignity in the car.',
      'They said to follow the arrows. Did one of those point straight to hell?',
      'I was hoping to get validated. Emotionally, for once.',
      'Level three, row G, and one of my nuts. Somebody write that down.'),
    ...by('Security',
      'That echo’s going to set off the baby monitors across town.',
      'We’ve had a complaint from a car alarm about the noise.',
      'The valet has refused the tip and asked to speak to a priest.',
      'Whoever’s leaning on the horn, please check if it’s a person first.'),
  ],
  carwash: [
    ...by('Rider',
      'I paid for an undercarriage wash. We had very different ideas.',
      'I think that brush and I are common-law married now.',
      'Ten bucks and that brush went further than my last three dates.',
      'I’d like to switch to touchless. Can you do that retroactively?'),
    ...by('Attendant',
      'The little pine tree is complimentary. Please wear it somewhere visible.',
      'The wax is good for six weeks. You are going to be very hard to hug.',
      'Windows up, mouth shut. We thought the second part was obvious.',
      'Hot wax is extra. So was whatever you just moaned at the brush.'),
    ...by('Witness',
      'They got a stain out of those shorts that predated the building.',
      'I’ve never seen somebody floss with a whole car wash.',
      'That was the deluxe package. The basic one leaves your eyebrows alone.',
      'You’re squeaky clean. I mean I can hear you walk.'),
  ],
  ramp: [
    ...by('Triage',
      'We did say to come in if anything changed.',
      'Your usual room, or would you like to try one with a view of the ramp?',
      'We’ve switched your emergency contact to whoever’s looking out the window.',
      'Great timing. The interns were about to practice on a grapefruit.'),
    ...by('Rider',
      'I saw a light at the end of the tunnel. It was the pharmacy drive-through.',
      'I thought outpatient meant I could take the fun way out.',
      'The doctor said I needed a second opinion. I heard him get one on the way down.',
      'The nurse told me to turn my head and cough. I came in for a wrist.'),
    ...by('Medic',
      'That’s the shortest ambulance ride I’ve ever billed for.',
      'We were taking bets upstairs. The nun cleaned us out.',
      'We can see the ramp from the break room. Huge day for the break room.',
      'The revolving door would like a turn.'),
  ],
  mall: [
    ...by('Mall security',
      'Would the parent of a fully grown adult please claim them at the fountain?',
      'Attention shoppers. The floor model has become available.',
      'Please stop throwing coins at the person making the wish.',
      'Cleanup in aisle six. Bring a mop, a priest and a really big towel.'),
    ...by('Rider',
      'I’m only here because somebody said there’d be a free soft pretzel.',
      'Do you do ear piercing? Great. How about unpiercing?',
      'I landed in the lingerie display. Ring it up, I’m committed now.',
      'I told the guy at the kiosk I was in a hurry. He’s still right behind me.'),
    ...by('Security',
      'We got it from six angles and somehow every shot has a thumb in it.',
      'The mannequins have asked to face the wall.',
      'Santa saw the whole thing. You can quit being good for the year.',
      'We’ve roped it off. People think it’s a sneaker release.'),
  ],
  airport: [
    ...by('Gate agent',
      'Any emotional baggage will need to fit under the seat in front of you.',
      'You’ve been upgraded to a middle seat with a lovely view of your own knees.',
      'Please remain seated until we figure out where your seat went.',
      'The captain has turned on the what the hell was that sign.'),
    ...by('Rider',
      'My bag made it to Phoenix. I made it to the carpet.',
      'I wore the nice underwear in case of a pat-down. What a waste.',
      'I’d like to change my answer on the hazardous materials question.',
      'I took my shoes off voluntarily. The rest was a surprise.'),
    ...by('Baggage crew',
      'Full body scan came back. Nobody here can look you in the eye now.',
      'Fragile stickers just tell us where the fun is.',
      'First time we’ve had a suitcase file a missing person report.',
      'Somebody get a pen. We’re adding a pictogram to the carousel.'),
  ],
  barn: [
    ...by('Returns desk',
      'Did you keep the receipt? We’ll need proof you came in here with two good knees.',
      'You can return the cart. The ass print in the bread is a little trickier.',
      'Sir, this is the third time you’ve brought that shoulder back.',
      'We sell those in pairs. Let me check the freezer for your other one.'),
    ...by('Rider',
      'I came for a rotisserie chicken. How the hell did I spend four hundred dollars?',
      'So am I the free sample or do I still get one?',
      'Could somebody grab me a thirty-pack of ice packs?',
      'Good news. I finally got that pickle jar open.',
      'I think I got a splinter in my membership.'),
    ...by('Floor manager',
      'I need somebody in produce who knows where the human tailbone goes.',
      'If you hear a beeping sound, please stop sitting on the scanner.',
      'Would you like to round up to the nearest whole person?',
      'Keep the little yellow sign out. We’ve got a bus coming.',
      'That lady just stepped over you for a cube of cheese.',
      'We’ll be deducting the damage from your two percent cash back.'),
  ],
  soda: by('Vending service',
    'It wanted exact change. I’d say your voice is an octave higher.',
    'You got the can loose. Any chance you can get the guy behind it?',
    'Pick a flavor, champ. You’ve already hit every button.',
    'The machine is fine. It just needs a minute to process what you two did.',
    'That was the last diet cola. You both fought beautifully.'),
  roll: by('Color commentary',
    'That second one looked personal.',
    'You made a conscious decision to go back for seconds. Fascinating.',
    'Heard a little pop there. Could be a knee. Could be my recliner.',
    'You had some momentum left and absolutely nowhere appropriate to put it.',
    'A textbook recovery, right up to the part where the textbook ends.'),
  overdrive: by('Pit crew',
    'We found a spare in the trunk. Quick question. What size collarbone are you?',
    'We could fix that rattle if we knew whether it was you or the cart.',
    'Nobody tell the sponsor how little of this is covered.',
    'We’re out of gauze. How attached are you to that shirt?',
    'You still owe the last guy half a shift and a perfectly good spatula.',
    'My ex said I never commit to anything. I just watched that replay six times.',
    'We can buff that out. Lie still.'),
  bowling: [
    ...by('Lane desk',
      'The rental shoes go in the bin. You can hand the underwear straight to me.',
      'We do birthday parties. We’re going to need a deposit from you.',
      'We can put the bumpers up. We can even tell your date they were stuck.',
      'It’s lane oil. Whatever you and your date had planned, the answer is no.'),
    ...by('Rider',
      'I’m on a first date. How much of that was visible from the snack bar?',
      'I thought I was pretty good until the little screen showed me how I looked.',
      'I would love to know whose fingers those holes were designed for.',
      'I paid for unlimited bowling. Let’s see how brave the manager is.'),
    ...by('League night',
      'There goes our chance of getting the deposit back on those shirts.',
      'The nachos are cold, the beer is warm, and this is the best night of my life.',
      'Somebody check his balls. The bowling ones. Actually, check both.',
      'Give it a minute. The machine spits most things back out.'),
  ],
  cart: [
    ...by('Rider',
      'I thought the little seat was for anybody with two legs and a dream.',
      'I swear this thing steered better with a watermelon in it.',
      'I’ve done worse things in a parking lot. Don’t ask about prom.',
      'I have a coupon for this. It’s in the pocket I can’t get to.'),
    ...by('Cashier',
      'Is this all together, or are we ringing the idiot up separately?',
      'Would you like a bag, or are you just gonna carry on like that?',
      'We tried to scan it. It came up as a rotisserie chicken.',
      'Paper, plastic, or a nice quiet lie down?'),
  ],
  wheelchair: [
    ...by('Rider',
      'I can parallel park this thing between two bar stools. Want to go somewhere?',
      'Next time I’m springing for the cup holder.',
      'I’ve got a guy who can put flames on the spokes.',
      'I’ve been trying to get a little bell on this thing for months.'),
    ...by('Witness',
      'Those tires are still warm. I want the name of your mechanic.',
      'I’ve got ten bucks says you can pop a wheelie.'),
  ],
  chair: [
    ...by('HR',
      'Per my last email, the chair stays in the conference room.',
      'HR would like a word. Several, actually, and one of them is lawsuit.',
      'This is why we’ve gone back to hiring people with no imagination.',
      'You’re still on mute. Thank God.'),
    ...by('Rider',
      'I was trying to turn the lumbar support up. There are so many levers.',
      'Can somebody jiggle my mouse? I’m about to show as away.'),
  ],
  gurney: [
    ...by('Medic',
      'The wheels lock. We usually find out which ones together.',
      'In all fairness, you did ring for a bed with a better view.',
      'Housekeeping wants to know if they should bother tucking the corners in.',
      'I’m putting the fitted sheet back on and you’re going to help.'),
    ...by('Rider',
      'This gown’s open in the back. The whole lot has met my best side.',
      'Somebody’s going to have to explain the draft to the back of this gown.'),
  ],
  wagon: [
    ...by('Rider',
      'That weight limit is a personal attack.',
      'My nephew gets this back at four. Tell me we’ve got time.',
      'Dad used to pull me around the block in this. Dad was a lot slower.',
      'This thing runs on juice boxes and poor supervision.'),
    ...by('Witness',
      'That wagon used to belong to a very successful lemonade business.',
      'I know a good body shop. He mostly does tricycles.'),
  ],
  rebound: [
    ...by('Witness',
      'I said, here comes trouble. Then I had to say it again.',
      'He bounced twice. That’s two more times than my husband.',
      'The second time up we made eye contact. I think we’re engaged.'),
    ...by('Rider',
      'I haven’t rebounded that fast since the divorce.',
      'For a second there I was taller than my problems.',
      'Whoever grabbed me by the underpants back there, thank you.'),
    ...by('Doctor',
      'The floor sent you back. Did you keep the receipt?',
      'That second opinion came awfully fast.'),
  ],
  style: [
    ...by('Rider',
      'Did my shirt come up? I’ve been doing a shocking amount of sit-ups.',
      'I had time up there to think about what to do with my hands. Still blew it.',
      'My dance teacher is either incredibly proud or changing her number.',
      'I call that one the custody weekend.'),
    ...by('Judge',
      'Points for form. Extra points for maintaining eye contact with the panel.',
      'I’m sorry, I need that in slow motion for personal reasons.',
      'We gave the shorts a separate score for artistic expression.',
      'There’s a man in the back holding up his phone number.'),
  ],
  passed: [
    ...by('Instructor',
      'Excellent restraint. Can we get you to talk to the rest of the family?',
      'That’s going on the training tape right after the man with the ladder.',
      'I brought a whistle and everything. Didn’t even get to wet it.',
      'You passed. Can I borrow your footage for my custody hearing?'),
    ...by('Rider',
      'Look at that. My mother can post one.',
      'I stuck the landing. Somebody tell my ex what she’s missing.',
      'I’m trying to be humble, but I’ve already picked my parade route.',
      'I’m going to be absolutely insufferable at dinner tonight.'),
    ...by('Medic',
      'We’re all very proud. A couple of us are out twenty bucks.',
      'I was halfway out of my chair. Nicely done.',
      'I get to finish my sandwich. You’re a good person.',
      'I’ll call off the helicopter. He loves doing that little turn anyway.'),
  ],
  missed: [
    ...by('Instructor',
      'I’ll give you the same advice my dad gave me. Let me out first.',
      'Let’s try one with both eyes open. I’ll do it too.',
      'Hold on. I need to put the cap back on my good pen.',
      'I made a note here. It’s just a very long underline.',
      'We’re going to need the big diagram.'),
    ...by('Rider',
      'I’d like to use my one phone call to ask how the hell you do this.',
      'Can I do the written part for extra credit?',
      'That was the before. You’ll love the after.',
      'If we hurry, my dad will still be in the bathroom.',
      'I think I’m close. The instructor’s drinking water again.'),
  ],
  clean: [
    ...by('Doctor',
      'You’re fine. I’m the one who needs to sit down.',
      'The only thing I can find on the scan is a really good lunch.',
      'Not a scratch. Most action that skeleton’s seen in years.',
      'I’ve seen worse injuries opening a packet of cheese.'),
    ...by('Rider',
      'I didn’t spill a drop. Give me back my drink and I’ll prove it.',
      'All my teeth are here. One of them was missing before, so that’s odd.',
      'Tell the insurance guy to quit sending me those little heart emojis.',
      'Never doubted myself. I’d still like a minute alone with my pants.'),
  ],
  injury: [
    ...by('Triage',
      'On a scale from one to ten, how much do you need this video deleted?',
      'Can you point to where it hurts without using both hands?',
      'Your emergency contact just changed their name to New Phone.',
      'We found your dignity. It was in the little bag with your watch.',
      'Any allergies besides good advice?'),
    ...by('Rider',
      'Can I keep the gown? It makes my ass look mysterious.',
      'Tell the cute nurse I’m fine. Tell the other one I’m dying.',
      'The ambulance guy said he liked my work. Is that a bad sign?',
      'The ice pack goes on my pride. We’ll need a bigger one.',
      'Can I get a note for work? I’d like to be out until management changes.'),
    ...by('Billing',
      'The ride was covered. The noise you made was considered elective.',
      'Good news. You’ve met your deductible for the next three marriages.',
      'We accept cash, credit, and whatever the footage sells for.',
      'You initialed the waiver with a little smiley face. That’ll hold up.',
      'Your claim was denied, but the adjuster wants to buy you a beer.'),
  ],
  pileup: [
    ...by('Doctor',
      'I’m going to need you to circle the parts that are fine.',
      'Your skeleton is doing a very good impression of a bag of hotel ice.',
      'The good news is we finally have enough people for the staff softball team.',
      'The X-ray printer just asked for a cigarette.',
      'We’ve upgraded you from a teaching moment to a whole semester.'),
    ...by('Rider',
      'The surgeon came in with a pencil behind each ear. I don’t care for that.',
      'The doctor said I’m in a stable condition. I heard a horse.',
      'Does this cast come with a little door for the good parts?',
      'I can hear the intern counting. He started over twice.',
      'I asked what the damage was and he turned the monitor to landscape.'),
  ],
  head: [
    ...by('Doctor',
      'The patient knows the year, the president, and the entire carpet jingle.',
      'When asked to follow my finger, the patient followed me into the cafeteria.',
      'Your head scan is in. There’s a song stuck in there pretty good.'),
    ...by('Rider',
      'I see two of you. Both of you are getting my number.',
      'Which one of you is the real doctor? Both of you look expensive.',
      'That knocked a password loose. Everybody look away.'),
  ],
  strike: [
    ...by('Lane attendant',
      'Ten down. The little cartoon turkey is taking a personal day.',
      'Ten down. First time anybody’s scored in this building since 1994.',
      'Perfect strike. I’m still going to need that other shoe back.'),
    ...by('Rider',
      'Did the machine just spell my name with a little heart?',
      'I’ve never been thrown out of a league this fast.',
      'Somebody take a picture before the machine sets me back up.'),
    ...by('League captain',
      'Gorgeous follow-through. Your pants are in the ball return.',
      'We meet on Thursdays. Bring that exact pair of underpants.'),
  ],
  gutter: [
    ...by('Lane attendant',
      'I put the bumpers up out of respect for the people eating.',
      'Your ball is still in the rack. It’s asking for a different family.',
      'Nine lanes open and you picked the snack bar.'),
    ...by('Rider',
      'I need a heavier ball. Or a lighter ass.',
      'Can we put the little dinosaur ramp back out?',
      'That’s fourteen bucks to get to second base with a hardwood floor.'),
  ],
  oneLeft: [
    ...by('League captain',
      'That last pin saw the whole thing. We’ve got a witness.',
      'Somewhere, a very small wooden man is telling this story at a bar.',
      'That one’s been glued down since the divorce.'),
    ...by('Rider',
      'I made eye contact with the last one. Big mistake.',
      'I could get that with my good shoe. Give me a second.',
      'Tell that smug little bastard I’ll be right back.'),
  ],
  domino: [
    ...by('Claims desk',
      'Please stop adding things to the claim while I’m typing.',
      'We’ve had to staple a second building to your file.',
      'The deductible has rolled over and taken out a vending machine.'),
    ...by('Rider',
      'I’d like to apologize to whoever packed the good china.',
      'I said I was done. The rest was momentum.',
      'At some point the cart started making its own decisions.'),
    ...by('Witness',
      'The sound went on so long I started clapping in time.'),
  ],
  highFlyer: [
    ...by('Rider',
      'I could see into the upstairs dentist. He’s got a hot tub.',
      'Up there I could see right into a hotel room. Good for them.',
      'I saw my house. Whose damn car is that?',
      'At the top it got real quiet and I could hear my jeans give up.'),
    ...by('Ground crew',
      'You went off the radar briefly. Then very much back on it.',
      'That pigeon is going to need a minute.',
      'Somebody on a balcony just got a hell of a show.'),
  ],
  seat: [
    ...by('Rider',
      'Well, that’s the first time I’ve ever whistled in two keys.',
      'I’m gonna need a priest, some ice, and my pants in a bag.',
      'The doctor said to take a seat. I said we’re still looking for it.'),
    ...by('Rider',
      'My left cheek has requested separate counsel.',
      'I haven’t been folded up like that since my honeymoon.',
      'I’m going to need one of those little doughnuts. And one to sit on.'),
    ...by('Doctor',
      'We’ve got a very clear picture of the moon landing.',
      'Insurance covers one cheek. The other is out of network.',
      'Would you prefer to stand for the rest of this conversation?'),
  ],
};

// The injury and outcome pools also keep the jokes grounded when a course or ride
// has no lines yet. A Safety pass and a clean medical chart are separate facts.
export function banterTopics(run, course, ride, safety = null) {
  const topics = [course, ride, run.injuries.length ? 'injury' : 'clean'];
  if (safety) topics.push(safety.passed ? 'passed' : 'missed');
  if (course === 'bowling') {
    if (run.strike) topics.push('strike');
    else if (run.pinCount === 9) topics.push('oneLeft');
    else if (run.pinCount === 0) topics.push('gutter');
  }
  if (course === 'barn' && run.barnVend) topics.push('soda');
  if (run.aftertouch?.hits) topics.push('roll');
  if (run.overdrive) topics.push('overdrive');
  if (run.smashChain?.best >= 2) topics.push('domino');
  if (run.maxAir >= 1.7) topics.push('highFlyer');
  if (run.style?.rebounds) topics.push('rebound');
  if (run.style?.poses || run.tricks?.length) topics.push('style');
  if (run.fractures >= 5) topics.push('pileup');
  const hurt = re => run.injuries.some(i => re.test(i.part) || re.test(i.key));
  if (hurt(/head|skull|concussion/i)) topics.push('head');
  if (hurt(/pelvis|coccyx/i)) topics.push('seat');
  return topics.filter(key => Object.hasOwn(banter, key));
}

// Use every eligible line before a repeat. When runs differ, carry the recent
// history across courses and rides and vary the speaker as well as the subject.
export function makeBanterDeck(random = Math.random, age = () => Infinity) {
  const last = new Map();
  const pickOne = arr => arr[Math.floor(random() * arr.length)];
  let turn = 0, previous = '', speaker = '';
  return (run, course, ride, safety, allow = null, freshOnly = false) => {
    const topics = banterTopics(run, course, ride, safety);
    // Shuffle each cycle. The recency guard keeps a cycle boundary from
    // serving up one of the same jokes that just finished the last one.
    const all = topics.flatMap(t => banter[t]);
    const matching = allow && new Set(all.filter(allow));
    if (freshOnly && !matching?.size) return null;
    const candidates = matching?.size ? [...matching] : all;
    const unseen = candidates.filter(line => age(line.text) === Infinity);
    if (freshOnly && !unseen.length) return null;
    // Exhaust even a small pool before a repeat. Once exhausted, shuffle
    // within the oldest quarter rather than replaying the previous order.
    const sorted = unseen.length ? unseen : candidates.slice().sort((a,b) => age(b.text) - age(a.text));
    const lines = unseen.length ? unseen : sorted.slice(0, Math.ceil(sorted.length / 4));
    const allowed = new Set(lines);
    const count = line => last.get(line)?.count || 0;
    const fewest = Math.min(...lines.map(count));
    const eligible = line => allowed.has(line) && count(line) === fewest;
    const cooled = line => eligible(line) && turn - (last.get(line)?.turn ?? -99) >= 8;
    const fresh = lines.some(cooled) ? cooled : eligible;
    const choices = topics.filter(t => banter[t].some(fresh));
    const alternate = choices.filter(t => t !== previous);
    // Open each course with a local punchline, then mix in the ride and result.
    const firstVisit = choices.includes(course) && !banter[course].some(line => last.has(line));
    const special = alternate.find(t => ['strike','oneLeft','gutter','domino','highFlyer','roll','soda'].includes(t));
    const topic = firstVisit ? course : special && random() < .65 ? special : pickOne(alternate.length ? alternate : choices);
    const options = banter[topic].filter(fresh);
    const different = options.filter(q => q.speaker !== speaker);
    const quote = pickOne(different.length ? different : options);
    previous = topic;
    speaker = quote.speaker;
    last.set(quote, { count: fewest + 1, turn: ++turn });
    return quote;
  };
}

// Each line's recorded read is stored under this key (FNV-1a over the UTF-16 code
// units of the exact text), so editing a line orphans its old clip instead of
// silently playing a recording of different words.
export function banterKey(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
}
