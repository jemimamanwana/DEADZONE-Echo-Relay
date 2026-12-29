// Architecture of the larger city: the bridge, the far bank, the market wing and the transit wing. Pure data.
// uv.x works as in CityPlan: district + switch-on order. Orders run along the bridge and from group to group on the far bank,
// so a rising power draws the restoration across the water by itself.
// Size reason: long because it is one flat catalogue of small builders that share the same few helpers.
import { buildVehicle, Builder, frontFirst } from "./CityPlan";
import type { Facade } from "./CityPlan";
import { BASE, CLAY, DRY, GLASS, GRASS, IVORY, KERB, Kind, LEAF, METAL, OCHRE, OFFICE, PAVE, RIB, ROOF, SHEET, SOLAR, STONE, STREET, WARM } from "./Surface";
import { Area, buildBlocks, buildGround, DECK_X, DECK_Z0, deckEnd, deckY, farBank, farEdge, nearBank, WATER_Y } from "./GrandPlan";
import type { Layout, Mass } from "./GrandPlan";
import { MeshData, rounded, STRIDE } from "./MeshData";
import type { RGB, V3 } from "./MeshData";

type Style = "ribbon" | "punch" | "fins" | "balcony";
interface Rise { floors: number; bays: number; side: number; wall: RGB; style: Style; occupied?: number; order?: number }

class Grand extends Builder {
  /** One facade system in four habits: ribbon glazing, punched openings, upright fins, and shaded balconies. */
  rise(x: number, y0: number, z: number, w: number, h: number, d: number, f: Rise): void {
    const { floors, wall, style } = f, base = { floors, wall, occupied: f.occupied || 0.6, order: f.order };
    const how: Facade = style === "ribbon" ? { ...base, bays: f.bays * 2, side: f.side * 2, posts: false, band: 0.42 }
      : style === "fins" ? { ...base, bays: f.bays * 2, side: f.side, pier: 0.07, proud: 0.09, band: 0.24, deep: 0.12 }
      : style === "punch" ? { ...base, bays: f.bays, side: f.side, pier: 0.34, band: 0.48, deep: 0.13 }
      : { ...base, bays: f.bays, side: f.side, pier: 0.16, band: 0.20, deep: 0.16 };
    this.block(x, y0, z, w, h, d, how);
    if (style !== "balcony") return;
    // Balconies: a real slab and a slim balustrade in front of every other pair of bays, in shade under the one above.
    const c = w / f.bays, fh = h / floors, front = z + d / 2 + 0.09;
    for (let k = 1; k < floors; k++) for (let i = 0; i < f.bays; i += 2) {
      const bx = x - w / 2 + (i + 0.5) * c, bw = c * 0.94, y = y0 + k * fh;
      this.solid(wall, 0.92).box(bx, y - 0.06, front + 0.17, bw, 0.06, 0.34);
      this.solid(METAL, 0.72).box(bx, y + 0.19, front + 0.33, bw, 0.02, 0.02); this.solid(GLASS, 1.5).box(bx, y + 0.01, front + 0.33, bw, 0.17, 0.012);
    }
  }
  deck(x: number, y: number, z: number, w: number, d: number, c: RGB = ROOF, lip: RGB = OFFICE): void { this.roof(x, y, z, w - 0.1, d - 0.1, c, lip); }
  /** Smaller tree for the wings and the river. */
  shrub(x: number, z: number, s: number, ground = 0.18): void {
    const D = this.dice, tone = D.range(0.86, 1.14), h = 1.0 * s;
    this.m.frame(x, ground, z, D.range(0, 6)); this.trunk(s * 0.9, h);
    this.leaves(0, h * 1.12, 0, 0.5 * s, 0.32 * s, 16, 0.088 * s, tone); this.leaves(-0.3 * s, h * 0.95, 0.12 * s, 0.34 * s, 0.22 * s, 10, 0.082 * s, tone * 0.95); this.leaves(0.32 * s, h * 0.98, -0.12 * s, 0.34 * s, 0.22 * s, 17, 0.082 * s, tone * 1.05);
  }
  reeds(x: number, z: number, y: number): void {
    const m = this.m; m.frame(x, y, z);
    for (let i = 0; i < 6; i++) {
      const a = this.dice.range(-0.42, 0.42), h = this.dice.range(0.4, 0.75), k = this.dice.range(-0.15, 0.15), dz = this.dice.range(-0.16, 0.16);
      this.solid(i % 3 ? LEAF : DRY, this.dice.range(1, 1.3)).face([a - 0.05, 0, dz], [a + 0.05, 0, dz], [a + k, h, dz], [0, 0.4, 0.9]);
    }
  }
  /** Copies a finished small mesh into this one. */
  stamp(part: MeshData, x: number, y: number, z: number, yaw: number, u: number): void {
    const m = this.m, v = part.verts, base = m.vertexCount; m.frame(x, y, z, yaw);
    for (let o = 0; o < v.length; o += STRIDE) { m.color = [v[o + 6], v[o + 7], v[o + 8]]; m.vertex([v[o], v[o + 1], v[o + 2]], [v[o + 3], v[o + 4], v[o + 5]], u, v[o + 11], 1, v[o + 9]); }
    for (const i of part.idx) m.idx.push(base + i);
  }

