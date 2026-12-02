# R13 W32 — Room furniture — MANIFEST

Owner: Shan Akbar. All models Vinish.dev, CC BY 4.0, no sign-in.
Credit line per model (coordinator adds to game credits):
  `"<Name>" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0`

Models: 171 | Total bytes: 59,926,100 (~57.1 MB) | Max tris: 24,849 (cap 25,000)
Every model is centred (origin = footprint centre) + grounded (minY = 0);
fit-scale already baked in (see `scale_baked`). Decimated models were
single-pass decimated only (W0 lesson: never decimate twice).
Do NOT load all at boot — lazy-load per interior / district (see patch
specs in ~/workspace/gcc-r5-harness/r13-w32-notes.md).

| file | model | tris (src->now) | size W x H x D (m) | bytes | goes |
|---|---|---|---|---|---|
| armchair-modern.glb | Modern Lounge Armchair | 1,192->1,192 | 0.78 x 0.897 x 0.958 | 99,912 | House armchair ALTERNATE (modern lounge chair); same slot as armchair.glb. |
| armchair.glb | Armchair | 2,832->2,832 | 0.794 x 0.905 x 0.887 | 298,484 | House armchair: REPLACES boxy armchair at (cx-2.5, cz+f*1.0), faces into room. Delivered 0.79 x 0.89 m = slot. |
| bag-grocery.glb | Grocery Bag | 2,416->2,416 | 0.33 x 0.683 x 0.228 | 112,244 | Mall hall dressing: grocery bag on a checkout counter. |
| basin-pedestal.glb | Pedestal Basin | 3,796->3,796 | 0.56 x 0.933 x 0.44 | 104,120 | House bathroom sink: REPLACES pedestal+basin boxes at (cx+2.68, cz-f*1.95) on the back wall. Delivered 0.56 x 0.44 m = slot. |
| basin-vanity.glb | Vanity Basin | 3,098->3,098 | 0.61 x 0.998 x 0.496 | 158,700 | House bathroom sink ALTERNATE (vanity unit with basin); same slot as basin-pedestal.glb. |
| basin-wall.glb | Wall Mounted Basin | 20,060->20,060 | 0.5 x 0.578 x 0.453 | 392,860 | House bathroom sink ALTERNATE (wall-mounted basin); same slot as basin-pedestal.glb. |
| basket-shopping.glb | Shopping Basket | 1,864->1,864 | 0.446 x 0.303 x 0.326 | 61,600 | Mall hall shopping basket: by the hall door (128, -27). |
| basket-stack.glb | Basket Stack | 18,098->18,098 | 0.5 x 0.949 x 0.405 | 586,628 | Mall hall basket stack: by the hall door (132, -27). |
| bath-bidet.glb | Bidet | 13,488->13,488 | 0.365 x 0.544 x 0.592 | 254,048 | RESERVE: bidet — no fit in the houses; future restroom. |
| bath-cabinet-tall.glb | Tall Bathroom Cabinet | 6,103->6,103 | 0.404 x 1.72 x 0.37 | 303,772 | House bathroom tall cabinet (0.4 x 0.37 m, h 1.72): beside the wardrobe on the east wall at (cx+2.6, cz+f*1.9). |
| bath-laundry-basket.glb | Laundry Basket | 3,936->3,936 | 0.478 x 0.589 x 0.438 | 115,144 | House bathroom laundry basket: bath corner floor at (cx+1.2, cz-f*2.2). |
| bath-scale.glb | Bathroom Scale | 2,640->2,640 | 0.3 x 0.027 x 0.3 | 60,296 | House bathroom scale: floor by the bath at (cx+1.2, cz-f*1.2). |
| bath-soap-set.glb | Soap Set | 2,960->2,960 | 0.309 x 0.198 x 0.198 | 70,360 | House bathroom dressing: soap + toothbrush set on the basin. |
| bath-towel-radiator.glb | Heated Towel Radiator | 4,804->4,804 | 0.66 x 1.34 x 0.104 | 143,476 | House bathroom heated towel rail ALTERNATE; same use as towel-rail.glb. |
| bath-tub-clawfoot.glb | Clawfoot Bathtub | 34,192->24,000 (decim) | 1.7 x 0.931 x 0.689 | 468,732 | House bath ALTERNATE (clawfoot, decimated 34k->24k); same slot as bath-tub.glb (delivered 1.7 x 0.69 m). |
| bath-tub-corner.glb | Corner Bathtub | 24,172->24,172 | 1.362 x 0.674 x 1.362 | 508,244 | RESERVE: corner bathtub (1.36 x 1.36 m) — too big for the 1.1 m house bath corner; keep for a future bigger bathroom. |
| bath-tub.glb | Bathtub | 1,996->1,996 | 1.7 x 0.632 x 0.75 | 55,684 | House bath: REPLACES tray+pole+shower-head at (cx+1.9, cz-f*1.7), along the east wall (0.75 x 1.7 m in the 1.1 m corner — overlaps the sofa zone in z but NOT in x, see patch spec). |
| bath-urinal.glb | Wall Urinal | 10,100->10,100 | 0.646 x 1.125 x 0.49 | 198,944 | RESERVE: wall urinal — no fit in the houses; future public restroom. |
| bay-hanging.glb | Wall Hanging Bay | 7,555->7,555 | 1.44 x 2.4 x 0.706 | 563,332 | Clothes-shop wall hanging bay: back wall (133, -24.7) — REPLACES the folded-clothes shelf, or beside it. |
| bed-bunk.glb | Bunk Bed | 24,813->24,813 | 1.135 x 1.7 x 2.08 | 804,872 | Spare: bunk bed, fits house bed slot (1.14 x 2.08 m) — for a future kids room; no kids room in game yet. |
| bed-daybed.glb | Daybed | 9,696->9,696 | 1.807 x 0.815 x 0.89 | 480,232 | Spare: daybed, fits house bed/sofa slot (1.8 x 0.89 m) — alternate sofa/bed. |
| bed-double.glb | Double Bed | 7,634->7,634 | 1.803 x 1.152 x 2.117 | 682,364 | House bedroom: REPLACES boxy bed (frame+mattress+pillow) at (cx-1.6, cz-f*1.55), head to back wall. Delivered 1.8 x 2.12 m = slot. BED_SPOTS head/feet unchanged. |
| bed-four-poster.glb | Four Poster Bed | 20,822->20,822 | 1.702 x 1.76 x 1.792 | 717,908 | House bedroom ALTERNATE four-poster bed; same slot as bed-double.glb (delivered 1.7 x 1.79 m, h 1.76). |
| bed-iron.glb | Iron Bed | 22,242->22,242 | 1.55 x 1.26 x 2.148 | 643,688 | House bedroom ALTERNATE iron bed; same slot as bed-double.glb (1.55 x 2.15 m). |
| bed-king.glb | Upholstered King Bed | 42,161->24,000 (decim) | 1.795 x 1.25 x 1.954 | 777,192 | House bedroom ALTERNATE premium king bed (decimated 42k->24k); same slot as bed-double.glb (delivered 1.8 x 1.95 m). |
| bed-loft-desk.glb | Loft Bed With Desk | 12,924->12,924 | 1.135 x 1.85 x 2.08 | 542,952 | Spare: loft bed + desk, fits house bed slot (1.14 x 2.08 m, h 1.85) — future kids/student room. |
| bed-platform.glb | Low Platform Bed | 17,530->17,530 | 1.7 x 0.675 x 1.998 | 549,788 | House bedroom ALTERNATE modern platform bed; same slot as bed-double.glb (delivered 1.7 x 2.0 m). |
| bed-single.glb | Wooden Single Bed | 12,810->12,810 | 1.05 x 0.95 x 2.07 | 468,860 | House bedroom ALTERNATE single bed (1.05 x 2.07 m); same slot as bed-double.glb, narrower. |
| bed-storage.glb | Storage Bed | 21,750->21,750 | 1.654 x 1.13 x 2.175 | 696,752 | House bedroom ALTERNATE storage bed; same slot as bed-double.glb (1.65 x 2.18 m). |
| bookshelf-modern.glb | Modern Bookshelf | 2,320->2,320 | 1.024 x 1.85 x 0.364 | 199,200 | Library shelf ALTERNATE (modern); same use as bookshelf.glb. |
| bookshelf.glb | Bookshelf | 10,704->10,704 | 0.9 x 1.9 x 0.32 | 466,448 | Library shelf: REPLACES boxy shelf units at (cx+/-5.2, cz+/-2.5); 2 units end-to-end per 2.4 m slot (each 0.9 m wide, 0.32 deep, rotated to face room). Also mall/house spare. |
| cafe-barista-tools.glb | Barista Tools | 14,068->14,068 | 0.472 x 0.117 x 0.302 | 497,424 | Restaurant counter dressing: barista tools on the counter. |
| cafe-grinder.glb | Coffee Grinder | 13,381->13,381 | 0.207 x 0.636 x 0.426 | 506,436 | Restaurant counter dressing: coffee grinder on the counter. |
| cafe-pour-over.glb | Pour Over Set | 15,110->15,110 | 0.481 x 0.283 x 0.227 | 514,668 | Restaurant counter dressing: pour-over set on the counter. |
| cart-shopping.glb | Shopping Cart | 1,822->1,822 | 0.6 x 1.059 x 1.038 | 66,356 | Mall hall shopping carts: 3-4 carts by the hall door (128/132, -27). Players/NPCs do not push them (static dressing). |
| case-meat-display.glb | Meat Display Case | 15,354->15,354 | 1.81 x 1.24 x 0.935 | 828,176 | Mall hall meat display case: display table spot (125, -36), delivered 1.81 x 0.94 m (scale 0.88 -> 1.6 x 0.83 m in the 1.6 x 1.0 slot). |
| chair-dining.glb | Dining Chair | 2,121->2,121 | 0.45 x 0.862 x 0.541 | 286,956 | House dining chairs: REPLACES 2 boxy chairs flanking the centre table at (cx-0.9 / cx+1.7, cz+f*0.2). Delivered 0.45 x 0.54 m = slot. x2 per house. |
| checkout-counter.glb | Checkout Counter | 3,722->3,722 | 2.49 x 2.19 x 0.72 | 187,876 | Mall hall checkouts: REPLACES 4 boxy checkout counters at (117/122.5/137.5/143, -28.5). Delivered 2.49 x 0.72 m in the 3.5 x 0.8 slot — VERIFY RENDER (2.19 m tall incl. sign). |
| checkout-self.glb | Self Checkout | 1,989->1,989 | 1.295 x 1.967 x 0.577 | 110,816 | Mall hall self-checkout ALTERNATE: 2 units flanking the entry lane at (125/135, -28.5). VERIFY RENDER (1.97 m tall). |
| cooler-florist.glb | Florist Display Cooler | 31,095->24,000 (decim) | 1.4 x 2.0 x 0.76 | 1,529,556 | RESERVE: florist display cooler — future flower shop. Decimated 31.1k->24k. |
| counter-breakfast-bar.glb | Breakfast Bar | 1,600->1,600 | 1.4 x 1.02 x 0.42 | 173,688 | Restaurant counter ALTERNATE (breakfast bar, 1.4 x 0.42 m) at (34.9, 157.5). |
| counter-deli.glb | Deli Counter | 4,938->4,938 | 2.03 x 1.26 x 0.97 | 228,940 | Restaurant counter PRIMARY (deli counter, 2.03 x 0.97 m, rotated to 0.97 x 2.03 in the 1.6 x 4 slot at (34.9, 157.5)): REPLACES boxy counter. |
| counter-florist.glb | Florist Wrapping Counter | 5,565->5,565 | 1.66 x 1.18 x 0.7 | 310,592 | RESERVE: florist wrapping counter — no flower shop in game yet; pairs with stall-flower.glb / shop-florist.glb. |
| counter-kitchen-island.glb | Kitchen Island | 3,744->3,744 | 1.9 x 0.92 x 0.977 | 292,348 | Restaurant counter ALTERNATE (kitchen island, 1.9 x 0.98 m, rotated to 0.98 x 1.9 in the 1.6 x 4 slot at (34.9, 157.5)). |
| counter-showcase.glb | Glass Showcase Counter | 11,210->11,210 | 1.516 x 0.961 x 0.624 | 270,300 | Clothes-shop glass showcase counter ALTERNATE; same slot as desk-cash.glb. |
| desk-cash.glb | Boutique Cash Desk | 5,170->5,170 | 1.6 x 1.273 x 0.602 | 268,352 | Clothes-shop cash desk: REPLACES boxy counter+till at (134.3, -17). Delivered 1.6 x 0.6 m = slot (scale 0.86). |
| desk-writing.glb | Writing Desk And Chair | 2,648->2,648 | 1.4 x 1.151 x 1.125 | 305,524 | Library desk+chair: REPLACES one boxy reading table (2.0 x 1.2 slot) at (cx, cz-3). Delivered 1.4 x 1.13 m. |
| display-cake-case.glb | Cake Display Case | 12,680->12,680 | 1.004 x 1.38 x 0.7 | 465,336 | Restaurant display: cake case on/near the counter at (34.9, 156.5). Also mall food court. |
| display-hat-bag.glb | Hat And Bag Display | 5,261->5,261 | 1.44 x 1.47 x 0.64 | 291,876 | Clothes-shop hat & bag display: back wall (130, -24.7). |
| display-jewellery.glb | Jewellery Display Set | 11,735->11,735 | 0.6 x 0.42 x 0.36 | 255,784 | Clothes-shop jewellery display: on the cash desk (134.3, -17). |
| display-pallet.glb | Pallet Display | 7,378->7,378 | 1.2 x 1.89 x 0.91 | 390,916 | Mall hall pallet display: floor display in the central aisle clear zone — place at (127.5, -36) display-table spot. |
| display-scarf.glb | Ladder Scarf Display | 3,240->3,240 | 0.54 x 1.864 x 0.432 | 235,040 | Clothes-shop scarf display ladder: west wall (124.5, -20). |
| display-slatwall.glb | Slatwall Display | 11,782->11,782 | 1.26 x 2.04 x 0.4 | 601,236 | Clothes-shop slatwall display: west wall (124.5, -21). |
| fitting-room-row.glb | Fitting Room Row | 11,080->11,080 | 3.08 x 2.3 x 1.12 | 577,448 | Clothes-shop fitting rooms: west wall (124.5, -22), 3.08 m long. |
| fitting-room.glb | Fitting Room | 6,307->6,307 | 1.2 x 2.1 x 1.059 | 374,644 | Clothes-shop single fitting room ALTERNATE; same use as fitting-room-row.glb. |
| food-pastries.glb | Pastries | 16,328->16,328 | 0.59 x 0.109 x 0.32 | 671,332 | Restaurant table dressing: pastries tray on a table. |
| form-dress.glb | Dress Form | 3,476->3,476 | 0.564 x 1.762 x 0.493 | 189,836 | Clothes-shop dress form (mannequin): by the shop door (128, -17). |
| freezer-chest.glb | Chest Freezer | 11,188->11,188 | 1.9 x 0.881 x 0.861 | 463,520 | Mall hall chest freezer: floor unit at the north wall (124, -44.2). |
| fridge-drinks.glb | Drinks Fridge | 37,530->23,999 (decim) | 1.3 x 2.05 x 0.852 | 1,003,248 | Mall hall drinks fridge: floor unit at the north wall (136, -44.2). Decimated 37.5k->24k. |
| garage-car-lift.glb | Two Post Car Lift | 2,242->2,242 | 4.32 x 3.86 x 2.441 | 104,756 | Garage set: two-post car lift (4.32 x 2.44 m) — needs a 5 x 3 m clear garage bay. |
| garage-floor-jack.glb | Hydraulic Floor Jack | 1,261->1,261 | 0.38 x 0.954 x 1.969 | 64,392 | Garage set: hydraulic floor jack. |
| garage-tire-rack.glb | Tire Storage Rack | 21,643->21,643 | 1.96 x 1.85 x 0.64 | 597,388 | Garage set: tire storage rack. |
| garage-tool-chest.glb | Rolling Tool Chest | 3,206->3,206 | 1.134 x 1.673 x 0.518 | 139,648 | Garage set: rolling tool chest. |
| garage-workbench.glb | Garage Workbench | 3,933->3,933 | 2.0 x 1.9 x 0.949 | 300,088 | Garage set: workbench — safehouse garage / future workshop. |
| gate-entrance.glb | Entrance Gate | 2,128->2,128 | 2.88 x 1.64 x 0.378 | 98,036 | Mall hall entrance gate: at the hall doorway (130, -25.5). |
| gate-security.glb | Security Gate Pedestals | 2,232->2,232 | 1.5 x 1.6 x 0.5 | 54,864 | Clothes-shop security gate pedestals: at the shop door (130, -15.5), flanking the entry lane. |
| kitchen-base-cabinet.glb | Base Cabinet | 1,180->1,180 | 0.6 x 0.9 x 0.636 | 104,312 | House kitchen base cabinet (0.6 m); run piece, see kitchen-sink.glb. |
| kitchen-blender.glb | Blender | 2,064->2,064 | 0.222 x 0.38 x 0.197 | 70,588 | House kitchen counter dressing: blender on the kitchen run. |
| kitchen-cooker.glb | Range Cooker | 3,193->3,193 | 0.6 x 0.905 x 0.666 | 126,452 | House kitchen stove ALTERNATE: range cooker (0.6 m) — pairs with kitchen-sink.glb + kitchen-base-cabinet.glb if the run is built from pieces instead of kitchen-unit.glb. |
| kitchen-cookware.glb | Cookware | 2,164->2,164 | 0.735 x 0.148 x 0.432 | 55,960 | House kitchen counter dressing: saucepan + frying pan on the kitchen run. |
| kitchen-cutting-board.glb | Cutting Board | 1,609->1,609 | 0.4 x 0.046 x 0.25 | 119,864 | House kitchen counter dressing: cutting board + knife on the kitchen run. |
| kitchen-espresso.glb | Espresso Machine | 3,162->3,162 | 0.338 x 0.412 x 0.549 | 138,876 | House kitchen counter dressing: espresso machine on the kitchen run. |
| kitchen-fridge.glb | Fridge Freezer | 1,264->1,264 | 0.7 x 1.8 x 0.706 | 51,904 | Restaurant back corner fridge: free floor at (25.5, 163.5) by the kitchen door (26, 164.9), rotY PI/2. Also spare for a future house kitchen. |
| kitchen-hood.glb | Cooker Hood | 1,740->1,740 | 0.6 x 1.003 x 0.506 | 54,804 | House kitchen cooker hood (0.6 m): mount above kitchen-cooker.glb on the east wall at y ~1.6. |
| kitchen-kettle.glb | Electric Kettle | 1,580->1,580 | 0.264 x 0.267 x 0.2 | 56,304 | House kitchen counter dressing: electric kettle on the kitchen run. |
| kitchen-microwave.glb | Microwave | 4,524->4,524 | 0.5 x 0.29 x 0.402 | 117,692 | House kitchen microwave (0.5 m): sits on the kitchen run / shelf at (cx+2.55, cz-f*0.4). |
| kitchen-sink.glb | Sink Unit | 2,491->2,491 | 0.8 x 1.261 x 0.636 | 155,944 | House kitchen ALTERNATE run piece: sink unit (0.8 m) + kitchen-base-cabinet.glb (0.6 m) = 1.4 m run in the 1.5 m slot. VERIFY RENDER (1.26 m tall incl. tap). |
| kitchen-toaster.glb | Toaster | 2,084->2,084 | 0.312 x 0.193 x 0.16 | 62,352 | House kitchen counter dressing: toaster on the kitchen run. |
| kitchen-unit.glb | Low Poly Kitchen Unit | 744->744 | 1.51 x 1.148 x 0.53 | 42,084 | House kitchen: REPLACES the whole boxy counter+stove+sink run at (cx+2.55, cz-f*0.4). Delivered 1.5 x 0.53 m = the 1.5 m slot exactly. One piece. |
| kitchen-wall-cabinet.glb | Wall Cabinet | 440->440 | 0.6 x 0.72 x 0.366 | 77,176 | House kitchen wall cabinet (0.6 m, h 0.72): mount above the kitchen run on the east wall at y ~1.5. |
| kitchen-washing-machine.glb | Washing Machine | 6,422->6,422 | 0.604 x 0.85 x 0.66 | 146,232 | RESERVE: washing machine (0.6 m) — no laundry corner in the houses; keep for the laundromat set / future utility room. |
| lamp-floor-tripod.glb | Modern Tripod Floor Lamp | 820->820 | 0.55 x 1.553 x 0.521 | 82,864 | House/library floor lamp ALTERNATE (tripod); same use as lamp-floor.glb. |
| lamp-floor.glb | Floor Lamp | 2,944->2,944 | 0.466 x 1.693 x 1.133 | 283,344 | House/library corner floor lamp; place in a free corner (house: (cx-2.5, cz-f*2.0) by the bed; library: by reading tables). No collider (thin pole). |
| lamp-table.glb | Modern Table Lamp | 1,032->1,032 | 0.33 x 0.483 x 0.33 | 33,420 | Library reading-table lamp: REPLACES pole+shade lamp boxes on the 3 reading tables (cx-2/2/0). Delivered 0.33 sq, h 0.48. |
| laundry-airer-pulley.glb | Ceiling Pulley Airer | 8,912->8,912 | 1.32 x 1.29 x 0.43 | 503,408 | Laundromat set: ceiling pulley airer. |
| laundry-baskets.glb | Laundry Baskets | 24,744->24,744 | 1.348 x 0.313 x 0.565 | 646,104 | Laundromat set: laundry baskets. |
| laundry-cart-wire.glb | Wire Laundry Cart With Rail | 6,249->6,249 | 0.84 x 1.72 x 0.6 | 233,420 | Laundromat set: wire laundry cart with rail. |
| laundry-coin-change.glb | Coin Change Machine | 1,842->1,842 | 0.42 x 0.72 x 0.341 | 53,100 | Laundromat set: coin change machine. |
| laundry-drop-off-counter.glb | Laundry Drop Off Counter | 3,048->3,048 | 1.866 x 1.44 x 1.157 | 89,764 | Laundromat set: drop-off counter. |
| laundry-dryers-stacked.glb | Stacked Commercial Dryers | 10,436->10,436 | 0.82 x 1.944 x 0.9 | 428,756 | Laundromat set: stacked commercial dryers. |
| laundry-drying-rack.glb | Gullwing Drying Rack | 4,832->4,832 | 0.71 x 0.912 x 0.986 | 207,740 | Laundromat set: gullwing drying rack. |
| laundry-drying-wall.glb | Accordion Wall Drying Rack | 6,352->6,352 | 0.64 x 0.48 x 0.501 | 331,320 | Laundromat set: accordion wall drying rack. |
| laundry-folding-counter.glb | Laundry Folding Counter | 7,976->7,976 | 2.406 x 1.118 x 0.766 | 199,328 | Laundromat set: folding counter. |
| laundry-ironer.glb | Flatwork Ironer | 4,084->4,084 | 3.0 x 1.3 x 1.756 | 122,724 | Laundromat set: flatwork ironer. |
| laundry-ironing-board.glb | Ironing Board With Iron | 7,168->7,168 | 1.455 x 1.006 x 0.53 | 236,528 | Laundromat set: ironing board with iron. |
| laundry-rail-shirts.glb | Rolling Rail Of Bagged Shirts | 6,606->6,606 | 1.548 x 1.744 x 0.63 | 212,504 | Laundromat set: rolling rail of bagged shirts. |
| laundry-sink.glb | Laundry Utility Sink | 7,436->7,436 | 0.608 x 1.171 x 0.544 | 322,868 | Laundromat set: laundry utility sink. |
| laundry-soap-vending.glb | Soap Vending Box | 5,386->5,386 | 0.66 x 0.78 x 0.309 | 260,632 | Laundromat set: soap vending box. |
| laundry-sorter.glb | Three Bag Laundry Sorter | 12,728->12,728 | 0.944 x 0.851 x 0.47 | 344,152 | Laundromat set: three-bag laundry sorter. |
| laundry-supply-shelf.glb | Laundry Supply Shelf | 13,162->13,162 | 0.73 x 1.3 x 0.35 | 672,452 | Laundromat set: laundry supply shelf. |
| laundry-washer-dryer-stack.glb | Washer Dryer Stack | 15,064->15,064 | 0.6 x 1.73 x 0.804 | 341,380 | Laundromat set: washer-dryer stack. |
| laundry-washer-extractor.glb | Washer Extractor | 5,460->5,460 | 0.94 x 1.73 x 1.207 | 203,832 | Laundromat set: washer extractor. |
| laundry-washer-row.glb | Coin Washer Row | 16,444->16,444 | 2.182 x 1.248 x 0.895 | 555,100 | Laundromat set: coin washer row — inside shop-laundromat.glb once a plot is allocated. |
| laundry-washer-topload.glb | Top Load Washing Machine | 4,272->4,272 | 0.688 x 1.419 x 0.688 | 162,612 | Laundromat set: top-load washing machine. |
| laundry-washer-twintub.glb | Twin Tub Washing Machine | 6,410->6,410 | 0.867 x 0.956 x 0.454 | 161,780 | Laundromat set: twin-tub washing machine. |
| laundry-washing-line.glb | Rotary Washing Line | 5,144->5,144 | 1.866 x 1.895 x 1.866 | 325,424 | Laundromat set: rotary washing line — village garden / house yard. |
| loveseat.glb | Modern Loveseat | 2,943->2,943 | 1.55 x 0.927 x 0.92 | 134,988 | House living room ALTERNATE 2-seat sofa; same slot as sofa.glb (1.55 m, leaves room). |
| menu-board.glb | Menu Board | 878->878 | 1.3 x 0.91 x 0.09 | 238,976 | Restaurant menu board: REPLACES flat menu board on the west wall at (24.1, 160), y 2.0. Delivered 1.3 x 0.91 m. |
| mirror-cabinet.glb | Mirror Cabinet | 648->648 | 0.6 x 0.7 x 0.141 | 16,100 | House bathroom mirror: REPLACES flat mirror box at (cx+2.68, cz-f*2.38) on the back wall, y 1.6. Delivered 0.6 x 0.7 m. |
| mirror-fitting.glb | Three Way Fitting Mirror | 1,528->1,528 | 1.846 x 2.0 x 1.2 | 122,836 | Clothes-shop three-way fitting mirror: beside the fitting rooms (124.5, -19). |
| nightstand.glb | Hotel Nightstand | 2,909->2,909 | 0.56 x 1.078 x 0.47 | 228,076 | RESERVE: bedside table (0.56 x 0.47 m) — NO FIT in the 6x5 houses (no gap beside the bed); keep for a future bigger bedroom. |
| office-filing-cabinet.glb | Filing Cabinet | 7,540->7,540 | 0.47 x 1.32 x 0.799 | 188,720 | RESERVE: filing cabinet — no office in game yet. |
| office-printer.glb | Laser Printer | 3,395->3,395 | 0.4 x 0.257 x 0.389 | 122,760 | RESERVE: laser printer — future office. |
| office-water-cooler.glb | Water Cooler | 3,994->3,994 | 0.32 x 1.41 x 0.375 | 81,984 | RESERVE: water cooler — mall hall / future office. |
| ottoman.glb | Modern Ottoman | 2,160->2,160 | 0.662 x 0.428 x 0.662 | 86,896 | House living-room ottoman: beside the sofa at (cx+1.6, cz-f*1.8). |
| plinths-display.glb | Display Plinths | 7,357->7,357 | 1.41 x 1.919 x 0.97 | 377,228 | Clothes-shop display plinths: room centre-east (133, -20). |
| rack-bouquet.glb | Wrapped Bouquet Rack | 16,613->16,613 | 1.024 x 1.206 x 0.536 | 884,220 | RESERVE: wrapped-bouquet rack — future flower shop. |
| rack-bread.glb | Bread Rack | 20,010->20,010 | 1.24 x 2.111 x 0.52 | 533,160 | Mall hall bread rack: display unit by the north wall (130, -44.2) or a shelf-row end. |
| rack-clothing.glb | Boutique Clothing Rack | 9,100->9,100 | 1.6 x 2.135 x 0.692 | 611,004 | Clothes-shop rack: REPLACES boxy rail+garment boxes at (127, -22). Delivered 1.6 x 0.69 m in the 2.4 m rail slot. |
| rack-garment-round.glb | Round Garment Rack | 7,700->7,700 | 1.749 x 1.327 x 1.759 | 425,772 | Clothes-shop round garment rack: room centre (130, -20), clear of the entry lane x 128.5..131.5. |
| rail-clothing.glb | Clothing Rail | 6,284->6,284 | 1.57 x 1.627 x 0.692 | 330,268 | Clothes-shop clothing rail ALTERNATE; same slot as rack-clothing.glb. |
| register-cash.glb | Cash Register | 2,288->2,288 | 0.726 x 0.461 x 0.435 | 103,872 | Cash register: on the cash desk (134.3, -17) + on each mall checkout counter + on the 4 street-shop counters. |
| rug-area.glb | Modern Area Rug | 44->44 | 2.4 x 0.012 x 1.7 | 27,524 | House rug: REPLACES flat rug slab under the centre table at (cx+0.4, cz+f*0.2). Delivered 2.4 x 1.7 m = slot. |
| shelf-breakfast.glb | Breakfast Shelf | 13,341->13,341 | 1.37 x 2.19 x 0.521 | 558,368 | Mall hall display shelf ALTERNATE; same use as shelf-grocery.glb. |
| shelf-grocery.glb | Grocery Shelf | 25,841->23,998 (decim) | 1.37 x 2.19 x 0.521 | 982,724 | Mall hall DISPLAY shelf: use 2-3 side-by-side at the north-wall display (130, -44.2, 4 m slot) — NOT a replacement for the 9 m shelf rows (a row would need ~17 units = draw calls; rows stay merged boxes, see notes). Decimated 25.8k->24k. |
| shelf-plant-ladder.glb | Ladder Plant Shelf | 13,677->13,677 | 0.84 x 1.75 x 0.565 | 650,108 | RESERVE: ladder plant shelf — mall planter dressing / future flower shop. |
| shelving-cubby.glb | Wall Cubby Shelving | 29,572->24,000 (decim) | 1.705 x 2.125 x 0.38 | 785,160 | Clothes-shop wall cubby shelving: back wall left (126.25, -24.7). Decimated 29.6k->24k. |
| shower-enclosure.glb | Shower Enclosure | 3,927->3,927 | 0.97 x 2.25 x 0.984 | 158,176 | House shower ALTERNATE: enclosure (0.97 x 0.98 m, h 2.25) fits the 1.1 x 1.1 bath tray footprint exactly — use instead of bath-tub.glb if the owner wants a shower, not a tub. |
| shower-rain.glb | Walk In Rain Shower | 6,586->6,586 | 1.101 x 1.806 x 0.843 | 408,264 | House shower ALTERNATE (walk-in rain shower, delivered 1.1 x 0.84 m); same slot as shower-enclosure.glb. |
| sign-aisle.glb | Aisle Sign | 468->468 | 1.2 x 1.365 x 0.05 | 51,148 | Mall hall aisle signs: hang at the end of each shelf row (108/114/120/140/146/152, -33), y 2.5. |
| sofa-modern.glb | Modern Three Seat Sofa | 3,843->3,843 | 1.892 x 0.809 x 0.791 | 154,116 | House living room ALTERNATE sofa (modern); same slot as sofa.glb. Also fits safehouse lounge if furnished later. |
| sofa.glb | Sofa | 6,252->6,252 | 1.898 x 0.82 x 0.826 | 523,504 | House living room: REPLACES boxy sofa (base+backrest+cushions) at (cx+0.35, cz-f*1.8), rotY faces TV (f>0: 0 else PI). Delivered 1.9 m long = slot. |
| spinner-card.glb | Greeting Card Spinner | 4,688->4,688 | 0.468 x 1.65 x 0.468 | 255,180 | Clothes-shop greeting-card spinner: by the shop door (132, -17). |
| spinner-sunglasses.glb | Sunglasses Spinner | 32,036->24,000 (decim) | 0.4 x 1.63 x 0.4 | 919,960 | Clothes-shop sunglasses spinner: on the cash desk (134.3, -17). Decimated 32k->24k. |
| stall-bread.glb | Bread Market Stall | 19,936->19,936 | 2.386 x 2.031 x 2.386 | 657,984 | Market hall stall 6 (sweets): REPLACES boxy sweets stall at (-119.5, 55.5) with the bread stall (baked goods read as the sweet stall; closest real match). Delivered 2.4 x 2.4 m. |
| stall-cheese.glb | Cheese Market Stall | 5,841->5,841 | 2.158 x 1.91 x 1.093 | 290,264 | Market hall stall SPARE (cheese): same 2.4 m row slot. |
| stall-craft.glb | Craft Market Stall | 14,724->14,724 | 2.386 x 2.033 x 2.386 | 635,808 | Market hall stall 4 (toys): REPLACES boxy toys stall at (-119.5, 49.5) with the craft stall (handmade goods read as toys/crafts; closest real match). Delivered 2.4 x 2.4 m. |
| stall-empty.glb | Empty Pop Up Stall | 8,920->8,920 | 2.46 x 2.031 x 2.462 | 406,696 | Market hall stall SPARE (empty pop-up stall): same 2.4 m row slot — for a future 7th stall. |
| stall-fish.glb | Fish Market Counter | 24,849->24,849 | 2.386 x 2.031 x 2.386 | 780,576 | Market hall stall SPARE (fish counter): same 2.4 m row slot. |
| stall-flower.glb | Flower Market Stall | 33,534->24,000 (decim) | 2.386 x 2.031 x 2.386 | 986,384 | Market hall stall SPARE (flower): same 2.4 m row slot; decimated 33.5k->24k. |
| stall-fruit.glb | Fruit Market Stall | 43,532->24,000 (decim) | 2.386 x 2.031 x 2.386 | 846,100 | Market hall stall 1 (fruit): REPLACES boxy fruit stall at (-130.5, 49.5). Delivered 2.4 x 2.4 m (scale 0.76) in the 2.4 m row; deeper than the old 1.2 m stall — aisle stays 3.6 m, collider widens to 2.4 x 2.4. Decimated 43.5k->24k. |
| stall-honey.glb | Honey And Jam Stall | 17,330->17,330 | 2.158 x 1.91 x 1.093 | 671,468 | Market hall stall SPARE (honey & jam): same 2.4 m row slot. |
| stall-plant.glb | Plant Market Stall | 30,478->24,000 (decim) | 2.386 x 2.031 x 2.386 | 857,068 | Market hall stall SPARE (plant): same 2.4 m row slot; decimated 30.5k->24k. |
| stall-spice.glb | Spice Market Stall | 9,068->9,068 | 2.158 x 1.91 x 1.262 | 488,576 | Market hall stall 3 (spices): REPLACES boxy spices stall at (-125, 49.5). Delivered 2.16 x 1.26 m (2.84->2.16, 1.66->1.26) — narrower than the 2.4 m slot, centred. |
| stall-vegetable.glb | Vegetable Market Stall | 32,298->24,000 (decim) | 2.158 x 1.91 x 1.224 | 823,680 | Market hall stall SPARE (vegetable): same 2.4 m row slot as stall-fruit.glb; use for a 7th stall or swap with fruit. Decimated 32.3k->24k. |
| stand-flower-buckets.glb | Tiered Flower Bucket Stand | 32,906->23,999 (decim) | 1.528 x 1.503 x 0.975 | 1,430,100 | RESERVE: tiered flower-bucket stand — future flower shop. Decimated 32.9k->24k. |
| stand-shoe-display.glb | Shoe Display Stand | 9,904->9,904 | 1.04 x 1.6 x 0.77 | 428,748 | Clothes-shop shoe display stand: by the shoe wall (133, -23). |
| stool-bar-swivel.glb | Swivel Bar Stool | 5,036->5,036 | 0.44 x 0.934 x 0.455 | 210,640 | Restaurant stools: REPLACES 8 boxy stools at the 4 tables (27.5/32.5, 158/162), 2 per table. Delivered 0.44 sq = slot. |
| stool-counter.glb | Upholstered Counter Stool | 3,772->3,772 | 0.468 x 1.021 x 0.463 | 258,272 | Restaurant stools ALTERNATE (upholstered counter stool); same use as stool-bar-swivel.glb. |
| table-bistro.glb | Bistro Table Set | 28,660->23,997 (decim) | 0.606 x 0.923 x 1.627 | 828,684 | Restaurant tables: REPLACES 4 boxy tables at (27.5/32.5, 158/162); decimated 28.7k->24k. VERIFY RENDER (0.61 x 1.63 m set incl. chairs). |
| table-butcher-block.glb | Butcher Block Table | 1,495->1,495 | 0.6 x 0.94 x 0.6 | 149,520 | Mall hall butcher block table: display table spot (135, -36). Delivered 0.6 sq. |
| table-coffee-modern.glb | Modern Coffee Table | 2,100->2,100 | 1.212 x 0.62 x 0.632 | 111,576 | House centre table ALTERNATE (modern); same slot as table-coffee.glb. |
| table-coffee.glb | Coffee Table | 1,532->1,532 | 1.15 x 0.47 x 0.62 | 141,408 | House centre/coffee table: REPLACES boxy table at (cx+0.4, cz+f*0.2) on the rug. Delivered 1.15 x 0.62 m in 1.2 x 1.2 slot. |
| table-dining.glb | Dining Table | 1,052->1,052 | 1.206 x 0.502 x 0.603 | 99,540 | House dining table: REPLACES boxy centre table use as dining table at (cx+0.4, cz+f*0.2); delivered 1.2 x 0.6 m. Also restaurant tables at scale 0.89 (1.6 x 0.8 m) — see patch spec. |
| table-fish-filleting.glb | Fish Filleting Table | 6,802->6,802 | 1.4 x 1.214 x 0.7 | 309,676 | Mall hall fish filleting table: display table spot (125, -36) alternate. Delivered 1.4 x 0.7 m. |
| table-folded-clothes.glb | Folded Clothes Tables | 10,056->10,056 | 1.6 x 1.0 x 1.27 | 423,436 | Clothes-shop folded-clothes table: REPLACES the folded-clothes shelf at (133, -24.7) — or beside the shoe wall. |
| table-jeans-display.glb | Jeans Display Table | 17,743->17,743 | 1.6 x 1.39 x 0.9 | 590,372 | Clothes-shop jeans display table: room centre-west (127, -19). |
| table-side.glb | Modern Side Table | 1,196->1,196 | 0.52 x 0.738 x 0.52 | 58,504 | House side table: beside the armchair at (cx-2.5, cz+f*1.9). |
| toilet-high-tank.glb | High Tank Toilet | 24,654->24,654 | 0.624 x 2.175 x 0.587 | 728,116 | RESERVE: high-tank toilet — same no-fit as toilet.glb; future restroom. |
| toilet-wall-hung.glb | Wall Hung Toilet | 15,002->15,002 | 0.78 x 1.223 x 0.792 | 410,152 | RESERVE: wall-hung toilet — same no-fit as toilet.glb; future restroom. |
| toilet.glb | Toilet | 3,282->3,282 | 0.392 x 0.82 x 0.628 | 78,040 | RESERVE: toilet — NO FIT in the 6x5 houses (bed+sofa+TV+wardrobe+kitchen+bath fill the room; no 0.4 x 0.6 gap on a wall). Keep for a future public restroom / bigger house. |
| towel-rail.glb | Towel Rail | 2,788->2,788 | 0.548 x 1.375 x 0.08 | 127,920 | House bathroom towel rail: back wall beside the bath at (cx+2.2, cz-f*2.4), y 1.0. |
| tray-shellfish-ice.glb | Shellfish Ice Tray | 15,840->15,840 | 0.73 x 0.109 x 0.506 | 515,052 | Market hall stall dressing: shellfish ice tray on the fish stall (stall-fish.glb). |
| tv-console-hotel.glb | Tv Console | 1,417->1,417 | 1.398 x 1.047 x 0.359 | 215,728 | House TV console ALTERNATE (hotel, 1.4 m wide, h 1.05) — VERIFY RENDER: if it has no screen, use as stand only with tv-flat.glb on top. |
| tv-console-modern.glb | Modern Tv Console | 2,484->2,484 | 1.404 x 0.608 x 0.342 | 167,144 | House TV stand: REPLACES boxy TV stand at (cx+2.0, cz+f*2.2). Delivered 1.4 x 0.34 m = slot. Pairs with tv-flat.glb on top. |
| tv-curved.glb | Curved Tv | 3,459->3,459 | 1.227 x 0.8 x 0.3 | 200,352 | House TV ALTERNATE (curved screen, 1.23 m wide); same slot as tv-flat.glb. |
| tv-flat.glb | Flat Tv On Stand | 2,594->2,594 | 1.234 x 0.79 x 0.486 | 149,844 | House TV: REPLACES flat TV screen plane on the stand at (cx+2.0, cz+f*2.2), faces the sofa. Delivered 1.23 m wide x 0.79 high = the 1.2 x 0.8 screen slot. Keep the flicker material on the screen mesh if the wiring worker can find it (node: see manifest nodes). |
| tv-media-console.glb | Tv On Media Console | 3,948->3,948 | 1.404 x 1.045 x 0.354 | 428,208 | House TV+console COMBO (screen on console, 1.8 m -> delivered 1.4 m): ALTERNATE to tv-flat.glb + tv-console-modern.glb pair; same slot at (cx+2.0, cz+f*2.2). |
| tv-stand-midcentury.glb | Mid Century Tv Stand | 3,860->3,860 | 1.395 x 0.823 x 0.437 | 187,532 | House TV stand ALTERNATE (mid-century); same slot as tv-console-modern.glb (delivered 1.4 x 0.44 m). |
| wall-shoe.glb | Shoe Wall | 18,137->18,137 | 2.4 x 2.4 x 1.07 | 717,428 | Clothes-shop shoe wall: back wall right (133, -24.7), 2.4 m wide = the shelf slot. |
| wardrobe.glb | Wardrobe | 5,602->5,602 | 1.07 x 2.0 x 0.659 | 315,080 | House wardrobe: REPLACES boxy wardrobe at (cx+2.45, cz+f*1.1); rotate 90 deg so 1.07 m runs along z (footprint 0.66 x 1.07 in 0.7 x 1.4 slot). |

## Licence
All models: CC BY 4.0, vinish.dev — https://vinish.dev/free-3d-models/
Source GLB per model: see `source_url` in ~/workspace/gcc-r5-harness/r13-w32-manifest.json.
Originals backed up in ~/workspace/gcc-r5-harness/backup/furniture-props/.
Visual renders: ~/workspace/gcc-r5-harness/r13-w32-evidence/.
Harness: ~/workspace/gcc-r5-harness/check-r13-w32-assets.mjs.
