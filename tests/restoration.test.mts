// Runs the real CityView and Story with a stand-in for the Lens API, and checks WHEN things come back after a win.
// It proves timing and state, not looks: nothing is drawn. The picture still has to be checked in Preview.
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { readFileSync } from "node:fs";

registerHooks({
  load(url, context, next) {
    if (!url.endsWith("/Render.ts")) return next(url, context);
    // Node only strips types, so this file's one `const enum` becomes a plain object first.
    const source = readFileSync(new URL(url), "utf8").replace(/export const enum (\w+) \{([^}]*)\}/, (_m, name, body) => `export const ${name} = {${body.replace(/=/g, ":")}}`);
    return { format: "module", source: stripTypeScriptTypes(source), shortCircuit: true };
  },
});
class V { x: number; y: number; z: number; w: number; constructor(x = 0, y = 0, z = 0, w = 0) { this.x = x; this.y = y; this.z = z; this.w = w; } static up() { return new V(0, 1, 0); } static forward() { return new V(0, 0, 1); } }
class Mat { mainPass: any = {}; clone() { return new Mat(); } }
class Obj {
  enabled = true; layer = 0; kids: Obj[] = []; pos = new V(); scale = new V(1, 1, 1); name: string;
  constructor(name: string) { this.name = name; }
  setParent(p: Obj) { p.kids.push(this); }
  getTransform() { return { setLocalPosition: (v: V) => { this.pos = v; }, setLocalScale: (v: V) => { this.scale = v; }, setLocalRotation() {} }; }
  createComponent() { return { setRenderOrder() {} }; }
  find(name: string): Obj | null { if (this.name === name) return this; for (const k of this.kids) { const f = k.find(name); if (f) return f; } return null; }
}
Object.assign(globalThis, {
  vec3: V, vec4: V, quat: { angleAxis: () => ({ multiply: () => ({}) }) }, scene: { createSceneObject: (n: string) => new Obj(n) },
  MeshTopology: {}, MeshIndexType: {},
  MeshBuilder: class { appendVerticesInterleaved() {} appendIndices() {} updateMesh() {} getMesh() { return {}; } },
});
const { CityView } = await import("../Assets/Scripts/CityView.ts");
const { Story } = await import("../Assets/Scripts/Story.ts");
const { Turn } = await import("../Assets/Scripts/CityPlan.ts");
const { PULSE_SECONDS } = await import("../Assets/Scripts/SignalView.ts");

const hand = (x: number, z = 0): any => ({ palm: { x, y: 8, z }, joints: [] });
const L = hand(-12), R = hand(12), M = hand(0, -8), FPS = 60;
/** Same rule as CityShader: a light with this turn is fully on once front passes 0.05. */
const lit = (power: number, turn: number) => power * 1.05 - turn >= 0.05;

function rig() {
  const root = new Obj("root"), city: any = new CityView(root as any, new Mat() as any, new Mat() as any, new Mat() as any), s = new Story();
  for (const load of city.loading) load();
  let frame = 0;
  const step = (h: any) => { frame++; if (frame % (FPS / 20) === 0) s.tick(h); city.draw(s, 1 / FPS, frame / FPS); };
  const until = (done: () => boolean, h: any) => { for (let i = 0; !done(); i++) { assert.ok(i < 6000, `stuck: ${s.stage}`); step(h); } };
  return { root, city, s, step, until };
}
type Rig = ReturnType<typeof rig>;
const winFirst = (r: Rig) => { r.until(() => r.s.game.echoes.length === 1, L); r.until(() => r.s.stage === "restoring", R); };
const winLast = (r: Rig) => { r.until(() => r.s.game.echoes.length === 1, L); r.until(() => r.s.game.echoes.length === 2, M); r.until(() => r.s.stage === "restoring", R); };

/** Seconds after the win at which each named thing first becomes true. */
function times(r: Rig, watch: Record<string, () => boolean>, seconds: number) {
  const at: Record<string, number> = {};
  for (let f = 1; f <= seconds * FPS; f++) { r.step(null); for (const k in watch) if (!(k in at) && watch[k]()) at[k] = +(f / FPS).toFixed(2); }
  return at;
}

