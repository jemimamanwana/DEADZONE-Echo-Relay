// The larger city around the original one: shared layout controls, ground, river and banks. Pure data, no Lens Studio imports.
// Everything here hangs off the same root as the original city, in the same units (cm). The original city is never scaled or moved.
import { Builder, cross } from "./CityPlan";
import { BASE, EARTH, GRASS, KERB, Kind, LINE, PAVE, STONE, STREET } from "./Surface";
import { MeshData, rounded } from "./MeshData";
import type { RGB, V3 } from "./MeshData";

/** Districts of the new meshes. They are drawn with their own material, so these numbers do not clash with CityPlan.District. */
export const Area = { Bridge: 0, FarBank: 1, Market: 2, Transit: 3, Homes: 4, Ground: 5 };

/** One set of controls for every size of board. */
export interface Layout {
  name: string;
  half: number;      // half the board's width
  back: number;      // rear edge
  water: number;     // near bank of the river at the middle of the board
  river: number;     // width of the river
  bend: number;      // how far the river swings toward the player on the right
  road: number;      // riverside road on the far bank
  row: number;       // centre line of the far-bank buildings
}
export const FRONT = 13.5, WIDTH = 43, DEPTH = 29.4;
export const COMPACT: Layout = { name: "A", half: 25.8, back: -26.2, water: -17.0, river: 2.5, bend: 1.2, road: -21.0, row: -23.7 };
export const GRAND: Layout = { name: "B", half: 30.1, back: -30.6, water: -17.3, river: 4.0, bend: 2.6, road: -23.9, row: -27.5 };

/** A far-bank building: where it stands and how big it is. Both the grey-box and the finished architecture read this list. */
export type Kind = "landmark" | "terrace" | "fins" | "garden" | "flats" | "campus";
export interface Mass { kind: Kind; x: number; z: number; w: number; h: number; d: number }
export function farBank(l: Layout): Mass[] {
  const z = l.row, big = l.half > 28, k = big ? 1 : 0.86;
  const all: Array<[Kind, number, number, number, number, number]> = [
    ["terrace", -26.6, 0.3, 3.8, 4.4, 3.4], ["landmark", -22.0, 0, 2.7, 10.6, 2.7], ["garden", -17.9, -0.2, 3.0, 6.2, 2.9],
    ["terrace", -13.4, 0, 3.4, 4.6, 3.2], ["flats", -9.6, -0.5, 2.3, 2.5, 2.5],
    ["campus", -1.6, 0.6, 3.6, 1.5, 2.4], ["campus", 2.6, -0.6, 3.4, 1.9, 2.6], ["campus", 6.4, 0.5, 2.6, 1.4, 2.2],
    ["fins", 12.6, -0.3, 3.0, 6.8, 2.8], ["terrace", 16.6, 0, 3.4, 4.8, 3.2], ["garden", 23.0, -0.3, 2.9, 5.8, 2.8], ["flats", 26.9, 0.2, 3.2, 3.4, 2.8],
  ];
  return all.filter((m) => big || Math.abs(m[1]) < 26).map(([kind, x, dz, w, h, d]) => ({ kind, x: x * (big ? 1 : 0.9), z: z + dz * k, w: w * (big ? 1 : 0.92), h, d: d * k }));
}

const ease = (t: number): number => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
/** The river: a slow curve that swings toward the player on the right, so it shows beside the tower as well as down the boulevard. */
export const nearBank = (l: Layout, x: number): number => l.water + 0.55 * Math.sin(0.11 * x + 0.5) + l.bend * ease((x - 18.5) / (l.half - 18.5));
export const farEdge = (l: Layout, x: number): number => nearBank(l, x) - l.river - 0.35 * Math.sin(0.17 * x);

/** The main bridge runs on from the boulevard. y is the road surface. */
export const DECK_X = -3.6, DECK_Z0 = -15.0;
export const deckEnd = (l: Layout): number => l.road + 0.85;
export const deckY = (l: Layout, z: number): number => { const t = Math.min(1, Math.max(0, (DECK_Z0 - z) / (DECK_Z0 - deckEnd(l)))); return 0.2 - 0.18 * t + 0.55 * Math.sin(Math.PI * t); };

