// The city: layout and architecture. Pure data, no Lens Studio imports.
// Units are cm in city-local space: +x right, +y up, +z toward the player.
// uv.x = district + switch-on order (0..0.95). When a district's power rises, lower orders light first, so the
// order of the restoration is built into the model: street lamps, offices, homes, fountain, then the tower crown.
// Size reason: long because it is one flat catalogue of small builders that share the same few helpers and palette.
// alpha: 0 = painted surface (uv.y = its material, see Surface.ts), 1 = light, 0.75 = light that keeps glowing faintly on
// emergency power, 0.2..0.55 = a strip of windows: colour then holds bay, height and occupancy, and the shader draws the rooms.
import { Dice, MeshData, rounded, unit } from "./MeshData";
import type { RGB, V3 } from "./MeshData";
import { BASE, CLAY, DRY, EARTH, GLASS, GRASS, IVORY, KERB, Kind, kindOf, LEAF, LINE, LOOSE, METAL, OCHRE, OFFICE, PALE, PAVE, RIB, ROOF, SHEET, SOLAR, STONE, STREET, TILE, TRUNK, WARM } from "./Surface";
import { carBody } from "./Vehicles";
export { buildVehicle } from "./Vehicles";
export type { Vehicle } from "./Vehicles";

export const District = { Hub: 0, Left: 1, Middle: 2, Right: 3, Hospital: 4, Ground: 5 };
/** Switch-on order within a district. */
export const Turn = { Lamps: 0.04, Relay: 0.09, Offices: 0.27, Homes: 0.52, Fountain: 0.74, Crown: 0.90 };

export const HUB_TOP: V3 = [-8.5, 15.2, -11.5];
export const BEACON: V3 = [8, 8.55, -12.6];
export const RING: { [id: string]: V3 } = { left: [-12, 8, 0], middle: [0, 8, -8], right: [12, 8, 0] };
/** Where the dish that turns, and the fountain jet, are mounted. CityView draws them. */
export const DISH: V3 = [-8.5, 7.6, -10.6];
export const FOUNTAIN: V3 = [0, 0.42, 0];

export interface CityMeshes { solid: MeshData; pools: MeshData }
/** `band`: solid share of each storey. `posts`: walls between bays, or none for ribbon glazing. `deep`: how far the glass sits back. */
export interface Facade { floors: number; bays: number; side?: number; wall: RGB; slab?: RGB; order?: number; occupied?: number; pier?: number; band?: number; posts?: boolean; deep?: number; proud?: number }

export class Builder {
  readonly m = new MeshData();
  readonly pools = new MeshData();
  readonly dice: Dice;
  district: number = District.Ground;
  order = 0.5;
  constructor(seed = 20261227) { this.dice = new Dice(seed); }

  at(x: number, z: number, district: number, order: number, yaw = 0): void {
    this.m.frame(x, 0.18, z, yaw);
    this.district = district;
    this.order = order;
  }
  lit(offset = 0): number { return this.district + Math.min(0.94, Math.max(0.01, this.order + offset)); }
  solid(c: RGB, shade = 1, kind = kindOf(c)): MeshData { return this.m.paint([c[0] * shade, c[1] * shade, c[2] * shade], 0, this.district + 0.5, kind); }
  light(c: RGB, offset = 0, keep = false): MeshData { return this.m.paint(c, keep ? 0.75 : 1, this.lit(offset), this.dice.next()); }

