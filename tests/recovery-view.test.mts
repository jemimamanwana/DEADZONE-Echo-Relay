// DEADZONE 2.0: runs the real city, signal and ring views on a stand-in for the Lens API, and checks what they show.
// It proves state and timing, not looks. The stand-in is the one from restoration.test.mts.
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
class V {  x: number; y: number; z: number; w: number; constructor(x = 0, y = 0, z = 0, w = 0) { this.x = x; this.y = y; this.z = z; this.w = w; } static up() { return new V(0, 1, 0); } static forward() { return new V(0, 0, 1); } }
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
const { SignalView, RingView } = await import("../Assets/Scripts/SignalView.ts");
const { Story } = await import("../Assets/Scripts/Story.ts");
const { RED } = await import("../Assets/Scripts/Render.ts");
Object.assign(V.prototype, { normalize(this: V) { return this; } }); Object.assign((globalThis as any).quat, { rotationFromTo: () => ({}) });

const hand = (x: number, z = 0): any => ({ palm: { x, y: 8, z }, joints: [] });
const R = hand(12), M = hand(0, -8), W = hand(-5, 4), E = hand(5, 4), FPS = 60;
function rig() {
  const root = new Obj("root"), mat = new Mat() as any, city: any = new CityView(root as any, mat, mat, mat), signals: any = new SignalView(root as any, mat), rings: any = new RingView(root as any, mat), s = new Story();
  for (const load of city.loading) load();
  s.openRestored();
  let frame = 0;
  // The same calls, in the same order, as DeadzoneMain.draw.
  const step = (h: any) => {
    frame++; if (frame % (FPS / 20) === 0) s.tick(h);
    const time = frame / FPS, dt = 1 / FPS, on = s.stage === "restoring" || s.stage === "restored";
    city.draw(s, dt, time);
    if (s.advanced) signals.drawOutage(s.lines, dt, s.investigating && s.stage !== "identified", on); else signals.draw(s.level, s.game.powered, s.game.occupied, on, dt);
    signals.drawPackets(s.stage === "replay" || s.stage === "diagnose" ? s.packets : null, 0);
    signals.celebrate(s.level, s.stage === "restoring" ? s.stageTicks / 20 : null, null);
    if (s.advanced) rings.drawOutage(s, null, dt, time); else rings.draw(s.game, s.playable, null, dt, time);
  };
  const until = (done: () => boolean, h: any = null) => { for (let i = 0; !done(); i++) { assert.ok(i < 6000, `stuck: ${s.stage}`); step(h); } };
  const settle = (h: any = null) => { for (let i = 0; i < FPS * 1.4; i++) step(h); };
  const seen = (prefix: string) => { const out: string[] = []; const walk = (o: Obj) => { if (!o.enabled) return; if (o.name.startsWith(prefix)) out.push(o.name); o.kids.forEach(walk); }; walk(root); return out; };
  const red = (key: string) => { const c = signals.segments[key].glow.color; return c.x === RED[0] && c.y === RED[1]; };
  return { root, city, signals, rings, s, step, until, settle, seen, red };
}
type Rig = ReturnType<typeof rig>;
const start = (r: Rig) => { r.until(() => r.s.buttons.outage); r.s.startOutage(); };
const toReroute = (r: Rig) => { start(r); r.until(() => r.s.stage === "diagnose"); r.until(() => r.s.stage === "reroute", M); };
const win = (r: Rig) => { r.until(() => r.s.game.echoes.length === 1, W); r.until(() => r.s.stage === "restoring", E); };
const dark = (r: Rig) => r.city.power.map((v: number) => v < 0.05);

test("the outage takes the middle, the right and the hospital, stops traffic and water, and leaves the left side lit", () => {
  const r = rig(); start(r); r.until(() => r.s.stage === "replay"); r.until(() => r.s.stage === "diagnose"); r.settle();
  assert.deepEqual(dark(r), [false, false, true, true, true]);
  assert.deepEqual(r.city.grand.power.map((v: number) => v > 0.5), [false, false, true, false, false], "only the market keeps its power");
  assert.equal(r.root.find("Fountain")!.enabled, false);
  const bus = r.root.find("Bus")!, x = bus.pos.x; r.settle(); assert.equal(bus.pos.x, x);
});