  // Far bank.
  /** Two offset shafts with a glass seam, sheared off at different heights. The second peak of the city. */
  landmark(f: Mass, order: number): void {
    const { w, h, d } = f; this.at(f.x, f.z, Area.FarBank, order);
    this.solid(STONE).box(0, 0, 0.1, w + 1.3, 0.7, d + 0.9); this.glazing(0, 0.1, d / 2 + 0.556, w + 0.9, 0.44, 0, 8, 0.8);
    this.deck(0, 0.7, 0.1, w + 1.3, d + 0.9);
    const shaft = (x: number, sw: number, top: number, wall: RGB, z: number, cut: number): void => {
      this.rise(x, 0.7, z, sw, top - 0.7, d - 0.5, { floors: Math.round(top * 0.95), bays: 3, side: 4, wall, style: "fins", occupied: 0.56, order: 0.02 });
      const m = this.m, hw = sw / 2 + 0.05, hd = (d - 0.5) / 2, a = top + (cut > 0 ? 0.15 : 1.25), c = top + (cut > 0 ? 1.25 : 0.15);
      // Sheared crown: a glowing slot under a sloping lid.
      this.glazing(x, top - 0.05, z + hd - 0.02, sw - 0.12, 0.24, 0, 5, 1, 0.16);
      this.solid(wall, 1.05).quad([x - hw, top + 0.18, z + hd], [x + hw, top + 0.18, z + hd], [x + hw, c, z + hd], [x - hw, a, z + hd], [0, 0, 1]);
      this.solid(wall, 0.8).quad([x - hw, top + 0.18, z - hd], [x + hw, top + 0.18, z - hd], [x + hw, c, z - hd], [x - hw, a, z - hd], [0, 0, -1]);
      this.solid(wall, 0.92).quad([x + hw, top + 0.18, z - hd], [x + hw, top + 0.18, z + hd], [x + hw, c, z + hd], [x + hw, c, z - hd], [1, 0, 0]);
      this.m.quad([x - hw, top + 0.18, z - hd], [x - hw, top + 0.18, z + hd], [x - hw, a, z + hd], [x - hw, a, z - hd], [-1, 0, 0]);
      this.solid(SHEET).quad([x - hw, a, z + hd], [x + hw, c, z + hd], [x + hw, c, z - hd], [x - hw, a, z - hd]);

    };
    shaft(-w * 0.27, w * 0.46, h - 1.25, [0.60, 0.58, 0.54], -0.15, -1); shaft(w * 0.27, w * 0.46, h - 3.0, OFFICE, 0.2, 1);
    this.solid(GLASS, 0.9).box(0, 0.7, 0, w * 0.14, h - 3.4, d - 1.0);
    this.planter(-w * 0.55, 0.72, d * 0.4, 0.8, 0.3, 3);
  }
  /** Terraced flats: shaded balconies stepping back, a planted roof. */
  terrace(f: Mass, order: number, wall: RGB): void {
    const { w, h, d } = f; this.at(f.x, f.z, Area.FarBank, order);
    const parts: Array<[number, number, number]> = [[1, 1, 0.45], [0.8, 0.82, 0.33], [0.52, 0.66, 0.22]];
    let y = 0;
    parts.forEach(([kw, kd, kh], i) => {
      const ww = w * kw, dd = d * kd, hh = h * kh, dx = (w - ww) / 2 * (f.x < 0 ? -1 : 1), dz = -(d - dd) / 2;
      this.rise(dx, y, dz, ww, hh, dd, { floors: Math.max(1, Math.round(hh / 0.8)), bays: Math.max(2, Math.round(ww / 0.8)), side: 3, wall, style: "balcony", occupied: 0.66, order: i * 0.05 });
      y += hh; this.deck(dx, y, dz, ww, dd);
      if (i < 2) this.planter(-dx * 0.9 || 0.6, y + 0.05, dz + dd * 0.36, ww * 0.4, 0.26, 3);
    });
    this.solid(RIB).box((w - w * 0.52) / 2 * (f.x < 0 ? -1 : 1), y, -d * 0.2, 0.6, 0.45, 0.5);
  }
  fins(f: Mass, order: number): void {
    const { w, h, d } = f; this.at(f.x, f.z, Area.FarBank, order);
    this.rise(0, 0, 0, w, h * 0.66, d, { floors: 5, bays: 5, side: 4, wall: STONE, style: "fins" }); this.deck(0, h * 0.66, 0, w, d);
    this.rise(w * 0.12, h * 0.66, -d * 0.12, w * 0.6, h * 0.34, d * 0.62, { floors: 3, bays: 3, side: 3, wall: METAL, style: "ribbon", order: 0.08 }); this.deck(w * 0.12, h, -d * 0.12, w * 0.6, d * 0.62);
    this.planter(-w * 0.32, h * 0.66 + 0.05, d * 0.3, w * 0.3, 0.3, 3); this.plant(w * 0.12, h + 0.02, -d * 0.12, w * 0.6, d * 0.6, STONE);
  }
  garden(f: Mass, order: number, wall: RGB): void {
    const { w, h, d } = f; this.at(f.x, f.z, Area.FarBank, order);
    this.rise(0, 0, 0, w, h, d, { floors: Math.round(h / 0.92), bays: 4, side: 3, wall, style: "ribbon" }); this.deck(0, h, 0, w, d, GRASS);
    this.planter(0, h + 0.05, d * 0.32, w * 0.76, 0.34, 5); this.solid(METAL).box(w * 0.1, h + 0.05, -d * 0.16, w * 0.5, 0.62, d * 0.36); this.solid(KERB).box(w * 0.1, h + 0.67, -d * 0.08, w * 0.66, 0.07, d * 0.6);
  }
  flats(f: Mass, order: number, wall: RGB): void {
    const { w, h, d } = f; this.at(f.x, f.z, Area.FarBank, order);
    this.rise(0, 0, 0, w, h, d, { floors: Math.round(h / 0.85), bays: 4, side: 3, wall, style: "punch", occupied: 0.7 }); this.deck(0, h, 0, w, d); this.plant(0, h + 0.02, 0, w, d, wall);
    this.solar(w * 0.05, h + 0.04, d * 0.26, w * 0.7, d * 0.36, 1);
  }
  /** Low sandstone teaching halls, each under its own tilted solar canopy. */
  campus(f: Mass, order: number): void {
    const { w, h, d } = f, sand: RGB = [0.68, 0.56, 0.42]; this.at(f.x, f.z, Area.FarBank, order);
    this.solid(sand).box(0, 0, -0.1, w, h, d - 0.5); this.deck(0, h, -0.1, w, d - 0.5);
    const n = Math.round(w / 0.5);
    this.glazing(0, 0.05, d / 2 - 0.34, w * 0.97, h * 0.72, 0, n, 0.75);
    for (let i = 0; i <= n; i++) this.solid(sand, 1.06).box(-w / 2 + (i * w) / n, 0, d / 2 - 0.05, 0.08, h * 0.8, 0.12);
    this.solid(sand, 1.08).box(0, h * 0.8, d / 2 - 0.2, w + 0.1, 0.12, 0.5);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.solid(METAL).box(sx * w * 0.4, h, sz * d * 0.28 - 0.1, 0.06, 0.55 + (sz < 0 ? 0.35 : 0), 0.06);
    this.solar(0, h + 0.5, -0.1, w * 1.06, d * 0.95);
  }