  /**
   * A strip of windows, one storey high. dir: 0 = faces the player, 1 = right, 2 = back, 3 = left. The quad only says how many
   * bays there are and how many are occupied; the shader draws frames, blinds and lit rooms with real parallax behind it.
   */
  glazing(x: number, y: number, z: number, w: number, h: number, dir: number, bays: number, occupied: number, offset = 0): void {
    const m = this.m, along = dir % 2 === 0, sign = dir < 2 ? 1 : -1, n: V3 = along ? [0, 0, sign] : [sign, 0, 0], u = this.lit(offset), seed = this.dice.next();
    m.paint([0, 0, occupied], 0.2 + 0.1 * Math.min(3.4, Math.max(0.3, w / bays / h)), u, seed);
    const at = (i: number, j: number): number => { m.color = [i * bays, j, occupied]; const a = (i - 0.5) * w; return m.vertex(along ? [x + a, y + j * h, z] : [x, y + j * h, z + a], n); };
    const a = at(0, 0), b = at(1, 0), c = at(1, 1), d = at(0, 1);
    m.tri(a, b, c); m.tri(a, c, d);
  }
  /** Upright post on a facade: front and two sides. */
  private post(x: number, y: number, z: number, h: number, wide: number, deep: number, dir: number): void {
    const m = this.m, along = dir % 2 === 0, s = dir < 2 ? 1 : -1, k = wide / 2;
    const p = (a: number, out: number, up: number): V3 => along ? [x + a, y + up, z + s * out] : [x + s * out, y + up, z + a];
    m.quad(p(-k, 0, 0), p(k, 0, 0), p(k, 0, h), p(-k, 0, h), along ? [0, 0, s] : [s, 0, 0]);
    for (const q of [-1, 1]) m.quad(p(q * k, 0, 0), p(q * k, -deep, 0), p(q * k, -deep, h), p(q * k, 0, h), along ? [q, 0, 0] : [0, 0, q]);
  }
  /** A storey-by-storey block. Glass sits back behind solid bands and posts, so every opening has a real reveal and a real shadow. */
  block(x: number, y0: number, z: number, w: number, h: number, d: number, f: Facade): void {
    const { floors, bays, wall } = f, side = f.side || bays, slab = f.slab || wall, pier = f.pier || 0.2, band = f.band || 0.36, deep = f.deep || 0.15, proud = f.proud || 0, out = 0.09;
    const fh = h / floors, order = f.order || 0, occupied = f.occupied === undefined ? 0.62 : f.occupied;
    for (let k = 0; k <= floors; k++) {
      const thick = fh * band * (k === 0 ? 0.5 : k === floors ? 0.6 : 1), low = k === 0 ? y0 : y0 + k * fh - (k === floors ? thick : thick * 0.55);
      this.solid(slab, k === 0 ? 0.86 : 1).box(x, low, z, w + out * 2, thick, d + out * 2);
    }
    for (let s = 0; s < 4; s++) {
      const along = s % 2 === 0, n = along ? bays : side, across = along ? w : d, sign = s < 2 ? 1 : -1, face = (along ? d : w) / 2 + out, c = across / n;
      for (let k = 0; k < floors; k++) {
        const busy = this.dice.next() < occupied, g = sign * (face - deep); // people work late on some floors, not on others
        this.glazing(along ? x : x + g, y0 + k * fh, along ? z + g : z, across, fh, s, n, busy ? 0.70 : 0.10, order + (k / floors) * 0.12);
      }
      for (let i = 0; i <= n; i++) {
        const corner = i === 0 || i === n;
        if (f.posts === false && !corner) continue;
        const a = -across / 2 + i * c, o = sign * (face + (corner ? 0 : proud) - 0.004);
        this.solid(corner && f.posts !== false ? slab : wall); this.post(along ? x + a : x + o, y0, along ? z + o : z + a, h, corner ? (f.posts === false ? 0.07 : pier * 1.5) : pier, deep + proud, s);
      }
    }
  }
  /** Roof membrane sunk behind a thin parapet of the building's own material. */
  roof(x: number, y: number, z: number, w: number, d: number, c: RGB = ROOF, lip: RGB = OFFICE): void {
    const t = 0.09, h = 0.17, W = w + 0.18, D = d + 0.18;
    this.solid(c).quad([x - W / 2, y + 0.02, z - D / 2], [x + W / 2, y + 0.02, z - D / 2], [x + W / 2, y + 0.02, z + D / 2], [x - W / 2, y + 0.02, z + D / 2], [0, 1, 0]);
    const m = this.solid(lip, 0.94);
    for (const s of [-1, 1]) { m.box(x, y, z + s * (D - t) / 2, W, h, t); m.box(x + s * (W - t) / 2, y, z, t, h, D - t * 2); }
  }
  /** Grouped roof equipment: a stair head with a door, air handlers with dark fans, a duct and two vents. */
  plant(x: number, y: number, z: number, w: number, d: number, wall: RGB): void {
    const cx = x - w * 0.24, cz = z - d * 0.18, cw = Math.min(0.95, w * 0.34), cd = Math.min(0.85, d * 0.36);
    this.solid(wall, 0.92, Kind.Concrete).box(cx, y, cz, cw, 0.5, cd); this.solid(ROOF, 0.9).box(cx, y + 0.5, cz, cw + 0.08, 0.05, cd + 0.08);
    this.solid(RIB).box(cx + cw * 0.15, y, cz + cd / 2, 0.22, 0.4, 0.03);
    const n = w > 2.6 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const ux = x + w * 0.10 + i * 0.44, uz = z - d * 0.20;
      this.solid(METAL, 0.92).box(ux, y + 0.05, uz, 0.36, 0.22, 0.46); this.solid(RIB, 0.7).disc(ux, y + 0.275, uz, 0.13, 6); this.solid(RIB).box(ux, y + 0.09, uz + 0.235, 0.28, 0.13, 0.01);
    }
    this.solid(METAL, 0.85).box(x + w * 0.10 + (n - 1) * 0.22, y + 0.05, z + d * 0.02, (n - 1) * 0.44 + 0.2, 0.11, 0.13);
    for (const k of [0.1, 0.34]) this.solid(RIB, 1.2).box(x - w * k, y, z + d * 0.26, 0.09, 0.2, 0.09);
  }
  /** Tilted solar panels in rows, facing the sun side. */
  solar(x: number, y: number, z: number, w: number, d: number, rows = Math.max(1, Math.round(d / 0.62))): void {
    const run = d / rows, up: V3 = [0, 0.93, 0.37];
    for (let r = 0; r < rows; r++) {
      const z0 = z - d / 2 + r * run, z1 = z0 + run * 0.80, lift = run * 0.32;
      this.solid(SOLAR).quad([x - w / 2, y + lift, z0], [x + w / 2, y + lift, z0], [x + w / 2, y + 0.05, z1], [x - w / 2, y + 0.05, z1], up);
      this.solid(METAL, 0.8).quad([x - w / 2, y + 0.02, z1], [x + w / 2, y + 0.02, z1], [x + w / 2, y + 0.052, z1], [x - w / 2, y + 0.052, z1], [0, 0, 1]);
      this.solid(RIB, 0.8).quad([x - w / 2, y, z0], [x + w / 2, y, z0], [x + w / 2, y + lift, z0], [x - w / 2, y + lift, z0], [0, 0, -1]);
      for (const s of [-1, 1]) this.m.face([x + s * w / 2, y, z0], [x + s * w / 2, y + lift, z0], [x + s * w / 2, y + 0.03, z1], [s, 0, 0]);
    }
  }
  /** A cloud of single leaf clusters: ragged edge, gaps, bright crown and a dark underside. `core` stops the light showing through. */
  leaves(x: number, y: number, z: number, rx: number, ry: number, n: number, size: number, tone: number, core = true): void {
    const m = this.m, D = this.dice;
    if (core) this.crown(x, y, z, rx * 0.92, ry * 0.94, tone);
    for (let i = 0; i < n; i++) {
      const up = 1 - 1.62 * (i + 0.5) / n, a = i * 2.39996 + D.range(-0.35, 0.35), flat = Math.sqrt(1 - up * up), k = D.range(0.92, 1.12);
      const dx = Math.cos(a) * flat, dz = Math.sin(a) * flat, nx = dx * 0.85, ny = up * 0.9 + 0.32, nz = dz * 0.85, l = Math.hypot(nx, ny, nz), N: V3 = [nx / l, ny / l, nz / l];
      const tl = Math.hypot(N[2], N[0]) || 1, T: V3 = [N[2] / tl, 0, -N[0] / tl], B: V3 = [N[1] * T[2], N[2] * T[0] - N[0] * T[2], -N[1] * T[0]];
      this.solid(LEAF, tone * (0.56 + 0.44 * Math.min(1, Math.max(0, up * 0.7 + 0.55))) * D.range(0.88, 1.14));
      const spin = D.range(0, 6.28), s = size * D.range(0.75, 1.3);
      const corner = (q: number): number => {
        const e = spin + q * 2.094, c = Math.cos(e) * s, f = Math.sin(e) * s, r = D.range(-0.4, 0.4) * s;
        return m.vertex([x + dx * rx * k + T[0] * c + B[0] * f + N[0] * r, y + up * ry * k + B[1] * f + N[1] * r, z + dz * rx * k + T[2] * c + B[2] * f + N[2] * r], N);
      };
      const A = corner(0), C = corner(1), E = corner(2); m.tri(A, C, E);
    }
  }
  /** Lumpy body of a crown: uneven outline, lit from above, dark beneath. */
  private crown(x: number, y: number, z: number, rx: number, ry: number, tone: number): void {
    const m = this.m, small = rx < 0.22, seg = small ? 5 : 7, rings = small ? 3 : 4, a0 = this.dice.range(0, 6), start = m.vertexCount;
    for (let i = 0; i <= rings; i++) {
      const p = (i / rings) * Math.PI, sp = Math.sin(p), cp = Math.cos(p);
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * Math.PI * 2, k = 1 + (0.16 * Math.sin(a * 3 + a0) + 0.10 * Math.sin(a * 2 - a0 * 3 + i * 1.7)) * sp;
        this.solid(LEAF, tone * (0.50 + 0.42 * (cp * 0.5 + 0.5)));
        m.vertex([x + Math.cos(a) * sp * rx * k, y + cp * ry * (cp < 0 ? 0.6 : 1), z + Math.sin(a) * sp * rx * k], unit([Math.cos(a) * sp * 0.8, cp + 0.25, Math.sin(a) * sp * 0.8]));
      }
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = start + i * (seg + 1) + j, b = a + seg + 1; m.tri(a, b, b + 1); m.tri(a, b + 1, a + 1); }
  }
  bush(x: number, y: number, z: number, r: number, tone = 1): void { this.leaves(x, y + r * 0.45, z, r, r * 0.72, 4, r * 0.36, tone); }
  planter(x: number, y: number, z: number, w: number, d: number, clumps: number): void {
    this.solid(KERB, 0.84).box(x, y, z, w, 0.13, d);
    for (let i = 0; i < clumps; i++) {
      const wide = w > d, k = (i + 0.5) / clumps - 0.5 + this.dice.range(-0.05, 0.05);
      this.bush(x + (wide ? w * 0.86 * k : 0), y + 0.11, z + (wide ? 0 : d * 0.86 * k), this.dice.range(0.13, 0.2), this.dice.range(0.85, 1.2));
    }
  }

  /** Office: a glazed base, regular floors, and a roof that belongs to it. */
  office(w: number, h: number, d: number, wall: RGB, floors: number, bays: number, side: number, extra: "solar" | "plant" | "garden" = "plant"): void {
    const ribbon = floors > 3 && bays > 3;
    this.block(0, 0, 0, w, h, d, { floors, bays: ribbon ? bays * 2 : bays + 1, side: ribbon ? side * 2 : side + 1, wall, posts: !ribbon, band: ribbon ? 0.40 : 0.34, pier: 0.17, deep: 0.17 });
    this.roof(0, h, 0, w, d, ROOF, wall);
    this.plant(0, h + 0.02, 0, w, d, wall);
    if (extra === "solar") this.solar(w * 0.08, h + 0.03, d * 0.24, w * 0.66, d * 0.38);
    if (extra === "garden") this.planter(0, h + 0.03, d * 0.36, w * 0.8, 0.26, 5);
    this.door(0, d / 2 + 0.09, 0.62);
  }
  /** Glazed double doors in a dark frame, a thin canopy and a step. */
  door(x: number, z: number, w: number): void {
    this.solid(RIB).box(x, 0, z, w + 0.12, 0.70, 0.07);
    this.glazing(x, 0.03, z + 0.037, w, 0.60, 0, 2, 1, -0.02);
    this.solid(METAL, 0.8).box(x, 0.72, z + 0.18, w + 0.34, 0.045, 0.42); this.solid(KERB, 0.9).box(x, 0, z + 0.16, w + 0.3, 0.035, 0.3);
  }

  /** Curtain-wall tower: three volumes, two strong setbacks and a solid lift core. The right-hand peak of the skyline. */
  tower(): void {
    const tiers: Array<[number, number, number, number]> = [[3.7, 3.4, 0, 5.0], [2.85, 2.7, 5.0, 4.0], [1.95, 1.9, 9.0, 2.5]];
    tiers.forEach(([w, d, y, h], i) => {
      this.block(0, y, 0, w, h, d, { floors: [6, 5, 3][i], bays: [8, 6, 4][i], side: [7, 6, 4][i], wall: METAL, slab: OFFICE, order: i * 0.11, occupied: 0.5, band: 0.22, pier: 0.055, deep: 0.10, proud: 0.05 });
      this.roof(0, y + h, 0, w, d, ROOF, OFFICE);
      this.solid(STONE, 0.94, Kind.Concrete).box(w * 0.36, y, d / 2 - 0.04, w * 0.24, h + (i === 2 ? 0.1 : 0.34), 0.5); // lift core
      for (let k = 0; k < [6, 5, 3][i]; k++) this.glazing(w * 0.36, y + (k + 0.3) * (h / [6, 5, 3][i]), d / 2 + 0.213, 0.14, h / [6, 5, 3][i] * 0.55, 0, 1, 0.85, i * 0.11);
    });
    this.planter(-1.62, 5.03, 0.2, 0.36, 1.9, 4); this.planter(-0.6, 5.03, 1.52, 1.5, 0.28, 4);
    this.solar(-0.1, 9.05, -0.9, 1.9, 0.5, 1);
    // Crown: a glazed plant room under an open frame. The last thing in the city to light.
    const y = 11.5;
    for (let s = 0; s < 4; s++) this.glazing([0, 0.62, 0, -0.62][s], y + 0.05, [0.6, 0, -0.6, 0][s], s % 2 ? 1.2 : 1.24, 0.72, s, 4, 1, Turn.Crown - this.order);
    this.solid(OFFICE).box(0, y + 0.77, 0, 1.36, 0.06, 1.32);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.solid(METAL).box(sx * 0.86, y, sz * 0.83, 0.07, 1.05, 0.07);
    this.solid(METAL); for (const s of [-1, 1]) { this.m.box(0, y + 1.0, s * 0.83, 1.8, 0.07, 0.07); this.m.box(s * 0.86, y + 1.0, 0, 0.07, 0.07, 1.7); }
    this.solid(METAL).lathe(0, y + 0.83, 0, [[0.06, 0], [0.022, 1.35], [0, 1.4]], 6);
    this.door(-0.45, 1.79, 0.9);
  }

  /** Terraces stepping down toward the street, planted. */
  terraces(w: number, h: number, d: number, wall: RGB, steps = 3): void {
    for (let i = 0; i < steps; i++) {
      const sh = h / steps, y = sh * i, dd = d * (1 - i * 0.27), dz = -(d - dd) / 2, ww = w * (1 - i * 0.05), floors = Math.max(1, Math.round(sh / 0.95));
      this.block(0, y, dz, ww, sh, dd, { floors, bays: Math.max(2, Math.round(ww / 0.7)), side: Math.max(2, Math.round(dd / 0.7)), wall, pier: 0.22, band: 0.36, deep: 0.18 });
      this.roof(0, y + sh, dz, ww, dd, i < steps - 1 ? PAVE : ROOF, wall);
      if (i < steps - 1) this.planter(0, y + sh + 0.02, dz + dd / 2 - 0.2, ww * 0.82, 0.24, 6);
      else this.plant(0, y + sh + 0.02, dz, ww, dd, wall);
    }
    this.door(-w * 0.2, d / 2 + 0.09, 0.5);
  }
  /** Civic hall: arcade, drum and a ribbed dome. Low, so the middle palm has air behind it. */
  hall(r: number): void {
    this.solid(STONE).lathe(0, 0, 0, [[r * 1.12, 0], [r * 1.12, 0.22], [r, 0.22]], 20);
    this.solid(GLASS).lathe(0, 0.2, 0, [[r * 0.9, 0], [r * 0.9, 1.35]], 20);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
      this.solid(STONE).lathe(x, 0.2, z, [[0.11, 0], [0.09, 1.35]], 5);
      if (i % 3) this.light(WARM[i % 2], 0.02 * (i % 4)).lathe(x * 0.93, 0.35, z * 0.93, [[0.17, 0], [0.17, 0.9]], 4);
    }
    this.solid(KERB).lathe(0, 1.55, 0, [[r * 0.9, 0], [r * 1.1, 0.02], [r * 1.1, 0.24], [r * 0.86, 0.26]], 20);
    this.solid(METAL).lathe(0, 1.8, 0, [[r * 0.86, 0], [r * 0.82, r * 0.24], [r * 0.66, r * 0.46], [r * 0.38, r * 0.61], [0, r * 0.67]], 20);
    this.solid(STONE).lathe(0, 1.8 + r * 0.64, 0, [[0.24, 0], [0.24, 0.24], [0, 0.42]], 8);
  }

  /** Four-storey relay exchange with a calm, empty roof under the ring. */
  relay(wall: RGB): void {
    const h = 4.2;
    this.block(0, 0, 0, 3.6, h, 3.4, { floors: 4, bays: 6, side: 5, wall, slab: wall, occupied: 0.72, order: 0.02, band: 0.34, pier: 0.15, deep: 0.17 });
    this.roof(0, h, 0, 3.6, 3.4, ROOF, wall);
    this.solid(KERB, 0.8).lathe(0, h + 0.02, 0, [[1.18, 0], [1.18, 0.1], [0, 0.101]], 24);
    this.solid(METAL, 0.9).lathe(0, h + 0.11, 0, [[0.95, 0], [0.86, 0.09], [0.36, 0.15]], 24);
    this.solid(METAL).lathe(0, h + 0.2, 0, [[0.32, 0], [0.2, 0.3], [0.08, 0.38], [0.06, 1.4], [0, 1.44]], 10);
    this.light(PALE).lathe(0, h + 1.15, 0, [[0.11, 0], [0.11, 0.1]], 8);
    for (const x of [-1.35, 1.35]) { this.solid(METAL, 0.85).box(x, h + 0.05, -1.25, 0.5, 0.28, 0.42); this.solid(RIB, 0.7).disc(x, h + 0.335, -1.25, 0.14, 8); }
    this.solid(METAL, 0.8).box(0, h + 0.05, -1.4, 2.2, 0.08, 0.1);
    this.door(0, 1.79, 0.8);
  }

  /** The broadcast exchange: a stepped drum on a ribbed foundation, and the lattice mast. */
  hub(): void {
    const top = 14.4, h = 2.75;
    this.solid(PAVE, 0.95).lathe(0, 0, 0, [[3.05, 0], [3.05, 0.1], [0, 0.101]], 28);
    this.solid(OFFICE, 0.85).lathe(0, 0.1, 0, [[2.46, 0], [2.46, 0.42]], 28);
    const drum = (r: number, y: number, hh: number, n: number, occupied: number, keep: number): void => { // faceted glazing around a drum
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, mid = (a0 + a1) / 2;
        if (i % keep === 0) this.light(WARM[4], 0, true); else if (this.dice.next() < occupied) this.light(this.dice.pick(WARM.slice(0, 4)), this.dice.range(0, 0.06)); else this.solid(GLASS);
        this.m.quad([Math.cos(a0) * r, y, Math.sin(a0) * r], [Math.cos(a1) * r, y, Math.sin(a1) * r], [Math.cos(a1) * r, y + hh, Math.sin(a1) * r], [Math.cos(a0) * r, y + hh, Math.sin(a0) * r], [Math.cos(mid), 0, Math.sin(mid)]);
      }
    };
    drum(2.36, 0.5, 0.86, 28, 0.5, 5);
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; this.solid(OFFICE, 0.95).lathe(Math.cos(a) * 2.5, 0.1, Math.sin(a) * 2.5, [[0.05, 0], [0.045, 1.28]], 4); }
    this.solid(KERB).lathe(0, 1.35, 0, [[2.4, 0], [2.66, 0.02], [2.66, 0.17], [2.58, 0.17], [2.56, 0.1], [0, 0.101]], 32);
    this.solid(OFFICE).lathe(0, 1.45, 0, [[1.8, 0], [1.8, 0.3]], 24); drum(1.76, 1.75, 0.34, 24, 0.7, 4);
    this.solid(OFFICE).lathe(0, 2.08, 0, [[1.76, 0], [1.9, 0.02], [1.9, 0.16], [1.8, 0.17], [0, 0.171]], 28);
    this.solid(METAL, 0.8).lathe(0, 2.24, 0, [[1.3, 0], [1.3, 0.32], [1.2, 0.36], [0, 0.5]], 16);
    for (let i = 0; i < 5; i++) { const a = 2.2 + i * 0.5; this.solid(METAL, 0.9).box(Math.cos(a) * 2.15, 1.47, Math.sin(a) * 2.15, 0.34, 0.2, 0.3); }
    const leg = (i: number, t: number): V3 => {
      const a = (i / 3) * Math.PI * 2 + 0.3, r = 1.1 * (1 - t) ** 1.35 + 0.11;
      return [Math.cos(a) * r, h + (top - h) * t, Math.sin(a) * r];
    };
    for (let i = 0; i < 3; i++) {
      this.solid(METAL, 1.12).tube([0, 0.15, 0.3, 0.5, 0.75, 1].map((t) => leg(i, t)), 0.075, 6);
      for (let k = 0; k < 9; k++) { this.solid(METAL).tube([leg((i + k) % 3, k / 9.5), leg((i + k + 1) % 3, (k + 1) / 9.5)], 0.03, 4); this.m.tube([leg(i, (k + 1) / 9.5), leg((i + 1) % 3, (k + 1) / 9.5)], 0.022, 4); }
    }
    for (const [y, r] of [[6.4, 0.95], [10.0, 0.62], [12.6, 0.42]] as Array<[number, number]>) {
      this.solid(METAL, 0.85).lathe(0, y, 0, [[r * 0.4, 0], [r, 0.02], [r, 0.08], [r * 0.4, 0.081]], 16); this.m.lathe(0, y + 0.3, 0, [[r, 0], [r, 0.025]], 16);
    }
    this.dish(0.95, 8.4, 0.35, 0.72, 0.95); this.dish(-0.55, 11.2, 0.35, 0.46, -0.7);
    this.solid(IVORY).lathe(0, top, 0, [[0.1, 0], [0.05, 0.66], [0, 0.68]], 6);
    // Equipment cabin and a service rail.
    this.solid(OFFICE).box(3.25, 0, 2.1, 1.1, 0.74, 0.9); this.solid(ROOF).box(3.25, 0.74, 2.1, 1.18, 0.05, 0.98); this.solid(RIB).box(3.1, 0, 2.555, 0.28, 0.6, 0.02);
    for (let i = 0; i < 5; i++) this.solid(METAL).box(-2.1 + i * 0.7, 0, 2.75, 0.025, 0.34, 0.025);
    this.solid(METAL).box(-0.7, 0.33, 2.75, 2.85, 0.025, 0.025);
  }
  dish(x: number, y: number, z: number, r: number, yaw: number): void { dish(this.solid(IVORY), x, y, z, r, yaw); }

  /** The landmark: a glazed podium and lobby, ribbon-window wards, a stair tower, roof plant and helipad, and one big H no palm can hide. */
  hospital(): void {
    const m = this.m, wz = -0.75, front = wz + 1.74; // ward block centre and face
    this.block(0, 1.98, wz, 6.1, 4.4, 3.3, { floors: 5, bays: 15, side: 8, wall: METAL, slab: IVORY, posts: false, occupied: 0.8, order: -0.18, band: 0.44, deep: 0.17 });
    this.solid(RIB).box(0, 1.84, wz, 5.9, 0.16, 3.1); // shadow gap between podium and wards
    this.roof(0, 6.38, wz, 6.1, 3.3, ROOF, IVORY);
    // Podium: taller, more glass, slim piers.
    this.block(0, 0, 0.55, 6.6, 1.85, 4.1, { floors: 2, bays: 11, side: 7, wall: IVORY, occupied: 0.95, order: -0.36, band: 0.30, pier: 0.10, deep: 0.17 });
    this.roof(0, 1.85, 0.55, 6.6, 4.1, ROOF, IVORY);
    this.planter(-1.9, 1.88, 1.9, 2.4, 0.26, 7); this.planter(1.0, 1.88, 1.9, 1.7, 0.26, 5);
    // Stair tower with one faint window per landing.
    this.solid(STONE, 1.02, Kind.Concrete).box(2.45, 0, front - 0.12, 0.86, 7.05, 0.62); this.solid(ROOF).box(2.45, 7.05, front - 0.12, 0.92, 0.05, 0.68);
    for (let i = 0; i < 6; i++) this.glazing(2.45, 2.25 + i * 0.78, front + 0.195, 0.2, 0.46, 0, 1, 1, -0.12);
    // Lobby, two storeys of glass.
    this.solid(RIB, 1.1).box(-0.4, 0, 2.66, 2.5, 1.24, 0.42);
    this.glazing(-0.4, 0.05, 2.875, 2.36, 1.10, 0, 5, 1, -0.5); for (const s of [1, 3]) this.glazing(-0.4 + (s === 1 ? 1.255 : -1.255), 0.05, 2.68, 0.34, 1.10, s, 1, 1, -0.5);
    this.solid(METAL); for (let i = 0; i <= 5; i++) m.box(-1.58 + i * 0.472, 0.05, 2.885, 0.035, 1.10, 0.03);
    m.box(-0.4, 0.62, 2.885, 2.36, 0.04, 0.03);
    // Drop-off canopy: a thin roof on slim columns, lit from its own fittings.
    this.solid(IVORY).box(-0.4, 1.36, 3.72, 3.4, 0.10, 1.75); this.solid(ROOF).box(-0.4, 1.46, 3.72, 3.26, 0.015, 1.6);
    this.solid(RIB).box(-0.4, 1.34, 3.72, 3.44, 0.03, 1.79);
    this.light([0.74, 0.55, 0.34], -0.5).quad([-2.05, 1.335, 2.9], [1.25, 1.335, 2.9], [1.25, 1.335, 4.55], [-2.05, 1.335, 4.55], [0, -1, 0]);
    for (let i = 0; i < 4; i++) this.light(WARM[1], -0.5).box(-1.6 + i * 0.8, 1.325, 4.40, 0.16, 0.03, 0.1);
    for (const x of [-1.9, -0.4, 1.1]) this.solid(METAL).lathe(x, 0, 4.42, [[0.05, 0], [0.045, 1.36]], 8);
    this.light([0.86, 0.17, 0.12], -0.5).box(-1.35, 1.385, 4.605, 1.1, 0.055, 0.015); // emergency lettering, too small to read, right where it belongs
    this.solid(PAVE, 1.06).box(-0.4, 0, 3.3, 2.9, 0.03, 1.3);
    this.planter(-2.75, 0, 3.05, 1.05, 0.3, 4); this.planter(2.1, 0, 3.05, 1.3, 0.3, 5);
    this.solid(METAL); for (let i = 0; i < 4; i++) m.lathe(-1.75 + i * 0.9, 0, 4.72, [[0.035, 0], [0.035, 0.2], [0, 0.21]], 6);
    // H sign on the left of the front parapet, on its own small frame.
    this.solid(RIB, 0.9).box(-2.0, 6.42, front - 0.05, 1.62, 1.62, 0.09);
    this.solid(METAL); for (const x of [-2.6, -1.4]) { m.box(x, 6.4, front - 0.3, 0.05, 1.3, 0.05); m.tube([[x, 7.5, front - 0.1], [x, 6.45, front - 0.75]], 0.022, 4); }
    this.light(PALE, -0.42, true);
    for (const [x, y, w, h] of [[-2.46, 6.60, 0.27, 1.24], [-1.54, 6.60, 0.27, 1.24], [-2.0, 7.10, 0.7, 0.25]]) m.box(x, y, front, w, h, 0.05);
    // Roof plant behind louvres, air handlers, and the receiver the route ends at.
    this.solid(OFFICE, 0.95).box(0, 6.4, -1.1, 1.5, 0.85, 1.3); this.solid(ROOF).box(0, 7.25, -1.1, 1.56, 0.04, 1.36);
    this.solid(RIB); for (let i = 0; i < 6; i++) m.box(0, 6.5 + i * 0.12, -0.445, 1.3, 0.045, 0.02);
    for (let i = 0; i < 3; i++) { this.solid(METAL, 0.92).box(-1.35 - i * 0.52, 6.45, -1.75, 0.4, 0.26, 0.6); this.solid(RIB, 0.7).disc(-1.35 - i * 0.52, 6.715, -1.75, 0.15, 8); }
    this.solid(METAL, 0.85).box(-1.6, 6.45, -1.2, 1.5, 0.13, 0.15);
    this.solid(METAL).lathe(0, 7.29, -1.1, [[0.26, 0], [0.2, 0.1], [0.06, 0.16], [0.045, 0.9]], 10);
    // Helipad on a raised deck.
    this.solid(METAL, 0.8); for (let i = 0; i < 4; i++) m.box(2.02 + Math.cos(i * 1.571 + 0.785) * 0.7, 6.4, wz - 0.55 + Math.sin(i * 1.571 + 0.785) * 0.7, 0.07, 0.3, 0.07);
    const pad: V3 = [2.02, 6.70, wz - 0.55];
    this.solid(ROOF, 0.78).lathe(pad[0], pad[1], pad[2], [[1.0, 0], [1.02, 0.07], [0, 0.071]], 28);
    this.solid(LINE, 1, Kind.Plaster).lathe(pad[0], pad[1] + 0.073, pad[2], [[0.82, 0], [0.75, 0.002]], 28);
    this.solid(LINE, 1, Kind.Plaster);
    for (const [x, w, d] of [[-0.22, 0.1, 0.66], [0.22, 0.1, 0.66], [0, 0.36, 0.1]]) m.quad([pad[0] + x - w / 2, pad[1] + 0.078, pad[2] - d / 2], [pad[0] + x + w / 2, pad[1] + 0.078, pad[2] - d / 2], [pad[0] + x + w / 2, pad[1] + 0.078, pad[2] + d / 2], [pad[0] + x - w / 2, pad[1] + 0.078, pad[2] + d / 2], [0, 1, 0]);
  }

  // Homes. Three shapes, turned and tinted, never a row of the same thing.
  /** L-shaped home around a small walled courtyard. */
  courtyard(wall: RGB, roofColor: RGB): void {
    roofColor = roofColor === METAL ? SHEET : TILE;
    this.solid(wall).box(-0.2, 0, -0.65, 2.8, 1.15, 1.3); this.solid(wall, 0.94).box(-1.05, 0, 0.55, 1.1, 1.0, 1.15);
    this.solid(KERB, 0.78).box(-0.2, 1.12, -0.65, 3.02, 0.05, 1.52); this.solid(roofColor).gable(-0.2, 1.165, -0.65, 3.1, 0.40, 1.62);
    this.roof(-1.05, 1.0, 0.55, 0.95, 1.0, ROOF, wall);
    this.solid(wall, 0.86).box(0.45, 0, 1.12, 1.9, 0.36, 0.09); this.solid(wall, 0.86).box(1.36, 0, 0.55, 0.09, 0.36, 1.2);
    this.solid(DRY).prism(rounded(0.45, 0.5, 1.7, 1.05, 0.1, 1), 0.02, 0.03); this.bush(1.12, 0.03, 0.95, 0.17); this.bush(0.1, 0.03, 0.92, 0.13, 1.1); this.tank(-1.45, -1.5);
    this.panes([[0.12, 0.34, 0.004], [0.78, 0.34, 0.004]], 0.36, 0.36); this.panes([[-1.05, 0.34, 1.13]], 0.42, 0.34);
    this.solid(CLAY, 0.72).box(-0.34, 0, 0.0, 0.26, 0.64, 0.03);
    this.solid(roofColor, 0.92).quad([-0.45, 0.94, 0], [1.25, 0.94, 0], [1.25, 0.82, 0.52], [-0.45, 0.82, 0.52], [0, 0.97, 0.22]); this.solid(METAL); for (const x of [-0.4, 0.4, 1.2]) this.m.box(x, 0, 0.48, 0.035, 0.82, 0.035);
  }
  /** Two homes under one long roof. */
  duplex(wall: RGB, roofColor: RGB, solar: boolean): void {
    roofColor = roofColor === METAL ? SHEET : TILE;
    this.solid(wall).box(-0.72, 0, 0, 1.42, 1.5, 1.6); this.solid(wall, 0.88).box(0.72, 0, 0.12, 1.42, 1.5, 1.6);
    this.solid(roofColor).gable(0, 1.5, 0.03, 3.1, 0.62, 2.15);
    this.solid(KERB, 0.74).box(0, 1.455, 0.05, 3.04, 0.045, 2.1);
    if (solar) this.panel(-0.75, 1.5, 0.03, 1.15, 0.62, 2.15);
    this.panes([[-1.05, 0.28, 0.815], [1.05, 0.28, 0.935], [-1.05, 0.92, 0.815], [1.05, 0.92, 0.935], [-0.42, 0.92, 0.815], [0.42, 0.92, 0.935]], 0.32, 0.30);
    for (const [x, z] of [[-0.42, 0.82], [0.42, 0.94]]) { this.solid(CLAY, 0.66).box(x, 0, z, 0.26, 0.62, 0.03); this.solid(SHEET, 0.9).box(x, 0.70, z + 0.16, 0.5, 0.03, 0.34); }
    this.solid(CLAY, 0.9).box(1.05, 1.7, -0.3, 0.2, 0.52, 0.2); this.solid(BASE).box(1.05, 2.22, -0.3, 0.12, 0.02, 0.12); this.tank(1.55, -0.6);
  }
  private panel(x: number, y0: number, z: number, w: number, h: number, d: number): void {
    const hd = d / 2, p = (t: number, sx: number): V3 => [x + sx * w / 2, y0 + h * (1 - t) + 0.035, z + hd * t + 0.02];
    this.solid(SOLAR).quad(p(0.18, -1), p(0.18, 1), p(0.78, 1), p(0.78, -1), [0, 0.87, 0.5]);
  }
  /** House windows: small, set in a painted surround with a sill, warm when someone is home. */
  private panes(list: Array<[number, number, number]>, w: number, h: number): void {
    for (const [x, y, z] of list) {
      this.solid(KERB, 0.82).box(x, y - 0.035, z + 0.02, w + 0.1, 0.04, 0.09); this.solid(KERB, 0.74).box(x, y + h, z + 0.012, w + 0.08, 0.035, 0.05);
      this.glazing(x, y, z + 0.004, w, h, 0, 1, this.dice.next() < 0.3 ? 0 : 1, this.dice.range(-0.04, 0.1));
    }
  }
  /** Rainwater tank, as beside most houses here. */
  tank(x: number, z: number): void { this.solid([0.36, 0.42, 0.36]).lathe(x, 0, z, [[0.17, 0], [0.17, 0.36], [0.06, 0.43], [0, 0.44]], 10); }
  /** Flat-roofed corner shop with a striped awning and a glowing front. */
  shop(wall: RGB): void {
    this.solid(wall).box(0, 0, 0, 2.4, 1.45, 1.7);
    this.roof(0, 1.45, 0, 2.24, 1.54, ROOF, wall); this.solar(0.2, 1.48, -0.1, 1.3, 1.0, 2); this.solid(METAL, 0.9).box(-0.8, 1.48, -0.3, 0.36, 0.22, 0.4); this.solid(RIB, 0.7).disc(-0.8, 1.705, -0.3, 0.12, 8);
    this.solid(RIB).box(-0.225, 0.08, 0.86, 1.62, 0.80, 0.03); this.glazing(-0.225, 0.12, 0.88, 1.55, 0.72, 0, 3, 1, 0.1);
    this.solid(CLAY, 0.7).box(0.86, 0, 0.87, 0.32, 0.84, 0.05);
    for (let i = 0; i < 6; i++) { // awning
      const a = -1.1 + i * 0.29, b = a + 0.29;
      this.solid(i % 2 ? STONE : CLAY, 1, Kind.Plaster).quad([a, 1.14, 0.86], [b, 1.14, 0.86], [b, 0.94, 1.34], [a, 0.94, 1.34], [0, 0.89, 0.45]); this.m.quad([a, 0.88, 1.34], [b, 0.88, 1.34], [b, 0.94, 1.34], [a, 0.94, 1.34], [0, 0, 1]);
    }
  }
  /** Street trees in three habits: a broad flat-topped thorn tree, a rounded marula and a looser, taller one. */
  tree(x: number, z: number, s = 1): void {
    const D = this.dice, tone = D.range(0.88, 1.14), habit = Math.floor(D.next() * 3), h = [1.12, 1.0, 1.34][habit] * s, m = this.m;
    m.frame(x, 0.18, z, D.range(0, 6));
    this.trunk(s, h);
    const lobes: Array<Array<[number, number, number, number, number]>> = [ // x, height, z, radius, thickness
      [[0.05, 1.12, 0, 0.62, 0.20], [-0.46, 1.02, 0.18, 0.42, 0.16], [0.50, 1.04, -0.2, 0.44, 0.17], [0.12, 0.98, 0.46, 0.36, 0.14]],
      [[0, 1.22, 0, 0.56, 0.44], [-0.36, 1.02, 0.14, 0.38, 0.30], [0.36, 1.06, -0.16, 0.40, 0.32]],
      [[0.06, 1.16, 0, 0.44, 0.40], [-0.30, 0.92, 0.12, 0.34, 0.24], [0.34, 0.98, 0.10, 0.32, 0.26], [0.02, 0.86, -0.34, 0.30, 0.22]],
    ];
    for (const [lx, ly, lz, r, t] of lobes[habit]) this.leaves(lx * s * D.range(0.85, 1.15), h * ly, lz * s * D.range(0.85, 1.15), r * s * D.range(0.9, 1.1), t * s, Math.round(10 + r * 15), 0.088 * s, tone * D.range(0.92, 1.08));
  }
  trunk(s: number, h: number): void {
    const m = this.solid(TRUNK);
    m.lathe(0, 0, 0, [[0.085 * s, 0], [0.055 * s, 0.12 * s], [0.045 * s, h * 0.62]], 6);
    m.tube([[0, h * 0.5, 0], [-0.32 * s, h * 0.96, 0.12 * s]], 0.026 * s, 4); m.tube([[0, h * 0.52, 0], [0.34 * s, h * 0.98, -0.12 * s]], 0.026 * s, 4); m.tube([[0, h * 0.56, 0], [0.06 * s, h * 1.05, 0]], 0.03 * s, 4);
  }
  lamp(x: number, z: number, district: number, order: number, dx: number, dz: number, soft = false): void {
    this.at(x, z, district, order);
    this.solid(RIB, 1.2).lathe(0, 0, 0, [[0.05, 0], [0.028, 0.1], [0.02, 1.32]], 4);
    this.m.tube([[0, 1.31, 0], [dx * 0.45, 1.38, dz * 0.45]], 0.02, 4);
    this.m.box(dx * 0.5, 1.365, dz * 0.5, dx ? 0.22 : 0.1, 0.035, dx ? 0.1 : 0.22);
    this.light(WARM[1]).box(dx * 0.5, 1.345, dz * 0.5, dx ? 0.18 : 0.08, 0.022, dx ? 0.08 : 0.18);
    const p = this.pools;
    p.frame(x + dx * 0.6, 0.235, z + dz * 0.6);
    p.paint(soft ? [0.26, 0.17, 0.085] : [0.46, 0.30, 0.15], 1, this.lit(), 0.3).disc(0, 0, 0, soft ? 1.15 : 1.75, 18, 0);
  }
  /** Raised block: a slim kerb and the pavement inside it. */
  pad(x0: number, x1: number, z0: number, z1: number, r: number, top: RGB): void {
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    this.solid(KERB, 0.9).prism(rounded(x, z, w, d, r, 4), 0, 0.15);
    this.solid(top).prism(rounded(x, z, w - 0.18, d - 0.18, Math.max(0.1, r - 0.09), 4), 0.15, 0.03);
  }
  bench(x: number, z: number, yaw: number): void {
    this.at(x, z, District.Middle, 0.5, yaw);
    this.solid(OCHRE).box(0, 0.18, 0, 0.9, 0.06, 0.3); this.solid(OCHRE).box(0, 0.24, -0.14, 0.9, 0.2, 0.05);
    for (const k of [-0.34, 0.34]) this.solid(RIB).box(k, 0, 0, 0.06, 0.18, 0.26);
  }
  parked(x: number, z: number, yaw: number, paint: RGB): void {
    this.m.frame(x, 0.024, z, yaw); this.district = District.Ground;
    carBody((c, k) => this.solid(c, 1, k), paint);
  }
}

