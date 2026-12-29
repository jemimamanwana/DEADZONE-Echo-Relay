// Vehicles, at the same scale as the streets: 1 cm is about 3.5 m, so a car is 1.29 cm long and a bus 3.1 cm. Pure data.
// All point along +x and stand on y = 0. Each brings its own soft contact shade, because the baked light map cannot follow it.
import { MeshData } from "./MeshData";
import type { RGB, V3 } from "./MeshData";
import { GLASS, IVORY, Kind, kindOf, LOOSE, METAL, RIB, STREET, WARM } from "./Surface";

export type Vehicle = "car" | "bus" | "ambulance" | "van";
export type Ink = (c: RGB, kind?: number) => MeshData;
const RUBBER: RGB = [0.17, 0.17, 0.18];
export const LENGTH = { car: 1.29, bus: 3.1, ambulance: 1.62, van: 1.62 };

/** Side outline [x, y] pushed across the width. `pinch` narrows the upper points, so sides lean in like real bodywork. */
function hull(m: MeshData, side: Array<[number, number]>, half: number, pinch = 0.94): void {
  const low = Math.min(...side.map((p) => p[1])), high = Math.max(...side.map((p) => p[1])), n = side.length;
  const at = (p: [number, number], s: number): V3 => [p[0], p[1], s * half * (1 - (1 - pinch) * (p[1] - low) / (high - low))];
  for (let i = 0; i < n; i++) {
    const a = side[i], b = side[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
    m.quad(at(a, -1), at(a, 1), at(b, 1), at(b, -1), [dy / l, -dx / l, 0]); // outline runs counter-clockwise seen from +z
  }
  for (const s of [-1, 1]) for (let i = 1; i + 1 < n; i++) m.face(at(side[0], s), at(side[i], s), at(side[i + 1], s), [0, 0.1, s]);
}
/** Cabin: four leaning sides. The lid is added by the caller. */
function cabin(m: MeshData, x0: number, x1: number, y0: number, half: number, X0: number, X1: number, y1: number, top: number): void {
  const b: V3[] = [[x0, y0, -half], [x1, y0, -half], [x1, y0, half], [x0, y0, half]], t: V3[] = [[X0, y1, -top], [X1, y1, -top], [X1, y1, top], [X0, y1, top]];
  const out: V3[] = [[0, 0.3, -1], [0.7, 0.7, 0], [0, 0.3, 1], [-0.7, 0.7, 0]];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; m.quad(b[i], b[j], t[j], t[i], out[i]); }
  m.quad(t[0], t[1], t[2], t[3], [0, 1, 0]);
}
function wheels(ink: Ink, xs: number[], z: number, r: number): void {
  for (const x of xs) for (const s of [-1, 1]) {
    const m = ink(RUBBER, Kind.Plaster), rim: V3[] = [];
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; rim.push([x + Math.cos(a) * r, r + Math.sin(a) * r * 0.99, s * z]); }
    for (let i = 0; i < 8; i++) { const a = rim[i], b = rim[(i + 1) % 8], c = (i + 1) / 8 * Math.PI * 2; m.quad(a, b, [b[0], b[1], s * (z - 0.09)], [a[0], a[1], s * (z - 0.09)], [Math.cos(c), Math.sin(c), 0]); }
    for (let i = 1; i < 7; i++) m.face(rim[0], rim[i], rim[i + 1], [0, 0, s]);
    const h = r * 0.42, f = s * (z + 0.006); ink(METAL).quad([x - h, r - h, f], [x + h, r - h, f], [x + h, r + h, f], [x - h, r + h, f], [0, 0, s]);
  }
}
/** Dark under the body, fading to the road's own tone. */
function under(ink: Ink, long: number, wide: number): void {
  const m = ink(STREET), y = 0.004, start = m.vertexCount;
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.26, c = Math.cos(a), s = Math.sin(a), k = 1 / Math.max(Math.abs(c), Math.abs(s)) * 0.5 + 0.42;
    m.vertex([c * k * long * 0.5, y, s * k * wide * 0.5], [0, 1, 0], m.u, m.v, 0.42);
    m.vertex([c * k * (long * 0.5 + 0.16) + 0.03, y, s * k * (wide * 0.5 + 0.16)], [0, 1, 0], m.u, m.v, 1);
    if (i) { const q = start + i * 2; m.tri(q - 2, q - 1, q + 1); m.tri(q - 2, q + 1, q); }
  }
  const mid = m.vertex([0, y, 0], [0, 1, 0], m.u, m.v, 0.40);
  for (let i = 1; i <= 12; i++) m.tri(mid, start + i * 2 - 2, start + i * 2);
}

