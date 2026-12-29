// DEADZONE 2.0: the outage, its replay, the inspection and the way round. Logic only.
import test from "node:test";
import assert from "node:assert/strict";
import { CONNECT_TICKS, FINALE, LESSON, LOOP_TICKS, TWO_GAPS } from "../Assets/Scripts/EchoCore.ts";
import type { MaybeHand } from "../Assets/Scripts/EchoCore.ts";
import { check, fromLevel, signalFrom, validate } from "../Assets/Scripts/Network.ts";
import { BREAKS_AT, FIND_FAULT, FRONT, INSPECT_TICKS, Inspection, PacketRun, REPLAY_TICKS, REROUTE, inspect, lineStates } from "../Assets/Scripts/Outage.ts";
import { BREATHE_TICKS, OUTAGE_AT, Story } from "../Assets/Scripts/Story.ts";
import { IncidentPlayer, IncidentRecorder } from "../Assets/Scripts/Incident.ts";

const at = (x: number, z = 0): MaybeHand => ({ palm: { x, y: 8, z }, joints: [] });
const L = at(-12), M = at(0, -8), R = at(12), W = at(-5, 4), E = at(5, 4), AWAY = at(0, 9);
const run = (s: Story, n: number, h: MaybeHand) => { for (let i = 0; i < n; i++) s.tick(h); };
function until(s: Story, done: () => boolean, h: MaybeHand, limit = 1500) {
  for (let i = 0; i < limit; i++) { if (done()) return; s.tick(h); }
  assert.fail(`never reached; stage=${s.stage} phase=${s.game.phase}`);
}
const stage = (s: Story, name: string) => () => s.stage === name;
/** The honest way there: win the finale. */
function toRestored(s = new Story()): Story {
  s.skipLesson(); until(s, () => s.game.echoes.length === 1, L); until(s, () => s.buttons.next, R); s.next();
  until(s, () => s.game.echoes.length === 1, L); until(s, () => s.game.echoes.length === 2, M); until(s, stage(s, "restored"), R); until(s, () => s.buttons.outage, null);
  return s;
}
const toDiagnose = (s = toRestored()): Story => { s.startOutage(); until(s, stage(s, "diagnose"), null); return s; };
const toReroute = (s = toDiagnose()): Story => { until(s, stage(s, "identified"), M); until(s, stage(s, "reroute"), null); return s; };
const solve = (s: Story, first = W, then = E): Story => { until(s, () => s.game.echoes.length === 1, first); until(s, stage(s, "restored"), then); return s; };

// ---- The network

test("both new levels are valid networks, and the old three have no faults", () => {
  for (const l of [FIND_FAULT, REROUTE]) validate(fromLevel(l), l.faults);
  for (const l of [LESSON, TWO_GAPS, FINALE]) assert.equal(l.faults, undefined);
});

test("fault propagation: everything beyond the broken relay goes dark, everything before it does not", () => {
  const all = new Set(FIND_FAULT.sites.map((s) => s.id)), net = fromLevel(FIND_FAULT);
  assert.deepEqual([...signalFrom(net, [], all, "source")], ["source", "left", "middle", "right", "destination"]);
  assert.deepEqual([...signalFrom(net, FIND_FAULT.faults!, all, "source")], ["source", "left"]);
});

test("the damaged relay blocks every way of using the main line, and only both front rings together get round it", () => {
  const net = fromLevel(REROUTE), ids = REROUTE.sites.map((s) => s.id);
  for (let bits = 0; bits < 1 << ids.length; bits++) {
    const held = new Set(ids.filter((_, i) => bits & (1 << i)));
    assert.equal(signalFrom(net, REROUTE.faults!, held, "source").has("destination"), held.has("west") && held.has("east"), `held: ${[...held]}`);
  }
  const way = check(net, REROUTE.faults!, new Set(["west", "east", "middle"]), "source", "destination");
  assert.deepEqual(way, { reached: true, path: ["source", "left", "west", "east", "right", "destination"] });
  // The block is the fault and nothing else: mend it and the main line works with one hand.
  assert.ok(signalFrom(net, [], new Set(["middle"]), "source").has("destination"));
});

test("hands are asked for at places a hand can tell apart", () => {
  for (const level of [FIND_FAULT, REROUTE]) for (const a of level.sites) for (const b of level.sites) if (a !== b)
    assert.ok(Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z) > 8, `${a.id} ${b.id}`);
});

// ---- The replay