const RIM = 0.4, CORNER = 1.5;
/** How far a rounded corner pulls the front and rear edges in at this x. */
function corner(l: Layout, x: number): number {
  const over = Math.abs(x) - (l.half - RIM - CORNER);
  return over <= 0 ? 0 : CORNER - Math.sqrt(Math.max(0, CORNER * CORNER - over * over));
}
function columns(l: Layout): number[] {
  const X = l.half - RIM, out: number[] = [], n = 30;
  for (let i = 0; i <= n; i++) out.push(-X + (2 * X * i) / n);
  for (const e of [0.12, 0.45, 0.9]) out.push(-X + e, X - e);
  return out.sort((a, b) => a - b);
}
type Line = (x: number) => number;
/** Flat ribbon between two lines that run across the board. */
export function ribbon(m: MeshData, xs: number[], a: Line, b: Line, y: number, shadeA = 1, shadeB = 1): void {
  const start = m.vertexCount;
  xs.forEach((x, i) => {
    m.vertex([x, y, a(x)], [0, 1, 0], m.u, m.v, shadeA); m.vertex([x, y, b(x)], [0, 1, 0], m.u, m.v, shadeB);
    if (i) { const q = start + i * 2; m.tri(q - 2, q - 1, q + 1); m.tri(q - 2, q + 1, q); }
  });
}
/** Upright wall along a line. `way` is +1 when it faces the player. */
export function wall(m: MeshData, xs: number[], z: Line, y0: number, y1: number, way: number): void {
  const start = m.vertexCount;
  xs.forEach((x, i) => {
    m.vertex([x, y0, z(x)], [0, 0, way], m.u, m.v, 0.6); m.vertex([x, y1, z(x)], [0, 0, way], m.u, m.v, 1);
    if (i) { const q = start + i * 2; m.tri(q - 2, q - 1, q + 1); m.tri(q - 2, q + 1, q); }
  });
}

export const WATER_Y = -0.3;
const RIVER: RGB = [0.18, 0.30, 0.33];