export function carBody(ink: Ink, paint: RGB): void {
  under(ink, 1.24, 0.5);
  wheels(ink, [-0.40, 0.40], 0.25, 0.098);
  hull(ink(paint, Kind.Metal), [[-0.62, 0.075], [0.61, 0.075], [0.645, 0.15], [0.61, 0.215], [0.27, 0.275], [-0.48, 0.285], [-0.63, 0.25], [-0.645, 0.15]], 0.255, 0.93);
  cabin(ink(GLASS), -0.47, 0.29, 0.27, 0.225, -0.31, 0.06, 0.405, 0.175);
  cabin(ink(paint, Kind.Metal), -0.325, 0.075, 0.40, 0.18, -0.29, 0.045, 0.422, 0.16);
  ink(RIB).box(0.60, 0.08, 0, 0.1, 0.05, 0.42); ink(RIB).box(-0.60, 0.08, 0, 0.1, 0.05, 0.42);
}

/** `loose` is on for everything that drives. Parked cars are part of the city and sit in its baked light. */
export function buildVehicle(kind: Vehicle, paint: RGB): MeshData {
  const m = new MeshData(), ink: Ink = (c, k) => m.paint(c, 0, 5.5, (k === undefined ? kindOf(c) : k) + LOOSE);
  let nose = 0.64, lamp = 0.165, wide = 0.17;
  if (kind === "car") carBody(ink, paint);
  else if (kind === "bus") {
    nose = 1.55; lamp = 0.19; wide = 0.24;
    under(ink, 3.0, 0.62); wheels(ink, [-0.92, 1.02], 0.315, 0.135);
    hull(ink(paint), [[-1.54, 0.10], [1.54, 0.10], [1.555, 0.30], [1.50, 0.80], [1.44, 0.85], [-1.50, 0.85], [-1.55, 0.80], [-1.555, 0.30]], 0.325, 0.97);
    ink(IVORY).box(0, 0.10, 0, 3.0, 0.13, 0.66);
    for (const s of [-1, 1]) ink(GLASS).box(0.02, 0.42, s * 0.305, 2.86, 0.30, 0.05);
    ink(GLASS).box(1.51, 0.34, 0, 0.05, 0.40, 0.56, 0.98); ink(GLASS).box(-1.525, 0.46, 0, 0.05, 0.24, 0.5);
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) if (i !== 4) m.paint(WARM[i % 2 ? 1 : 0], 1, 0.01, 0.2 * i).box(-1.18 + i * 0.39, 0.46, s * 0.317, 0.31, 0.21, 0.032);
    ink(METAL).box(-0.6, 0.85, 0, 0.6, 0.07, 0.4, 0.9); ink(METAL).box(0.65, 0.85, 0, 0.42, 0.05, 0.36, 0.9);
  } else {
    nose = 0.80; lamp = 0.19; wide = 0.21;
    under(ink, 1.56, 0.56); wheels(ink, [-0.46, 0.50], 0.28, 0.115);
    hull(ink(paint), [[-0.80, 0.10], [0.80, 0.10], [0.81, 0.25], [0.60, 0.33], [0.42, 0.62], [-0.78, 0.65], [-0.81, 0.55]], 0.29, 0.95);
    if (kind === "ambulance") { m.paint([0.66, 0.20, 0.17], 0, 5.5, Kind.Plaster + LOOSE); for (const s of [-1, 1]) m.box(-0.14, 0.27, s * 0.285, 1.26, 0.07, 0.02); }
    cabin(ink(GLASS), 0.40, 0.63, 0.325, 0.25, 0.36, 0.45, 0.58, 0.235);
    if (kind === "ambulance") { m.paint([0.62, 0.82, 1], 1, 0.01, 0.2).box(0.24, 0.63, 0.12, 0.13, 0.05, 0.12); m.paint([1, 0.42, 0.30], 1, 0.01, 0.6).box(0.24, 0.63, -0.12, 0.13, 0.05, 0.12); }
  }
  m.paint([1, 0.92, 0.76], 1, 0.01, 0.1); for (const z of [-wide, wide]) m.box(nose - 0.01, lamp, z, 0.03, 0.045, 0.09);
  m.paint([0.86, 0.20, 0.13], 1, 0.01, 0.1); for (const z of [-wide, wide]) m.box(-nose + 0.005, lamp + 0.03, z, 0.03, 0.045, 0.08);
  return m;
}