test("replay: packets arrive before the break, then every one of them ends at the broken relay", () => {
  const p = new PacketRun(FIND_FAULT, BREAKS_AT); let before = 0;
  for (let i = 0; i < REPLAY_TICKS; i++) { if (i === BREAKS_AT - 1) { before = p.delivered; assert.deepEqual(p.lostAt, {}); assert.ok(p.service.has("destination")); } p.step(); }
  assert.ok(before >= 1, "the player sees it working first");
  assert.deepEqual(Object.keys(p.lostAt), ["middle"]); assert.ok(p.lostAt.middle >= 3, "and sees it fail more than once");
  assert.ok(!p.service.has("destination") && !p.service.has("right") && p.service.has("left"));
});

test("replay: packets stop because of the network, so another fault stops them somewhere else, and no fault stops none", () => {
  const lost = (faults: any) => { const p = new PacketRun({ ...FIND_FAULT, faults }, 0); for (let i = 0; i < 200; i++) p.step(); return [Object.keys(p.lostAt), p.delivered > 0]; };
  assert.deepEqual(lost([{ kind: "node-down", target: "right" }]), [["right"], false]);
  assert.deepEqual(lost([{ kind: "node-down", target: "left" }]), [["left"], false]);
  assert.deepEqual(lost([{ kind: "link-cut", target: "middle-right" }]), [["middle-right"], false]);
  assert.deepEqual(lost([]), [[], true]);
});

test("replay: the same every time, and never needs more packets than it has", () => {
  const trace = () => { const p = new PacketRun(FIND_FAULT, BREAKS_AT), out: string[] = []; for (let i = 0; i < REPLAY_TICKS; i++) { p.step(); out.push(JSON.stringify(p.packets)); } return out; };
  assert.deepEqual(trace(), trace());
  const p = new PacketRun(FIND_FAULT, BREAKS_AT), pool = p.packets.slice(); for (let i = 0; i < 4000; i++) { p.step(); if (i % 18 === 0) assert.ok(p.packets.some((x) => x.active && x.ticks === 0 && x.hop === 0), `launch at ${i}`); }
  assert.deepEqual(p.packets, pool, "no packet objects are added while it runs"); assert.ok(p.packets.every((x, i) => x === pool[i]));
});

test("replay can be stopped, and watched again from the beginning, with nothing left over", () => {
  const s = toRestored(); s.startOutage(); until(s, stage(s, "replay"), null); assert.equal(s.buttons.stop, true);
  run(s, 100, null); s.stopReplay(); assert.equal(s.stage, "diagnose"); assert.equal(s.packets!.tick, 0);
  s.stopReplay(); assert.equal(s.stage, "diagnose", "a second press does nothing");
  run(s, 30, null); assert.equal(s.buttons.watch, true); s.watch();
  assert.deepEqual([s.stage, s.stageTicks, s.packets!.tick, s.packets!.delivered, Object.keys(s.packets!.lostAt).length], ["replay", 0, 0, 0, 0]);
  assert.ok(s.service.has("destination"), "it begins with the city as it was");
  until(s, stage(s, "diagnose"), null); assert.ok(!s.service.has("destination"));
});

test("the replay never names or marks the broken relay", () => {
  const s = toRestored(); s.startOutage();
  while (s.stage !== "diagnose") { s.tick(null); if (s.stage === "outage" || s.stage === "replay") { assert.deepEqual(s.marks, {}); assert.ok(!Object.values(s.lines).some((l) => l.startsWith("damaged"))); assert.ok(!s.prompt || s.prompt.target !== "middle"); } }
  s.tick(null); assert.deepEqual(s.marks, { left: "check", middle: "check", right: "check" }, "all three look alike");
  assert.deepEqual(s.lines, { "source-left": "live", "left-middle": "live", "middle-right": "idle", "right-destination": "idle" });
});

// ---- Finding the fault

test("a relay answers for itself: broken, passing the signal on, or fine but reached by nothing", () => {
  assert.deepEqual(["left", "middle", "right"].map((id) => inspect(FIND_FAULT, id)), ["passing", "damaged", "silent"]);
  const other = { ...FIND_FAULT, faults: [{ kind: "node-down" as const, target: "left" }] };
  assert.deepEqual(["left", "middle", "right"].map((id) => inspect(other, id)), ["damaged", "silent", "silent"]);
});