export const cross = (m: MeshData, x: number, z: number, along: boolean): void => {
  const flat = (w: number, d: number, a: number, c: number): void => m.quad([a - w / 2, 0.026, c - d / 2], [a + w / 2, 0.026, c - d / 2], [a + w / 2, 0.026, c + d / 2], [a - w / 2, 0.026, c + d / 2], [0, 1, 0]);
  for (let k = 0; k < 8; k++) if (along) flat(0.13, 0.66, x - 0.875 + k * 0.25, z); else flat(0.66, 0.13, x, z - 0.875 + k * 0.25);
};

/** `joined`: the city is the middle of a larger board (GrandPlan), so it brings no edge of its own and opens a boulevard to the river. */
export function buildCity(joined = false): CityMeshes {
  const b = new Builder(), m = b.m, D = District, T = Turn;
  // Board: graphite edge, one bevel, a narrow metal lip, matte top.
  m.frame(0, 0, -1.2);
  if (!joined) {
    b.solid(BASE).prism(rounded(0, 0, 42.4, 28.8, 1.3), -1.35, 0.85, rounded(0, 0, 43, 29.4, 1.5));
    b.solid(METAL, 0.9).prism(rounded(0, 0, 43, 29.4, 1.5), -0.5, 0.16);
    b.solid(BASE, 1.35).prism(rounded(0, 0, 42.8, 29.2, 1.45), -0.34, 0.36, rounded(0, 0, 42.2, 28.6, 1.2), 0.9);
  }
  b.solid(STREET).prism(rounded(0, 0, 42, 28.4, 1.15), 0, 0.02, undefined, 1);
  m.frame(0, 0, 0);
  // Raised blocks with rounded kerbs. Streets are what is left between them, so the road bends around the square.
  const pad = b.pad.bind(b);
  pad(-19.4, 19.4, -15, -5.3, 1.0, PAVE); pad(-19.4, -7, -3.2, 3.2, 1.0, PAVE); pad(-5, 5, -3.2, 3.2, 2.2, PAVE); pad(7, 19.4, -3.2, 3.2, 1.0, PAVE);
  pad(-19.4, -7, 5.3, 12.6, 1.0, EARTH); pad(-5, 5, 5.3, 12.6, 1.6, GRASS); pad(7, 19.4, 5.3, 12.6, 1.0, EARTH);
  // Gardens behind the front homes.
  for (const x of [-13.2, 13.2]) b.solid(GRASS).prism(rounded(x, 8.95, 11.2, 1.0, 0.3), 0.18, 0.02);
  // Road paint: centre dashes, stop lines and four crossings that lead to real footpaths.
  b.solid(LINE, 0.80, Kind.Asphalt);
  for (let x = -19.5; x <= 19.6; x += 1.5) if (Math.abs(Math.abs(x) - 6) > 1.9) for (const z of [-4.25, 4.25]) m.box(x, 0.012, z, 0.72, 0.014, 0.045);
  for (const x of [-6, 6]) for (let z = -1.6; z <= 2; z += 1.6) m.box(x, 0.012, z, 0.045, 0.014, 0.72);
  for (const x of [-6, 6]) for (let z = 6.9; z <= 12; z += 1.6) m.box(x, 0.012, z, 0.045, 0.014, 0.72);
  b.solid(LINE, 0.95, Kind.Asphalt);
  for (const x of [-6, 6]) cross(m, x, 5.75, true);
  cross(m, -4.2, 4.25, false); cross(m, 4.2, -4.25, false);
  // Drop-off loop in front of the hospital, and a service lane to the exchange.
  b.solid(STREET, 1.05).prism(rounded(7.6, -6.35, 5.4, 2.3, 1.1), 0.12, 0.075); b.solid(KERB).prism(rounded(7.6, -5.75, 2.4, 0.55, 0.27), 0.15, 0.1);
  b.solid(STREET, 1.05).prism(joined ? rounded(-3.6, -10.15, 1.8, 9.9, 0.2) : rounded(-5.2, -8.0, 0.95, 5.2, 0.2), 0.12, 0.075);

  // Back row, left to right: exchange as the left peak, a low valley for the middle palm, hospital, tower.
  b.at(-17.5, -12.3, D.Left, T.Offices + 0.16); b.office(3.3, 6.6, 3.2, OFFICE, 6, 4, 3, "solar");
  b.at(-13.5, -13.0, D.Left, T.Offices + 0.1); b.terraces(2.9, 5.0, 2.8, [0.50, 0.55, 0.60], 2);
  b.at(HUB_TOP[0], HUB_TOP[2], D.Hub, 0.1); b.hub();
  b.at(-17.3, -7.5, D.Left, T.Offices + 0.05); b.terraces(3.4, 3.1, 3.0, KERB, 2);
  b.at(-13.0, -7.5, D.Left, T.Offices); b.office(3.0, 2.7, 2.6, STONE, 2, 3, 3, "garden");
  b.at(0, -8, D.Middle, T.Relay); b.relay(OFFICE);
  b.at(-0.3, -12.9, D.Middle, T.Offices + 0.12); b.hall(1.75);
  // On the larger board these two step aside, so the boulevard runs through and the river shows behind the square.
  if (joined) b.at(23.0, -12.5, D.Right, T.Offices + 0.05); else b.at(-3.9, -13.4, D.Middle, T.Offices + 0.05);
  b.office(2.3, 3.6, 2.2, STONE, 3, 2, 2, "solar");
  if (joined) b.at(25.1, -12.6, D.Right, T.Offices + 0.08); else b.at(3.3, -13.2, D.Middle, T.Offices + 0.08);
  b.office(1.9, 2.8, 2.2, CLAY, 2, 2, 2, "plant");
  b.at(8, -11.5, D.Hospital, 0.55); b.hospital();
  b.at(17.4, -12.2, D.Right, T.Offices); b.tower();
  b.at(13.4, -13.2, D.Right, T.Offices + 0.1); b.office(2.6, 4.6, 2.5, OFFICE, 4, 3, 3, "plant");
  b.at(13.9, -7.7, D.Right, T.Offices + 0.02); b.office(2.9, 2.6, 2.6, IVORY, 2, 3, 3, "solar");
  b.at(17.9, -7.6, D.Right, T.Offices + 0.12); b.terraces(2.7, 3.2, 2.7, STONE, 2);
  // Middle row: relay exchanges with quiet neighbours, and the square between the hands.
  b.at(-12, 0, D.Left, T.Relay); b.relay(OFFICE);
  b.at(-17.2, -1.4, D.Left, T.Offices + 0.04); b.office(3.0, 2.9, 2.4, OCHRE, 2, 3, 2, "solar");
  b.at(-17.2, 1.9, D.Left, T.Homes - 0.05); b.shop(STONE);
  b.at(-8.5, -0.5, D.Left, T.Offices); b.terraces(1.9, 2.3, 3.2, STONE, 2);
  b.at(12, 0, D.Right, T.Relay); b.relay(OFFICE);
  b.at(17.0, -1.3, D.Right, T.Offices + 0.04); b.terraces(3.2, 2.8, 2.6, STONE, 2);
  b.at(17.0, 2.0, D.Right, T.Homes - 0.05); b.duplex(OCHRE, METAL, true);
  b.at(8.5, -0.3, D.Right, T.Offices); b.office(1.9, 2.4, 3.0, CLAY, 2, 2, 3, "solar");

  // Civic square: two courses of stone, a low basin, benches and planting.
  b.at(0, 0, D.Middle, T.Fountain);
  for (const [r, c, y] of [[3.05, PAVE, 0], [2.55, KERB, 0.012], [2.1, PAVE, 0.024]] as Array<[number, RGB, number]>) b.solid(c).lathe(0, 0, 0, [[r, 0], [r, 0.03 + y], [0, 0.031 + y]], 32);
  b.solid(KERB).lathe(0, 0.06, 0, [[1.62, 0], [1.62, 0.3], [1.38, 0.32], [1.36, 0.16]], 28);
  b.solid([0.20, 0.31, 0.34], 1, Kind.Glass).disc(0, 0.25, 0, 1.37, 24, 0.9);
  b.solid(KERB, 1.1).lathe(0, 0.2, 0, [[0.34, 0], [0.14, 0.14], [0.5, 0.26], [0.46, 0.32], [0, 0.3]], 14);
  for (const [x, z] of [[-3.75, -1.9], [3.75, -1.9], [-3.75, 1.9], [3.75, 1.9]]) b.tree(x, z, 0.95);
  b.at(0, 0, D.Middle, 0.5); b.planter(-3.65, 0, 0, 0.7, 1.7, 4); b.planter(3.65, 0, 0, 0.7, 1.7, 4);
  b.bench(-1.5, 2.55, Math.PI + 0.3); b.bench(1.5, 2.55, Math.PI - 0.3);

  // Front left: courtyard homes. Front right: a corner shop and a stepped terrace.
  const home = (x: number, z: number, d: number, order: number, yaw: number): void => b.at(x, z, d, T.Homes + order, yaw);
  home(-17.4, 7.2, D.Left, 0.10, 0); b.courtyard(STONE, CLAY);
  home(-13.2, 7.0, D.Left, 0.05, 0); b.duplex(OCHRE, METAL, true);
  home(-9.1, 7.1, D.Left, 0, 0.0); b.shop(STONE);
  home(-17.2, 11.0, D.Left, 0.16, 0); b.duplex([0.66, 0.58, 0.50], CLAY, false);
  home(-13.1, 10.9, D.Left, 0.13, 0); b.courtyard(OCHRE, METAL);
  home(-9.0, 10.9, D.Left, 0.08, 0); b.courtyard([0.70, 0.62, 0.54], CLAY);
  home(9.1, 7.1, D.Right, 0, 0); b.shop(OCHRE);
  home(13.2, 7.1, D.Right, 0.05, 0); b.courtyard(STONE, METAL);
  home(17.3, 7.0, D.Right, 0.1, 0); b.duplex([0.66, 0.58, 0.50], CLAY, true);
  home(9.1, 10.9, D.Right, 0.08, 0); b.duplex(STONE, METAL, true);
  home(13.0, 11.0, D.Right, 0.13, 0); b.duplex(OCHRE, CLAY, false);
  home(17.2, 10.9, D.Right, 0.16, 0); b.courtyard(STONE, CLAY);
  for (const [x, z, s] of [[-15.3, 8.9, 1.05], [-11.2, 9.0, 0.95], [-7.7, 8.9, 0.9], [-19.0, 9.0, 0.9], [7.7, 8.9, 0.95], [11.1, 9.0, 1.05], [15.2, 8.9, 0.95], [19.0, 9.0, 0.9]]) b.tree(x, z, s);

  // Pocket park: a shaded pavilion, one path and dry-grass planting. The quietest place on the board.
  m.frame(0, 0, 0);
  b.district = D.Middle;
  b.solid(DRY).prism(rounded(2.7, 9.0, 3.2, 5.4, 0.8), 0.18, 0.02); b.solid(PAVE, 1.1).prism(rounded(0, 8.95, 1.1, 7.0, 0.2), 0.18, 0.03);
  b.solid(PAVE, 1.1).prism(rounded(-1.9, 8.9, 3.4, 2.9, 0.3), 0.18, 0.035);
  b.at(-2.0, 8.9, D.Middle, T.Homes + 0.1);
  for (const x of [-1.2, 1.2]) for (const z of [-0.85, 0.85]) b.solid(METAL).lathe(x, 0.03, z, [[0.07, 0], [0.055, 1.25]], 5);
  b.light([0.70, 0.52, 0.32]).quad([-1.15, 1.26, -0.8], [1.15, 1.26, -0.8], [1.15, 1.26, 0.8], [-1.15, 1.26, 0.8], [0, -1, 0]);
  b.solid(OCHRE, 0.8).box(0, 1.24, 0.98, 2.5, 0.05, 0.05); for (const x of [-0.8, 0, 0.8]) b.light(WARM[1]).box(x, 1.22, 0.4, 0.14, 0.03, 0.14);
  b.solid(TILE).quad([-1.55, 1.3, 1.15], [0, 1.62, 1.15], [0, 1.62, -1.15], [-1.55, 1.3, -1.15]); b.solid(TILE).quad([0, 1.62, 1.15], [1.55, 1.3, 1.15], [1.55, 1.3, -1.15], [0, 1.62, -1.15]);
  b.solid(CLAY, 0.8).face([-1.55, 1.3, 1.15], [1.55, 1.3, 1.15], [0, 1.62, 1.15], [0, 0, 1]); b.solid(CLAY, 0.8).face([-1.55, 1.3, -1.15], [1.55, 1.3, -1.15], [0, 1.62, -1.15], [0, 0, -1]);
  b.solid(OCHRE).box(0, 0.03, 0, 1.5, 0.22, 0.5);
  for (let i = 0; i < 16; i++) { b.at(2.7 + b.dice.range(-1.3, 1.3), 9 + b.dice.range(-2.4, 2.4), D.Middle, 0.5); b.bush(0, 0, 0, b.dice.range(0.13, 0.26), b.dice.range(0.8, 1.25)); }
  for (const [x, z, s] of [[-3.9, 6.6, 0.95], [-3.7, 11.6, 1.05], [2.4, 7.4, 1.0], [3.4, 10.8, 1.15]]) b.tree(x, z, s);
  // Trees on the hospital approach and quiet corners.
  for (const [x, z, s] of [[2.9, -6.2, 0.85], [11.4, -6.2, 0.85], [-15.2, -9.9, 0.8], [-10.6, -6.4, 0.85], [15.9, -9.9, 0.75], [-14.6, 2.3, 0.8], [14.6, 2.4, 0.8], [-7.7, 2.4, 0.75], [7.7, 2.4, 0.75]]) b.tree(x, z, s);

  // Street lamps. They light outward from the hospital, group by group.
  for (let x = -18; x <= 18; x += 4) {
    const d = x < -6 ? D.Left : x > 6 ? D.Right : D.Middle, k = T.Lamps + 0.2 * Math.abs(x - 8) / 26;
    b.lamp(x, 5.6, d, k + 0.03, 0, -1);
    b.lamp(joined && x === -6 ? -2.2 : x + 2, -5.6, x < -8 ? D.Left : x > 4 ? D.Right : D.Middle, k, 0, 1);
  }
  for (const [x, z] of [[-2.5, -2.3], [2.5, -2.3], [-2.5, 2.3], [2.5, 2.3]]) b.lamp(x, z, D.Middle, T.Fountain - 0.06, -Math.sign(x) * 0.7, -Math.sign(z) * 0.7, true);
  // Bus shelter on the main road, and a few parked cars for scale.
  b.at(-1.6, 5.75, D.Middle, T.Lamps + 0.1);
  for (const x of [-0.75, 0.75]) b.solid(METAL).box(x, 0, 0.22, 0.06, 0.95, 0.06);
  b.solid(METAL).box(0, 0.95, 0, 1.8, 0.07, 0.75); b.solid(GLASS, 1.6).box(0, 0.12, 0.24, 1.5, 0.7, 0.04); b.light(WARM[1]).box(0, 0.925, 0.05, 1.4, 0.025, 0.05);
  b.parked(joined ? -20.95 : -6.55, 8.6, Math.PI / 2, OCHRE); b.parked(6.55, 10.4, -Math.PI / 2, IVORY); b.parked(joined ? 20.95 : -5.2, joined ? 1.2 : -8.4, Math.PI / 2, METAL);
  frontFirst(m);
  return { solid: m, pools: b.pools };
}

