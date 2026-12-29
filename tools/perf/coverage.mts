// Estimates where shading work goes, from the normal seat, at the measured Preview size. No Lens Studio needed.
// node --experimental-strip-types --import ./tests/resolve.mjs tools/perf/coverage.mts
// "bare" = pixels the visible triangles cover. "shaded" = pixels the GPU has to shade, because it works in 2x2 blocks per triangle.
import { buildCity } from "../../Assets/Scripts/CityPlan.ts";
import { districtParts } from "../../Assets/Scripts/GrandDistricts.ts";
import { GRAND } from "../../Assets/Scripts/GrandPlan.ts";
import { Kind } from "../../Assets/Scripts/Surface.ts";
const S = 12, W = 2306, H = 1430, SCALE = 2306 / W, eye = [0, 31, 64.4], tilt = 25 * Math.PI / 180;
// The city spans about 1,390 px over 44 cm at the plaza, 68 cm away, in the 2,306 px panel.
const focal = (1390 / 44) * 68 / SCALE;
const pools: any[] = [], parts = [{ name: "Core", mesh: buildCity(true).solid }, ...districtParts(GRAND, pools).map((p) => ({ name: p.name, mesh: p.build() }))];
const names = Object.keys(Kind), depth = new Float32Array(W * H).fill(1e9), owner = new Int32Array(W * H).fill(-1);
const rows: Record<string, number[]> = {}; let tri = 0; const keys: string[] = [];
const draws: Array<{ part: string; shaded: number }> = [];
// "ground": every building of every district first, then every ground piece. "bands": the same, near to far in slices.
const mode = process.argv[2] || "", low = (m: any, i: number) => Math.max(...[0, 1, 2].map((k) => m.verts[m.idx[i + k] * S + 1])) < 0.35;
const near = (m: any, i: number) => Math.hypot(m.verts[m.idx[i] * S], m.verts[m.idx[i] * S + 1] - 31, m.verts[m.idx[i] * S + 2] - 60);
const cut = (name: string, m: any, keep: (i: number) => boolean) => { const idx: number[] = []; for (let i = 0; i < m.idx.length; i += 3) if (keep(i)) idx.push(m.idx[i], m.idx[i + 1], m.idx[i + 2]); return { name, mesh: { verts: m.verts, idx } }; };
const edges = mode === "bands" ? [0, 58, 66, 74, 999] : [0, 999], order: any[] = [];
if (!mode) order.push(...parts);
else { for (let b = 0; b + 1 < edges.length; b++) for (const q of parts) order.push(cut(`${q.name} buildings ${b}`, q.mesh, (i) => !low(q.mesh, i) && near(q.mesh, i) >= edges[b] && near(q.mesh, i) < edges[b + 1])); for (const q of parts) order.push(cut(`${q.name} ground`, q.mesh, (i) => low(q.mesh, i))); }
for (const { name, mesh } of order) { let mine = 0;
  for (let i = 0; i < mesh.idx.length; i += 3) {
    const p = [0, 1, 2].map((k) => { const o = mesh.idx[i + k] * S, x = mesh.verts[o] - eye[0], y = mesh.verts[o + 1] - eye[1], z = mesh.verts[o + 2] - eye[2];
      const d = -z * Math.cos(tilt) - y * Math.sin(tilt), up = y * Math.cos(tilt) - z * Math.sin(tilt); return [W / 2 + (x / d) * focal, H / 2 - (up / d) * focal, d]; });
    const area = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]);
    if (area >= 0) continue; // faces away
    const o = mesh.idx[i] * S, a = mesh.verts[o + 9], kind = a > 0.1 ? (a < 0.6 ? "window" : "light") : names.find((n) => (Kind as any)[n] === Math.floor(mesh.verts[o + 11]) % 32)!;
    const row = rows[kind] ||= [0, 0, 0, 0]; row[0]++; row[1] += -area / 2;
    let seen = 0; const blocks = new Set<number>();
    const x0 = Math.max(0, Math.floor(Math.min(p[0][0], p[1][0], p[2][0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(p[0][0], p[1][0], p[2][0]))), y0 = Math.max(0, Math.floor(Math.min(p[0][1], p[1][1], p[2][1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(p[0][1], p[1][1], p[2][1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { let hit = false;
      for (const [sx, sy] of [[0.375, 0.125], [0.875, 0.375], [0.125, 0.625], [0.625, 0.875]]) { const e = (u: number[], v: number[]) => (v[0] - u[0]) * (y + sy - u[1]) - (v[1] - u[1]) * (x + sx - u[0]), w0 = e(p[1], p[2]), w1 = e(p[2], p[0]), w2 = e(p[0], p[1]); if (w0 <= 0 && w1 <= 0 && w2 <= 0) { hit = true; break; } }
      if (!hit) continue; const e = (u: number[], v: number[]) => (v[0] - u[0]) * (y + 0.5 - u[1]) - (v[1] - u[1]) * (x + 0.5 - u[0]), clamp = (v: number) => Math.min(1, Math.max(0, v / area)), b0 = clamp(e(p[1], p[2])), b1 = clamp(e(p[2], p[0])), b2 = clamp(e(p[0], p[1])), d = (b0 + b1 + b2) / (b0 / p[0][2] + b1 / p[1][2] + b2 / p[2][2]), at = y * W + x; if (d > depth[at] + 0.01) continue; depth[at] = Math.min(depth[at], d); owner[at] = tri; seen++; blocks.add((y >> 1) * W + (x >> 1)); }
    row[2] += seen; row[3] += blocks.size * 4; mine += blocks.size * 4; keys[tri++] = kind;
  }
  draws.push({ part: name, shaded: mine });
}
const final: Record<string, number> = {}; let covered = 0; for (const o of owner) if (o >= 0) { covered++; final[keys[o]] = (final[keys[o]] || 0) + 1; }
const best = new Set<number>(); for (let i = 0; i < owner.length; i++) if (owner[i] >= 0) best.add(owner[i] * 1e6 + ((Math.floor(i / W) >> 1) * (W >> 1) + ((i % W) >> 1)));
const total = Object.values(rows).reduce((a, r) => a + r[3], 0);
console.log(`with hidden surfaces already skipped: ${(best.size * 4 / covered).toFixed(2)} runs per visible pixel`);
console.log(`city covers ${(covered / 1000).toFixed(0)}k of ${(W * H) / 1000}k test pixels; pixel runs ${(total / 1000).toFixed(0)}k = ${(total / covered).toFixed(2)} per visible pixel`);
for (const [k, r] of Object.entries(rows).sort((a, b) => b[1][3] - a[1][3])) console.log(k.padEnd(10), `${r[0]} triangles`.padEnd(17), `on screen at the end ${((final[k] || 0) / 1000).toFixed(1)}k`.padEnd(32), `runs ${(r[3] / 1000).toFixed(1)}k = ${(100 * r[3] / total).toFixed(0)}%`);
for (const d of draws) console.log("  ", d.part, (d.shaded / 1000).toFixed(0) + "k");
