// Bakes the city's soft light into Assets/Textures/CityLight.png from the real geometry. Run after any change to the city:
//   node --experimental-strip-types --import ./tests/resolve.mjs tools/bake-light.mts
// r = how much sky each spot sees (contact shade and the long soft shadows), g = height of what is there, b = lamp light on land,
// and on the river the mirrored lights of the far bank and the bridge.
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { buildCity } from "../Assets/Scripts/CityPlan.ts";
import { districtParts } from "../Assets/Scripts/GrandDistricts.ts";
import { DECK_X, DECK_Z0, deckEnd, farEdge, GRAND, nearBank } from "../Assets/Scripts/GrandPlan.ts";
import { Kind, MAP } from "../Assets/Scripts/Surface.ts";
import { STRIDE } from "../Assets/Scripts/MeshData.ts";
import { fingerprint } from "./fingerprint.mts";
import type { MeshData } from "../Assets/Scripts/MeshData.ts";

const W = 1024, H = 756, S = W / MAP.w, pools: MeshData[] = [], centre = buildCity(true);
const solids = [centre.solid, ...districtParts(GRAND, pools).map((p) => p.build())]; pools.push(centre.pools);
const px = (x: number) => (x - MAP.x) * S, pz = (z: number) => (z - MAP.z) * S;

// 1. Height field, seen from above. Leaves are kept apart: a crown shades softly, it is not a roof.
const top = new Float32Array(W * H).fill(-0.4), crown = new Float32Array(W * H);
for (const m of solids) for (let i = 0; i < m.idx.length; i += 3) {
  const p = [0, 1, 2].map((k) => m.idx[i + k] * STRIDE), v = m.verts, leaf = v[p[0] + 9] === 0 && Math.floor(v[p[0] + 11]) % 32 === Kind.Leaf;
  const [ax, bx, cx] = p.map((o) => px(v[o])), [az, bz, cz] = p.map((o) => pz(v[o + 2])), [ay, by, cy] = p.map((o) => v[o + 1]);
  const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az); if (Math.abs(area) < 1e-6) continue;
  for (let z = Math.max(0, Math.floor(Math.min(az, bz, cz) - 0.5)); z <= Math.min(H - 1, Math.max(az, bz, cz)); z++)
    for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx) - 0.5)); x <= Math.min(W - 1, Math.max(ax, bx, cx)); x++) {
      const X = x + 0.5, Z = z + 0.5, u = ((bx - X) * (cz - Z) - (cx - X) * (bz - Z)) / area, w = ((cx - X) * (az - Z) - (ax - X) * (cz - Z)) / area, t = 1 - u - w;
      if (u < -0.001 || w < -0.001 || t < -0.001) continue;
      const y = u * ay + w * by + t * cy, at = z * W + x;
      if (leaf) crown[at] = Math.max(crown[at], Math.min(1, y * 0.8)); else top[at] = Math.max(top[at], y);
    }
}
/** Opening: thin things (cables, masts, rails, lamp arms) vanish, buildings stay. */
function pass(a: Float32Array, r: number, pick: (x: number, y: number) => number): Float32Array {
  const run = (src: Float32Array, step: number): Float32Array => { const out = src.slice(); for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const q = step === 1 ? x : z, end = step === 1 ? W : H, i = z * W + x; for (let k = -r; k <= r; k++) if (q + k >= 0 && q + k < end) out[i] = pick(out[i], src[i + k * step]); } return out; };
  return run(run(a, 1), W);
}
const height = pass(pass(top, 4, Math.min), 4, Math.max);

// 2. Sky each spot sees: horizon angles in 16 directions, plus the soft shadow away from the brighter upper-left sky.
const sky = new Float32Array(W * H), dirs = Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8 + 0.2), Math.sin(i * Math.PI / 8 + 0.2)]);
const steps = [1, 2, 3.5, 6, 10, 16, 25, 40, 62, 90], keyX = -0.73, keyZ = 0.68;
for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
  const y = height[z * W + x]; let sum = 0, weight = 0;
  for (const [dx, dz] of dirs) {
    let slope = 0;
    for (const s of steps) { const X = Math.round(x + dx * s), Z = Math.round(z + dz * s); if (X < 0 || Z < 0 || X >= W || Z >= H) break; const g = (height[Z * W + X] - y) / (s / S); if (g > slope) slope = g; }
    const w = 1 + 1.9 * Math.max(0, dx * keyX + dz * keyZ) ** 2, clear = 1 - slope / Math.sqrt(1 + slope * slope);
    sum += w * clear; weight += w;
  }
  sky[z * W + x] = sum / weight;
}
function blur(a: Float32Array, r: number): Float32Array {
  for (let n = 0; n < 2; n++) for (const [step, len, lines] of [[1, W, H], [W, H, W]]) {
    const out = new Float32Array(W * H);
    for (let l = 0; l < lines; l++) { const o = step === 1 ? l * W : l; let sum = 0, c = 0; for (let k = 0; k < len + r; k++) { if (k < len) { sum += a[o + k * step]; c++; } if (k > 2 * r) { sum -= a[o + (k - 2 * r - 1) * step]; c--; } if (k >= r) out[o + (k - r) * step] = sum / c; } }
    a = out;
  }
  return a;
}
/** Smooths noise without bleeding across an edge: only neighbours at the same height are averaged. */
function calm(a: Float32Array, r: number): Float32Array {
  for (const step of [1, W, 1, W]) { const out = new Float32Array(W * H); for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const i = z * W + x, q = step === 1 ? x : z, end = step === 1 ? W : H; let sum = 0, c = 0; for (let k = -r; k <= r; k++) { if (q + k < 0 || q + k >= end) continue; const j = i + k * step; if (Math.abs(height[j] - height[i]) < 0.12) { sum += a[j]; c++; } } out[i] = sum / c; } a = out; }
  return a;
}
const soft = calm(sky, 4), shade = blur(crown, 5), drift = blur(crown, 9);