/** Draws what is nearest a seated player first and the ground last, so hidden surfaces are skipped instead of shaded. */
export function frontFirst(m: MeshData): void {
  const S = 12, v = m.verts, keyed: Array<[number, number]> = [];
  for (let i = 0; i < m.idx.length; i += 3) {
    let x = 0, y = 0, z = 0, top = -9;
    for (let k = 0; k < 3; k++) { const o = m.idx[i + k] * S; x += v[o] / 3; y += v[o + 1] / 3; z += v[o + 2] / 3; top = Math.max(top, v[o + 1]); }
    keyed.push([(top < 0.35 ? 1000 : 0) + Math.sqrt(x * x + (y - 31) * (y - 31) + (z - 60) * (z - 60)), i]);
  }
  keyed.sort((a, b) => a[0] - b[0]);
  const old = m.idx;
  m.idx = [];
  for (const [, i] of keyed) m.idx.push(old[i], old[i + 1], old[i + 2]);
}

/** Dish antenna: a shallow bowl on a short neck, facing `yaw`. */
function dish(m: MeshData, x: number, y: number, z: number, r: number, yaw: number): void {
  const cx = Math.sin(yaw), cz = Math.cos(yaw), rings: Array<[number, number]> = [[0, 0], [0.55, 0.1], [1, 0.36]];
  const p = (a: number, k: number, push: number): V3 => {
    const lx = Math.cos(a) * r * k, ly = Math.sin(a) * r * k;
    return [x + lx * cz + cx * push * r, y + ly + push * r * 0.25, z - lx * cx + cz * push * r];
  };
  for (let k = 0; k < 2; k++) for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, b = ((i + 1) / 12) * Math.PI * 2, [r0, h0] = rings[k], [r1, h1] = rings[k + 1];
    const c = Math.cos((a + b) / 2) * 0.5 * r1, s = Math.sin((a + b) / 2) * 0.5 * r1, l = Math.sqrt(1 + c * c + s * s);
    const n: V3 = [(cx - c * cz) / l, -s / l, (cz + c * cx) / l];
    m.quad(p(a, r0, h0), p(b, r0, h0), p(b, r1, h1), p(a, r1, h1), n);
    m.quad(p(a, r0, h0 - 0.06), p(b, r0, h0 - 0.06), p(b, r1, h1 - 0.03), p(a, r1, h1 - 0.03), [-n[0], -n[1], -n[2]]);
  }
  m.tube([[x, y, z], [x + cx * r * 0.85, y + r * 0.2, z + cz * r * 0.85]], 0.045, 4);
  m.tube([[x - cx * 0.08, y, z - cz * 0.08], [x - cx * r * 0.5, y - r * 0.35, z - cz * r * 0.5]], 0.07, 4);
}
/** The fountain: one low jet and a ring of falling streams. uv.x runs along each stream, so light can travel down it. */
export function buildFountain(): MeshData {
  const m = new MeshData();
  m.paint([1, 1, 1], 1).tube([[0, 0, 0], [0, 0.7, 0], [0, 1.25, 0]], 0.075, 5);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    m.tube([0, 0.2, 0.4, 0.6, 0.8, 1].map((t): V3 => [c * t * 0.98, 1.0 * 4 * (t * 0.86 + 0.08) * (1 - (t * 0.86 + 0.08)) - 0.12 * t, s * t * 0.98]), 0.045, 4);
  }
  return m;
}
/** The one dish that turns. Drawn by CityView on the mast. */
export function buildDish(): MeshData {
  const m = new MeshData();
  dish(m.paint(IVORY, 0, District.Hub + 0.5, LOOSE), 0, 0, 0.55, 0.85, 0);
  m.paint(METAL, 0, District.Hub + 0.5, Kind.Metal + LOOSE).lathe(0, -0.35, 0, [[0.2, 0], [0.16, 0.5]], 8);
  return m;
}

