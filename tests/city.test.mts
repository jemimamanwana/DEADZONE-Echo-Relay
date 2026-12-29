import test from "node:test";
import assert from "node:assert/strict";
import { RING, arc, buildCity, buildCloud, buildDish, buildVehicle } from "../Assets/Scripts/CityPlan.ts";
import { MeshData, STRIDE } from "../Assets/Scripts/MeshData.ts";
import { FINALE } from "../Assets/Scripts/EchoCore.ts";

const pos = (m: MeshData, i: number) => m.verts.slice(i * STRIDE, i * STRIDE + 3);
function check(name: string, m: MeshData) {
  assert.ok(m.vertexCount > 0 && m.vertexCount < 65536, `${name}: ${m.vertexCount} vertices`);
  assert.ok(m.verts.every(Number.isFinite), `${name}: finite`);
  assert.ok(Math.max(...m.idx.slice(0, 50000)) < m.vertexCount);
  let bad = 0;
  for (let i = 0; i < m.idx.length; i += 3) {
    const [a, b, c] = [pos(m, m.idx[i]), pos(m, m.idx[i + 1]), pos(m, m.idx[i + 2])];
    const u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
    const f = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const n = [0, 1, 2].map((k) => [0, 1, 2].reduce((s, j) => s + m.verts[m.idx[i + j] * STRIDE + 3 + k], 0));
    if (f[0] * n[0] + f[1] * n[1] + f[2] * n[2] < 0) bad++;
  }
  assert.equal(bad, 0, `${name}: every triangle faces its normal`);
}

test("city meshes are valid, front-facing and within one 16-bit mesh each", () => {
  const { solid, pools } = buildCity();
  check("solid", solid); check("pools", pools); check("cloud", buildCloud());
  for (const kind of ["car", "bus", "ambulance"] as const) check(kind, buildVehicle(kind, [1, 1, 1]));
  check("dish", buildDish());
  console.log("city vertices", solid.vertexCount, "triangles", solid.idx.length / 3);
});

test("the city is 42-44 cm wide and the same every time", () => {
  const a = buildCity().solid, b = buildCity().solid; let lo = 1e9, hi = -1e9;
  for (let i = 0; i < a.vertexCount; i++) { lo = Math.min(lo, a.verts[i * STRIDE]); hi = Math.max(hi, a.verts[i * STRIDE]); }
  assert.ok(hi - lo >= 42 && hi - lo <= 44, `${hi - lo}`);
  assert.deepEqual(a.verts, b.verts);
});

test("nothing solid pokes into the space where a hand is held", () => {
  const m = buildCity().solid;
  for (const s of FINALE.sites) {
    assert.deepEqual(RING[s.id], [s.position.x, s.position.y, s.position.z], "ring sits on the simulated relay");
    for (let i = 0; i < m.vertexCount; i++) {
      const p = pos(m, i), d = Math.hypot(p[0] - s.position.x, p[2] - s.position.z);
      assert.ok(!(d < 4.2 && p[1] > 6.6), `${s.id} blocked at ${p}`);
    }
  }
});

test("arcs start and end on their nodes", () => {
  const p = arc([0, 1, 2], [3, 4, 5], 2); assert.deepEqual(p[0], [0, 1, 2]); assert.deepEqual(p[p.length - 1], [3, 4, 5]);
});
