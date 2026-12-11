// Builds assets/apollo_cm.glb: the Apollo 11 command module "Columbia", outside and inside, from the Smithsonian
// National Air and Space Museum's 3D scans (3d.si.edu; CC0 1.0, credit: Smithsonian Institution, National Air and Space
// Museum): exterior d8c6457e and interior d8c63e8a, taken from the CC0 GLB repack of Smithsonian Open Access 3D at
// huggingface.co/datasets/codepawl/smithsonian-3d-glb (lod1 tier: 50 % of the scan's triangles, 1024 px WebP textures).
// Out: nodes 'ext' and 'int' in metres, +Y along the capsule axis, the base of the heat shield at y = 0; the interior is
// registered on the exterior by the forward tunnel's axis and the gap to the shell. The scans are cut into many UV
// islands (about two vertices per triangle), so a plain simplifier stops at the seams: triangles are cut with
// meshoptimizer's permissive mode (collapses may cross seams) while weighing the texture coordinates, so labels and
// panel art stay put. Textures to 512 px (point-sampled at 240 lines, the panel labels still read). Then meshopt-compressed (the game decodes with three's MeshoptDecoder).
// Usage (needs five npm packages, not kept in the repo):
//   npm i --no-save @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer sharp
//   node tools/make_capsule.mjs assets/apollo_cm.glb   (CM_CACHE=<folder> reuses downloaded lod1 files)
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { dequantize, mergeDocuments, weld, compactPrimitive, prune, dedup, meshopt, unpartition, textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp';

const SRC = 'https://huggingface.co/datasets/codepawl/smithsonian-3d-glb/resolve/main/lods/';
const EXT = 'command-module-apollo-11-d8c6457e', INT = 'command-module-apollo-11-d8c63e8a';
// Registration, scan centimetres (measured from the scans' vertices, see the pass log): the exterior is axis-aligned once
// its display tilt (root rotation) is removed, base at y = -123.2; the interior's forward tunnel is centred on x 83.6,
// z -107 and sits 20 cm higher than its scan origin puts it (tunnel tops level, 25-30 cm of wall all round).
const EXT_BASE = -123.2, INT_C = [83.6, -107], INT_DY = 20;
const KEEP = { [EXT]: 0.4, [INT]: 0.25 };   // share of the lod1 triangles kept: ~48 k outside, ~69 k inside (fewer smears the panel art)

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
async function load(id) {
  const local = process.env.CM_CACHE && `${process.env.CM_CACHE}/${id}_lod1.glb`;   // optional folder of already downloaded lod1 files
  const bytes = local && existsSync(local) ? readFileSync(local) : await (async () => { const r = await fetch(`${SRC}${id}/${id}_lod1.glb`); if (!r.ok) throw new Error(id + ': HTTP ' + r.status); return Buffer.from(await r.arrayBuffer()); })();
  const d = await io.readBinary(new Uint8Array(bytes));
  await d.transform(dequantize(), weld());
  for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    const pos = p.getAttribute('POSITION').getArray(), uv = p.getAttribute('TEXCOORD_0'), idx = new Uint32Array(p.getIndices().getArray());
    const target = Math.floor(idx.length * KEEP[id] / 3) * 3;   // error bound 2 % of the mesh size; UVs weighed 1:1 with position
    const [out] = uv ? MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, uv.getArray(), 2, [1, 1], null, target, 0.02, ['Permissive'])
      : MeshoptSimplifier.simplify(idx, pos, 3, target, 0.02);   // the untextured filler
    p.getIndices().setArray(out); compactPrimitive(p);
  }
  return d;
}
const doc = await load(EXT), inner = await load(INT);
const root = doc.getRoot(), scene = root.listScenes()[0];
const [ext] = scene.listChildren(); ext.setName('ext').setRotation([0, 0, 0, 1]).setScale([0.01, 0.01, 0.01]).setTranslation([0, -EXT_BASE / 100, 0]);
const map = mergeDocuments(doc, inner);
const [intRoot] = map.get(inner.getRoot().listScenes()[0]).listChildren();
const t = intRoot.getTranslation();
intRoot.setName('int').setScale([0.01, 0.01, 0.01])
  .setTranslation([(t[0] - INT_C[0]) / 100, (t[1] + INT_DY - EXT_BASE) / 100, (t[2] - INT_C[1]) / 100]);
for (const s of root.listScenes()) if (s !== scene) { for (const c of s.listChildren()) scene.addChild(c); s.dispose(); }
await doc.transform(dedup(), prune(), unpartition(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512] }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
const out = await io.writeBinary(doc); writeFileSync(process.argv[2], out);
let tri = 0; for (const m of root.listMeshes()) for (const p of m.listPrimitives()) tri += p.getIndices().getCount() / 3;
console.log(process.argv[2], (out.length / 1024).toFixed(0), 'KB,', tri, 'triangles,', root.listTextures().length, 'textures');
