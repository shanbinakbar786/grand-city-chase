# Grand City Chase — Credits

Third-party 3D models and assets used in the game. All licences are
respected; CC BY 4.0 models are attributed below by author + source.

## Vehicles (W0, W2, W16, W27, W44)
- 43 Vinish models ("Air Ambulance", "Airliner", "Ambulance", "Box Truck",
  "Box Truck 01", "Cartoon Ambulance", "Cartoon School Bus", "City Bus 01",
  "Commuter Train", "Container Ship", "Crane Truck", "Delivery Van 01",
  "Diesel Locomotive", "Double Ended Ferry", "Fast Catamaran Ferry",
  "Fire Engine", "Fishing Boat", "Garbage Truck", "Hatchback 01",
  "Helicopter", "Jet Ski", "Light Plane", "Metro Car", "Moped",
  "Pickup Truck 01", "Police Car 01", "Police Helicopter",
  "Police Motorcycle", "Race Car 01", "Rally Car 01", "Ro-Pax Car Ferry",
  "SUV 01", "Sailboat", "Sedan 01", "Speedboat", "Sport Motorcycle",
  "Sports Car 01", "Street Motorcycle", "Tanker Truck", "Taxi 01",
  "Tipper Truck", "Tractor", "Utility Helicopter")
  by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0