test("last win: hospital, lamps, offices, homes, fountain, tower crown, then traffic, all before the caption", () => {
  const r = rig(); r.s.skipLesson(); winFirst(r); r.until(() => r.s.buttons.next, null); r.s.next(); winLast(r);
  const water = r.root.find("Fountain")!, bus = r.root.find("Bus")!, p = r.city.power, x0 = bus.pos.x;
  assert.equal(water.enabled, false, "the fountain is still when the last link closes");
  const all = (turn: number) => () => [1, 2, 3].every((d) => lit(p[d], turn));
  const t = times(r, {
    hospital: () => p[4] > 0.05, lamps: all(Turn.Lamps), offices: all(Turn.Offices), homes: all(Turn.Homes), square: () => lit(p[2], Turn.Fountain),
    water: () => water.enabled, waterHalfHeight: () => water.scale.y >= 0.5 && water.enabled, crown: () => lit(p[3], Turn.Crown), waterFull: () => r.city.flow >= 1,
    traffic: () => bus.pos.x !== x0, ambulance: () => r.root.find("Ambulance")!.enabled, caption: () => r.s.stage === "restored",
  }, 8);
  console.log("last win, seconds:", JSON.stringify(t));
  assert.ok(t.hospital >= PULSE_SECONDS - 0.06, "nothing answers before the pulse lands");
  assert.ok(t.hospital < t.offices && t.offices < t.homes && t.homes < t.square && t.square < t.crown, "districts fill in order");
  assert.ok(t.homes < t.water && t.water < t.crown && t.crown < t.traffic, "the fountain starts after the homes and before the crown; traffic is last");
  assert.ok(t.crown < t.caption && t.waterFull < t.caption && t.traffic < t.caption, "everything is back before the caption");
  for (let d = 0; d < 5; d++) assert.ok(lit(p[d], 0.95), `district ${d} is fully lit at the end`);
});

test("first win: only the hospital and its relays return", () => {
  const r = rig(); r.s.skipLesson(); winFirst(r);
  const p = r.city.power, t = times(r, { hospital: () => p[4] > 0.05, hospitalFull: () => lit(p[4], 0.95), caption: () => r.s.stage === "restored" }, 9);
  console.log("first win, seconds:", JSON.stringify(t));
  assert.ok(t.hospital >= PULSE_SECONDS - 0.06 && t.hospitalFull < t.caption);
  assert.equal(p[2], 0, "the middle district waits for the last win");
  assert.ok(!lit(p[1], Turn.Offices) && !lit(p[3], Turn.Offices), "offices wait too");
  assert.equal(r.root.find("Fountain")!.enabled, false);
});

test("a second blackout clears everything the win restored, and the next win brings it back", () => {
  const r = rig(); r.s.skipLesson(); winFirst(r); r.until(() => r.s.buttons.next, null); r.s.next(); winLast(r); r.until(() => r.s.buttons.replay, null);
  r.s.restart(); r.until(() => r.s.stage === "lesson", null); for (let i = 0; i < FPS * 2; i++) r.step(null);
  assert.deepEqual([...r.city.power].map((v: number) => +v.toFixed(2)), [0.3, 0, 0, 0, 0]);
  assert.deepEqual([r.root.find("Fountain")!.enabled, r.root.find("Ambulance")!.enabled], [false, false]);
  r.s.skipLesson(); winFirst(r); r.until(() => r.s.stage === "restored", null); assert.ok(lit(r.city.power[4], 0.95));
});

// The larger city: bridge, far bank, market, interchange, wing homes.
const grand = (r: Rig) => r.city.grand;
const winBoth = (r: Rig) => { winFirst(r); r.until(() => r.s.buttons.next, null); r.s.next(); winLast(r); };

