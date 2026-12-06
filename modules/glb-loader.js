// ============================================================================
// Grand City Chase — modules/glb-loader.js (R32 — SIZE REDUCTION + LAZY FIRST LOAD)
// ----------------------------------------------------------------------------
// WHY THIS FILE EXISTS — the compression workers write Draco-compressed
// GLBs, and a plain `new GLTFLoader()` cannot decode them (no DRACO /
// meshopt support existed anywhere in the game before R32). Every GLB
// load in the game must go through THIS shared loader: one GLTFLoader
// with a DRACOLoader wired in, so compressed and uncompressed GLBs both
// load through the same path. Uncompressed GLBs are unaffected —
// GLTFLoader only invokes the Draco decoder when a mesh actually carries
// the KHR_draco_mesh_compression extension.
//
// Decoder files are vendored from three@0.160.0 (same version as the
// vendored three.module.js) at:
//   ./assets/vendor/three/examples/jsm/loaders/DRACOLoader.js
//   ./assets/vendor/three/examples/jsm/libs/draco/{draco_decoder.js,
//     draco_decoder.wasm, draco_wasm_wrapper.js}
// and are in sw.js CORE + ESSENTIAL, so the decoder is cached on first
// install before any GLB load needs it. The decoder path below is
// relative to the page (same './assets/...' convention as index.html),
// NOT relative to this module file.
// ============================================================================
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

export const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./assets/vendor/three/examples/jsm/libs/draco/');

// The single shared loader for the whole game. Import it instead of
// constructing a local `new GLTFLoader()` — a local loader silently
// fails on every Draco-compressed GLB.
export const glbLoader = new GLTFLoader();
glbLoader.setDRACOLoader(dracoLoader);

export default glbLoader;