test("correct identification takes a steady hand, then moves on to the way round", () => {
  const s = toDiagnose(); s.drainEvents();
  run(s, INSPECT_TICKS - 1, M); assert.equal(s.stage, "diagnose"); assert.equal(s.prompt!.text, "Checking this relay");
  run(s, 1, M); assert.equal(s.stage, "identified"); assert.equal(s.prompt!.text, "Fault identified");
  assert.deepEqual(s.drainEvents(), ["fault-found"]); assert.equal(s.marks.middle, "damaged");
  assert.deepEqual([s.lines["left-middle"], s.lines["middle-right"]], ["damaged-b", "damaged-a"]);
  until(s, stage(s, "reroute"), null); assert.equal(s.level, REROUTE);
});

test("incorrect choices explain themselves, cost nothing, and don't repeat until the hand leaves", () => {
  const s = toDiagnose(); s.drainEvents();
  run(s, INSPECT_TICKS, L); assert.match(s.prompt!.text, /The signal passes through it/); assert.equal(s.marks.left, "passing");
  run(s, INSPECT_TICKS * 2, L); assert.deepEqual(s.drainEvents(), ["relay-works"]);
  run(s, INSPECT_TICKS, R); assert.match(s.prompt!.text, /No signal is reaching it/); assert.equal(s.marks.right, "silent");
  run(s, 2, null); run(s, INSPECT_TICKS, L); assert.deepEqual(s.drainEvents(), ["relay-works", "relay-works"]);
  assert.equal(s.stage, "diagnose"); until(s, stage(s, "identified"), M);
});

test("brushing past every ring identifies nothing", () => {
  const s = toDiagnose(); for (let i = 0; i < 40; i++) for (const h of [L, M, R, AWAY]) run(s, 8, h);
  assert.equal(s.stage, "diagnose"); assert.deepEqual(s.inspection!.findings, {});
  run(s, 6000, null); assert.equal(s.stage, "diagnose", "and waiting doesn't either");
});

test("tracking loss in the outage, the replay and the inspection: all wait, and a half-filled ring is dropped", () => {
  const s = toRestored(); s.startOutage(); run(s, 10, null);
  for (const name of ["outage", "replay", "diagnose"]) {
    until(s, stage(s, name), null); run(s, 12, name === "diagnose" ? M : null); s.drainEvents();
    const was = [s.stageTicks, s.packets!.tick]; s.suspend(); s.suspend(); run(s, 60, M);
    assert.deepEqual([s.stageTicks, s.packets!.tick], was, name); assert.equal(s.stage, name);
    assert.deepEqual([s.prompt!.text, s.prompt!.follow], ["Look at the city to find it again", true]);
    s.resume(); assert.deepEqual(s.drainEvents(), ["suspended", "resumed"]); assert.notEqual(s.prompt?.follow, true);
  }
  run(s, INSPECT_TICKS - 1, M); assert.equal(s.stage, "diagnose", "counted from zero again"); run(s, 1, M); assert.equal(s.stage, "identified");
});

// ---- The way round

test("holding the damaged relay carries nothing, records nothing, and says so", () => {
  const s = toReroute(); run(s, 400, M);
  assert.deepEqual([s.stage, s.game.phase, s.game.echoes.length, s.game.connected], ["reroute", "ready", 0, false]);
  assert.ok(s.game.occupied.has("middle") && !s.game.powered.has("middle")); assert.match(s.prompt!.text, /^This relay is offline/);
  until(s, () => s.game.echoes.length === 1, W); run(s, 400, M); assert.equal(s.game.connected, false, "an echo in front and a hand on the main line is not a way round");
  assert.equal(s.stage, "reroute"); until(s, stage(s, "restored"), E);
});

test("the way round works from either end, takes both rings, and the full hold", () => {
  for (const [first, then] of [[W, E], [E, W]]) {
    const s = toReroute(); run(s, 200, null); assert.equal(s.stage, "reroute");
    until(s, () => s.game.echoes.length === 1, first); run(s, 200, null); assert.equal(s.game.connected, false, "one echo is not enough");
    run(s, CONNECT_TICKS - 1, then); assert.equal(s.stage, "reroute"); assert.ok(s.game.connected);
    run(s, 1, then); assert.equal(s.stage, "restoring");
  }
});

