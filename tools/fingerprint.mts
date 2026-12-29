// A short number for the city's shape, so a test can tell when the baked light map no longer belongs to it.
import type { MeshData } from "../Assets/Scripts/MeshData.ts";
export function fingerprint(meshes: MeshData[]): string {
  let h = 2166136261;
  for (const m of meshes) for (let o = 0; o < m.verts.length; o += 12) for (let k = 0; k < 3; k++) { h ^= Math.round(m.verts[o + k] * 500); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16);
}