  // Wings.
  /** Market stall: two sloping cloths with real thickness, a warm strip beneath, a table and crates. */
  stall(x: number, z: number, yaw: number, cloth: RGB, w = 1.5): void {
    this.at(x, z, Area.Market, 0.12 + 0.5 * this.dice.next(), yaw); const m = this.m, hw = w / 2, d = 0.62;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.solid(RIB, 1.4).box(sx * (hw - 0.06), 0, sz * (d - 0.06), 0.05, 0.98, 0.05);
    for (const s of [-1, 1]) {
      this.solid(cloth, s > 0 ? 1 : 0.86).quad([-hw - 0.1, 0.9, s * (d + 0.14)], [hw + 0.1, 0.9, s * (d + 0.14)], [hw + 0.1, 1.3, 0], [-hw - 0.1, 1.3, 0], [0, 0.88, s * 0.47]);
      this.solid(cloth, 0.72).box(0, 0.78, s * (d + 0.14), w + 0.2, 0.13, 0.03); // the hanging edge
      this.light([0.72, 0.53, 0.33]).quad([-hw, 0.88, s * d * 0.95], [hw, 0.88, s * d * 0.95], [hw, 1.2, 0], [-hw, 1.2, 0], [0, -0.9, s * -0.4]);
    }
    this.solid(cloth, 0.8).face([hw + 0.1, 0.9, d + 0.14], [hw + 0.1, 0.9, -d - 0.14], [hw + 0.1, 1.3, 0], [1, 0, 0]); this.m.face([-hw - 0.1, 0.9, d + 0.14], [-hw - 0.1, 0.9, -d - 0.14], [-hw - 0.1, 1.3, 0], [-1, 0, 0]);
    for (const k of [-0.28, 0.28]) this.light(WARM[1]).box(w * k, 0.80, d * 0.4, 0.09, 0.07, 0.09);
    this.solid(OCHRE, 0.9).box(0, 0, 0.12, w * 0.84, 0.36, 0.56);
    for (let i = 0; i < 4; i++) this.solid(this.dice.pick([CLAY, LEAF, OCHRE, DRY]), 1.15).box(-hw * 0.62 + i * hw * 0.42, 0.36, 0.14, 0.24, 0.1, 0.36);
    this.glow(x, z, 1.5, [0.36, 0.235, 0.11]);
  }
  glow(x: number, z: number, r: number, c: RGB, y = 0.23): void { const p = this.pools; p.frame(x, y, z); p.paint(c, 1, this.lit(), 0.3).disc(0, 0, 0, r, 12, 0); }
  crates(x: number, z: number): void {
    this.at(x, z, Area.Market, 0.5, 0.3);
    this.solid(OCHRE, 0.85).box(0, 0, 0, 0.34, 0.24, 0.3); this.solid(OCHRE).box(0.36, 0, 0.05, 0.3, 0.2, 0.28); this.solid(OCHRE, 1.1).box(0.12, 0.24, 0, 0.3, 0.2, 0.26);
  }
  seat(x: number, z: number, yaw: number): void { this.m.frame(x, 0.18, z, yaw); this.solid(OCHRE).box(0, 0.16, 0, 0.9, 0.06, 0.28); for (const k of [-0.34, 0.34]) this.solid(RIB).box(k, 0, 0, 0.06, 0.16, 0.24); }
  /** Shops under one flat roof, with a covered walk along the front. */
  arcade(x: number, z: number, w: number): void {
    this.at(x, z, Area.Market, 0.34);
    this.solid([0.66, 0.54, 0.42]).box(0, 0, -0.15, w, 1.5, 1.3); this.deck(0, 1.5, -0.15, w, 1.3); this.solid(KERB).box(0, 1.3, 0.8, w + 0.2, 0.1, 1.0);
    const n = 7, c = w / n;
    for (let i = 0; i <= n; i++) this.solid(STONE).box(-w / 2 + i * c, 0, 1.2, 0.12, 1.3, 0.12);
    for (let i = 0; i < n; i++) this.glazing(-w / 2 + (i + 0.5) * c, 0.1, 0.512, c * 0.74, 0.92, 0, 2, 0.85, this.dice.range(-0.1, 0.1));
    for (let i = 0; i < n; i++) this.light(WARM[1]).box(-w / 2 + (i + 0.5) * c, 1.275, 0.9, 0.12, 0.025, 0.12); this.solar(-w * 0.2, 1.62, -0.15, w * 0.5, 1.0);
  }
  /** Bus interchange: two islands and one gently folded solar roof. */
  interchange(x: number, z: number, w: number): void {
    this.at(x, z, Area.Transit, 0.2); const m = this.m, folds = 5, c = w / folds, d = 3.0;
    this.solid(STREET, 1.05).prism(rounded(0, 0.15, w + 0.8, 5.0, 0.5), 0.0, 0.02);
    for (const s of [-1, 1]) {
      this.solid(KERB).prism(rounded(0, s * 1.05, w - 0.4, 0.62, 0.3), 0.0, 0.14);
      for (let i = 0; i < 3; i++) this.solid(METAL).box(-w * 0.34 + i * w * 0.34, 0.14, s * 1.05, 0.1, 1.45, 0.1);
      this.solid(GLASS, 1.7).box(w * 0.17, 0.3, s * 1.05, w * 0.24, 0.62, 0.04); this.solid(OCHRE).box(-w * 0.17, 0.3, s * 1.05, w * 0.2, 0.06, 0.22);
      for (let i = 0; i < 6; i++) this.light(WARM[1], 0.1 * s).box((i - 2.5) * w * 0.15, 1.5, s * 1.05, 0.4, 0.03, 0.07);
    }
    for (let i = 0; i < folds; i++) {
      const x0 = -w / 2 + i * c, xm = x0 + c / 2, x1 = x0 + c, lo = 1.58, hi = 1.94;
      for (const [a, b, ya, yb] of [[x0, xm, lo, hi], [xm, x1, hi, lo]]) {
        this.solid(IVORY, 0.95).quad([a, ya, d / 2], [b, yb, d / 2], [b, yb, -d / 2], [a, ya, -d / 2], [ya < yb ? -0.35 : 0.35, 0.94, 0]);
        this.solid(SOLAR, 1.15).quad([a + 0.08, ya + 0.02 + (yb - ya) * 0.12, d / 2 - 0.16], [b - 0.08, yb + 0.02 - (yb - ya) * 0.12, d / 2 - 0.16], [b - 0.08, yb + 0.02 - (yb - ya) * 0.12, -d / 2 + 0.16], [a + 0.08, ya + 0.02 + (yb - ya) * 0.12, -d / 2 + 0.16], [ya < yb ? -0.35 : 0.35, 0.94, 0]);
        this.light([0.62, 0.46, 0.29], 0.1).quad([a, ya - 0.05, d / 2 - 0.1], [b, yb - 0.05, d / 2 - 0.1], [b, yb - 0.05, -d / 2 + 0.1], [a, ya - 0.05, -d / 2 + 0.1], [0, -1, 0]);
        this.solid(IVORY, 1.06).quad([a, ya - 0.1, d / 2 + 0.01], [b, yb - 0.1, d / 2 + 0.01], [b, yb + 0.02, d / 2 + 0.01], [a, ya + 0.02, d / 2 + 0.01], [0, 0, 1]);
      }
    }
    for (const k of [-0.3, 0.05, 0.38]) this.glow(x + k * w, z + 1.0, 1.3, [0.42, 0.29, 0.15]);
  }
  /** Apartment slab with shaded balconies, for the wings. */
  apartment(x: number, z: number, area: number, order: number, w: number, h: number, d: number, wall: RGB): void {
    this.at(x, z, area, order); this.rise(0, 0, 0, w, h, d, { floors: Math.round(h / 0.82), bays: Math.round(w / 0.75), side: 3, wall, style: "balcony", occupied: 0.72 });
    this.deck(0, h, 0, w, d, ROOF, wall); this.plant(0, h + 0.02, 0, w, d, wall); this.solar(-w * 0.12, h + 0.04, d * 0.26, w * 0.55, d * 0.34, 1); this.planter(w * 0.32, h + 0.04, d * 0.3, w * 0.26, 0.26, 2);
  }

