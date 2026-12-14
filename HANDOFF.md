# Meshy asset backup: handoff (2026-12-14)

Before the Meshy account ran out, 47 models and 15 extra animation clips were generated for **Fracture Fest**, **MarkTV** and **Final Walkthrough**. Every file Meshy returned was downloaded and is stored in two places: Google Drive (the complete copy) and GitHub (a lighter copy you can browse).

Nothing was put into any game, and no existing branch, save, site setting or model in any repo was changed.

## Where everything is

- **Google Drive, complete copy:** [Meshy assets 2026-12-14](https://drive.google.com/drive/folders/1C50ars17hElm0ORlKKPk0UBSSdA93Kf_)
    - [fracture-fest folder](https://drive.google.com/drive/folders/1nCGS9ZIT_EXOMblJJjJFIAIEMidIDAWe): 56 pieces
    - [marktv folder](https://drive.google.com/drive/folders/1xeViSa816jyWDlyK4hQTG3HJXEwe8Vyy): 56 pieces
    - [final-walkthrough folder](https://drive.google.com/drive/folders/1dP2jwOeLRBKJBbn2BObEw1WjswRV2x2_): 90 pieces
- **GitHub, Fracture Fest:** [fracture-fest repo, branch meshy-assets](https://github.com/MarkJRogers92/fracture-fest/tree/meshy-assets). That repo is **public**, so these files are publicly visible.
- **GitHub, MarkTV and Final Walkthrough:** [marktv-pilot repo, branch meshy-assets](https://github.com/MarkJRogers92/marktv-pilot/tree/meshy-assets) (private). Final Walkthrough is in its `final-walkthrough/` folder.

The Drive root also holds this handoff, `INDEX.md` (every asset with its full prompt), three contact sheets (`contact-sheet-*.png`, thumbnails of every model), `SHA256SUMS.txt`, and `session-records.tar.xz` (scripts, prompt manifests, credit ledger, logs).

**Drive versus GitHub.** Drive has everything Meshy produced. GitHub leaves out USDZ, STL, and the untextured preview FBX/OBJ files to stay small, but it has every textured, rigged and animated file, which is all a game needs. On GitHub you can download any single file directly, with no unpacking.

## Opening the Drive files

The Drive connector Claude used can't upload more than about 7.5 MB per file. So each asset was packed into one compressed archive (`<asset>.tar.xz`) and cut into 6.8 MB pieces: `<asset>.tar.xz.001`, `.002`, … You need **all** pieces of an asset, joined in order. Nothing is lost: the joined archive matches the original exactly, and this was checked for all 47 assets.

1. In Drive, open the project folder, select every piece of the asset you want (for example all `ff-surgeon.tar.xz.0xx`) and click Download. Drive gives you a zip of the pieces; unzip it.
2. Join the pieces and unpack:
   - **Windows:** install 7-Zip (7-zip.org), right-click `<asset>.tar.xz.001` → 7-Zip → Extract Here. That gives `<asset>.tar.xz`; extract that, then the `.tar` inside it.
   - **Mac:** Keka (keka.io) opens `.001` directly. Or open Terminal in the download folder and run one of these:
       - One asset: `cat ff-surgeon.tar.xz.0* > ff-surgeon.tar.xz && tar -xJf ff-surgeon.tar.xz`
       - Every asset in the folder: `for f in *.tar.xz.001; do b=${f%.001}; cat "$b".[0-9][0-9][0-9] > "$b" && tar -xJf "$b"; done`
3. Optional check: `shasum -a 256 -c SHA256SUMS.txt --ignore-missing` (Mac/Linux), run in the folder with the pieces.

Each asset unpacks to `<project>/<asset>/`:

- `textured/`: the model you want. `textured_model_urls.glb` is the best single file. Also included: FBX, OBJ+MTL, USDZ, STL and 2K PBR textures (`base_color`, `metallic`, `normal`, `roughness` PNGs).
- `rigged/` (characters only): rigged GLB/FBX plus Meshy's built-in walking and running clips.
- `animations/<clip>/` (some characters): the extra clips listed below, as GLB and FBX.
- `preview/`: the untextured first pass.
- `*_task.json` and `state.json`: the exact prompt, settings and Meshy task IDs.

## What was made

Credits: **1,500 of 1,500 allowed**. Models used 1,455 (30 per prop, 35 per rigged character); animations used 45 (15 clips × 3). The Meshy balance afterwards was 1, but GPT was spending from the same account at the same time. Model: `meshy-7.5`, PBR textures. No task failed.

### Fracture Fest (16: 11 props, 5 rigged characters)

| Asset | What it is | Rig / extra clips | Drive pieces |
|---|---|---|---|
| `ff-ambulance` | A boxy white ambulance van with red stripes, a red light bar on the roof and double rear doors | prop | 3 (19 MB) |
| `ff-bone-mascot` | A sports mascot wearing a giant cartoon femur bone costume with a big goofy friendly face on the bone, white gloves and red sneakers | rigged (+walk, run) + boom-dance, cheer-both-hands | 4 (23 MB) |
| `ff-bone-trophy` | A shiny gold trophy shaped like a cracked femur bone mounted on a black marble plinth with a small gold plaque | prop | 3 (18 MB) |
| `ff-crash-mat` | A thick blue foam gymnastics crash mat with a big white medical cross printed on top and fabric carry handles on the sides | prop | 3 (16 MB) |
| `ff-daredevil` | A reckless young stunt daredevil in a red and white leather jacket, an open-face motorcycle helmet with goggles, elbow pads, knee pads, ripped jeans and high-top sneakers | rigged (+walk, run) + victory-cheer, wave-for-help | 4 (24 MB) |
| `ff-dumpster` | A green metal dumpster with two black plastic lids, one lid propped open, overflowing black trash bags | prop | 4 (25 MB) |
| `ff-grandpa` | A feisty bald elderly man patient with bushy white eyebrows, a plaid bathrobe over a hospital gown, a bandage wrapped around his head and fuzzy slippers | rigged (+walk, run) + angry-stomp, talking-angry | 4 (22 MB) |
| `ff-gurney` | A hospital gurney stretcher with a thin white mattress, chrome frame, folding side rails, four caster wheels and an IV pole with a hanging fluid bag | prop | 3 (19 MB) |
| `ff-kids-wagon` | A classic red metal kids' pull wagon with four black rubber wheels and a long T-handle | prop | 3 (19 MB) |
| `ff-launch-ramp` | A plywood skate launch ramp kicker with a curved riding surface, wooden support frame and yellow and black hazard stripes on the lip | prop | 3 (18 MB) |
| `ff-nurse` | A cheerful ER nurse woman in teal scrubs, white sneakers, a stethoscope around her neck, hair in a bun, an ID badge on a lanyard | rigged (+walk, run) + cheer-both-hands, idle | 4 (22 MB) |
| `ff-office-chair` | A black mesh swivel office chair with armrests, gas lift column and a five-star base with caster wheels | prop | 3 (19 MB) |
| `ff-porta-potty` | A blue portable toilet booth with a roof vent stack and a door with a crescent moon window | prop | 4 (24 MB) |
| `ff-shopping-cart` | A metal grocery shopping cart with a red plastic handle, folding child seat and four swivel caster wheels, slightly dented | prop | 4 (21 MB) |
| `ff-surgeon` | A tired middle-aged male surgeon in green surgical scrubs, a patterned scrub cap, a surgical mask pulled down under his chin, blue latex gloves and clogs | rigged (+walk, run) + confused-scratch, shrug | 4 (26 MB) |
| `ff-wooden-crate` | A wooden shipping crate with metal corner brackets and stenciled arrow markings | prop | 3 (19 MB) |

### MarkTV (12: 11 props, 1 rigged character)

| Asset | What it is | Rig / extra clips | Drive pieces |
|---|---|---|---|
| `mtv-broadcast-tower` | A tall red and white steel lattice television broadcast transmission tower with antenna arrays and red aviation warning lights | prop | 5 (29 MB) |
| `mtv-crt-tv` | A 1980s console CRT television with a wood-grain cabinet, curved glass screen, silver channel dials and a rabbit-ear antenna on top | prop | 5 (28 MB) |
| `mtv-film-projector` | A vintage 16mm film projector with two large film reels on top arms, a metal body and a lens | prop | 6 (37 MB) |
| `mtv-news-desk` | A 1990s local TV news anchor desk with a curved glossy blue and silver front panel, chrome trim and two desk microphones | prop | 4 (23 MB) |
| `mtv-night-owl` | Stylized cartoon character, full body, standing upright in a T-pose with wing-arms straight out to the sides: a friendly night owl late-night movie host with big round yellow eyes, brown feathers, a burgundy velvet smoking jacket and a black bow tie. | rigged (+walk, run) + big-wave-hello, idle | 4 (27 MB) |
| `mtv-popcorn` | A red and white striped paper movie theater popcorn bucket overflowing with buttery popcorn | prop | 4 (24 MB) |
| `mtv-recliner` | A cozy worn brown corduroy 1980s recliner armchair with a crocheted afghan blanket draped over the back | prop | 5 (32 MB) |
| `mtv-remote` | A chunky 1990s black TV remote control with rubbery colored buttons and a big red power button | prop | 4 (23 MB) |
| `mtv-retro-mic` | A vintage chrome broadcast ribbon microphone on a desk stand, 1950s radio announcer style | prop | 5 (30 MB) |
| `mtv-studio-camera` | A vintage 1970s television studio broadcast camera on a wheeled pedestal dolly, with a big zoom lens, side handles and a red tally light | prop | 5 (33 MB) |
| `mtv-vcr` | A 1990s black VHS video cassette recorder with a front loading slot, rows of buttons and a green LED clock display | prop | 4 (25 MB) |
| `mtv-vhs-tape` | A black VHS video cassette tape half pulled out of a worn white cardboard rental sleeve | prop | 5 (28 MB) |

### Final Walkthrough (19: 16 props, 3 rigged characters)

| Asset | What it is | Rig / extra clips | Drive pieces |
|---|---|---|---|
| `fw-bell-board` | A wall-mounted Victorian servants' bell indicator board: a glazed mahogany case with a row of numbered windows and swinging red indicator flags, a brass bell on top | prop | 4 (27 MB) |
| `fw-bench-vise` | A blue painted cast iron bench vise with a steel tommy bar handle, clamped to a scarred wooden workbench edge | prop | 5 (33 MB) |
| `fw-boarded-door` | An interior panelled wooden door boarded shut with two rough timber planks nailed diagonally across it, bent nails, splintered edges | prop | 5 (28 MB) |
| `fw-cage-lift` | A small old residential cage lift: a wrought iron and brass elevator car with a folding scissor gate and a wooden floor | prop | 5 (32 MB) |
| `fw-carpenter-toolbox` | An old wooden carpenter's open toolbox holding a claw hammer, a handsaw, a folding rule and a paper bag of nails | prop | 5 (29 MB) |
| `fw-cellar-shelf` | Old wooden cellar shelving on rusted iron wall brackets, holding dusty glass preserving jars and a paint tin | prop | 5 (31 MB) |
| `fw-clamp-rack` | A wall-mounted wooden rack holding a row of old iron G-clamps and two long sash clamps | prop | 5 (31 MB) |
| `fw-evidence-box` | A cardboard archive evidence box with a lid, string tie and a paper label, slightly crushed at one corner | prop | 4 (23 MB) |
| `fw-film-camera` | A 1970s 35mm single-lens reflex film camera with a chrome top plate, a worn leather strap and a flash unit on the hot shoe | prop | 5 (31 MB) |
| `fw-fitter-1978` | A 1970s carpenter in navy work overalls over a checked shirt, a flat cap, a leather tool belt and heavy work boots, face partly shadowed by the cap | rigged (+walk, run) + hammer-swing | 5 (30 MB) |
| `fw-grandfather-clock` | A tall dark oak longcase grandfather clock with a brass pendulum behind glass and a painted dial | prop | 4 (26 MB) |
| `fw-hall-mirror` | An antique hall mirror with a tarnished gilt carved frame and age-spotted foxed glass, slightly cracked in one corner | prop | 5 (34 MB) |
| `fw-hand-plane` | A vintage steel carpenter's bench hand plane with a wooden tote handle and curled wood shavings beside it | prop | 5 (31 MB) |
| `fw-june-1978` | June, an eight-year-old girl in 1978, brown bob haircut, a yellow turtleneck jumper, brown corduroy pinafore dress, knee socks and buckled shoes | rigged (+walk, run) + idle | 5 (28 MB) |
| `fw-lantern` | An old red painted paraffin hurricane lantern with a glass chimney, wire guard and carry bail | prop | 5 (31 MB) |
| `fw-rotary-phone` | A 1970s beige wall-mounted rotary dial telephone with a curly coiled handset cord | prop | 4 (25 MB) |
| `fw-ruth-1978` | Ruth, a woman in her forties in 1978, shoulder-length brown hair, a long knitted cardigan over a blouse, a plaid knee-length skirt, thick tights and low heeled shoes | rigged (+walk, run) + idle | 5 (30 MB) |
| `fw-satchel` | A worn brown leather satchel bag with two buckled straps, a flap and a shoulder strap | prop | 5 (28 MB) |
| `fw-study-desk` | A dark oak 1970s study desk with drawers, a green leather writing blotter, an ink pen stand and scattered papers | prop | 4 (25 MB) |

## Things to know before using them

- **Fracture Fest colours came out pastel.** The crash mat is white rather than blue, and the wooden crate is pinkish. Recolour `base_color` or re-texture before use.
- **Final Walkthrough evidence box:** Meshy painted made-up label text on it ("County Sheriff's Department… Knife (bloodstained)… J. Miller"). Check it fits the story, or paint it out.
- **Real brand names on textures:** the film camera says "Pentax" and the bench vise says "Record". Paint them out before shipping.
- **Characters are 15–20k triangles.** The existing Fracture Fest characters are about 5k, so decimate them before adding to Fracture Fest.
- **Final Walkthrough is not wired in.** The game ships models in its own compact format (`dist/art/meshy/*.json` + `.bin`, diffuse-only materials, roughness 0.94), so these GLBs would need converting. Following the v96 handoff ("do not regenerate existing models"), June Vale, the foyer table lamp and the cassette recorder were **not** remade. `fw-june-1978` was already submitted before that was spotted; it's a spare June, not a replacement. The table lamp, reel recorder, coat stand, flashlight and rag doll were swapped for candidates from the game's own notes (lantern, bench vise, satchel, hand plane, clamp rack).
- **GitHub:** the only change on either repo is a new `meshy-assets` branch with no shared history. `main` and every other branch are untouched. If you'd rather Fracture Fest's assets weren't public, delete that branch or make the repo private.

## Extra animation clips (15)

| Character | Clips |
|---|---|
| `fw-fitter-1978` | hammer-swing |
| `fw-june-1978` | idle |
| `fw-ruth-1978` | idle |
| `ff-bone-mascot` | boom-dance, cheer-both-hands |
| `ff-daredevil` | victory-cheer, wave-for-help |
| `ff-grandpa` | angry-stomp, talking-angry |
| `ff-nurse` | cheer-both-hands, idle |
| `ff-surgeon` | confused-scratch, shrug |
| `mtv-night-owl` | big-wave-hello, idle |

## Rebuilding or extending

`session-records.tar.xz` (Drive root) and the `tools/` and `manifests/` folders on both GitHub branches hold the scripts that did this:

- `meshy_batch.py`: generates models from a manifest.
- `animate_batch.py`: adds animation clips.
- `sync_git.py`: pushes assets to GitHub.
- `build_drive_parts.sh` and `drive_list.sh`: pack and split archives for Drive.
- `make_index.py` and `contact_sheet.py`: build the index and contact sheets.

The manifests hold every prompt, so any asset can be regenerated on a new Meshy plan with the same settings.