test("the replay shows the city as it was, then what the fault did to it", () => {
  const r = rig(); start(r); r.until(() => r.s.stage === "replay"); r.until(() => r.s.stageTicks === 60);
  assert.deepEqual(dark(r), [false, false, false, false, false]); assert.ok(r.seen("Packet").length >= 2);
  let red = 0, lowest = 99; const balls = r.signals.balls;
  r.until(() => r.s.stage === "diagnose", null); assert.deepEqual(dark(r), [false, false, true, true, true]);
  for (let i = 0; i < 400; i++) { r.step(null); balls.forEach((b: any, k: number) => { if (b.object.enabled && r.s.packets!.packets[k].lost > 0) { red++; lowest = Math.min(lowest, b.at.y); assert.ok(Math.abs(b.at.x) < 0.01 && Math.abs(b.at.z + 8) < 0.01, "lost at the middle relay"); } }); }
  assert.ok(red > 0 && lowest < 7, "a lost packet sinks as well as changing colour");
});

test("nothing red is drawn on the network until the player finds the fault; then a cross marks it", () => {
  const r = rig(); start(r); const mainLine = ["source-left", "left-middle", "middle-right", "right-destination"];
  while (r.s.stage !== "diagnose") { r.step(null); assert.ok(!mainLine.some(r.red)); assert.deepEqual(r.seen("Offline mark"), []); }
  r.settle(R); assert.ok(!mainLine.some(r.red)); assert.deepEqual(r.seen("Ring").sort(), ["Ring left", "Ring middle", "Ring right"]);
  r.until(() => r.s.stage === "identified", M); r.step(null); assert.deepEqual(mainLine.map(r.red), [false, true, true, false]); assert.deepEqual(r.seen("Offline mark"), ["Offline mark"]);
});

test("the win: signal turns off toward the front, the districts and traffic return, and the broken relay stays broken", () => {
  const r = rig(); toReroute(r); r.settle(); assert.deepEqual(dark(r), [false, false, true, true, true]);
  win(r); r.until(() => r.s.stage === "restored"); r.settle();
  assert.ok(r.city.power.every((v: number) => v > 1)); assert.ok(r.city.grand.power.every((v: number) => v > 1)); assert.equal(r.root.find("Fountain")!.enabled, true);
  const bus = r.root.find("River bus")!, was = JSON.stringify(bus.pos); r.settle(); assert.notEqual(JSON.stringify(bus.pos), was);
  assert.deepEqual(["left-middle", "middle-right"].map(r.red), [true, true]); assert.deepEqual(r.seen("Offline mark"), ["Offline mark"]);
  for (const k of ["source-left", "left-west", "west-east", "east-right", "right-destination"]) assert.equal(r.signals.segments[k].reveal, 1, k);
  assert.deepEqual(r.seen("Ring").sort(), ["Ring east", "Ring middle", "Ring west"]);
});

test("the solving pulse takes the way round and never touches the broken relay", () => {
  const r = rig(); toReroute(r); win(r); const comet = r.signals.comet, near = { front: 99, middle: 99 };
  while (r.s.stage === "restoring") { r.step(null); if (!comet.enabled) continue; near.front = Math.min(near.front, Math.hypot(comet.pos.x - 5, comet.pos.z - 4)); near.middle = Math.min(near.middle, Math.hypot(comet.pos.x, comet.pos.z + 8)); }
  assert.ok(near.front < 1, `${near.front}`); assert.ok(near.middle > 6, `${near.middle}`);
});

test("going back to the old levels leaves no line, ring, cross or packet of the new ones behind", () => {
  const r = rig(); toReroute(r); win(r); r.until(() => r.s.buttons.outage); r.s.restart(); r.until(() => r.s.stage === "lesson"); r.settle();
  const clean = () => assert.deepEqual([r.seen("Offline mark"), r.seen("Packet"), r.seen("left to west"), r.seen("west to east"), r.seen("east to right"), r.seen("Ring west"), r.seen("Ring east")], [[], [], [], [], [], [], []]);
  clean(); assert.deepEqual(r.city.power.map((v: number) => +v.toFixed(2)), [0.3, 0, 0, 0, 0]);
  const t = rig(); start(t); t.until(() => t.s.stage === "diagnose"); t.settle(); t.s.leave(); t.settle(); t.settle(); assert.ok(t.city.power.every((v: number) => v > 1), "leaving relights the city"); assert.deepEqual([t.seen("Packet"), t.seen("Offline mark"), t.seen("Ring")], [[], [], []]);
});

test("nothing is created while playing: the object count is fixed", () => {
  const r = rig(), count = (o: Obj): number => 1 + o.kids.reduce((n, k) => n + count(k), 0), n = count(r.root);
  for (let i = 0; i < 2; i++) { toReroute(r); win(r); r.until(() => r.s.buttons.outage); } assert.equal(count(r.root), n);
});