  // Crossings.
  /** Leaning pylon, five stays, and a deck that carries the boulevard over the river. */
  bridge(l: Layout): void {
    const m = this.m, end = deckEnd(l), n = 16, hw = 1.08; m.frame(0, 0, 0); this.district = Area.Bridge;
    const at = (t: number): number => DECK_Z0 + (end - DECK_Z0) * t, y = (t: number): number => deckY(l, at(t));
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n, z0 = at(t0), z1 = at(t1), y0 = y(t0), y1 = y(t1), X = DECK_X;
      const strip = (x0: number, x1: number, up: number): void => m.quad([X + x0, y0 + up, z0], [X + x1, y0 + up, z0], [X + x1, y1 + up, z1], [X + x0, y1 + up, z1], [0, 1, 0]);
      this.solid(STREET, 1.0); strip(-0.86, 0.86, 0);
      for (const s of [-1, 1]) {
        this.solid(KERB, 1.02); strip(s > 0 ? 0.86 : -hw, s > 0 ? hw : -0.86, 0.09);
        m.quad([X + s * hw, y0 - 0.2, z0], [X + s * hw, y1 - 0.2, z1], [X + s * hw, y1 + 0.09, z1], [X + s * hw, y0 + 0.09, z0], [s, 0, 0]);
        this.solid(KERB, 0.8); m.quad([X + s * 0.86, y0, z0], [X + s * 0.86, y1, z1], [X + s * 0.86, y1 + 0.09, z1], [X + s * 0.86, y0 + 0.09, z0], [-s, 0, 0]);
        this.solid(METAL, 0.8); m.quad([X + s * hw, y0 + 0.30, z0], [X + s * hw, y1 + 0.30, z1], [X + s * hw, y1 + 0.325, z1], [X + s * hw, y0 + 0.325, z0], [s, 0, 0]); m.box(X + s * hw, y0 + 0.09, z0, 0.02, 0.22, 0.02);
      }
      this.solid(OFFICE, 0.7).quad([X - hw, y0 - 0.2, z0], [X + hw, y0 - 0.2, z0], [X + hw, y1 - 0.2, z1], [X - hw, y1 - 0.2, z1], [0, -1, 0]);
      this.order = 0.04 + 0.86 * t0;
      if (i % 2 === 0) { // lamps on the side away from the stays, so the two never tangle
        this.solid(RIB, 1.2).box(X + 0.98, y0 + 0.09, z0, 0.03, 0.86, 0.03); this.m.box(X + 0.86, y0 + 0.94, z0, 0.26, 0.03, 0.05); this.light(WARM[1]).box(X + 0.80, y0 + 0.922, z0, 0.14, 0.02, 0.07);
        const p = this.pools; p.frame(X + 0.2, y0 + 0.14, z0); p.paint([0.36, 0.235, 0.12], 1, this.lit(), 0.3).disc(0, 0, 0, 0.98, 14, 0);
      }
    }
    this.solid(STONE).box(DECK_X, -0.02, (DECK_Z0 + nearBank(l, DECK_X)) / 2, 1.8, 0.24, DECK_Z0 - nearBank(l, DECK_X)); // abutments
    this.m.box(DECK_X, -0.02, (farEdge(l, DECK_X) + end) / 2, 1.8, 0.2, farEdge(l, DECK_X) - end);
    // Two solid piers carry the deck and stand in the water.
    for (const t of [0.30, 0.62]) { this.solid(STONE, 0.94, Kind.Concrete).prism(rounded(DECK_X, at(t), 1.5, 0.34, 0.16, 3), WATER_Y, y(t) - 0.2 - WATER_Y); this.m.box(DECK_X, y(t) - 0.30, at(t), 2.0, 0.1, 0.44); }
    const pz = at(0.6), foot: V3 = [DECK_X - 1.45, WATER_Y, pz], top: V3 = [DECK_X - 2.9, 5.6, pz - 0.6], mix = (t: number): V3 => [foot[0] + (top[0] - foot[0]) * t, foot[1] + (top[1] - foot[1]) * t, foot[2] + (top[2] - foot[2]) * t];
    this.solid(STONE).prism(rounded(foot[0], foot[2], 1.0, 1.3, 0.4), WATER_Y, 0.42);
    this.solid(OFFICE, 1.12, Kind.Concrete).tube([mix(0), mix(0.36)], 0.23, 8); this.m.tube([mix(0.34), mix(0.72)], 0.17, 8); this.m.tube([mix(0.7), mix(1)], 0.12, 8);
    this.order = 0.6; this.light([0.86, 0.17, 0.12]).box(top[0], top[1], top[2], 0.07, 0.06, 0.07);
    // Stays to the deck edge, and back-stays to anchor blocks on both banks: every cable ends in something solid.
    for (let i = 0; i < 6; i++) { const t = 0.08 + i * 0.145, a: V3 = [DECK_X - 1.05, y(t) + 0.08, at(t)]; this.solid(METAL, 1.1).tube([mix(0.97 - i * 0.055), a], 0.02, 4); this.solid(RIB).box(a[0], a[1] - 0.06, a[2], 0.07, 0.1, 0.1); }
    for (const [x, z] of [[DECK_X - 4.0, nearBank(l, DECK_X - 4) + 0.75], [DECK_X - 4.6, farEdge(l, DECK_X - 4.6) - 0.75]]) for (const k of [0, 0.09]) { this.solid(METAL, 1.1).tube([mix(0.96 - k), [x + k * 3, 0.42, z]], 0.024, 4); this.solid(OFFICE, 0.95, Kind.Concrete).box(x + 0.12, 0.15, z, 0.6, 0.3, 0.42); }
    this.solid(OFFICE, 1.1, Kind.Concrete); m.tube([mix(0.5), [DECK_X - 1.04, y(0.6), pz]], 0.07, 6);
    // The low service crossing carries the outer street over.
    const sx = 20.4, za = nearBank(l, sx) + 0.4, zb = farEdge(l, sx) - 0.4;
    this.solid(STREET, 1.1).box(sx, 0.02, (za + zb) / 2, 1.5, 0.1, za - zb); this.solid(KERB);
    for (const s of [-1, 1]) this.m.box(sx + s * 0.78, -0.06, (za + zb) / 2, 0.12, 0.36, za - zb);
    this.solid(STONE); for (const t of [0.35, 0.68]) this.m.box(sx, WATER_Y, za + (zb - za) * t, 1.5, 0.36, 0.3);
    this.order = 0.5; for (let i = 0; i < 3; i++) this.light(WARM[1], 0.15 * i).box(sx - 0.8, 0.3, za + (zb - za) * (0.15 + i * 0.35), 0.1, 0.09, 0.3);
  }
}

