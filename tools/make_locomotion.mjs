// Builds assets/locomotion.json: the player's walk / run / sprint (8 directions) and idle, from the user's Mixamo bake
// (35 floats per frame: hips, spine, chest, ankles, knee poles, feet; quaternions are deltas from the T-pose bind).
// Keeps only the clips the game plays, re-packed into one base64 Float32 block.
// Usage: node tools/make_locomotion.mjs <baked Mixamo .json> assets/locomotion.json
import { readFileSync, writeFileSync } from 'node:fs';
const [src, dst] = process.argv.slice(2);
const m = JSON.parse(readFileSync(src, 'utf8')), F = m.F;
const raw = Buffer.from(m.data, 'base64'), D = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
const keep = ['idle', ...['walk', 'run', 'sprint'].flatMap(g => [0, 1, 2, 3, 4, 5, 6, 7].map(d => g + d))];
const clips = {}, parts = []; let off = 0;
for (const k of keep) {
  const c = m.clips[k]; if (!c) throw new Error('missing clip ' + k);
  parts.push(D.subarray(c.off, c.off + c.n * F)); clips[k] = { n: c.n, dur: c.dur, spd: c.spd, dir: c.dir, off }; off += c.n * F;
}
const out = new Float32Array(off); let p = 0; for (const a of parts) { out.set(a, p); p += a.length; }
writeFileSync(dst, JSON.stringify({ v: 1, H: m.H, fps: m.fps, F, clips, data: Buffer.from(out.buffer).toString('base64') }));
console.log(dst, keep.length, 'clips,', out.length / F, 'frames');