test("last win: light crosses the bridge, reaches the far bank group by group, then the market, the interchange and the bus", () => {
  const r = rig(); r.s.skipLesson(); winBoth(r);
  const p = grand(r).power, bus = r.root.find("River bus")!, at = JSON.stringify(bus.pos);
  assert.deepEqual([...p], [0, 0, 0, 0, 0], "the wings and the far bank are dark when the last link closes");
  const t = times(r, {
    hospital: () => r.city.power[4] > 0.05, deckStart: () => lit(p[0], 0.04), deckMiddle: () => lit(p[0], 0.47), deckEnd: () => lit(p[0], 0.9),
    farLeft: () => lit(p[1], 0.12), farMiddle: () => lit(p[1], 0.4), farRight: () => lit(p[1], 0.7), market: () => lit(p[2], 0.6), interchange: () => lit(p[3], 0.3),
    bus: () => JSON.stringify(bus.pos) !== at, caption: () => r.s.stage === "restored",
  }, 8);
  console.log("grand city, seconds:", JSON.stringify(t));
  const order = [t.hospital, t.deckStart, t.deckMiddle, t.deckEnd, t.farMiddle, t.farRight, t.interchange, t.bus, t.caption];
  for (let i = 1; i < order.length; i++) assert.ok(order[i] > order[i - 1], `step ${i} comes after step ${i - 1}: ${order}`);
  assert.ok(t.farLeft > t.deckMiddle && t.market > t.farMiddle && t.market < t.interchange);
  for (let d = 0; d < 5; d++) assert.ok(lit(p[d], 0.95), `area ${d} is fully lit at the end`);
});

test("first win: the river stays the edge of the light", () => {
  const r = rig(); r.s.skipLesson(); winFirst(r); r.until(() => r.s.buttons.next, null);
  assert.deepEqual([...grand(r).power], [0, 0, 0, 0, 0]);
});

test("the outage runs market, bridge, far bank, interchange, and the hospital is last", () => {
  const r = rig(); r.until(() => r.s.stage === "storm", null);
  const p = grand(r).power, t = times(r, { market: () => p[2] < 0.5, bridge: () => p[0] < 0.5, far: () => p[1] < 0.5, transit: () => p[3] < 0.5, hospital: () => r.city.power[4] < 0.5 }, 3.4);
  assert.ok(t.market < t.bridge && t.bridge < t.far && t.far < t.transit && t.transit < t.hospital, JSON.stringify(t));
});

test("traffic coasts to a stop in the blackout, never jumps, and gives way at the main roads", () => {
  const r = rig(), bus = r.root.find("River bus")!, cars = r.city.cars as any[]; let last = { ...bus.pos }, jump = 0, closest = 9;
  const drive = (n: number, h: any) => { for (let i = 0; i < n; i++) { r.step(h); const d = Math.hypot(bus.pos.x - last.x, bus.pos.z - last.z); if (bus.scale.x > 0.05) jump = Math.max(jump, d); last = { ...bus.pos };
    for (const c of cars) if (bus.scale.x > 0.9) closest = Math.min(closest, Math.max(Math.abs(c.x - bus.pos.x) - 0.42, Math.abs(c.z - bus.pos.z) - 0.42)); } };
  while (r.s.stage !== "lesson") drive(1, null);
  drive(60, null); const parked = { ...bus.pos }; drive(120, null); assert.deepEqual({ ...bus.pos }, parked, "still during the blackout");
  r.s.skipLesson(); winBoth(r); last = { ...bus.pos }; r.until(() => r.s.stage === "restored", null); last = { ...bus.pos }; drive(FPS * 90, null);
  assert.ok(jump < 0.08, `largest step ${jump}`); assert.ok(closest > 0, `never overlaps another vehicle: ${closest}`);
});

test("replay, start over and a second game put every added light and vehicle back in step", () => {
  const r = rig(); r.s.skipLesson(); winBoth(r); r.until(() => r.s.buttons.replay, null);
  r.s.replay(); for (let i = 0; i < FPS * 2; i++) r.step(null); assert.deepEqual([...grand(r).power], [0, 0, 0, 0, 0], "replay goes dark again");
  winLast(r); for (let i = 0; i < FPS * 3; i++) r.step(null); // interrupt halfway through the restoration
  r.s.restart(); r.until(() => r.s.stage === "lesson", null); for (let i = 0; i < FPS * 2; i++) r.step(null);
  assert.deepEqual([...grand(r).power], [0, 0, 0, 0, 0]);
  r.s.skipLesson(); winBoth(r); r.until(() => r.s.stage === "restored", null); for (let d = 0; d < 5; d++) assert.ok(lit(grand(r).power[d], 0.95));
});