/** One board with one edge. The river is cut into it, and runs out through the rim on both sides. */
export function buildGround(l: Layout, b: Builder): void {
  const m = b.m, cz = (FRONT + l.back) / 2, w = l.half * 2, d = FRONT - l.back, xs = columns(l);
  b.district = Area.Ground;
  m.frame(0, 0, cz);
  // A thin, dark cut edge: enough to read as resting on the table, never a plinth.
  b.solid(BASE, 0.8).prism(rounded(0, 0, w - 0.5, d - 0.5, 1.5), -0.62, 0.22, rounded(0, 0, w, d, 1.7)); b.solid(BASE, 0.9).prism(rounded(0, 0, w, d, 1.7), -0.40, 0.06);
  m.frame(0, 0, 0);
  const outer = rounded(0, cz, w - 0.2, d - 0.2, 1.65), inner = rounded(0, cz, w - RIM * 2, d - RIM * 2, CORNER);
  b.solid(EARTH, 0.72);
  outer.forEach((p, i) => {
    const j = (i + 1) % outer.length, q = outer[j], c = inner[i], e = inner[j], side = Math.abs(p[0] - q[0]) < 1e-6 && Math.abs(p[1] - q[1]) > 9;
    const piece = (t0: number, t1: number): void => {
      const mix = (s: [number, number], t: [number, number], k: number, y: number): V3 => [s[0] + (t[0] - s[0]) * k, y, s[1] + (t[1] - s[1]) * k];
      const nx = (p[0] + q[0]) / 2, nz = (p[1] + q[1]) / 2 - cz, flat = Math.abs(p[1] - q[1]) < 1e-6;
      const n: V3 = side ? [Math.sign(nx) * 0.77, 0.64, 0] : flat ? [0, 0.64, Math.sign(nz) * 0.77] : [Math.sign(nx) * 0.54, 0.64, Math.sign(nz) * 0.54];
      m.quad(mix(p, q, t0, -0.34), mix(p, q, t1, -0.34), mix(c, e, t1, 0.0), mix(c, e, t0, 0.0), n);
    };
    if (!side) { piece(0, 1); return; }
    const at = (z: number): number => (z - p[1]) / (q[1] - p[1]), t0 = at(nearBank(l, p[0])), t1 = at(farEdge(l, p[0]));
    piece(0, Math.min(t0, t1)); piece(Math.max(t0, t1), 1);
  });
  const near: Line = (x) => nearBank(l, x), far: Line = (x) => farEdge(l, x);
  b.solid(STREET);
  ribbon(m, xs, (x) => FRONT - RIM - corner(l, x), near, 0);
  ribbon(m, xs, far, (x) => l.back + RIM + corner(l, x), 0);
  // Water: the shader draws the surface. It belongs to the far bank's power, so the reflections return with the lights they mirror.
  b.district = Area.FarBank; b.solid(RIVER, 1, Kind.Water); ribbon(m, xs, near, far, WATER_Y); b.district = Area.Ground;
  // Pale stone walls, a stepped path on each side, and grass above it.
  const X = l.half - 1.3, path = xs.filter((x) => Math.abs(x) < X), bank = (z: Line, way: number): void => {
    b.solid(STONE, 0.86, Kind.Concrete); wall(m, xs, z, WATER_Y, 0.10, way);
    ribbon(m, path, z, (x) => z(x) - way * 0.5, 0.10);
    b.solid(KERB, 0.86); wall(m, path, (x) => z(x) - way * 0.5, 0.10, 0.2, way);
    b.solid(PAVE, 0.98); ribbon(m, path, (x) => z(x) - way * 0.5, (x) => z(x) - way * 1.15, 0.2);
  };
  bank(near, -1); bank(far, 1);
}
/** City blocks in the two wings and on the far bank. The old main roads run straight on between them. */
export function buildBlocks(l: Layout, b: Builder): void {
  const m = b.m, out = l.half - 1.0, wing = 21.4;
  m.frame(0, 0, 0); b.district = Area.Ground;
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -out : wing, x1 = s < 0 ? -wing : out;
    b.pad(x0, x1, s < 0 ? -15 : -14 + Math.max(0, l.bend - 2.6), -5.3, 1.0, PAVE); b.pad(x0, x1, -3.2, 3.2, 1.0, PAVE); b.pad(x0, x1, 5.3, 12.6, 1.0, EARTH);
  }
  b.pad(-out, out, l.back + 0.9, l.road - 0.85, 1.0, PAVE);
  b.solid(LINE, 0.80, Kind.Asphalt);
  for (let x = wing; x < out - 0.4; x += 1.5) for (const s of [-1, 1]) for (const z of [-4.25, 4.25]) m.box(s * (x + 0.4), 0.012, z, 0.72, 0.014, 0.045);
  for (const s of [-1, 1]) for (let z = -13.4; z < 12.5; z += 1.6) if (Math.abs(Math.abs(z) - 4.25) > 1.7) m.box(s * 20.4, 0.012, z, 0.045, 0.014, 0.72);
  for (let x = -out + 1; x < out - 1; x += 1.6) if (Math.abs(x - DECK_X) > 1.6) m.box(x, 0.0, l.road, 0.72, 0.014, 0.045);
  b.solid(LINE, 0.95, Kind.Asphalt); for (const s of [-1, 1]) cross(m, s * 20.4, 5.75, true);
  cross(m, 22.4, -4.25, false); cross(m, -22.4, -4.25, false);
  // A footway from the hospital canopy to the crossing on the main road.
  b.solid(PAVE, 1.10).box(4.35, 0.18, -6.9, 0.7, 0.015, 3.1); m.box(5.1, 0.18, -8.1, 1.2, 0.015, 0.7);
  // The front streets end in a planted setback instead of a hard lip.
  let from = -(l.half - 1.6);
  for (const gate of [-20.4, -6, 6, 20.4, l.half + 0.0]) {
    const to = gate > 25 ? l.half - 1.6 : gate - 1.15, mid = (from + to) / 2;
    b.solid(KERB, 0.85).box(mid, 0, 12.88, to - from, 0.13, 0.42); b.solid(GRASS).box(mid, 0.13, 12.88, to - from - 0.1, 0.02, 0.34);
    for (let x = from + 0.5; x < to - 0.3; x += b.dice.range(0.7, 1.9)) b.bush(x, 0.14, 12.88, b.dice.range(0.12, 0.2), b.dice.range(0.8, 1.15));
    from = gate + 1.15;
  }
  // Grass beside the far road where the river swings away from it.
  const inner = [-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9].map((k) => k * (l.half - 1.6));
  b.solid(GRASS); ribbon(m, inner, (x) => farEdge(l, x) - 1.15, () => l.road + 0.95, 0.06);
}
