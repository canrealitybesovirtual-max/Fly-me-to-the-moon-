// Builds assets/hand_left.glb and assets/hand_right.glb: the WebXR "generic-hand" models (skinned, 25 joints named as the
// WebXR Hand Input joints, flat under the armature, rest pose = an open hand in joint-space axes).
// Source: @webxr-input-profiles/assets 1.0.19, dist/profiles/generic-hand (MIT License, Copyright (c) 2019 Amazon),
// https://github.com/immersive-web/webxr-input-profiles. Credit on the start screen.
// Run: node tools/make_hands.mjs
import { writeFile } from 'node:fs/promises';

const BASE = 'https://cdn.jsdelivr.net/npm/@webxr-input-profiles/assets@1.0.19/dist/profiles/generic-hand/';
for (const side of ['left', 'right']) {
  const r = await fetch(BASE + side + '.glb');
  if (!r.ok) throw new Error(`${side}.glb: HTTP ${r.status}`);
  const b = Buffer.from(await r.arrayBuffer());
  if (b.toString('ascii', 0, 4) !== 'glTF') throw new Error(`${side}.glb: not a binary glTF`);
  await writeFile(new URL(`../assets/hand_${side}.glb`, import.meta.url), b);
  console.log(`assets/hand_${side}.glb ${b.length} bytes`);
}
