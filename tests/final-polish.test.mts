// The final polish pass: captions that explain the story, the first success without a failure sound, one bright button, and the
// readable network. Runs the real story, sound, button and signal code on a stand-in for the Lens API: state, not looks or loudness.
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { readFileSync } from "node:fs";

registerHooks({
  resolve(url, context, next) { return url.startsWith("UIKit.lspkg") ? { url: "stub:" + url, shortCircuit: true } : next(url, context); },
  load(url, context, next) {
    if (url.startsWith("stub:")) return { format: "module", source: "export const Button = {}, addContentToElement = 0, createChildSceneObjectWithParentLayer = 0;", shortCircuit: true };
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
const played: string[] = [];
Object.assign(globalThis, { requireAsset: (path: string) => path.replace(/.*\/|\.wav/g, ""), Audio: { PlaybackMode: {} } });
const S = await import("../Assets/Scripts/Story.ts");
const { TICK_HZ } = await import("../Assets/Scripts/EchoCore.ts");
const { STRIKE_AT } = await import("../Assets/Scripts/CityView.ts");
const { SoundBox } = await import("../Assets/Scripts/SoundBox.ts");
const { MAIN_ACTIONS } = await import("../Assets/Scripts/ControlsUI.ts");
const { SignalView } = await import("../Assets/Scripts/SignalView.ts");
const { AMBER, CYAN, RED, Look } = await import("../Assets/Scripts/Render.ts") as any;
Object.assign(V.prototype, { normalize(this: V) { return this; } }); Object.assign((globalThis as any).quat, { rotationFromTo: () => ({}) });

type Story = InstanceType<typeof S.Story>;
const hand = (x: number, z = 0): any => ({ palm: { x, y: 8, z }, joints: [] });
const L = hand(-12), R = hand(12), M = hand(0, -8), W = hand(-5, 4), E = hand(5, 4);
const until = (s: Story, done: () => boolean, h: any = null, each: () => void = () => {}) => { for (let i = 0; !done(); i++) { assert.ok(i < 3000, `stuck: ${s.stage}`); s.tick(h); each(); } };
const restored = () => { const s = new S.Story(); s.openRestored(); until(s, () => s.buttons.outage); return s; };
const toReroute = () => { const s = restored(); s.startOutage(); until(s, () => s.stage === "diagnose"); until(s, () => s.stage === "reroute", M); return s; };
function sounds() {
  const parent = { createComponent: () => { const a: any = { play: () => played.push(a.audioTrack) }; return a; } };
  const box = new SoundBox(parent as any, true); for (const load of box.loading) load(); played.length = 0; return box;
}
/** One tick at a time, exactly as DeadzoneMain.react hands events over. */
const hear = (s: Story, box: any) => () => box.events(s.drainEvents());

test("the lightning is named from the moment it strikes until the lesson starts, for long enough to read", () => {
  const s = new S.Story(); until(s, () => s.stage === "storm"); let named = 0;
  assert.equal(S.STRIKE_TICKS, STRIKE_AT * TICK_HZ, "words and bolt share one clock");
  until(s, () => s.stage === "lesson", null, () => { if (s.stage !== "storm") return; const on = s.stageTicks >= S.STRIKE_TICKS; assert.equal(s.prompt?.text, on ? "Lightning knocked out the network" : undefined); if (on) named++; });
  assert.ok(named >= 2.5 * TICK_HZ, `${named} ticks`);
});

test("the violet hand is introduced as the past self with the first echo, and only then", () => {
  const s = new S.Story(); s.skipLesson(); assert.doesNotMatch(s.prompt!.text, /violet/);
  until(s, () => s.game.echoes.length === 1, L); assert.match(s.prompt!.text, /^The violet hand is your past self\n/);
  until(s, () => s.buttons.next, R); s.next(); until(s, () => s.game.echoes.length === 1, L); assert.doesNotMatch(s.prompt!.text, /violet/);
});

test("level 5 says the relay can't be repaired, that the route goes around it, and what kept the city connected", () => {
  const s = toReroute(); assert.match(s.prompt!.text, /burnt out and can't be repaired\nFind another way/);
  until(s, () => s.stageTicks > S.HINT_TICKS); assert.match(s.prompt!.text, /^Go around it/);
  until(s, () => s.game.echoes.length === 1, W); until(s, () => s.stage === "restored", E); until(s, () => s.stageTicks > S.CLOSING_TICKS); assert.match(s.prompt!.text, /still offline\nYour alternative route/);
});

test("captions stay short: at most two lines of 46 characters, and the countdown never says 0", () => {
  const seen = new Set<string>(), note = (s: Story) => () => { if (s.prompt) seen.add(s.prompt.text); };
  const s = new S.Story(), n = note(s);
  until(s, () => s.stage === "lesson", null, n); until(s, () => s.game.phase === "release", L, n); until(s, () => s.stage === "two-gaps", null, n);
  until(s, () => s.game.echoes.length === 1, L, n); until(s, () => s.buttons.next, R, n); s.next();
  until(s, () => s.game.echoes.length === 1, L, n); until(s, () => s.game.echoes.length === 2, M, n); until(s, () => s.buttons.outage, R, n); s.startOutage();
  until(s, () => s.stage === "diagnose", null, n); for (let i = 0; i < 40; i++) { s.tick(R); n(); } until(s, () => s.stage === "reroute", M, n);
  for (let i = 0; i < 200; i++) { s.tick(i < 40 ? M : null); n(); } until(s, () => s.game.echoes.length === 1, W, n); until(s, () => s.buttons.outage, E, n);
  assert.ok(seen.size > 15); for (const text of seen) { const lines = text.split("\n"); assert.ok(lines.length < 3 && lines.every((l) => l.length <= 46), text); assert.doesNotMatch(text, /in 0/); }
});

test("finishing the lesson no longer plays the failure sound", () => {
  const s = new S.Story(), box = sounds(), h = hear(s, box);
  until(s, () => s.stage === "lesson", null, h); until(s, () => s.game.phase === "release", L, h); until(s, () => s.stage === "two-gaps", null, h);
  assert.deepEqual(played, ["storm", "linked"]);
});

test("every other sound still plays, the real failures included", () => {
  const s = new S.Story(), box = sounds(), h = hear(s, box); s.skipLesson(); h();
  until(s, () => s.game.phase === "recording", L, h); for (let i = 0; i < 10; i++) { s.tick(L); h(); } until(s, () => s.game.phase !== "recording", null, h); assert.deepEqual(played, ["record", "lost"], "too short");
  played.length = 0; until(s, () => s.game.echoes.length === 1, L, h); until(s, () => s.game.connected, R, h); s.tick(null); h(); assert.deepEqual(played, ["record", "saved", "linked", "lost"], "letting go too early");
  played.length = 0; until(s, () => s.stage === "restoring", R, h); assert.deepEqual(played, ["linked", "restored"]);
  const t = restored(), g = hear(t, box); t.drainEvents(); played.length = 0; t.startOutage(); g(); until(t, () => t.stage === "diagnose", null, g); for (let i = 0; i < 40; i++) { t.tick(R); g(); } until(t, () => t.stage === "identified", M, g);
  assert.deepEqual(played, ["lost", "touch", "saved"]);
});

test("one bright button at a time: Next after level 2, New outage after the finale", () => {
  assert.deepEqual([...MAIN_ACTIONS].sort(), ["next", "outage"]);
  const s = new S.Story(); s.skipLesson(); until(s, () => s.game.echoes.length === 1, L); until(s, () => s.buttons.next, R); assert.equal(s.buttons.outage, false);
  const t = restored(); assert.deepEqual([t.buttons.outage, t.buttons.next, t.buttons.replay], [true, false, true]);
});

function view() {
  const root = new Obj("root"), signals: any = new SignalView(root as any, new Mat() as any);
  const draw = (s: Story) => { signals.drawOutage(s.lines, 1 / 20, s.investigating && s.stage !== "identified", s.stage === "restoring" || s.stage === "restored"); signals.drawPackets(s.stage === "replay" || s.stage === "diagnose" ? s.packets : null, 0); };
  const line = (key: string) => { const g = signals.segments[key].glow; return { look: g.form.x, dash: g.form.z, speed: g.form.w, alpha: g.color.w, is: (c: number[]) => g.color.x === c[0] && g.color.y === c[1] }; };
  return { root, signals, draw, line };
}

test("while the fault is traced only the packets move: white, haloed, with a tail that a lost packet doesn't have", () => {
  const v = view(), s = restored(); s.startOutage(); let flying = 0, lost = 0;
  until(s, () => s.stage === "diagnose", null, () => {
    v.draw(s); assert.equal(v.line("source-left").look, Look.Plain); assert.equal(v.line("source-left").speed, 0);
    if (s.stage !== "replay") return;
    v.signals.balls.forEach((b: any, i: number) => { const p = s.packets!.packets[i]; if (!p.active) return; assert.equal(b.tailObject.enabled, p.lost === 0); const c = b.glow.color; if (p.lost) { lost++; assert.equal(c.x, RED[0]); } else { flying++; assert.deepEqual([c.x, c.y, c.z], [1, 1, 1]); } });
  });
  assert.ok(flying > 50 && lost > 10);
});

test("a red ring opens at the damaged relay for each lost packet, fades, and is never there without one", () => {
  const v = view(), s = restored(); s.startOutage(); let last = 0, grew = 0, shown = 0;
  const look = () => {
    v.draw(s);
    const lost = (s.stage === "replay" || s.stage === "diagnose") && s.packets!.packets.some((p) => p.active && p.lost > 0), ring = v.signals.loss;
    assert.equal(ring.enabled, lost); if (!lost) { last = 0; return; }
    shown++; assert.ok(Math.abs(ring.pos.x) < 0.01 && Math.abs(ring.pos.y - 8) < 0.01 && Math.abs(ring.pos.z + 8) < 0.01); if (ring.scale.x > last && last > 0) grew++; last = ring.scale.x; assert.ok(last < 3.95, "stays inside the relay's own ring");
  };
  until(s, () => s.stage === "diagnose" && s.stageTicks > 60, null, look); until(s, () => s.stage === "identified", M, look);
  v.draw(s); assert.equal(v.signals.loss.enabled, false); assert.ok(shown > 20 && grew > 10);
});

test("the way round is one unbroken amber row moving toward the hospital; the broken line stays broken, then steps back", () => {
  const v = view(), s = toReroute(); v.draw(s);
  for (const key of ["left-west", "west-east", "east-right"]) { const l = v.line(key); assert.ok(l.is(AMBER) && l.look === Look.Dashes && l.speed > 0, key); }
  const red = v.line("left-middle"); assert.ok(red.is(RED) && red.look === Look.Broken && red.alpha > 0.9);
  until(s, () => s.game.echoes.length === 1, W); until(s, () => s.stage === "restored", E, () => v.draw(s));
  assert.ok(v.line("west-east").is(CYAN)); const old = v.line("middle-right"); assert.ok(old.is(RED) && old.look === Look.Broken && old.alpha < 0.5);
});