export interface District { name: string; mesh: MeshData }
/** Each part is built on its own, so the work can be spread over several frames at start. */
export function districtParts(l: Layout, lights: MeshData[]): Array<{ name: string; build(): MeshData }> {
  const part = (name: string, seed: number, fill: (b: Grand) => void): { name: string; build(): MeshData } => ({
    name, build: () => { const b = new Grand(seed); fill(b); frontFirst(b.m); lights.push(b.pools); return b.m; },
  });
  return [
    part("River and bridge", 101, (b) => riverside(l, b)), part("Far bank", 102, (b) => farSide(l, b)),
    part("Market wing", 103, (b) => marketWing(l, b)), part("Transit wing", 104, (b) => transitWing(l, b)),
  ];
}

function riverside(l: Layout, b: Grand): void {
  buildGround(l, b); buildBlocks(l, b); b.bridge(l);
  b.district = Area.FarBank;
  for (const x of [-28, -19.5, -13.6, -8.6, 1.6, 9.8, 14.4, 27.4]) b.reeds(x, farEdge(l, x) + 0.18, WATER_Y);
  for (const x of [-24, -15.2, 0.6, 11.5]) b.reeds(x, nearBank(l, x) - 0.2, WATER_Y);
  // Trees on both banks, thickest at the bridge heads and the openings.
  for (const [x, s] of [[-27.6, 0.9], [-19, 0.8], [-14.6, 0.9], [-1.4, 0.75], [1.2, 0.85], [4.4, 0.7], [13.2, 0.8]]) b.shrub(x, nearBank(l, x) + 1.5, s, 0);
  for (const [x, s] of [[-14.8, 1.0], [-9.4, 0.85], [-0.4, 0.9], [4.6, 0.8], [9.4, 1.0], [19.4, 0.9], [25.0, 1.05], [28.0, 0.9]]) b.shrub(x, l.road + 1.15, s, 0.06);
  b.shrub(-2.15, -10.35, 0.6); b.shrub(-2.1, -14.5, 0.6);
  b.lamp(-2.45, -8.0, Area.Bridge, 0.02, -1, 0); b.lamp(-2.45, -12.0, Area.Bridge, 0.03, -1, 0);
}

