// The larger city: size, safety around the rings, and mesh limits. Geometry only; the look is checked in Preview.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fingerprint } from "../tools/fingerprint.mts";
import { buildCity, HUB_TOP, RING } from "../Assets/Scripts/CityPlan.ts";
import { districtParts } from "../Assets/Scripts/GrandDistricts.ts";
import { DEPTH, farBank, farEdge, FRONT, GRAND, nearBank, WIDTH } from "../Assets/Scripts/GrandPlan.ts";
import { STRIDE } from "../Assets/Scripts/MeshData.ts";
import type { MeshData } from "../Assets/Scripts/MeshData.ts";

const pools: MeshData[] = [], parts = districtParts(GRAND, pools).map((p) => ({ name: p.name, mesh: p.build() })), center = buildCity(true).solid;
const each = (m: MeshData, f: (x: number, y: number, z: number, o: number) => void) => { for (let o = 0; o < m.verts.length; o += STRIDE) f(m.verts[o], m.verts[o + 1], m.verts[o + 2], o); };

test("every mesh fits a 16-bit index and has clean, front-facing triangles", () => {
  let total = center.vertexCount;
  for (const { name, mesh } of [...parts, { name: "centre", mesh: center }]) {
    assert.ok(mesh.vertexCount < 65536 && mesh.vertexCount > 1000, `${name}: ${mesh.vertexCount}`);
    assert.ok(mesh.verts.every(Number.isFinite), name);
    const v = mesh.verts;
    for (let i = 0; i < mesh.idx.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => mesh.idx[i + k] * STRIDE), u = [0, 1, 2].map((k) => v[b + k] - v[a + k]), w = [0, 1, 2].map((k) => v[c + k] - v[a + k]);
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      assert.ok(n[0] * (v[a + 3] + v[b + 3] + v[c + 3]) + n[1] * (v[a + 4] + v[b + 4] + v[c + 4]) + n[2] * (v[a + 5] + v[b + 5] + v[c + 5]) >= 0, `${name} triangle ${i / 3}`);
    }
  }
  for (const p of parts) total += p.mesh.vertexCount;
  console.log("vertices:", parts.map((p) => `${p.name} ${p.mesh.vertexCount}`).join(", "), "centre", center.vertexCount, "total", total);
  assert.ok(total < 100000, `${total}`);
});

test("the board is 1.4 x as wide and 1.5 x as deep, and grows only sideways and backwards", () => {
  let x0 = 99, x1 = -99, z0 = 99, z1 = -99;
  for (const { mesh } of parts) each(mesh, (x, _y, z) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); });
  console.log("board, cm:", (x1 - x0).toFixed(1), "x", (z1 - z0).toFixed(1));
  assert.ok(Math.abs((x1 - x0) / WIDTH - 1.4) < 0.01 && Math.abs((z1 - z0) / DEPTH - 1.5) < 0.01);
  assert.ok(z1 <= FRONT + 0.001, "the front edge has not moved");
});

test("nothing new reaches into the space of a hand at a ring, or above the mast", () => {
  for (const { name, mesh } of parts) each(mesh, (x, y, z) => {
    assert.ok(y < HUB_TOP[1] - 1, `${name} is lower than the mast`);
    if (y > 6.6) for (const id in RING) assert.ok(Math.hypot(x - RING[id][0], z - RING[id][2]) > 4.2, `${name} near ${id}`);
  });
});

test("the river stays between the old city and the far road, and buildings stand on land", () => {
  for (let x = -GRAND.half; x <= GRAND.half; x += 0.5) {
    assert.ok(nearBank(GRAND, x) - farEdge(GRAND, x) > 3, `width at ${x}`); assert.ok(nearBank(GRAND, x) < -14 && farEdge(GRAND, x) > GRAND.road + 0.8, `banks at ${x}`);
  }
  const list = farBank(GRAND);
  for (const m of list) { assert.ok(m.z + m.d / 2 < GRAND.road - 0.9 && m.z - m.d / 2 > GRAND.back + 0.5, m.kind); assert.ok(Math.abs(m.x) + m.w / 2 < GRAND.half - 0.8, m.kind); }
  for (let i = 1; i < list.length; i++) assert.ok(list[i].x - list[i].w / 2 > list[i - 1].x + list[i - 1].w / 2, `gap before ${list[i].kind} ${i}`);
  assert.ok(list.filter((m) => m.x > -6 && m.x < 6).every((m) => m.h < 2.5), "a low valley behind the centre hand");
});

test("the same city every time", () => {
  const again = districtParts(GRAND, []).map((p) => p.build());
  parts.forEach((p, i) => assert.deepEqual(again[i].verts, p.mesh.verts));
});

test("the baked light map belongs to this exact city", () => {
  const baked = JSON.parse(readFileSync(new URL("../tools/city-light.json", import.meta.url), "utf8")).city;
  assert.equal(fingerprint([center, ...parts.map((p) => p.mesh)]), baked, "the city changed: run tools/bake-light.mts");
});