test("after the win the hospital is served by the way round, and the damaged relay is still offline", () => {
  const s = solve(toReroute()); run(s, 200, null);
  assert.ok(s.service.has("destination") && s.service.has("right")); assert.ok(!s.service.has("middle"));
  assert.equal(s.marks.middle, "damaged"); assert.deepEqual([s.marks.west, s.marks.east], ["stable", "stable"]);
  assert.deepEqual(s.lines, { "source-left": "live", "left-middle": "damaged-b", "middle-right": "damaged-a", "right-destination": "live", "left-west": "live", "west-east": "live", "east-right": "live" });
  assert.equal(inspect(FIND_FAULT, "middle"), "damaged");
  assert.equal(s.prompt!.text, "One relay is still offline\nYour alternative route kept the city connected");
});

test("closing lines come in order", () => {
  const s = toReroute(); until(s, () => s.game.echoes.length === 1, W); until(s, stage(s, "restored"), E);
  assert.equal(s.prompt!.text, "Connection restored"); until(s, () => s.prompt!.text !== "Connection restored", null); assert.match(s.prompt!.text, /still offline/);
});

test("an echo that leaves its ring drops the connection, and it comes back with the loop", () => {
  const s = toReroute(); until(s, () => s.game.phase === "recording", W);
  // In the ring for 35 ticks, out for the rest: long enough to keep, too short to hold the whole loop.
  run(s, 35, W); until(s, () => s.game.echoes.length === 1, AWAY);
  const seen: boolean[] = []; s.game.streak = 0;
  for (let i = 0; i < LOOP_TICKS * 2; i++) { s.tick(i % 10 < 9 ? E : null); seen.push(s.game.connected); }
  const flips = seen.filter((v, i) => i > 0 && v !== seen[i - 1]).length;
  assert.ok(seen.includes(true) && seen.includes(false) && flips >= 4); assert.equal(s.stage, "reroute");
  until(s, stage(s, "restoring"), E);
});

test("undo and re-record: the echo goes, the connection goes with it, and the level can still be won", () => {
  const s = toReroute(); assert.equal(s.buttons.rerecord, false);
  until(s, () => s.game.echoes.length === 1, W); assert.equal(s.buttons.rerecord, true); run(s, 5, E); assert.ok(s.game.connected);
  s.undo(); assert.deepEqual([s.game.echoes.length, s.game.streak, s.game.phase], [0, 0, "ready"]);
  s.tick(null); assert.ok(!s.service.has("destination")); assert.equal(s.lines["left-west"], "open-b");
  run(s, 20, E); s.undo(); assert.equal(s.game.phase, "ready", "a recording can be abandoned too"); solve(s, E, W);
});

test("tracking loss while rerouting keeps the echo and drops the connection", () => {
  const s = toReroute(); until(s, () => s.game.echoes.length === 1, W); run(s, 20, E);
  s.suspend(); s.tick(E); assert.equal(s.game.connected, false); assert.equal(s.game.echoes.length, 1); assert.equal(s.prompt!.follow, true);
  s.resume(); run(s, CONNECT_TICKS - 1, E); assert.equal(s.stage, "reroute", "the hold starts again"); run(s, 1, E); assert.equal(s.stage, "restoring");
});

