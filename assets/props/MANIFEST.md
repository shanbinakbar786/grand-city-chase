# R13 W32 — General ready-made assets — MANIFEST

Owner: Shan Akbar. All models Vinish.dev, CC BY 4.0, no sign-in.
Credit line per model (coordinator adds to game credits):
  `"<Name>" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0`

Models: 116 | Total bytes: 58,331,144 (~55.6 MB) | Max tris: 24,161 (cap 25,000)
Every model is centred (origin = footprint centre) + grounded (minY = 0);
fit-scale already baked in (see `scale_baked`). Decimated models were
single-pass decimated only (W0 lesson: never decimate twice).
Do NOT load all at boot — lazy-load per interior / district (see patch
specs in ~/workspace/gcc-r5-harness/r13-w32-notes.md).

| file | model | tris (src->now) | size W x H x D (m) | bytes | goes |
|---|---|---|---|---|---|
| bandstand.glb | Bandstand | 22,616->22,616 | 18.0 x 7.75 x 18.0 | 3,452,716 | CONDITIONAL: bandstand (18 x 18 m) — at scale 0.5 (9 x 9 m) centred on the park plaza (175, -265), replacing the flat plaza disc; it blocks the path crossing at the centre (walk around it) — coordinator call. |
| barrel-wooden.glb | Wooden Barrel | 12,216->12,216 | 0.58 x 0.88 x 0.58 | 553,848 | Wooden barrel (0.58 sq): market / bazaar dressing. |
| barricade-road.glb | Road Barricade | 2,040->2,040 | 2.4 x 1.61 x 1.02 | 87,788 | Road barricade (2.4 m, h 1.61 m): closed roads. |
| barrier-boom-gate.glb | Boom Barrier Gate | 1,198->1,198 | 4.538 x 1.062 x 0.73 | 57,356 | Boom barrier gate (4.54 m): car-park / compound entrances. |
| barrier-concrete.glb | Concrete Barrier | 1,904->1,904 | 3.078 x 0.853 x 0.61 | 139,144 | Concrete barrier (3.08 m): roadworks / construction. |
| barrier-jersey.glb | Jersey Barrier | 1,272->1,272 | 3.02 x 0.898 x 0.66 | 71,780 | Jersey barrier (3.02 m): roadworks / lane splits. |
| barrier-water-filled.glb | Water Filled Barrier | 3,036->3,036 | 2.04 x 1.05 x 0.54 | 69,540 | Water-filled barrier (2.04 m): roadworks. |
| basket-market.glb | Woven Market Basket | 12,586->12,586 | 0.403 x 0.455 x 0.265 | 837,816 | Woven market basket: market stall dressing. |
| basket-picnic.glb | Picnic Basket | 19,263->19,263 | 0.447 x 0.402 x 0.317 | 1,240,688 | Picnic basket: park picnics / beach. |
| bench-park.glb | Park Bench | 5,912->5,912 | 1.8 x 0.882 x 0.743 | 351,164 | Park bench: REPLACES boxy benches in City Park at (168/182, -262/-268) and (190, -256/-274). Delivered 1.8 x 0.74 m. |
| bicycle.glb | Bicycle | 10,836->10,836 | 0.653 x 1.401 x 1.924 | 306,036 | Bicycle (1.92 m long): parked at a bike rack / leaning by a shop. Grounded (was -0.093 m). |
| bike-rack.glb | Bike Rack | 2,736->2,736 | 1.597 x 0.873 x 0.7 | 55,364 | Bike rack (1.6 x 0.7 m): outside the mall / park entrance. |
| billboard.glb | Billboard | 1,078->1,078 | 6.2 x 7.32 x 1.9 | 104,092 | Billboard (6.2 x 1.9 m, h 7.32 m): beside the highway/avenue, facing traffic. |
| birdbath.glb | Birdbath | 1,824->1,824 | 0.62 x 0.69 x 0.62 | 137,624 | Birdbath (0.62 sq): City Park garden corner. |
| bollard.glb | Street Bollard | 648->648 | 0.36 x 1.0 x 0.36 | 54,564 | Street bollard (h 1.0 m): pavement edges / pedestrian areas. |
| bollards-retractable.glb | Retractable Security Bollards | 3,586->3,586 | 2.6 x 0.892 x 0.6 | 101,024 | Retractable security bollards (2.6 m row): pedestrian zones / entrances. |
| box-deck-storage.glb | Deck Storage Box | 9,896->9,896 | 1.3 x 0.606 x 0.675 | 324,564 | Deck storage box (1.3 m): beach / park storage. |
| bus-stop.glb | Bus Stop | 1,967->1,967 | 3.76 x 2.615 x 1.95 | 234,072 | Bus stop shelter (3.76 x 1.95 m): at bus stops on the avenue sidewalks — place clear of the road lane and door lanes. |
| can-fuel.glb | Fuel Can | 4,228->4,228 | 0.355 x 0.51 x 0.174 | 165,500 | Fuel can: garage / petrol station dressing. |
| chair-egg-hanging.glb | Hanging Egg Chair | 20,176->20,176 | 1.0 x 2.129 x 1.087 | 658,344 | Hanging egg chair: mall hall lounge corner / house spare. |
| churn-milk.glb | Milk Churn | 2,584->2,584 | 0.41 x 0.738 x 0.36 | 72,788 | Milk churn: village farm dressing. |
| clock-tower.glb | Clock Tower | 36,620->23,999 (decim) | 13.2 x 32.7 x 13.2 | 3,450,692 | CONDITIONAL: clock tower (13.2 sq, h 32.7 m -> decimated 36.6k->24k) — at scale 0.7 (9.2 sq, h 22.9 m) in the park NW quadrant (164, -276); the trees at (158, -282) and (163, -280) must move — coordinator call. Or a landmark elsewhere with a verified 10 x 10 m plot. |
| column-advertising.glb | Advertising Column | 2,080->2,080 | 1.48 x 3.32 x 1.48 | 90,312 | Advertising column (1.48 sq, h 3.32 m): street corners / plaza. |
| cones-traffic.glb | Traffic Cone Set | 1,628->1,628 | 1.724 x 0.9 x 1.124 | 68,696 | Traffic cone set: roadworks / lane marking. |
| container-shipping.glb | Shipping Container | 23,160->23,160 | 6.16 x 2.591 x 2.445 | 1,353,984 | Shipping container (6.16 x 2.45 m): port / industrial area. |
| coop-chicken.glb | Chicken Coop | 617->617 | 1.935 x 1.77 x 1.901 | 351,772 | Chicken coop (1.94 x 1.9 m): village farm corner. |
| crate-supply.glb | Supply Crate | 5,462->5,462 | 1.206 x 0.314 x 0.437 | 408,084 | Supply crate (1.21 m): market / port dressing. |
| crate-wooden.glb | Wooden Crate | 7,826->7,826 | 0.955 x 0.946 x 0.955 | 493,140 | Wooden crate (0.96 sq): market stalls / port / bazaar dressing. |
| cushion-crash.glb | Highway Crash Cushion | 7,118->7,118 | 1.2 x 0.976 x 5.0 | 248,632 | Highway crash cushion (5.0 m long): highway splits. |
| daybed-canopy.glb | Canopy Daybed | 23,038->23,038 | 2.0 x 2.21 x 1.56 | 931,920 | Canopy daybed (2.0 x 1.56 m, h 2.21 m): beach. |
| drum-oil.glb | Oil Drum | 7,096->7,096 | 0.585 x 0.887 x 0.585 | 239,912 | Oil drum (0.59 sq): port / garage dressing. |
| dumpster.glb | Dumpster | 1,064->1,064 | 2.2 x 1.21 x 1.28 | 36,032 | Dumpster (2.2 x 1.28 m): behind shops / in alleys. |
| fence-farm.glb | Fence | 220->220 | 2.52 x 1.33 x 0.165 | 90,756 | Wooden fence panel (2.52 m): village house yards / farm. |
| fire-hydrant.glb | Fire Hydrant | 2,560->2,560 | 0.43 x 0.647 x 0.365 | 78,800 | Fire hydrant (0.43 m): on sidewalks near junctions. |
| food-bread.glb | Bread | 18,949->18,949 | 0.449 x 0.083 x 0.28 | 651,684 | Restaurant table dressing: bread board. Also bakery counter. |
| food-burger.glb | Burger | 8,534->8,534 | 0.137 x 0.115 x 0.137 | 403,408 | Restaurant table dressing: burger on a table/plate. |
| food-cart.glb | Food Cart | 2,400->2,400 | 2.4 x 2.354 x 2.418 | 95,832 | Food cart (2.4 x 2.42 m): bazaar street / beach boardwalk vendor. |
| food-cinema-snacks.glb | Cinema Snacks | 16,826->16,826 | 0.285 x 0.26 x 0.194 | 477,496 | Cinema/restaurant dressing: popcorn + soda. |
| food-coffee-croissant.glb | Coffee Croissant | 9,964->9,964 | 0.33 x 0.176 x 0.2 | 389,076 | Restaurant table dressing: coffee + croissant. |
| food-cupcake.glb | Cupcake | 10,114->10,114 | 0.07 x 0.125 x 0.072 | 459,756 | Restaurant table dressing: cupcake. |
| food-donuts.glb | Donuts | 18,761->18,761 | 0.26 x 0.038 x 0.26 | 638,296 | Restaurant table dressing: donuts. |
| food-fries.glb | Fries | 4,674->4,674 | 0.198 x 0.193 x 0.139 | 227,808 | Restaurant table dressing: fries. |
| food-fruit-set.glb | Fruit Set | 25,741->23,992 (decim) | 0.487 x 0.245 x 0.351 | 764,688 | Market stall dressing: fruit set on a stall counter. Decimated 25.7k->24k. |
| food-hot-dog.glb | Hot Dog | 6,892->6,892 | 0.22 x 0.047 x 0.09 | 278,300 | Restaurant table dressing: hot dog. |
| food-ice-cream.glb | Ice Cream Cone | 3,420->3,420 | 0.079 x 0.261 x 0.08 | 179,624 | Restaurant table dressing: ice-cream cone. |
| food-layer-cake.glb | Layer Cake | 19,076->19,076 | 0.27 x 0.219 x 0.47 | 930,948 | Restaurant table dressing: layer cake. |
| food-pancakes.glb | Pancakes | 7,743->7,743 | 0.26 x 0.072 x 0.26 | 233,332 | Restaurant table dressing: pancakes. |
| food-pizza.glb | Pizza | 7,637->7,637 | 0.352 x 0.038 x 0.438 | 430,380 | Restaurant table dressing: pizza. |
| food-sushi.glb | Sushi | 6,788->6,788 | 0.44 x 0.053 x 0.15 | 408,764 | Restaurant table dressing: sushi platter. |
| fountain-plaza.glb | Fountain Plaza | 19,752->19,752 | 20.0 x 5.028 x 20.0 | 2,954,720 | CONDITIONAL: fountain plaza (20 x 20 m) — at scale 0.5 (10 x 10 m, h 2.5 m) centred on the park plaza (175, -265); ALTERNATIVE to bandstand.glb (pick one for the centre). |
| fountain-stone.glb | Stone Fountain | 7,336->7,336 | 2.66 x 1.88 x 2.66 | 358,432 | Stone fountain (2.66 sq, h 1.88 m): City Park — place on grass clear of paths (e.g. (185, -275)) or at the plaza edge. |
| gate-farm.glb | Gate | 512->512 | 3.424 x 1.65 x 0.184 | 104,132 | Farm gate (3.42 m): village / farm entrances. |
| goal-soccer.glb | Soccer Goal | 600->600 | 7.56 x 2.56 x 2.085 | 27,604 | Soccer goal (7.56 m wide): park field / cricket ground edge — place clear of the cricket pitch. |
| hamper-laundry.glb | Wicker Laundry Hamper | 18,186->18,186 | 0.488 x 0.672 x 0.366 | 1,264,620 | Laundry hamper: house bathroom corner. |
| heater-patio.glb | Patio Heater | 2,328->2,328 | 0.9 x 2.38 x 0.9 | 72,452 | Patio heater (0.9 sq, h 2.38 m): beach cafes / restaurant terrace. |
| hoop-basketball.glb | Basketball Hoop | 1,704->1,704 | 1.8 x 3.95 x 2.123 | 63,012 | Basketball hoop (h 3.95 m): park court area. |
| kick-scooter.glb | Kick Scooter | 2,160->2,160 | 0.55 x 1.219 x 1.266 | 62,796 | Kick scooter (1.27 m long): parked by the mall / park. Grounded (was -0.021 m). |
| kiosk-coffee.glb | Coffee Kiosk | 4,002->4,002 | 2.1 x 2.62 x 2.253 | 238,560 | Coffee kiosk (2.1 x 2.25 m, h 2.62 m): beach boardwalk / bazaar / park. |
| kiosk-flower.glb | Flower Kiosk | 22,331->22,331 | 1.9 x 2.45 x 2.3 | 682,704 | Flower kiosk (1.9 x 2.3 m, h 2.45 m): park / bazaar. |
| kiosk-food.glb | Food Kiosk With Roller Shutter | 2,456->2,456 | 2.48 x 3.42 x 2.42 | 149,900 | Food kiosk with roller shutter (2.48 x 2.42 m, h 3.42 m): bazaar street. |
| kiosk-info.glb | Touchscreen Info Kiosk | 444->444 | 0.84 x 2.0 x 0.5 | 44,760 | Touchscreen info kiosk (0.84 m, h 2.0 m): mall hall / park entrance / street. |
| kiosk-juice.glb | Juice Bar Kiosk | 12,358->12,358 | 2.6 x 2.65 x 2.6 | 433,228 | Juice bar kiosk (2.6 sq, h 2.65 m): beach boardwalk / bazaar. |
| kiosk-newsstand.glb | Corner Newsstand | 13,054->13,054 | 2.64 x 2.45 x 2.213 | 1,006,060 | Corner newsstand (2.64 x 2.21 m, h 2.45 m): street corner. |
| kiosk-park.glb | Victorian Park Kiosk | 3,146->3,146 | 2.8 x 3.95 x 2.425 | 221,488 | Victorian park kiosk (2.8 x 2.43 m, h 3.95 m): City Park (155..195, -285..-245). |
| kiosk-phone-accessory.glb | Mall Phone Accessory Kiosk | 3,644->3,644 | 2.49 x 2.65 x 1.02 | 191,580 | Mall phone-accessory kiosk (2.49 x 1.02 m): mall hall between shelf rows — place at (127.5, -30) clear of the cross-aisle. |
| kiosk-wooden.glb | Fold Out Wooden Kiosk | 12,104->12,104 | 2.24 x 2.47 x 2.33 | 466,688 | Fold-out wooden kiosk (2.24 x 2.33 m, h 2.47 m): bazaar street. |
| litter-bin.glb | Litter Bin | 3,716->3,716 | 0.6 x 1.01 x 0.6 | 108,456 | Litter bin (0.6 sq): sidewalks, park, mall entrance. |
| lounger-sun.glb | Sun Lounger | 12,056->12,056 | 0.764 x 0.881 x 1.96 | 548,968 | Sun lounger (0.76 x 1.96 m): beach sand. |
| manhole-cover.glb | Manhole Cover | 640->640 | 0.82 x 0.02 x 0.82 | 81,816 | Manhole cover (0.82 sq, flat): in roads — place at y 0.02 to avoid z-fight. |
| pallet-wooden.glb | Wooden Pallet | 3,240->3,240 | 1.2 x 0.145 x 0.8 | 234,740 | Wooden pallet (1.2 x 0.8 m): market / port dressing. |
| parasol-cafe.glb | Cafe Parasol Set | 6,068->6,068 | 2.305 x 2.45 x 2.305 | 393,100 | Cafe parasol set (2.31 sq, h 2.45 m): beach boardwalk cafes / restaurant terrace. |
| parasol-cantilever.glb | Cantilever Parasol | 9,199->9,199 | 3.583 x 3.01 x 3.001 | 408,824 | Cantilever parasol (3.58 x 3.0 m, h 3.01 m): beach over the sun loungers. |
| parking-meter.glb | Parking Meter | 634->634 | 0.276 x 1.54 x 0.28 | 60,312 | Parking meter (h 1.54 m): at parking bays. |
| planter-box.glb | Planter Box | 3,240->3,240 | 1.3 x 0.697 x 0.65 | 417,264 | Planter box (1.3 x 0.65 m): REPLACES boxy planters flanking the mall hall doorway at (124/136, -26.5). |
| playground.glb | Playground | 13,379->13,379 | 20.103 x 4.659 x 16.274 | 1,657,068 | CONDITIONAL: playground set (20.1 x 16.27 m, h 4.66 m) — REPLACES the boxy SE-corner swings/slide/seesaw in City Park ONLY at scale 0.7 (14.1 x 11.4 m, centred (187.5, -254)); the tree at (192, -248) must move or the set shifts west — coordinator call. |
| pots-terracotta.glb | Terracotta Pots | 7,420->7,420 | 0.911 x 0.764 x 0.797 | 548,816 | Terracotta pots: City Park / house yards / mall entrance dressing. |
| road-barrier.glb | Road Barrier | 676->676 | 1.54 x 1.29 x 0.76 | 54,276 | Road barrier (1.54 m): roadworks / closed road. |
| seat-canopy-swing.glb | Canopy Swing Seat | 7,838->7,838 | 2.22 x 2.337 x 1.632 | 370,440 | Canopy swing seat (2.22 x 1.63 m, h 2.34 m): City Park grass. |
| set-patio-bar.glb | Patio Bar Set | 7,344->7,344 | 0.72 x 1.084 x 1.67 | 314,272 | Patio bar set (0.72 x 1.67 m): beach boardwalk. |
| set-patio-dining.glb | Patio Dining Set | 17,534->17,534 | 1.6 x 0.884 x 2.135 | 755,172 | Patio dining set (1.6 x 2.14 m): beach boardwalk cafes / restaurant terrace. |
| set-rope-lounge.glb | Rope Lounge Set | 9,960->9,960 | 2.382 x 0.855 x 1.326 | 537,040 | Rope lounge set (2.38 x 1.33 m): beach / park. |
| shed-garden.glb | Garden Shed | 4,300->4,300 | 2.168 x 2.4 x 2.292 | 469,088 | Garden shed (2.17 x 2.29 m, h 2.4 m): village house yards — needs a 2.5 x 2.5 m clear yard spot (coordinator verifies). |
| shop-bakery.glb | Bakery | 23,647->23,647 | 6.06 x 9.08 x 9.42 | 1,911,752 | CONDITIONAL: bakery shop building (6.06 x 9.42 m, h 9.08 m) — a complete real shop front. NO verified empty plot yet; coordinator allocates a ~7 x 10 m plot (bazaar street or a new shop row). Do NOT force into a tower gap. |
| shop-barber.glb | Barber Shop | 7,644->7,644 | 5.26 x 9.08 x 9.42 | 730,184 | CONDITIONAL: barber shop building (5.26 x 9.42 m, h 9.08 m) — same as shop-bakery.glb. |
| shop-bookshop.glb | Bookshop | 10,077->10,077 | 5.66 x 9.08 x 9.42 | 1,158,492 | CONDITIONAL: bookshop building (5.66 x 9.42 m, h 9.08 m) — same as shop-bakery.glb. |
| shop-butcher.glb | Butcher | 24,161->24,161 | 5.86 x 9.08 x 9.42 | 1,324,224 | CONDITIONAL: butcher shop building (5.86 x 9.42 m, h 9.08 m) — same as shop-bakery.glb. |
| shop-cafe.glb | Cafe Front | 11,711->11,711 | 6.06 x 9.08 x 10.42 | 1,738,400 | CONDITIONAL: cafe front building (6.06 x 10.42 m, h 9.08 m) — same as shop-bakery.glb. |
| shop-florist.glb | Florist | 19,178->19,178 | 5.726 x 9.08 x 9.82 | 2,842,044 | CONDITIONAL: florist shop building (5.73 x 9.82 m, h 9.08 m) — same as shop-bakery.glb. |
| shop-hardware.glb | Hardware Store | 18,727->18,727 | 7.06 x 9.08 x 9.82 | 1,366,088 | CONDITIONAL: hardware store building (7.06 x 9.82 m, h 9.08 m) — same as shop-bakery.glb. |
| shop-ice-cream.glb | Ice Cream Parlour | 9,649->9,649 | 5.66 x 9.08 x 9.82 | 838,028 | CONDITIONAL: ice-cream parlour building (5.66 x 9.82 m, h 9.08 m) — same as shop-bakery.glb. |
| shop-laundromat.glb | Laundromat | 20,828->20,828 | 6.46 x 9.08 x 9.42 | 1,057,324 | CONDITIONAL: laundromat shop building (6.46 x 9.42 m, h 9.08 m) — the shell for the laundromat set; same plot rule as shop-bakery.glb. |
| shop-pharmacy.glb | Pharmacy | 17,123->17,123 | 6.06 x 9.08 x 9.42 | 1,736,388 | CONDITIONAL: pharmacy building (6.06 x 9.42 m, h 9.08 m) — same as shop-bakery.glb. |
| shop-toy.glb | Toy Shop | 19,643->19,643 | 5.66 x 9.08 x 9.42 | 1,011,124 | CONDITIONAL: toy shop building (5.66 x 9.42 m, h 9.08 m) — same as shop-bakery.glb. |
| sign-road-works.glb | Road Works Sign | 382->382 | 0.96 x 1.316 x 0.66 | 35,592 | Road-works sign: with road-barrier.glb at roadworks. |
| sign-sidewalk.glb | Sidewalk Sign | 700->700 | 0.6 x 0.926 x 0.483 | 166,676 | Sidewalk sign (A-board, h 0.93 m): outside the restaurant / cafes / shops. |
| sign-speed-limit.glb | Speed Limit Sign | 770->770 | 0.6 x 2.76 x 0.096 | 55,132 | Speed-limit sign (h 2.76 m): avenue / street sides. |
| sign-stop.glb | Stop Sign | 314->314 | 0.739 x 2.82 x 0.096 | 32,328 | Stop sign (h 2.82 m): junctions. |
| sign-street-name.glb | Street Name Sign | 850->850 | 0.8 x 3.19 x 0.8 | 56,760 | Street-name sign (h 3.19 m): street corners. |
| sign-yield.glb | Yield Sign | 250->250 | 0.9 x 2.76 x 0.096 | 26,616 | Yield sign (h 2.76 m): junctions. |
| street-light.glb | Street Light | 2,648->2,648 | 0.68 x 8.439 x 3.08 | 109,168 | Street light (h 8.44 m, arm 3.08 m): along avenues/streets, arm over the road. Replaces/augments procedural lamps. |
| table-fire-pit.glb | Fire Pit Table | 4,252->4,252 | 1.12 x 0.66 x 0.787 | 279,544 | Fire-pit table (1.12 x 0.79 m): City Park evening area. |
| table-picnic.glb | Picnic Table | 2,240->2,240 | 1.8 x 0.777 x 1.52 | 166,000 | Picnic table (1.8 x 1.52 m): City Park grass — place clear of paths (e.g. (165, -275)). |
| thela-fruit-barrow.glb | Fruit Barrow Cart | 30,454->24,000 (decim) | 2.338 x 1.886 x 1.676 | 798,360 | THELA — fruit barrow cart: REPLACES one boxy bazaar cart at (-125, -17) (delivered 2.34 x 1.68 m in the 10.6 m lane). Decimated 30.5k->24k. |
| traffic-light-portable.glb | Portable Traffic Light | 3,951->3,951 | 1.184 x 3.481 x 1.068 | 142,088 | Portable traffic light (h 3.48 m): roadworks. |
| traffic-signal-corner.glb | Corner Traffic Signal Pole | 3,586->3,586 | 0.536 x 3.673 x 0.77 | 142,120 | Corner traffic-signal pole (h 3.67 m): junction corners. |
| traffic-signal-doghouse.glb | Doghouse Turn Signal | 3,526->3,526 | 1.006 x 4.673 x 0.83 | 105,308 | Doghouse turn-signal (h 4.67 m): junctions with turn lanes. |
| traffic-signal-gantry.glb | Traffic Signal | 7,114->7,114 | 7.26 x 6.7 x 1.2 | 295,692 | Traffic signal gantry (7.26 m wide, h 6.7 m): spans an avenue at a junction. |
| traffic-signal-mast-arm.glb | Mast Arm Traffic Signal | 6,120->6,120 | 7.253 x 6.665 x 1.24 | 230,196 | Mast-arm traffic signal (7.25 m, h 6.67 m): avenue junctions — alternate to traffic-signal-gantry.glb. |
| traffic-signal-pedestrian.glb | Pedestrian Signal Pole | 1,748->1,748 | 0.5 x 3.265 x 0.5 | 92,692 | Pedestrian signal pole (h 3.27 m): crossings. |
| trophy.glb | Trophy | 5,235->5,235 | 0.513 x 0.364 x 0.324 | 229,416 | Trophy: prize prop — mission reward display / clubhouse. |
| trough-farm.glb | Trough | 1,094->1,094 | 2.89 x 0.66 x 0.89 | 59,856 | Water trough (2.89 m): village farm. |
| utility-pole.glb | Utility Pole | 1,296->1,296 | 2.2 x 10.0 x 0.83 | 125,976 | Utility pole (h 10 m): along streets. |
| vending-machine.glb | Vending Machine | 1,622->1,622 | 0.9 x 1.85 x 0.804 | 106,324 | Vending machine (0.9 x 0.8 m, h 1.85): mall hall / street corner / park. |
| vending-newspaper.glb | Newspaper Vending Boxes | 1,452->1,452 | 1.593 x 1.1 x 0.542 | 128,240 | Newspaper vending boxes (1.59 m): street corner / mall entrance. |
| wheelbarrow.glb | Wheelbarrow | 10,847->10,847 | 0.658 x 0.672 x 1.687 | 414,024 | Wheelbarrow (1.69 m long): village gardens / farm area. |
| wheelie-bin.glb | Wheelie Bin | 836->836 | 0.71 x 1.015 x 0.91 | 28,664 | Wheelie bin (0.71 x 0.91 m): beside houses / shops. |

## Licence
All models: CC BY 4.0, vinish.dev — https://vinish.dev/free-3d-models/
Source GLB per model: see `source_url` in ~/workspace/gcc-r5-harness/r13-w32-manifest.json.
Originals backed up in ~/workspace/gcc-r5-harness/backup/furniture-props/.
Visual renders: ~/workspace/gcc-r5-harness/r13-w32-evidence/.
Harness: ~/workspace/gcc-r5-harness/check-r13-w32-assets.mjs.
