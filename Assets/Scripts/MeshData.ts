// Procedural geometry writer. Pure data, no Lens Studio imports.
// Each vertex: position(3) normal(3) colour(4) uv(2). Triangles are wound to face their normal.

export type V3 = [number, number, number];
export type RGB = [number, number, number];
export const STRIDE = 12;

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a: V3): V3 => {
  const l = Math.sqrt(dot(a, a));
  return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0];
};

export class MeshData {
  verts: number[] = [];
  idx: number[] = [];
  color: RGB = [1, 1, 1];
  alpha = 0;
  u = 0;
  v = 0;
  // Local frame for whole buildings: yaw then translate.
  private ox = 0; private oy = 0; private oz = 0; private cos = 1; private sin = 0;

  get vertexCount(): number { return this.verts.length / STRIDE; }

  frame(x: number, y: number, z: number, yaw = 0): void {
    this.ox = x; this.oy = y; this.oz = z; this.cos = Math.cos(yaw); this.sin = Math.sin(yaw);
  }
  paint(color: RGB, alpha = 0, u = this.u, v = this.v): this {
    this.color = color; this.alpha = alpha; this.u = u; this.v = v;
    return this;
  }
  vertex(p: V3, n: V3, u = this.u, v = this.v, shade = 1, alpha = this.alpha): number {
    const c = this.cos, s = this.sin, x = p[0], y = p[1], z = p[2], tint = this.color;
    const k = shade;
    this.verts.push(
      c * x + s * z + this.ox, y + this.oy, -s * x + c * z + this.oz,
      c * n[0] + s * n[2], n[1], -s * n[0] + c * n[2],
      tint[0] * k, tint[1] * k, tint[2] * k, alpha, u, v);
    return this.vertexCount - 1;
  }
  /** Triangle from existing vertices, flipped if needed so its front faces `out`. */
  tri(a: number, b: number, c: number): void {
    // Runs once per triangle while the Lens starts, so it is written out by hand and allocates nothing.
    const v = this.verts, i = a * STRIDE, j = b * STRIDE, k = c * STRIDE;
    const x = v[i], y = v[i + 1], z = v[i + 2];
    const ux = v[j] - x, uy = v[j + 1] - y, uz = v[j + 2] - z, wx = v[k] - x, wy = v[k + 1] - y, wz = v[k + 2] - z;
    const fx = uy * wz - uz * wy, fy = uz * wx - ux * wz, fz = ux * wy - uy * wx;
    if (fx * fx + fy * fy + fz * fz < 1e-12) return; // degenerate: poles, cone tips
    const out = fx * (v[i + 3] + v[j + 3] + v[k + 3]) + fy * (v[i + 4] + v[j + 4] + v[k + 4]) + fz * (v[i + 5] + v[j + 5] + v[k + 5]);
    if (out >= 0) this.idx.push(a, b, c); else this.idx.push(a, c, b);
  }
  quad(a: V3, b: V3, c: V3, d: V3, normal?: V3): void {
    const n = normal || unit(cross(sub(b, a), sub(c, a)));
    const i = this.vertex(a, n); this.vertex(b, n); this.vertex(c, n); this.vertex(d, n);
    this.tri(i, i + 1, i + 2); this.tri(i, i + 2, i + 3);
  }
  face(a: V3, b: V3, c: V3, normal?: V3): void {
    const n = normal || unit(cross(sub(b, a), sub(c, a)));
    const i = this.vertex(a, n); this.vertex(b, n); this.vertex(c, n);
    this.tri(i, i + 1, i + 2);
  }
  /** Box standing on y0. `top` scales the upper face for tapered shapes. */
  box(x: number, y0: number, z: number, w: number, h: number, d: number, top = 1): void {
    const hw = w / 2, hd = d / 2, tw = hw * top, td = hd * top, y1 = y0 + h;
    const b: V3[] = [[x - hw, y0, z - hd], [x + hw, y0, z - hd], [x + hw, y0, z + hd], [x - hw, y0, z + hd]];
    const t: V3[] = [[x - tw, y1, z - td], [x + tw, y1, z - td], [x + tw, y1, z + td], [x - tw, y1, z + td]];
    const out: V3[] = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(b[i], b[j], t[j], t[i], out[i]); }
    this.quad(t[0], t[1], t[2], t[3], [0, 1, 0]);
  }
  /** Upright prism over a convex outline of [x, z] points. `lid` replaces the outline at the top, for bevels and awnings. */
  prism(base: Array<[number, number]>, y0: number, h: number, lid = base, topShade = 1): void {
    const n = base.length;
    let cx = 0, cz = 0;
    for (const [x, z] of base) { cx += x / n; cz += z / n; }
    for (let i = 0; i < n; i++) {
      const a = base[i], b = base[(i + 1) % n], c = lid[(i + 1) % n], d = lid[i];
      let nx = b[1] - a[1], nz = a[0] - b[0];
      if (nx * ((a[0] + b[0]) / 2 - cx) + nz * ((a[1] + b[1]) / 2 - cz) < 0) { nx = -nx; nz = -nz; }
      const run = Math.abs((a[0] - d[0]) * nx + (a[1] - d[1]) * nz) / Math.max(1e-6, Math.sqrt(nx * nx + nz * nz));
      const l = Math.sqrt(nx * nx + nz * nz) || 1;
      this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y0 + h, c[1]], [d[0], y0 + h, d[1]], unit([nx / l * h, run, nz / l * h]));
    }
    const mid = this.vertex([cx, y0 + h, cz], [0, 1, 0]);
    for (let i = 0; i <= n; i++) {
      this.vertex([lid[i % n][0], y0 + h, lid[i % n][1]], [0, 1, 0], this.u, this.v, topShade);
      if (i > 0) this.tri(mid, mid + i, mid + i + 1);
    }
  }
  /** Gabled roof with its ridge along x. */
  gable(x: number, y0: number, z: number, w: number, h: number, d: number): void {
    const hw = w / 2, hd = d / 2, y1 = y0 + h;
    this.quad([x - hw, y0, z + hd], [x + hw, y0, z + hd], [x + hw, y1, z], [x - hw, y1, z], unit([0, hd, h]));
    this.quad([x - hw, y0, z - hd], [x + hw, y0, z - hd], [x + hw, y1, z], [x - hw, y1, z], unit([0, hd, -h]));
    this.face([x + hw, y0, z - hd], [x + hw, y0, z + hd], [x + hw, y1, z], [1, 0, 0]);
    this.face([x - hw, y0, z - hd], [x - hw, y0, z + hd], [x - hw, y1, z], [-1, 0, 0]);
  }
  /** Surface of revolution from [radius, height] pairs, bottom to top. */
  lathe(x: number, y0: number, z: number, profile: Array<[number, number]>, seg = 14, smooth = true): void {
    for (let k = 0; k + 1 < profile.length; k++) {
      const [r0, h0] = profile[k], [r1, h1] = profile[k + 1];
      const slope = unit([h1 - h0, r0 - r1, 0]);
      let first = 0;
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2, mid = smooth ? a : ((Math.min(i, seg - 1) + 0.5) / seg) * Math.PI * 2;
        const n: V3 = [Math.cos(mid) * slope[0], slope[1], Math.sin(mid) * slope[0]];
        const p0 = this.vertex([x + Math.cos(a) * r0, y0 + h0, z + Math.sin(a) * r0], n);
        this.vertex([x + Math.cos(a) * r1, y0 + h1, z + Math.sin(a) * r1], n);
        if (i === 0) { first = p0; continue; }
        const q = p0 - 2;
        this.tri(q, p0, p0 + 1); this.tri(q, p0 + 1, q + 1);
      }
      void first;
    }
  }
  disc(x: number, y: number, z: number, r: number, seg = 20, edgeShade = 1): void {
    const c = this.vertex([x, y, z], [0, 1, 0]);
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      this.vertex([x + Math.cos(a) * r, y, z + Math.sin(a) * r], [0, 1, 0], this.u, this.v, edgeShade);
      if (i > 0) this.tri(c, c + i, c + i + 1);
    }
  }
  /** Horizontal torus. uv.x runs 0..1 around it, clockwise from the far side. */
  torus(r: number, tube: number, seg = 64, sides = 8): void {
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, cx = Math.sin(a), cz = -Math.cos(a);
      for (let j = 0; j <= sides; j++) {
        const b = (j / sides) * Math.PI * 2, cr = Math.cos(b), sy = Math.sin(b);
        this.vertex([cx * (r + tube * cr), tube * sy, cz * (r + tube * cr)], [cx * cr, sy, cz * cr], i / seg, j / sides);
      }
    }
    this.grid(this.vertexCount - (seg + 1) * (sides + 1), seg, sides);
  }
  /** Tube along points, uv.x = distance fraction. */
  tube(points: V3[], radius: number, sides = 6): void {
    let total = 0;
    const at: number[] = [0];
    for (let i = 1; i < points.length; i++) { const d = sub(points[i], points[i - 1]); total += Math.sqrt(dot(d, d)); at.push(total); }
    const start = this.vertexCount;
    for (let i = 0; i < points.length; i++) {
      const t = unit(sub(points[Math.min(i + 1, points.length - 1)], points[Math.max(i - 1, 0)]));
      const side = unit(cross(t, Math.abs(t[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0])), up = cross(side, t);
      for (let j = 0; j <= sides; j++) {
        const b = (j / sides) * Math.PI * 2, c = Math.cos(b), s = Math.sin(b);
        const n: V3 = [side[0] * c + up[0] * s, side[1] * c + up[1] * s, side[2] * c + up[2] * s];
        this.vertex([points[i][0] + n[0] * radius, points[i][1] + n[1] * radius, points[i][2] + n[2] * radius], n, at[i] / total, j / sides);
      }
    }
    this.grid(start, points.length - 1, sides);
  }
  private grid(start: number, rows: number, cols: number): void {
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const a = start + i * (cols + 1) + j, b = a + cols + 1;
      this.tri(a, b, b + 1); this.tri(a, b + 1, a + 1);
    }
  }
  sphere(x: number, y: number, z: number, r: number, seg = 8, squash = 1): void {
    const rings = Math.max(3, Math.round(seg * 0.6)), start = this.vertexCount;
    for (let i = 0; i <= rings; i++) {
      const p = (i / rings) * Math.PI, sp = Math.sin(p), cp = Math.cos(p);
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * Math.PI * 2, n: V3 = [Math.cos(a) * sp, cp, Math.sin(a) * sp];
        this.vertex([x + n[0] * r, y + n[1] * r * squash, z + n[2] * r], n);
      }
    }
    this.grid(start, rings, seg);
  }
}

/** Rectangle outline with rounded corners, as [x, z] points. */
export function rounded(x: number, z: number, w: number, d: number, r: number, seg = 5): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let c = 0; c < 4; c++) {
    const sx = c === 0 || c === 3 ? 1 : -1, sz = c < 2 ? 1 : -1;
    for (let i = 0; i <= seg; i++) {
      const a = (c + i / seg) * Math.PI / 2;
      out.push([x + sx * (w / 2 - r) + Math.cos(a) * r, z + sz * (d / 2 - r) + Math.sin(a) * r]);
    }
  }
  return out;
}

/** Small repeatable random source, so the city is the same every time. */
export class Dice {
  private s: number;
  constructor(seed: number) { this.s = seed >>> 0; }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number { return a + (b - a) * this.next(); }
  pick<T>(items: T[]): T { return items[Math.floor(this.next() * items.length)]; }
}