function farSide(l: Layout, b: Grand): void {
  const walls: RGB[] = [[0.66, 0.60, 0.53], [0.58, 0.50, 0.44], [0.54, 0.58, 0.62], [0.70, 0.66, 0.58]];
  farBank(l).forEach((f, i) => {
    const order = f.x < -14 ? 0.12 : f.x < 9 ? 0.36 + (f.x + 12) * 0.008 : 0.62 + (f.x - 12) * 0.008; // three groups, left to right
    if (f.kind === "landmark") b.landmark(f, order); else if (f.kind === "terrace") b.terrace(f, order, walls[i % 4]); else if (f.kind === "fins") b.fins(f, order);
    else if (f.kind === "garden") b.garden(f, order, i % 2 ? OFFICE : KERB); else if (f.kind === "flats") b.flats(f, order, walls[(i + 1) % 4]); else b.campus(f, order);
  });
  for (const [x, z, s] of [[-14.6, 0.4, 1.2], [-14.0, -1.0, 0.95], [-5.2, 1.0, 0.9], [0.5, 1.1, 0.8], [9.4, 0.2, 1.15], [9.9, -1.2, 0.9], [19.6, 0.5, 1.1], [20.2, -0.9, 0.95], [4.6, 1.2, 0.8]]) b.shrub(x, l.row + z, s);
  for (const x of [-26.5, -20, -14, -7.6, 0.6, 7, 13.4, 19.8, 26.2]) b.lamp(x, l.road - 1.05, Area.FarBank, x < -12 ? 0.05 : x < 9 ? 0.28 : 0.54, 0, 1);
}

