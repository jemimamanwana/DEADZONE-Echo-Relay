// Groundwork for 2.0: the network model and the incident replay. Logic only; the current game does not use either.
import test from "node:test";
import assert from "node:assert/strict";
import { EchoGame, FINALE, LESSON, reachable, TICK_HZ, TWO_GAPS } from "../Assets/Scripts/EchoCore.ts";
import type { MaybeHand } from "../Assets/Scripts/EchoCore.ts";
import { check, fromLevel, signalFrom, validate } from "../Assets/Scripts/Network.ts";
import type { Network } from "../Assets/Scripts/Network.ts";
import { IncidentPlayer, IncidentRecorder, LONGEST_INCIDENT_TICKS } from "../Assets/Scripts/Incident.ts";
import { Story } from "../Assets/Scripts/Story.ts";

const at = (x: number, z = 0): MaybeHand => ({ palm: { x, y: 8, z }, joints: [{ x, y: 9, z }] });
const L = at(-12), R = at(12), M = at(0, -8);
const state = (g: EchoGame): string => JSON.stringify([g.phase, g.streak, g.loopTick, g.suspended, g.connected, [...g.occupied], [...g.powered], g.liveSite, g.recordingSite, g.echoes, g.dwellProgress, g.recordingProgress]);

test("without faults, the network agrees with the game for every way of holding the relays", () => {
  for (const level of [LESSON, TWO_GAPS, FINALE]) {
    const net = fromLevel(level), ids = level.sites.map((s) => s.id);
    validate(net);
    for (let bits = 0; bits < 1 << ids.length; bits++) {
      const held = new Set(ids.filter((_, i) => bits & (1 << i)));
      assert.deepEqual([...signalFrom(net, [], held, "source")].sort(), [...reachable(level, held)].sort(), `${level.id} ${[...held]}`);
    }
  }
});

test("a check stops where the fault is, and a second route goes round it", () => {
  const net = fromLevel(FINALE), all = new Set(["left", "middle", "right"]);
  assert.deepEqual(check(net, [], all, "source", "destination"), { reached: true, path: ["source", "left", "middle", "right", "destination"] });
  assert.deepEqual(check(net, [{ kind: "link-cut", target: "middle-right" }], all, "source", "destination"), { reached: false, path: ["source", "left", "middle"], next: "right" });
  assert.deepEqual(check(net, [{ kind: "node-down", target: "left" }], all, "source", "destination"), { reached: false, path: ["source"], next: "left" });
  assert.deepEqual(check(net, [], new Set(["left"]), "source", "destination"), { reached: false, path: ["source", "left"], next: "middle" });
  assert.deepEqual(check(net, [{ kind: "node-down", target: "source" }], all, "source", "destination"), { reached: false, path: [], next: "source" });
  const ring: Network = { nodes: [...net.nodes, { id: "spare", kind: "fixed" }], links: [...net.links, { id: "left-spare", a: "left", b: "spare" }, { id: "spare-right", a: "spare", b: "right" }] };
  assert.deepEqual(check(ring, [{ kind: "node-down", target: "middle" }], all, "source", "destination"), { reached: true, path: ["source", "left", "spare", "right", "destination"] });
});

test("networks and faults that could not be played are refused", () => {
  const net = fromLevel(TWO_GAPS);
  assert.throws(() => validate(net, [{ kind: "link-cut", target: "left" }]), /link-cut/);
  assert.throws(() => validate(net, [{ kind: "node-down", target: "nowhere" }]), /nowhere/);
  assert.throws(() => validate({ nodes: [...net.nodes, net.nodes[0]], links: net.links }), /share an id/);
  assert.throws(() => validate({ nodes: net.nodes, links: [{ id: "x", a: "left", b: "left" }] }), /two different/);
});

/** Plays the real Story with the recorder beside it, the way the main script would. */
function recordFinale(): { recorder: IncidentRecorder; seen: string[]; events: string[] } {
  const s = new Story(), recorder = new IncidentRecorder(), seen: string[] = [], events: string[] = [];
  const react = (): void => { for (const e of s.drainEvents()) if (e === "level-started") { recorder.begin(s.level); seen.length = 0; events.length = 0; } else events.push(e); };
  const run = (done: () => boolean, hand: MaybeHand): void => {
    for (let i = 0; !done(); i++) {
      assert.ok(i < 1000, `stuck in ${s.stage}`);
      const playing = s.playable; if (playing) recorder.tick(hand);
      s.tick(hand); if (playing) seen.push(state(s.game)); react();
    }
  };
  s.skipLesson(); react();
  run(() => s.game.echoes.length === 1, L); run(() => s.stage === "restored", R); s.next(); react();
  run(() => s.game.echoes.length === 1, L);
  run(() => s.game.phase === "recording", M);
  recorder.command("suspend"); s.suspend(); react(); run(() => s.game.suspended, M);
  for (let i = 0; i < 7; i++) { recorder.tick(null); s.tick(null); seen.push(state(s.game)); react(); }
  recorder.command("resume"); s.resume(); react();
  run(() => s.game.echoes.length === 2, M); recorder.command("undo"); s.undo(); react();
  run(() => s.game.echoes.length === 2, M); run(() => s.stage === "restoring", R);
  return { recorder, seen, events };
}

test("a recorded attempt replays tick for tick, with pauses, an undo and both echoes", () => {
  const { recorder, seen, events } = recordFinale(), incident = recorder.incident!, player = new IncidentPlayer(incident);
  assert.equal(incident.level, FINALE); assert.equal(player.length, seen.length); assert.ok(seen.length > 400);
  // A command changes the state after the tick it follows, so those ticks are compared on the next one.
  const commanded = new Set(incident.commands.map((c) => c.tick));
  for (let i = 0; i < seen.length; i++) { player.step(); if (!commanded.has(player.tick)) assert.equal(state(player.game), seen[i], `tick ${i}`); }
  assert.equal(player.game.phase, "complete"); assert.ok(player.finished);
  assert.deepEqual(player.timeline.map((e) => e.event), events);
});

test("seeking lands on the same state from either direction", () => {
  const { recorder } = recordFinale(), incident = recorder.incident!, a = new IncidentPlayer(incident), b = new IncidentPlayer(incident);
  b.seek(b.length);
  for (const t of [0, 1, 97, 200, 333, a.length]) { a.seek(t); b.seek(t); assert.equal(state(a.game), state(b.game), `tick ${t}`); assert.deepEqual(a.timeline, b.timeline); }
  a.seek(-5); assert.equal(a.tick, 0); a.seek(1e9); assert.equal(a.tick, a.length);
});

test("recordings are copies, are bounded, and can be forgotten", () => {
  const recorder = new IncidentRecorder(), hand = at(-12)!;
  recorder.tick(hand); assert.equal(recorder.incident, null, "nothing is kept before a level starts");
  recorder.begin(TWO_GAPS); recorder.tick(hand); hand.palm.x = 99; hand.joints[0].x = 99;
  assert.deepEqual(recorder.incident!.hands[0], at(-12));
  const early = recorder.incident!; recorder.tick(null); assert.equal(early.hands.length, 1);
  for (let i = 0; i < LONGEST_INCIDENT_TICKS + 5; i++) recorder.tick(null);
  assert.equal(recorder.incident!.hands.length, LONGEST_INCIDENT_TICKS); assert.ok(recorder.full);
  const last = recorder.incident!.commands.length; recorder.command("undo"); assert.equal(recorder.incident!.commands.length, last);
  recorder.forget(); assert.equal(recorder.incident, null); assert.equal(LONGEST_INCIDENT_TICKS / TICK_HZ, 180);
});
