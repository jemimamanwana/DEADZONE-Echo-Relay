// Kept for the record: the plain-mass prototype that layouts A and B were compared with on 28 Dec 2026. Not part of the Lens.
// It ran inside CityView, with the GrandPlan.ts of that day; screenshots are in devpost/media/grand-city/greybox.
/** Plain masses at the right places and heights, for judging a layout before any detail is built. */
export function buildGreybox(l: Layout): MeshData {
  const b = new Builder(7), m = b.m, box = (x: number, z: number, w: number, h: number, d: number): void => { m.contact = true; b.solid([0.58, 0.62, 0.66]).box(x, 0.18, z, w, h, d); };
  buildGround(l, b); buildBlocks(l, b);
  m.frame(0, 0, 0);
  for (const f of farBank(l)) box(f.x, f.z, f.w, f.h, f.d);
  const wide = l.half > 28, mid = (21.4 + l.half - 1) / 2;
  for (const s of [-1, 1]) for (const [dx, z, w, h, d] of [[0, -13, 6, 1.7, 1.6], [-1.6, -9, 1.6, 1, 1.2], [1.6, -8, 1.6, 1, 1.2], [-1.8, 0, 2.8, 2.4, 2.6], [1.8, -0.6, 2.6, 3, 2.8], [-1.8, 9, 2.8, 1.5, 2], [1.8, 8, 2.8, 1.5, 2]]) {
    if (wide) box(s * mid + s * dx, s > 0 && z === -13 ? -12 : z, w, h, d); else if (dx <= 0) box(s * mid, s > 0 && z === -13 ? -12 : z, Math.min(w, 3), h, d);
  }
  m.contact = false;
  // The bridge: deck, one pylon.
  const end = deckEnd(l);
  for (let i = 0; i < 8; i++) { const z = DECK_Z0 + ((end - DECK_Z0) * (i + 0.5)) / 8; b.solid(KERB).box(DECK_X, deckY(l, z) - 0.15, z, 1.9, 0.15, (DECK_Z0 - end) / 8 + 0.05); }
  b.solid(KERB).tube([[-4.9, 0, end + 2.6], [-5.8, 5, end + 2.2]], 0.14, 6);
  m.box(20.4, 0.05, nearBank(l, 20.4) - l.river / 2, 1.5, 0.14, l.river + 1.4);
  return m;
}
