# ETS2 assets — W44, Round 13

New free sources (beyond Mint, Vinish, Sketchfab, Quaternius, KayKit/Kenney,
Poly Pizza, Poly Haven, 3DValley, Mixamo, itch.io):

- **3DAssets.dev** — CC0 1.0 Universal, no sign-in, direct CDN GLB URLs.
  Bus Station and City Transit pack (38 models) + Pixel Modern City Street.
- **lowpoly.download** — royalty-free for commercial use, no account,
  no attribution; do not resell/redistribute the files themselves.
  Free pack: 197 GLBs (47 buildings in `lowpoly-free-buildings.zip`).

Delivered here (`assets/ets2/`), all ≤25k TRUE tris, minY 0, unbranded
(brand-string scan CLEAN), Cycles-render verified (30 renders in
`~/workspace/gcc-r5-harness/r13-w44-evidence/renders/`):

| File | What | Tris | Use |
|---|---|---|---|
| 3dassets-34194.glb | City Bus Single Decker, blue, 12 m, doors + rolling wheels | 956 | PRIMARY new default bus candidate |
| 3dassets-34196.glb | Double Decker Bus | 1,160 | Ring-road traffic variety |
| 3dassets-34198.glb | Community Minibus, 7 m | 836 | Small-bus traffic variety |
| 3dassets-pixel-bus.glb | City Bus, pixel style, 6 wheels | 600 | Alternate only (grainy textures) |
| 3dassets-34220.glb | Bus Stop Pole with Flag | 132 | Bus-stop furniture |
| 3dassets-34221.glb | Bus Shelter, blank ad panel | 192 | Shelter at bus stops |
| 3dassets-34229.glb | Traffic Light, pole + 3-lamp head | 156 | Future light-head swap (spec W44-6) |
| lowpoly-townhouse.glb | Urban Townhouse, brick, 3 floors | 7,016 | Residential variety (placement TBD) |
| lowpoly-apartment-dec8000.glb | Apartment Block, decimated 20,720→8,282 | 8,282 | Tall residential block |
| lowpoly-cottage.glb | Garden Cottage | 2,944 | Village-house variety |
| lowpoly-bakery.glb | Corner Bakery | 4,913 | Shop variety |
| lowpoly-shop.glb | Corner Shop | 4,768 | Shop variety |
| lowpoly-bus-station.glb | Bus Station office block | 5,174 | Depot/office (not a shelter) |
| lowpoly-petrol.glb | Petrol Station | 2,055 | SPARE — do not place (W5 pumps exist) |

Full per-model data + verdicts: `~/workspace/gcc-r5-harness/r13-w44-manifest.json`.
Wiring specs: `~/workspace/gcc-r5-harness/r13-w44-notes.md` (W44-2 bus swap,
W44-5 traffic mix, W44-6 traffic-light swap, W44-7 building placement).
Sources backed up in `assets/ets2/src/` (buildings ZIP + pack manifest).
No credit lines required (CC0 / royalty-free no-attribution), sources
recorded here + in the manifest.