function homes(b: Grand, s: number): void {
  const at = (x: number, z: number, order: number): void => b.at(s * x, z, Area.Homes, order);
  at(23.3, 7.2, 0.3); if (s < 0) b.duplex(STONE, CLAY, true); else b.courtyard(OCHRE, METAL);
  at(27.2, 7.1, 0.5); if (s < 0) b.courtyard([0.66, 0.58, 0.50], METAL); else b.duplex([0.70, 0.62, 0.54], CLAY, true);
  at(23.2, 10.9, 0.4); if (s < 0) b.courtyard(OCHRE, CLAY); else b.shop(STONE);
  at(27.3, 10.9, 0.6); if (s < 0) b.shop(STONE); else b.courtyard(STONE, CLAY);
  b.m.frame(0, 0, 0); b.solid(GRASS).prism(rounded(s * 25.2, 9.05, 7.0, 0.9, 0.3), 0.18, 0.02);
  for (const [x, k] of [[25.2, 1], [28.4, 0.85]]) b.shrub(s * x, 9.0, k);
  for (const x of [22.6, 27.4]) { b.lamp(s * x, 5.6, Area.Homes, 0.05, 0, -1); b.lamp(s * x, -5.6, s < 0 ? Area.Market : Area.Transit, 0.05, 0, 1); }
}