/** A compact, uneven storm: a dark flat body with a lighter crown behind it. */
export function buildCloud(): MeshData {
  const m = new MeshData();
  const layer = (c: RGB, y: number, z: number, list: Array<[number, number, number]>): void => {
    for (const [x, r, lift] of list) {
      const seg = 11, rings = 6, start = m.vertexCount;
      for (let i = 0; i <= rings; i++) {
        const p = (i / rings) * Math.PI, sp = Math.sin(p), cp = Math.cos(p), flat = cp < 0 ? 0.22 : 0.74;
        const k = 0.42 + 0.58 * Math.max(0, (cp + 0.35) / 1.35);
        for (let j = 0; j <= seg; j++) {
          const a = (j / seg) * Math.PI * 2, bump = 1 + 0.07 * Math.sin(a * 3 + x * 5) * sp;
          m.paint([c[0] * k, c[1] * k, c[2] * k], 0, 0.5, LOOSE);
          m.vertex([x + Math.cos(a) * sp * r * bump, y + lift + cp * r * flat, z + Math.sin(a) * sp * r * 0.78 * bump], [Math.cos(a) * sp, cp, Math.sin(a) * sp]);
        }
      }
      for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = start + i * (seg + 1) + j, b = a + seg + 1; m.tri(a, b, b + 1); m.tri(a, b + 1, a + 1); }
    }
  };
  layer([0.56, 0.62, 0.70], 0.35, -0.9, [[-2.2, 1.35, 0.1], [-0.3, 2.0, 0.5], [1.9, 1.5, 0.15]]);
  layer([0.36, 0.42, 0.51], 0, 0.35, [[-3.5, 1.0, 0], [-1.6, 1.65, 0.1], [0.7, 1.4, 0.05], [2.3, 1.15, 0], [3.7, 0.75, 0]]);
  return m;
}

/** Points on a raised curve between two nodes. */
export function arc(from: V3, to: V3, lift: number, steps = 26, bend = 0): V3[] {
  const c: V3 = [(from[0] + to[0]) / 2, Math.max(from[1], to[1]) + lift, (from[2] + to[2]) / 2 + bend], out: V3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), d = t * t;
    out.push([a * from[0] + b * c[0] + d * to[0], a * from[1] + b * c[1] + d * to[1], a * from[2] + b * c[2] + d * to[2]]);
  }
  return out;
}
