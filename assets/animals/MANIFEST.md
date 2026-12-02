# Animals — asset manifest (R13 W39)

All models face **glTF +Z** (forward), feet on **y = 0** unless noted.
All Mint / 3dassets.dev sources are **CC0 1.0** (no attribution needed,
no licence file required). Rigged walkers were re-rigged in Blender
(procedural quadruped armature + envelope weights, Walk + Idle clips,
1 s / 2 s, 24 / 48 frames). Statics were decimated **once** (single-pass
rule) and re-oriented to +Z. Sources kept in
`~/workspace/gcc-r5-harness/backup/animals/`.

## Rigged walkers (skinned, Walk + Idle)

| File | Source | Tris | Size L×H (m) | Natural speed (m/s) |
|---|---|---|---|---|
| dog-golden.glb | Mint — golden-retriever-dog (CC0) | 6,222 | 0.95 × 0.80 | 1.08 |
| dog-shepherd.glb | Mint — german-shepherd-dog (CC0) | 6,193 | 0.95 × 0.82 | 1.18 |
| dog-dachshund.glb | Mint — dachshund-dog (CC0) | 6,354 | 0.62 × 0.58 | 1.03 |
| cat-ginger.glb | 3dassets.dev — cat-standing-ginger (CC0) | 3,840 | 0.68 × 0.52 | 0.72 |
| cat-grey.glb | 3dassets.dev — cat-standing-grey (CC0) | 3,840 | 0.68 × 0.52 | 0.72 |
| cat-kitten.glb | 3dassets.dev — kitten-standing (CC0) | 3,840 | 0.42 × 0.31 | 0.40 |

Natural speed = harness-measured stride (foot-excursion method, see
`check-r13-w39-animals.mjs` §2); the module drives each walker at
speed / natural so feet plant instead of gliding.

## Static (single mesh, no clips)

| File | Source | Tris | Size L×H (m) | Use |
|---|---|---|---|---|
| dog-labrador-sit.glb | Mint — labrador-retriever-dog, SITTING (CC0) | 6,310 | 0.75 × 0.72 | bazaar sitter |
| cat-tabby-sit.glb | Mint — tabby-house-cat, SITTING (CC0) | 6,252 | 0.45 × 0.44 | park bench sitter |
| cat-black-sit.glb | Mint — black-cat, SITTING (CC0) | 6,387 | 0.45 × 0.58 | park bench sitter |
| bird-pigeon.glb | Mint — city-pigeon (CC0), decimated 0.12 | 2,389 | 0.32 × 0.29 | park lamps + pecking |
| bird-gull.glb | Mint — seagull (CC0), decimated 0.12 | 2,258 | 0.55 × 0.50 | beach gull |
| bird-crow.glb | Mint — black-crow (CC0), decimated 0.12 | 2,351 | 0.45 × 0.39 | bazaar crow |
| bird-hawk.glb | Mint — flying-red-tailed-hawk (CC0), decimated 0.15 | 2,839 | wingspan 1.29 | soaring hawk (CENTRED, y=0 is body centre) |

## Procedural (built in code, `modules/city-animals.js`)

Flock birds: merged vertex-coloured body (sphere + head + beak + tail)
+ 2 wing pivots = 3 meshes / 3 draw calls per bird. Body ~0.33 m long.
3 flocks (park pigeons, beach gulls, downtown pigeons), 5–6 birds each.

## Counts per quality tier

| Tier | Dogs walk | Cats walk | Cats sit | Dogs sit | Perched | Hawks | Flocks × birds |
|---|---|---|---|---|---|---|---|
| Low (0) | 3 | 2 | 1 | 0 | 2 | 0 | 1 × 5 |
| Medium (1) | 5 | 4 | 2 | 1 | 4 | 1 | 2 × 6 |
| High (2) | 8 | 4 | 3 | 1 | 5 | 2 | 3 × 6 |

## Spares (downloaded, not shipped)

- Mint husky-dog, corgi-dog (standing, CC0) — spare dog varieties;
  swap in by rigging with `rig-quadruped.py` like the others.
- Mint labrador/french-bulldog/pug sit; Mint cats all sit (tabby, black,
  cute-kitten, orange-tabby, low-poly-cat) — sitting spares.
- W37 (general animated assets) may deliver animal GLBs too — swap
  points: any model with the same file name + Walk/Idle clips and +Z
  forward drops into `ANIMAL_GLB_MAP` unchanged.
