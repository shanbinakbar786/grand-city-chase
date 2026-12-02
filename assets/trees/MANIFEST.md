# assets/trees/ — MANIFEST

Real trees (R13 W29, 2 Dec 2026). 12 GLBs, ≈18.2 MB. All Cycles-render verified,
all ≤25k tris, all minY=0 (grounded). **No tree has baked wind animation** — sway is
the P4 vertex-shader wind from `modules/city-nature.js` (Broadleaf: apply to the
`Leaves` mesh only; Mint single-mesh: height-weighted, base stays planted).

| File | Species | Tris | Size [W,H,D] m | Licence / credit |
|---|---|---|---|---|
| vinish-poplar.glb | Lombardy Poplar | 16,224 | 5.82, 22.70, 5.90 | CC BY 4.0 — "Lombardy Poplar" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0 |
| vinish-beech.glb | Beech | 12,552 | 9.39, 13.18, 9.37 | CC BY 4.0 — "Beech" by vinish.dev, CC BY 4.0 |
| vinish-oak.glb | Spreading Oak | 15,512 | 13.26, 10.42, 14.76 | CC BY 4.0 — "Spreading Oak" by vinish.dev, CC BY 4.0 |
| vinish-lime.glb | Lime | 13,884 | 9.64, 15.19, 11.24 | CC BY 4.0 — "Lime" by vinish.dev, CC BY 4.0 |
| vinish-maple.glb | Sugar Maple | 10,776 | 9.95, 11.61, 10.71 | CC BY 4.0 — "Sugar Maple" by vinish.dev, CC BY 4.0 |
| vinish-magnolia.glb | Magnolia | 7,016 | 6.52, 5.96, 6.34 | CC BY 4.0 — "Magnolia" by vinish.dev, CC BY 4.0 |
| vinish-willow.glb | Pollard Willow | 7,240 | 5.62, 7.29, 5.49 | CC BY 4.0 — "Pollard Willow" by vinish.dev, CC BY 4.0 |
| vinish-planetree.glb | Plane Tree | 16,188 | 13.40, 15.80, 12.55 | CC BY 4.0 — "Plane Tree" by vinish.dev, CC BY 4.0 |
| mint-cypress.glb | Italian Cypress | 18,498 | 2.53, 7.59, 2.59 | CC0 1.0 — no attribution |
| mint-palm.glb | Palm | 19,100 | 4.66, 7.05, 4.22 | CC0 1.0 — no attribution |
| mint-coconut-palm.glb | Coconut Palm | 19,584 | 3.91, 7.54, 3.89 | CC0 1.0 — no attribution |
| mint-acacia.glb | Savanna Acacia | 19,546 | 6.50, 5.62, 6.43 | CC0 1.0 — no attribution |

Use scales (avenue trees sit at x=±8.2, canopy radius must stay ≤1.9 m):
poplar @0.5, beech @0.4, lime @0.4, maple @0.38, cypress @1.0; oak/planetree are
park/district only (too wide for avenues); palms are beach @1.0; magnolia/willow are
village/garden accents @1.0. Full patch specs (phased rollout, decimated variants for
avenue rows, tri budget) in `~/workspace/gcc-r5-harness/r13-w29-notes.md` §5.
Tris are TRUE runtime triangles (GLB index count / 3). Blender polygon counts are
lower for the Vinish broadleaf trees (Leaves meshes import as quads) — both numbers
are in the machine manifest.
Decimation test: single-pass Decimate to ~2.5k true tris keeps Broadleaf trees
real-looking (beech 12,552 → 2,499, render `beech-dec2500.png` in `/tmp/w29-dectest/`).

Sources: Mint https://mint.gg/free-3d-models (CC0) · Vinish
https://vinish.dev/free-3d-models/broadleaf-trees (CC BY 4.0). Originals backed up in
`~/workspace/gcc-r5-harness/backup/roads-trees/src/`. Machine manifest:
`~/workspace/gcc-r5-harness/r13-w29-manifest.json`. Harness:
`~/workspace/gcc-r5-harness/check-r13-w29-assets.mjs`.
