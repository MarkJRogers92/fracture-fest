import { banterKey } from './banter.mjs';

// The first general line is also the audition read. Keep each take independent
// so an approved recording can ship under its exact banterKey.
export const riderLines = {
  zero: {
    any: [
      'Well, shoot... I forgot which foot’s the brake.',
      'Mama said use my head. Reckon I did.',
    ],
    launch: ['Y’all watch this!', 'Which way’s down?', 'Here goes somethin’!'],
    cart: 'I kept pushin’ on that little star. Turns out it’s a screw.',
    wheelchair: 'Left wheel went left. Other one oughta followed.',
    chair: 'That there lever makes it shorter. I thought it was reverse.',
    wagon: 'My hound dog fits in there just fine. We weigh about the same.',
    gurney: 'Well, heck, if I’d known it was a bed, I’d have took my boots off.',
    clean: ['Did I win, or do I gotta get hurt first?', 'Lookit that. All ten fingers. Hang on, lemme count again.'],
    injury: ['How’s it broke if I can still hear it workin’?', 'Aw, shoot. Mama just got that one fixed.'],
    highFlyer: 'For a minute there I thought I’d missed the ground.',
    rebound: 'I hit the ground twice. Was it the same ground?',
    style: 'Daddy taught me that one tryin’ to get off a bull.',
    pileup: 'How many bones was I supposed to start with?',
  },
  punk: {
    any: [
      'If my mom calls, this was band practice.',
      'Whoever yelled “again,” you’re on drums now.',
    ],
    launch: ['Count me in!', 'One, two, three, four!', 'Make it loud!'],
    cart: 'That busted wheel’s got better timing than our drummer.',
    wheelchair: 'I can fit two amps on the back if I ditch the footrests.',
    chair: 'I just quit the same job three times on the way down.',
    wagon: 'We toured in that thing. Four people and a bass cab.',
    gurney: 'Somebody write our tour dates on the sheet before they wash it.',
    clean: ['All that and I didn’t even chip a nail?', 'Huh. Piercings all accounted for.'],
    injury: ['Ow. Okay, that one’s going on the acoustic record.', 'My elbow just did the whole drum solo.'],
    highFlyer: 'Stage diving works a lot better with an audience.',
    rebound: 'I said no encores. The floor had other plans.',
    style: 'That move’s called the Eviction Notice. I invented it Tuesday.',
    pileup: 'Record that crunch. I want it right before the chorus.',
  },
  crew: {
    any: [
      'Oh no... please don’t make me go again.',
      'I put a cone there. Did anybody see the cone?',
    ],
    launch: ['Wait, my glasses!', 'I can’t do this!', 'Please, please, please!'],
    cart: 'I tagged that cart out of service this morning.',
    wheelchair: 'There’s a little lever right by my thumb. Is that the brake?',
    chair: 'I specifically asked for the one without wheels.',
    wagon: 'That handle folds. I found out at a really bad time.',
    gurney: 'I read the maximum load. I forgot to check the maximum speed.',
    clean: ['Oh, thank goodness. I can still count to ten on my fingers.', 'Okay. Nobody move. I’d like to keep it this way.'],
    injury: ['Do I clock out before or after the X-ray?', 'Hang on. I know where we keep the little ice packs.'],
    highFlyer: 'At what height does this count as working on a roof?',
    rebound: 'Do I file that as one incident or two?',
    style: 'I was trying to get a pencil out of my pocket.',
    pileup: 'I’m gonna need the long version of the form.',
  },
  gram: {
    any: [
      'Quit gawking, you little brat. Get my purse!',
      'You got time to clap, you got time to help me up.',
    ],
    launch: ['Move it, idiot!', 'Out of my way!', 'Eat dirt, Brenda!'],
    cart: 'I said double bag it. You people never listen.',
    wheelchair: 'Take your hands off those handles. I can steer my own damn chair.',
    chair: 'Brenda can have her chair back. I hope she likes the smell.',
    wagon: 'My grandson wants it back, he can mow my lawn.',
    gurney: 'These sheets are cheap and I’m taking them anyway.',
    clean: ['Didn’t hurt a bit. Now what’s your excuse?', 'I’m fine. Find something else to gossip about.'],
    injury: ['Get me some ice. Today would be nice.', 'I’ve had worse at doubles. Brenda’s a lousy cheat.'],
    highFlyer: 'I could see who’s been stealing my paper. Harold!',
    rebound: 'I got up the first time. Where the hell were you?',
    style: 'That kick was meant for you. Stand closer.',
    pileup: 'Get my lawyer. No, the mean one.',
  },
  pops: {
    any: [
      'Quit pokin’ me! I was cranky before I fell.',
      'Quit asking me what year it is. I knew before I got in.',
    ],
    launch: ['Outta my way!', 'Lunch is at noon!', 'I’m still driving!'],
    cart: 'Some crook got a quarter out of me for that thing.',
    wheelchair: 'Mine pulls to the left. I know how much. That’s an advantage.',
    chair: 'They gave me that chair in lieu of a pension.',
    wagon: 'Built one just like it in shop class. Mine had brakes.',
    gurney: 'If you see an orderly, I was here the whole time.',
    clean: ['There. Cancel the appointment. Keep the ride home.', 'Both hips still under warranty.'],
    injury: ['Whose bright idea was it to put the hard part on the outside?', 'That’s the knee that predicts rain. Now it says snow.'],
    highFlyer: 'Up there I remembered where I parked. Gone again.',
    rebound: 'Once was plenty, you jackass.',
    style: 'That used to get a standing ovation down at the lodge.',
    pileup: 'Start with the cheap parts. I’m on a fixed income.',
  },
  disco: {
    any: [
      'Easy, baby. That’s how I get down.',
      'Somebody tip the DJ. He played right through that.',
    ],
    launch: ['Hit it, baby!', 'On the downbeat!', 'Clear the floor!'],
    cart: 'Four wheels and every one of them doing a different dance.',
    wheelchair: 'Little silver spokes, catch a little light. Now we’re talking.',
    chair: 'Give me a swivel chair and I can dance through a staff meeting.',
    wagon: 'Velvet seats, tiny mirror ball. Give me a weekend with it.',
    gurney: 'Slide me over by the speakers. I want to feel that bass.',
    clean: ['Not a crease in the suit. My tailor’s a genius.', 'Still got the shades. Still got the moves.'],
    injury: ['That was my good dipping shoulder, baby.', 'Ooh, I felt that one all the way up the gold chain.'],
    highFlyer: 'For a second there, I was looking down at the mirror ball.',
    rebound: 'That’s a two-step, baby. Listen for the second thump.',
    style: 'That move got me banned from three weddings. Same family.',
    pileup: 'I heard a whole percussion section and I was the only one there.',
  },
};

