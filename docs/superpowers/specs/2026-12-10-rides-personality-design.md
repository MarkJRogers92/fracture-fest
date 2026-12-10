# Rides with personality (1.38) — short design

Approved in chat on 2026-12-10 ("yes go ahead with 2 and 3").

**Intent.** The three star-unlocked rides (wagon, office chair, gurney) shipped in 1.37 with handling and looks but nothing to aim for and the cart's sounds. Give each one a goal and a voice.

**Goals.** One stunt contract per ride, a short Career chapter, and per-ride rolling, crash and voice sounds. **Non-goals:** new courses, new physics for the existing rides. **Anti-goals:** making anything look or sound worse, or blocking players behind locks they can't reach.

**Approaches considered.**
- *Contracts per ride* (a new list keyed by ride). This would need a second picker; rejected.
- *Ride contracts inside the existing per-course lists, with a required ride* (chosen). No new UI: the option names the ride, and picking it switches ride.
- *Sounds:* synth-only variations of the rattle (cheap, but they all sound alike) vs sampled loops and hits (chosen; about 750 ElevenLabs credits approved, about 440 used).

**Decisions.**
- Contracts: Swivel Shift (chair, Steps), Recall Notice (wagon, Freight Yard), Code Blue (gurney, Parkade, thrown 25 m). Mercy Ramp is wheelchair-only, so Code Blue moved to the Parkade.
- Career Chapter 5 "Outpatients" (one contract per ride) opens at 45 Career stars, and Career lends a locked ride.
- Voice lines: "Are we there yet?!", "This is NOT ergonomic!", "I said I was FINE!", once per run.

**Left to the builder.** Exact thresholds tuned by measurement. One deviation, found in testing: the wagon cannot tip before the lip, so Recall Notice uses a sideways perfect bail.