test("the player gets time to look before a ring is pointed out", () => {
  const s = toReroute(); assert.match(s.prompt!.text, /can't be repaired\nFind another way/); assert.equal(s.prompt!.target, "city");
  run(s, 170, null); assert.equal(s.prompt!.target, "west"); until(s, () => s.game.echoes.length === 1, W); assert.equal(s.prompt!.target, "east");
});

test("a rerouted win can be recorded and replayed exactly, fault included", () => {
  const s = toReroute(), rec = new IncidentRecorder(); rec.begin(s.level);
  const play = (done: () => boolean, h: MaybeHand) => { for (let i = 0; !done(); i++) { assert.ok(i < 500); rec.tick(h); s.tick(h); } };
  play(() => s.game.echoes.length === 1, W); play(() => s.stage === "restoring", E);
  const p = new IncidentPlayer(rec.incident!); p.seek(p.length); assert.equal(p.game.phase, "complete"); assert.ok(!p.game.powered.has("middle") && p.game.powered.has("destination"));
});

// ---- Getting in, out and round again

test("the outage is optional: it only starts from a restored city, and the first three levels never mention it", () => {
  const s = new Story(); s.startOutage(); assert.equal(s.stage, "online");
  s.skipLesson(); s.startOutage(); assert.equal(s.stage, "two-gaps"); assert.deepEqual([s.lines, s.marks, s.packets, s.advanced], [{}, {}, null, false]);
  until(s, () => s.game.echoes.length === 1, L); until(s, stage(s, "restored"), R); run(s, BREATHE_TICKS, null); assert.equal(s.buttons.outage, false); s.startOutage(); assert.equal(s.stage, "restored");
  s.next(); toRestoredFinale(s); assert.equal(s.buttons.replay, true); s.replay(); assert.equal(s.stage, "finale", "the finale can still be replayed instead");
});
function toRestoredFinale(s: Story) { until(s, () => s.game.echoes.length === 1, L); until(s, () => s.game.echoes.length === 2, M); until(s, stage(s, "restored"), R); run(s, BREATHE_TICKS, null); }

test("leaving goes back to the restored city from the inspection and from the way round", () => {
  for (const make of [() => toDiagnose(), () => toReroute()]) {
    const s = make(); run(s, 30, W); assert.equal(s.buttons.leave, true); s.leave();
    assert.deepEqual([s.stage, s.level, s.packets, s.inspection, s.lines, s.marks, s.game.echoes.length], ["restored", FINALE, null, null, {}, {}, 0]);
    run(s, BREATHE_TICKS, null); assert.deepEqual([s.buttons.outage, s.buttons.replay], [true, true]);
  }
  const t = toRestored(); t.leave(); assert.equal(t.stage, "restored");
});

test("buttons pressed at the wrong time do nothing", () => {
  const s = toDiagnose(); for (const f of ["undo", "replay", "next", "skipLesson", "stopReplay", "startOutage"] as const) s[f](); assert.equal(s.stage, "diagnose");
  toReroute(s); for (const f of ["watch", "stopReplay", "replay", "next", "skipLesson", "startOutage"] as const) s[f](); assert.equal(s.stage, "reroute");
});

test("restart after everything opens the first level with nothing left of the outage", () => {
  const s = solve(toReroute()); s.restart();
  assert.deepEqual([s.stage, s.level, s.packets, s.inspection, s.lines, s.marks, s.advanced], ["online", LESSON, null, null, {}, {}, false]);
  until(s, stage(s, "lesson"), null); until(s, () => s.game.phase === "release", L); s.tick(null); assert.equal(s.stage, "bridge");
});

test("the outage played five times in a row is identical and carries nothing over", () => {
  const s = toRestored(), runs: string[] = [];
  for (let i = 0; i < 5; i++) {
    s.drainEvents(); let ticks = 0; const step = (done: () => boolean, h: MaybeHand) => { while (!done()) { assert.ok(ticks < 5000); s.tick(h); ticks++; } };
    s.startOutage(); assert.deepEqual([s.game.echoes.length, s.game.connected, Object.keys(s.inspection!.findings).length], [0, false, 0]);
    step(stage(s, "diagnose"), null); step(() => s.inspection!.findings.right !== undefined, R); step(stage(s, "identified"), M); step(stage(s, "reroute"), null);
    step(() => s.game.echoes.length === 1, W); s.undo(); step(() => s.game.echoes.length === 1, W); step(stage(s, "restored"), E); step(() => s.buttons.outage, null);
    runs.push(JSON.stringify([ticks, s.drainEvents(), s.lines, s.marks]));
  }
  for (const r of runs) assert.equal(r, runs[0]);
});

test("whole game twice, old levels and new, with no stale network state between them", () => {
  const s = new Story();
  for (let i = 0; i < 2; i++) {
    toRestored(s); assert.deepEqual([s.game.level, s.service.has("destination")], [FINALE, true]);
    solve(toReroute(toDiagnose(s))); s.restart(); s.drainEvents(); assert.deepEqual([...s.game.powered], ["source"]);
  }
});

test("lines tell apart a wait for a hand, a sound line with nothing on it, and a broken one", () => {
  const none = new Set<string>(), after = new Set(["source", "left"]);
  assert.deepEqual(lineStates(REROUTE, after, none, true), { "source-left": "live", "left-middle": "damaged-b", "middle-right": "damaged-a", "right-destination": "idle", "left-west": "open-b", "west-east": "open-b", "east-right": "open-a" });
  assert.equal(lineStates(REROUTE, new Set(["source", "left", "west"]), new Set(["west"]), true)["left-west"], "live");
  const cut = { ...FIND_FAULT, faults: [{ kind: "link-cut" as const, target: "middle-right" }] };
  assert.equal(lineStates(cut, new Set(["source", "left", "middle"]), none, true)["middle-right"], "damaged-cut");
  assert.ok(FRONT.west && FRONT.east && new Inspection(FIND_FAULT).progress === 0 && OUTAGE_AT > 0);
});