// Shared exclamations have different recordings for each actor.
const yells = {
  zero: ['Yee-haw!', 'Whoa!', 'Aah!', 'Hoo-wee!'],
  punk: ['Yeah!', 'Woo-hoo!', 'Aah!', 'Oi!'],
  crew: ['Aah!', 'No!', 'Eek!', 'Whoa!'],
  gram: ['Aah!', 'Hey!', 'Raaah!', 'Woo-hoo!'],
  pops: ['Gah!', 'Hey!', 'Aargh!', 'Whoa!'],
  disco: ['Woo!', 'Ow!', 'Oh yeah!', 'Woo-hoo!'],
};

export const riderLaunches = Object.fromEntries(Object.entries(yells).map(([id, calls]) => {
  const pool = [];
  calls.forEach((text, i) => {
    pool.push({ text, key: banterKey(id + ':' + text), yell: true });
    const phrase = riderLines[id].launch[i];
    if (phrase) pool.push({ text: phrase, key: banterKey(phrase), yell: false });
  });
  return [id, pool];
}));

// Prefer something that just happened, then rotate through the ride, result
// and general lines. Use the same history as the rest of the report.
export function riderQuote(id, ride, run, age, allow = () => true) {
  const bank = riderLines[id];
  if (!bank) return null;
  const topics = run ? [
    run.fractures >= 5 && 'pileup', run.style?.rebounds && 'rebound',
    run.maxAir >= 1.7 && 'highFlyer', (run.style?.poses || run.tricks?.length) && 'style',
    ride, run.injuries.length ? 'injury' : 'clean', 'any',
  ] : ['launch'];
  const pool = topics.filter(t => t && Object.hasOwn(bank,t)).flatMap(t => bank[t]).filter(allow);
  return pool.reduce((best, text) => !best || age(text) > age(best) ? text : best, null);
}
