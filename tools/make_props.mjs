// Builds assets/props.glb: real-world site props from Poly Haven (polyhaven.com, CC0 1.0; authors credited below), one
// named root node per prop, metres, +Y up, origin at the centre of its footprint on the ground.
//   drum         Barrel_01 (Jorge Camacho): 55 US gal steel drum
//   barrier      concrete_road_barrier (Amal Kumar): precast concrete barrier, 0.81 m tall
//   hydrant      fire_hydrant (Gonçalo Felício): the clean one, caps and chain
//   aircon       exterior_aircon_unit (Monsta3D): the clean condenser unit
//   cabinet      utility_box_02 (James Ray Cock): outdoor electrical cabinet
//   camera       security_camera_01 (Alexander Otterbeck, Yann Kervran): CCTV camera on its wall bracket
//   lamp         street_lamp_01 (Josh Dean): 3.9 m path lamp
//   fence, post  modular_chainlink_fence (James Ray Cock, Amal Kumar): a 1.9 m double chain-link panel and a line post
// Each is cut to a PS1-era budget (a few hundred triangles) with meshoptimizer (attribute-aware: UV seams kept), textures to 128 px WebP (PS1-era size), mesh
// (fence wire, condenser grille) alpha-tested, then meshopt-compressed (three's MeshoptDecoder).
// Usage (needs packages not kept in the repo):
//   npm i --no-save @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer sharp
//   node tools/make_props.mjs assets/props.glb
import { mkdirSync, existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { weld, simplify, prune, dedup, meshopt, textureCompress, mergeDocuments, unpartition, transformMesh } from '@gltf-transform/functions';
import sharp from 'sharp';

const PROPS = [   // key, Poly Haven id, nodes kept, share of triangles kept, error allowed (of the prop's size)
  ['drum', 'Barrel_01', ['Barrel_01'], 0.15, 0.04],
  ['barrier', 'concrete_road_barrier', ['concrete_road_barrier'], 0.01, 0.04],
  ['hydrant', 'fire_hydrant', ['fire_hydrant', 'fire_hydrant_cap_01', 'fire_hydrant_cap_02', 'fire_hydrant_cap_03', 'fire_hydrant_chain'], 0.015, 0.04],
  ['aircon', 'exterior_aircon_unit', ['exterior_aircon_unit'], 0.08, 0.04],
  ['cabinet', 'utility_box_02', ['utility_box_02'], 0.08, 0.04],
  ['camera', 'security_camera_01', ['security_camera_01'], 0.03, 0.04],
  ['lamp', 'street_lamp_01', ['street_lamp_01'], 0.03, 0.04],
  ['fence', 'modular_chainlink_fence', ['modular_chainlink_fence_double'], 0.05, 0.05],
  ['post', 'modular_chainlink_fence', ['modular_chainlink_fence_post'], 0.1, 0.05]];

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const tmp = process.env.PROPS_CACHE || join(tmpdir(), 'fmttm-props'), cache = new Map();
function fetchGltf(id) {   // the 1k glTF and its files, from the Poly Haven API (curl: follows the system proxy)
  const dir = join(tmp, id), file = join(dir, `${id}.gltf`);
  if (cache.has(id) || existsSync(file)) return file;
  const get = (url, path) => { mkdirSync(dirname(path), { recursive: true }); execFileSync('curl', ['-sSfL', '-o', path, url]); };
  get(`https://api.polyhaven.com/files/${id}`, join(dir, 'files.json'));
  const g = JSON.parse(readFileSync(join(dir, 'files.json'), 'utf8')).gltf['1k'].gltf;
  for (const [k, v] of Object.entries(g.include)) get(v.url, join(dir, k));
  get(g.url, file); cache.set(id, file); return file;
}
function polyMap(id, key) {   // one 1k JPG map of an asset (Poly Haven's glTFs leave the opacity maps out)
  const dir = join(tmp, id), f = JSON.parse(readFileSync(join(dir, 'files.json'), 'utf8'))[key]['1k'].jpg, path = join(dir, 'maps', `${key}.jpg`);
  if (!existsSync(path)) { mkdirSync(dirname(path), { recursive: true }); execFileSync('curl', ['-sSfL', '-o', path, f.url]); }
  return readFileSync(path);
}
// Cut-out materials (fence wire, condenser grille): colour from <part>_diff, coverage from <part>_opacity (or the opacity map the
// exporter put in the colour slot), packed into one RGBA image and alpha-tested (instances cannot be depth sorted).
async function cutout(id, m) {
  const part = m.getName().slice(id.length + 1), t = m.getBaseColorTexture(), slot = t.getURI();
  const rgb = polyMap(id, `${part}_diff`), a = /opacity/.test(slot) ? Buffer.from(t.getImage()) : polyMap(id, `${part}_opacity`);
  const { data: c, info: { width, height } } = await sharp(rgb).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const al = await sharp(a).resize(width, height).extractChannel(0).raw().toBuffer(), px = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) { px[4 * i] = c[3 * i]; px[4 * i + 1] = c[3 * i + 1]; px[4 * i + 2] = c[3 * i + 2]; px[4 * i + 3] = al[i]; }
  t.setImage(await sharp(px, { raw: { width, height, channels: 4 } }).png().toBuffer()).setMimeType('image/png').setURI(`${part}_rgba.png`);
  m.setAlphaMode('MASK').setAlphaCutoff(0.5);
}

let doc = null;   // set PROPS_CACHE to reuse downloads
for (const [key, id, keep, ratio, error] of PROPS) {
  const d = await io.read(fetchGltf(id)), scene = d.getRoot().listScenes()[0];
  for (const n of d.getRoot().listNodes()) if (n.getMesh() && !keep.includes(n.getName())) n.setMesh(null);
  await d.transform(prune(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio, error }));
  const b = getBounds(scene), c = [(b.min[0] + b.max[0]) / 2, b.min[1], (b.min[2] + b.max[2]) / 2];
  for (const n of d.getRoot().listNodes()) if (n.getMesh()) transformMesh(n.getMesh(), n.getWorldMatrix());   // bake, then re-parent flat
  const root = d.createNode(key);
  for (const n of d.getRoot().listNodes()) if (n.getMesh() && n !== root) { const m = n.getMesh(); n.setMesh(null); root.addChild(d.createNode(`${key}_${m.getName()}`).setMesh(m).setTranslation([-c[0], -c[1], -c[2]])); }
  for (const s of d.getRoot().listScenes()) { for (const n of s.listChildren()) s.removeChild(n); s.addChild(root); }
  await d.transform(prune());
  for (const m of d.getRoot().listMaterials()) if (m.getAlphaMode() === 'BLEND' && !/glass/.test(m.getName())) await cutout(id, m);
  console.log(key, 'size', b.max.map((v, i) => (v - b.min[i]).toFixed(2)).join(' x '), 'tris',
    d.getRoot().listMeshes().reduce((t, m) => t + m.listPrimitives().reduce((u, p) => u + p.getIndices().getCount() / 3, 0), 0));
  if (!doc) doc = d; else { mergeDocuments(doc, d); const [s0, s1] = doc.getRoot().listScenes(); for (const n of s1.listChildren()) s0.addChild(n); s1.dispose(); }
}
await doc.transform(unpartition(), dedup(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [128, 128] }), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(process.argv[2], doc);
console.log('wrote', process.argv[2]);