// 3. Lamp light: every pool centre is a lamp. Entrances and shopfronts spill through the brighter pools beside them.
const warm = new Float32Array(W * H), add = (cx: number, cz: number, power: number, reach: number, sx = 1, sz = 1): void => {
  const X = px(cx), Z = pz(cz), R = reach * S;
  for (let z = Math.max(0, Math.floor(Z - R * sz)); z < Math.min(H, Z + R * sz); z++) for (let x = Math.max(0, Math.floor(X - R * sx)); x < Math.min(W, X + R * sx); x++) {
    const d = Math.hypot((x - X) / sx, (z - Z) / sz) / R; if (d < 1) warm[z * W + x] += power * (1 - d) ** 2;
  }
};
for (const m of pools) for (let o = 0; o < m.verts.length; o += STRIDE) if (m.verts[o + 6] > 0.2) add(m.verts[o], m.verts[o + 2], m.verts[o + 6] * 1.5, 2.6);
const land = (x: number, z: number): boolean => z > nearBank(GRAND, x) || z < farEdge(GRAND, x);
for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const X = MAP.x + (x + 0.5) / S, Z = MAP.z + (z + 0.5) / S; if (!land(X, Z)) warm[z * W + x] = 0; }
// Mirrors: each lit storey facing the river lays a soft column on the water, each lamp a narrow bright one.
const column = new Float32Array(W), sharp = new Float32Array(W);
const far = solids[2].verts;
for (let o = 0; o < far.length; o += STRIDE * 4) if (far[o + 9] > 0.1 && far[o + 9] < 0.6 && far[o + 5] > 0.9 && far[o + 1] < 6) for (let x = Math.ceil(px(far[o])); x < px(far[o + STRIDE]); x++) column[x] += far[o + 8] * 0.16;
const lamps: Array<[number, number]> = []; for (const m of pools) for (let o = 0; o < m.verts.length; o += STRIDE) if (m.verts[o + 6] > 0.3 && m.verts[o + 2] < GRAND.road + 2) lamps.push([m.verts[o], 1]);
for (const [cx] of lamps) for (let x = Math.floor(px(cx) - 3); x <= px(cx) + 3; x++) sharp[x] += 0.75 * (1 - Math.abs(x - px(cx)) / 4);
for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
  const X = MAP.x + (x + 0.5) / S, Z = MAP.z + (z + 0.5) / S; if (land(X, Z)) continue;
  const run = Z - farEdge(GRAND, X), c = Math.min(0.55, (column[Math.max(0, x - 3)] + column[x] * 2 + column[Math.min(W - 1, x + 3)]) / 4);
  let b = c * Math.exp(-run * 0.62) + sharp[x] * Math.exp(-run * 0.42);
  for (let i = 0; i < 16; i += 2) { const lz = DECK_Z0 + (deckEnd(GRAND) - DECK_Z0) * (i / 16), dx = X - DECK_X - 1.3, dz = Z - lz; if (dx > -0.2 && dx < 2.2) b += 0.5 * Math.exp(-dx * 1.1) * Math.exp(-dz * dz * 14); }
  warm[z * W + x] = b;
}

const rows = Buffer.alloc((W * 3 + 1) * H), byte = (v: number): number => Math.max(0, Math.min(255, Math.round(v * 255)));
for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
  const i = z * W + x, o = z * (W * 3 + 1) + 1 + x * 3, ground = height[i] < 0.9 ? 1 : 0; // crowns shade the ground, not the roofs beside them
  rows[o] = byte(Math.min(1, soft[i] * 1.04) * (1 - ground * (0.42 * Math.min(1, shade[i] * 1.5) + 0.14 * Math.min(1, drift[i]))));
  rows[o + 1] = byte((height[i] - MAP.low) / (MAP.high - MAP.low)); rows[o + 2] = byte(Math.min(1, warm[i]));
}
const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b: Buffer): number => { let c = 0xffffffff; for (const v of b) c = table[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type: string, data: Buffer): Buffer => { const b = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(b.length + 8); out.writeUInt32BE(data.length, 0); b.copy(out, 4); out.writeUInt32BE(crc(b), b.length + 4); return out; };
const head = Buffer.alloc(13); head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 2;
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(rows, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
const file = process.argv[2] || "Assets/Textures/CityLight.png"; writeFileSync(file, png);
if (!process.argv[2]) writeFileSync("tools/city-light.json", JSON.stringify({ city: fingerprint(solids) }) + "\n");
console.log(file, `${W}x${H}`, (png.length / 1024).toFixed(0), "KB");
