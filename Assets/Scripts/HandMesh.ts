// One continuous hand skin: a lofted palm and five jointed fingers. Pure data, no Lens Studio imports.
// Each vertex: position(3) normal(3) colour(4) uv(2) boneData(4). uv.x runs from wrist (0) to fingertips (1).
// `grow` pushes the surface outward: drawn inside-out behind the hand, it becomes one clean silhouette edge.
export const HAND_STRIDE = 16;
const SIDES = 10;

export function buildHand(grow = 0): { verts: number[]; idx: number[] } {
  const verts: number[] = [], idx: number[] = [];
  const count = (): number => verts.length / HAND_STRIDE;
  // boneData packs bone index plus weight, and a weight must stay below 1, so every vertex carries two halves.
  const vertex = (x: number, y: number, z: number, n: [number, number, number], u: number, alpha: number, a: number, b: number): void => {
    verts.push(x, y, z, n[0], n[1], n[2], 1, 1, 1, alpha, u, 0, a + 0.5, b + 0.5, 0, 0);
  };
  const skin = (start: number, rings: number, sides: number): void => {
    for (let r = 0; r + 1 < rings; r++) for (let s = 0; s < sides; s++) {
      const p = start + r * (sides + 1) + s, q = p + sides + 1;
      idx.push(p, q, q + 1, p, q + 1, p + 1);
    }
  };

  // Palm: ten points around, each riding the bone of its own knuckle, so it stretches to any hand.
  const palm: Array<{ t: number; thick: number; alpha: number }> = [
    { t: -0.42, thick: 0.62, alpha: 0 }, { t: -0.2, thick: 0.74, alpha: 0.12 }, { t: 0, thick: 0.86, alpha: 0.38 }, { t: 0.16, thick: 0.95, alpha: 0.72 }, { t: 0.34, thick: 1.0, alpha: 1 }, { t: 0.55, thick: 1.0, alpha: 1 },
    { t: 0.85, thick: 0.84, alpha: 1 }, { t: 1.0, thick: 0.62, alpha: 1 }, { t: 1.06, thick: 0.05, alpha: 1 },
  ];
  const atWrist = [-1.15, -0.4, 0.4, 1.15];
  const around: Array<[number, number, number]> = [ // knuckle bone, side (-1, 0, 1), up (-1, 0, 1)
    [3, 1, 0], [3, 0, 1], [2, 0, 1], [1, 0, 1], [0, 0, 1], [0, -1, 0], [0, 0, -1], [1, 0, -1], [2, 0, -1], [3, 0, -1], [3, 1, 0]];
  const start = count();
  for (const { t, thick, alpha } of palm) {
    const w = Math.min(1, Math.max(0, t)), end = t > 1 ? 0.7 : t < 0 ? -0.2 : 0;
    for (const [bone, side, up] of around) {
      const x = atWrist[bone] * (1 - w) + side * (0.72 + grow) * (t > 1 ? 0.7 : 1);
      const outer = bone === 0 ? -0.35 : bone === 3 ? 0.35 : 0, k = 1 / Math.sqrt(1 + outer * outer + end * end);
      const n: [number, number, number] = side ? [side * Math.sqrt(1 - end * end), end, 0] : [outer * k, end * k, up * k];
      vertex(x, t + (t > 1 ? grow * 0.12 : 0), up * (thick + grow), n, 0.4 * w, alpha, bone, bone);
    }
  }
  skin(start, palm.length, around.length - 1);

  // Fingers: tubes that bend smoothly at each joint because joint rings belong half to each bone.
  const finger = (first: number, bones: number, radii: number[], from: number): void => {
    const rings: Array<[number, number, number, number, number]> = []; // y, radius, ny, bone a, bone b
    const last = first + bones - 1;
    for (let k = 0; k < bones; k++) {
      const r0 = radii[k], r1 = radii[k + 1];
      if (k === 0) rings.push([from, r0, 0, first, first]); else rings.push([k, r0, 0, first + k - 1, first + k]);
      rings.push([k + 0.5, (r0 + r1) * 0.475, 0, first + k, first + k]);
    }
    const tip = radii[bones];
    for (const [y, k, ny] of [[0.92, 1, 0.1], [1.12, 0.84, 0.5], [1.27, 0.52, 0.8], [1.34, 0.02, 1]]) rings.push([bones - 1 + y + grow * 0.45, tip * k, ny, last, last]);
    const begin = count();
    for (const [y, r, ny, a, b] of rings) {
      const nr = Math.sqrt(Math.max(0, 1 - ny * ny)), size = r + grow * (r < 0.1 ? 0 : 1);
      for (let s = 0; s <= SIDES; s++) {
        const angle = (s / SIDES) * Math.PI * 2, c = Math.cos(angle), z = Math.sin(angle);
        vertex(c * size, y, z * size, [c * nr, ny, z * nr], 0.4 + 0.6 * Math.min(1, Math.max(0, y / bones)), 1, a, b);
      }
    }
    skin(begin, rings.length, SIDES);
  };
  finger(4, 4, [1.0, 0.98, 0.84, 0.74, 0.62], 0.45);
  finger(8, 3, [0.80, 0.74, 0.66, 0.56], -0.08);
  finger(11, 3, [0.82, 0.76, 0.68, 0.57], -0.08);
  finger(14, 3, [0.78, 0.72, 0.64, 0.54], -0.08);
  finger(17, 3, [0.70, 0.63, 0.56, 0.48], -0.08);
  return { verts, idx };
}
