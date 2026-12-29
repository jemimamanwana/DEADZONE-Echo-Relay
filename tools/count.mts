// Where the vertices go, by material, and by Builder method: node --experimental-strip-types --import ./tests/resolve.mjs tools/count.mts
import { buildCity, Builder } from "../Assets/Scripts/CityPlan.ts";
import { districtParts } from "../Assets/Scripts/GrandDistricts.ts";
import { GRAND } from "../Assets/Scripts/GrandPlan.ts";
import { Kind } from "../Assets/Scripts/Surface.ts";
const made: Record<string, [number, number]> = {}, P = Builder.prototype as any; let depth: string[] = [], inner = [0];
for (const k of Object.getOwnPropertyNames(P)) { const d = Object.getOwnPropertyDescriptor(P, k)!; if (k === "constructor" || typeof d.value !== "function") continue; const f = d.value;
  P[k] = function (...a: any[]) { const v = this.m.vertexCount; inner.push(0); const r = f.apply(this, a); const all = this.m.vertexCount - v, own = all - inner.pop()!; inner[inner.length - 1] += all; const e = made[k] ||= [0, 0]; e[0]++; e[1] += own; return r; }; }
const names = Object.keys(Kind).filter((k) => isNaN(+k)), kinds: Record<string, number> = {};
const pools: any[] = [], meshes = [buildCity(true).solid, ...districtParts(GRAND, pools).map((p) => p.build())];
for (const m of meshes) for (let o = 0; o < m.verts.length; o += 12) { const a = m.verts[o + 9], k = a === 0 ? String(names.find((n) => (Kind as any)[n] === Math.floor(m.verts[o + 11]) % 32)) : a < 0.6 ? "window" : "light"; kinds[k] = (kinds[k] || 0) + 1; }
console.log(Object.entries(kinds).sort((a, b) => b[1] - a[1]).map((e) => e.join(" ")).join(", "));
console.log(Object.entries(made).sort((a, b) => b[1][1] - a[1][1]).slice(0, 22).map(([k, v]) => `${k}: ${v[0]} calls, ${v[1]} own`).join("\n"));