- Mint models (ambulance, bus, dump truck, police car, sedan, SUV, etc.)
  by Mint (https://mint.gg/free-3d-models/), CC0 1.0 (no attribution required)
- R26: Mint "Auto Rickshaw" (assets/vehicles/mint-rickshaw.glb, decimated)
  by Mint (https://mint.gg/free-3d-models/auto-rickshaw), CC0 1.0
- 3DAssets City Bus / Double Decker / Community Minibus / Pixel Bus /
  Box Truck / Traffic Light (assets/ets2/) by 3DAssets, CC0 (no attribution required)
- R15F W5 (drivable): Vinish "Bicycle" (assets/props/bicycle.glb — not
  in the 43-model list above) by vinish.dev
  (https://vinish.dev/free-3d-models/), CC BY 4.0
- R14 W9 (drivable): Vinish SUV 01, Hatchback 01, Police Car 01, Air
  Ambulance helicopter (already in the Vinish list above, CC BY 4.0);
  Mint School Bus mint-schoolbus.glb (CC0); 3DAssets Double-Decker
  3dassets-34196.glb (CC0, was traffic-only). The Vinish cartoon school
  bus was NOT used.

## Trees (W29, W31)
- Vinish trees (beech, lime, maple, oak, planetree, willow, magnolia,
  palms, jungle plants) by vinish.dev
  (https://vinish.dev/free-3d-models/), CC BY 4.0
- Mint trees (palm, coconut palm, cypress, acacia) by Mint, CC0 1.0

## Furniture & props (W32)
- 287 Vinish furniture / prop models (beds, sofas, TVs, kitchen units,
  stalls, playground, kiosks, street props) by vinish.dev
  (https://vinish.dev/free-3d-models/), CC BY 4.0

## Beach (W30, R14 W13)
- "Street Lamp 01" by Poly Haven (https://polyhaven.com/a/street_lamp_01),
  CC0 1.0 — `assets/props/street_lamp_01-opt.glb` (7,651 tris, decimated
  30,610 -> 7,651, textures 1k -> 512)
- "Modular Street Seating" by Poly Haven
  (https://polyhaven.com/a/modular_street_seating), CC0 1.0 —
  `assets/props/modular_street_seating-opt.glb` (one-bench node subset,
  9,744 tris; whole file 25,156 tris, textures 1k -> 512)
- "Outdoor Table Chair Set 01" by Poly Haven
  (https://polyhaven.com/a/outdoor_table_chair_set_01), CC0 1.0 —
  `assets/props/outdoor_table_chair_set_01-opt.glb` (7,014 tris, textures
  1k -> 512)
- Poly Haven models (benches, lamps, café set) — CC0 (no attribution required)

## Animations (W37)
- Quaternius UAL human clips (swim, climb, dance, jog, etc.) by Quaternius,
  CC0 (no attribution required)
- Quaternius animals (Husky, Shiba, fish) by Quaternius, CC0

## Characters — human rigs (Mixamo, R7–R11, R15F W2)
- Mixamo starter characters (https://www.mixamo.com/) — free with an
  Adobe ID; characters and animations royalty-free for personal,
  commercial and non-profit projects including games; do not
  redistribute the raw files. FBX Binary T-pose downloads, converted
  FBX -> GLB in Blender 4.0.2 with textures, then texture-optimised
  (>1024px -> 1024, opaque -> JPEG q85) and decimated for NPC use.
  - Arslan = Remy (young man, black t-shirt, grey shorts):
    `assets/characters/arslan-opt.glb` (player, 5,324,312 B, 35,196 tris),
    `assets/characters/arslan-npc.glb` (NPC, 4,326,872 B, 7,035 tris)
  - Sara = Megan (long dark hair, red dress, black leggings; replaced
    Claire in R11): `assets/characters/sara-opt.glb` (player, 4,327,204 B,
    54,961 tris), `assets/characters/sara-npc.glb` (NPC, 2,571,932 B,
    6,918 tris — R15F W2: decimated 32,972 -> 6,918 tris with Blender
    Decimate 0.21, same pipeline as the other NPC rigs; skeleton, bone
    names, materials and textures unchanged, all 34 clips play with
    0 missing nodes; original 33k file kept at
    `gcc-r5-harness/backup/sara-npc-33k-orig.glb`)
  - Danish = Adam: `assets/characters/danish-opt.glb` (player, 4,454,956 B,
    56,258 tris), `assets/characters/danish-npc.glb` (NPC, 2,631,812 B,
    6,747 tris)
  - Ayesha = Jody: `assets/characters/ayesha-opt.glb` (player, 3,951,524 B,
    52,126 tris), `assets/characters/ayesha-npc.glb` (NPC, 2,348,232 B,
    6,249 tris)
- Mixamo animation clips (13: walk, run, idle, jump, drive, sit, talk,
  walk-casual, punch, push, crouch, aim, phone) by Mixamo, same licence
  as above — `assets/animations/*.glb`, all in the service-worker cache.

## Animals (W39, R14 W3)
- Mint dogs, cats + birds (golden retriever, german shepherd,
  dachshund, labrador, tabby + black house cats, city pigeon, seagull,
  black crow, red-tailed hawk) by Mint (https://mint.gg/free-3d-models/),
  CC0 1.0 (no attribution required)
- Walking cats + kitten (ginger, grey, kitten) by 3dassets.dev,
  CC0 1.0 (no attribution required)
- Quaternius Husky, Shiba Inu + Fish (R14 W3) by Quaternius via Poly Pizza
  (https://poly.pizza/m/wcWiuEqwzq, https://poly.pizza/m/y4wdQpg767,
  https://poly.pizza/m/XWl86YFtpF), CC0 1.0 (no attribution required)
- "Pigeon" + "Herring Gull" (R14 W3, decimated) by vinish.dev
  (https://vinish.dev/free-3d-models/), CC BY 4.0
- R26 flock birds: decimated Vinish "Pigeon" + "Herring Gull" Fly/Glide
  models (assets/animals/bird-pigeon-flock.glb, bird-gull-flock.glb)
  by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0
- "Whale", "Dolphin", "Shark", "Sea Turtle", "Octopus", "Glowing
  Jellyfish" (R14 W10, Sea Life — swim in the sea around the beach)
  by vinish.dev (https://vinish.dev/free-3d-models/sea-life), CC BY 4.0
- "Ro-Pax Car Ferry", "Fishing Boat", "Sailboat", "Container Ship"
  (R14 W10 — wired as rideable + drivable boats; already credited in
  the 43-model Vinish list above) by vinish.dev
  (https://vinish.dev/free-3d-models/), CC BY 4.0

## Mosque (R14 W14)
- "Domed Stone Mosque" (dome crown of Jamia Masjid Grand City —
  `assets/mosque/mint-domed-stone-mosque.glb`, 19,040 tris, 1 mesh,
  2.9 MB, scaled x9 on the prayer-hall roof; prayer hall, minarets,
  interior, cap + tasbih are procedural, built in code) by Mint
  (https://mint.gg/free-3d-models/domed-stone-mosque), CC0 1.0
  (no attribution required)
- R15 W6 grand redesign (6 minarets, 5 domes, entrance gate, wudu taps,
  chandelier, ring roads): NO third-party model — built procedurally in
  code (`modules/city-mosque.js`). The design is INSPIRED by the beauty
  and grandeur of Masjid Nabawi and Masjid Qiblatain; NO replica of the
  Kaaba is built anywhere in the game.

## Azan — call to prayer (R15 W6)
- "The Adhan - Muslim Call to Prayer - Aaqib Azeez"
  (`assets/mosque/adhan-aqib-azeez.mp3`, 1,448,294 B, SHA-256
  `0faa59e2028bbb2f60a670b53ec89ffcf628f3c195b43fb41d9bdbc99000c1b3`,
  86.5 s, MP3 128 kbps 44.1 kHz stereo) — recitation by Aaqib Azeez,
  uploaded to Wikimedia Commons by user Atcovi (own work, 23 Dec 2020;
  current version 11 Dec 2025), file page
  https://commons.wikimedia.org/wiki/File:The_Adhan_-_Muslim_Call_to_Prayer_-_Aaqib_Azeez.mp3
  — licensed **CC BY-SA 4.0** (https://creativecommons.org/licenses/by-sa/4.0;
  attribution required — this entry is the attribution; share-alike
  applies to adaptations, and the file is used UNMODIFIED). Direct
  download (no sign-in):
  https://upload.wikimedia.org/wikipedia/commons/7/7d/The_Adhan_-_Muslim_Call_to_Prayer_-_Aaqib_Azeez.mp3
  — the same recording used on the Wikipedia "Adhan" article. It is a
  freely-licensed human recitation, NOT a commercial music track and NOT
  BombinSound "Happy Kids Background Music" (never used); no Content ID
  claim is expected from it. It plays in-game only, at the five prayer
  times, with a Settings on/off switch (default ON). No synth imitation
  of the adhan is used anywhere.

## Minar-e-Pakistan + Greater Iqbal Park (R14 W28, R27 rework)
- Minar-e-Pakistan tower: NO third-party model — detailed custom 3D
  geometry in code (`modules/city-minar.js`). Free-model search
  3 Dec 2026 found no usable free Minar GLB: Mint + Vinish list none;
  Sketchfab search returned nothing usable; CGTrader's one free
  "Menar E Pakistan" is 49,089 polys in BLEND format (not GLB) and the
  rest are paid ($25–$200). The tower follows the real monument
  (five-pointed-star base; 4 stone-to-marble platforms; 10 large
  flower petals; plaques; fluted tapering shaft; two low balconies;
  steel dome; red/green crescent pools) and the Pakistani flag is
  painted in code from the real flag design (dark green field, white
  hoist stripe, white crescent + star).
- R27 park/surroundings use existing credited GLBs: Vinish playground,
  canopy swing, park benches, picnic tables, kiosk and decimated trees
  by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0;
  lowpoly.download townhouse/apartment/villa buildings,
  royalty-free for commercial in-game use (model files themselves are
  not redistributed separately).

## Banks (R14 W29)
- Banks (Grand City Bank, Awam Bank, Ittehad Bank, Aman Bank): NO
  third-party model — built procedurally in code
  (`modules/city-banks.js`). No GLB was downloaded for the banks:
  buildings, interiors (counter + glass front, manager room, vault
  room, vault door), ATMs, CCTV, guards, watchmen, clerks, cashiers,
  managers and customers are all procedural. The 4 bank names are
  fictional, decided by the owner 3 Dec 2026 — no real bank's name,
  logo or brand colours are used anywhere.

## Police team (R14 W30)
- Police team (1 officer + 6 constables at the Police Station):
  NO third-party model — built procedurally in code
  (`modules/city-policeteam.js`), same figure language as the bank
  guards (`modules/city-banks.js`) and living-city figures
  (`modules/city-livingcity.js`). Uniforms use the game's existing
  police colours (navy 0x1a2a55 + near-black 0x111116, as the capped
  station guards wear); the officer is marked only by generic gold
  shoulder boards, a gold cap band and a gold belt — no real-world
  force's insignia, rank badge, logo or brand anywhere.

## Landmarks — airplane cargo destinations (R14 W18)
- "Statue of Liberty" (M17 USA / New York —
  `assets/landmarks/statue-of-liberty.glb`, 19,172 tris, 3.1 MB) by
  Mint (https://mint.gg/free-3d-models/statue-of-liberty), CC0 1.0
- "Big Ben Clock Tower" (M18 UK / London —
  `assets/landmarks/big-ben.glb`, 19,896 tris, 4.5 MB) by Mint
  (https://mint.gg/free-3d-models/big-ben-clock-tower), CC0 1.0
- "Tower Bridge" (M18 UK / London, bonus —
  `assets/landmarks/tower-bridge.glb`, 19,476 tris, 3.6 MB) by Mint
  (https://mint.gg/free-3d-models/tower-bridge), CC0 1.0
- "Art Deco Skyscraper" (M17 USA / New York skyline dressing —
  `assets/landmarks/nyc-art-deco-skyscraper.glb`, 19,358 tris,
  3.1 MB; generic tower, NEVER labelled "Empire State Building") by
  Mint (https://mint.gg/free-3d-models/art-deco-skyscraper), CC0 1.0
- Kingdom Centre Tower (M19 Saudi Arabia / Riyadh) + CN Tower (M20
  Canada / Toronto): NO usable free download exists — both built
  procedurally in code to W18's specs (notes §3.1/§3.2); no generic
  tower is labelled with these names.
- Sagrada Familia (M23 Spain / Barcelona — R15 W8): NO third-party
  model — built procedurally in code (`modules/city-airdestinations.js`,
  `sagrada-familia` kind, ~1.2k tris) from the real basilica: Latin-cross
  plan, 12 apostle spires + 4 Evangelist towers + Virgin Mary tower
  (gold star) + central Jesus Christ tower (172.5 m real, 60 m display)
  with a gold cross, sandstone nave + transept + rounded apse, rose
  window. Free-model search re-checked 3 Dec 2026 — no usable free
  no-sign-in download exists: Mint's full Buildings catalogue lists no
  Sagrada Familia; Vinish lists no landmark churches; Sketchfab /
  Brian Trepanier "Templo Expiatório da Sagrada Família" (CC-BY) needs
  a sign-in to download (never attempted); MiniWorld3D on Printables is
  CC BY-NC-ND 4.0 (no commercial use, no derivatives); Mini Skyline
  offers no separate download and warns the design may still be
  copyright-protected; Cults3D's 1:800 model is €2 paid, personal use
  only. The Gaudi-style townhouse beside it is generic Barcelona
  dressing, built procedurally in code, and is NEVER labelled with a
  real building's name.

## Murree snow village (R15 W5)
- Murree snow village (12 pitched-roof houses, 4 paved roads + snow
  berms, 2 procedural snowplows, snow pines, lamps, drifts, village
  sign — `modules/city-murree.js`, `createSnowVillage`): NO
  third-party model — built procedurally in code. No model was
  downloaded, no sign-in was attempted; the plows are procedural
  (no free snowplow-truck GLB was needed). The houses follow the
  real snowy-house form the owner asked for (pitched V-shaped roofs
  so snow slides off, as in China/Japan) with snow-covered roofs and
  warm lit windows; no real brand, logo or place name beyond the
  generic "MURREE VILLAGE" sign is used.

## ETS2 look (W44, R14 W5)
- 3DAssets models (assets/ets2/) by 3DAssets, CC0 — R14 W5: box truck
  3dassets-box-truck.glb (W44-5 traffic), traffic light 3dassets-34229.glb
  (W44-6), double-decker 3dassets-34196.glb + minibus 3dassets-34198.glb
  (W44-5 ring buses)
- lowpoly.download street kit, CC0

## R28 overnight (second park / airports / yacht)
- R28 Airport Family Park: "Seesaw", "Merry-Go-Round", "Monkey Bars",
  "Spring Rider" by vinish.dev (https://vinish.dev/free-3d-models/),
  CC BY 4.0 (decimated); playground/benches/canopy swing/picnic
  tables/kiosk/fountain/trees are existing credited Vinish GLBs.
- R28D parked planes: Vinish "Light Plane" CC BY 4.0, decimated copy
  assets/vehicles/vinish-plane-dec.glb (3 parked at each airport);
  airport houses reuse the credited R27 villa/townhouse GLBs, as do
  the R28B empty-place infill houses/trees.
- Yacht (mint-yacht.glb) by Mint (https://mint.gg/free-3d-models/),
  CC0 1.0.

## Textures
- Poly Haven photo textures (asphalt, brick, plaster, concrete, etc.) — CC0

## Built with
- three.js (MIT licence)
- Blender (GPL) — model optimisation