function marketWing(_l: Layout, b: Grand): void {
  const rust: RGB = [0.60, 0.31, 0.22], ochre: RGB = [0.72, 0.53, 0.28], cream: RGB = [0.76, 0.70, 0.58], m = b.m;
  m.frame(0, 0, 0); b.district = Area.Ground;
  b.solid(PAVE, 1.0).prism(rounded(-25.2, -9.2, 7.0, 6.6, 0.5), 0.18, 0.02);
  b.arcade(-25.3, -13.9, 6.6);
  b.stall(-27.7, -11.0, 0.05, rust); b.stall(-25.8, -10.9, -0.04, cream); b.stall(-23.9, -11.1, 0.03, ochre);
  b.stall(-27.4, -8.4, -0.06, ochre, 1.4); b.stall(-25.5, -8.2, 0.05, rust, 1.6); b.stall(-23.5, -8.5, -0.03, cream, 1.4); b.stall(-26.6, -6.4, 0.02, cream, 1.4);
  b.crates(-24.6, -7.1); b.crates(-28.6, -9.8); b.seat(-24.8, -6.2, 0.1); b.seat(-28.3, -7.2, 1.4);
  b.tree(-28.4, -6.3, 1.0); b.tree(-22.3, -10.0, 0.95);
  // One delivery van, backed up to the square.
  m.frame(-22.6, 0.18, -6.7, Math.PI / 2 + 0.1);
  b.stamp(buildVehicle("van", [0.80, 0.78, 0.72]), -22.6, 0.19, -6.7, Math.PI / 2 + 0.1, Area.Market + 0.3);
  // Homes above the shops, on the road into the square.
  b.apartment(-23.4, -0.5, Area.Homes, 0.2, 3.0, 2.5, 2.4, [0.66, 0.58, 0.50]);
  b.at(-27.2, -1.3, Area.Homes, 0.35); b.duplex(OCHRE, METAL, true); b.at(-27.3, 1.7, Area.Homes, 0.45); b.shop([0.70, 0.62, 0.54]);
  b.shrub(-25.4, 2.0, 0.95); b.shrub(-22.2, 2.2, 0.8);
  homes(b, -1);
}

function transitWing(_l: Layout, b: Grand): void {
  const m = b.m;
  b.interchange(25.2, -8.3, 6.4); b.stamp(buildVehicle("bus", [0.36, 0.55, 0.60]), 24.4, 0.21, -8.3, 0, Area.Transit + 0.3);
  b.apartment(27.4, -12.5, Area.Transit, 0.6, 2.2, 4.9, 1.9, [0.58, 0.50, 0.44]);
  // Courtyard flats: two wings around a garden, joined by a low gallery.
  b.apartment(23.2, -0.7, Area.Homes, 0.25, 2.8, 2.5, 2.5, STONE); b.apartment(27.4, -0.9, Area.Homes, 0.4, 2.7, 3.3, 2.4, [0.62, 0.55, 0.50]);
  m.frame(0, 0, 0); b.district = Area.Homes;
  b.solid(KERB).box(25.3, 0.9, -1.4, 1.6, 0.1, 0.9); b.solid(METAL); for (const x of [24.8, 25.8]) m.box(x, 0.18, -1.0, 0.07, 0.74, 0.07);
  b.solid(GRASS).prism(rounded(25.3, 1.9, 6.6, 1.7, 0.4), 0.18, 0.02); b.solid(PAVE, 1.15).box(25.3, 0.18, 1.0, 0.6, 0.03, 4.0);
  for (const [x, z, s] of [[23.4, 2.1, 1], [27.4, 2.0, 0.9]]) b.shrub(x, z, s);
  b.parked(19.95, -7.0, Math.PI / 2, IVORY); b.parked(19.95, 9.4, Math.PI / 2, CLAY);
  b.shrub(22.2, -10.9, 0.9); b.shrub(28.3, -5.9, 0.7);
  homes(b, 1);
}
