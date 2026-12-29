import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../Assets/Scripts/EchoCore.ts";
import type { MaybeHand, Level } from "../Assets/Scripts/EchoCore.ts";

const hand = (x: number, z = 0, y = 8): MaybeHand => ({ palm: { x, y, z }, joints: [{ x, y: y + 1, z }] });
const L = hand(-12), R = hand(12), M = hand(0, -8);
const many = (n: number, h: MaybeHand) => Array.from({ length: n }, () => h);
const run = (g: C.EchoGame, n: number, h: MaybeHand) => { for (let i = 0; i < n; i++) g.tick(h); };
const count = (events: string[], name: string) => events.filter((e) => e === name).length;
function playing(site: string, samples: MaybeHand[], level: Level = C.TWO_GAPS) {
  const g = new C.EchoGame(level);
  g.echoes.push(new C.Echo(site, samples));
  g.phase = "playing";
  return g;
}
/** Real path: dwell, record, save. */
function record(g: C.EchoGame, h: MaybeHand) {
  for (let i = 0; i < 400; i++) {
    g.tick(h);
    if (g.drainEvents().includes("recording-saved")) return;
  }
  assert.fail("recording never saved");
}

test("spec case: partial echo, broken streak, exactly one success", () => {
  const g = playing("left", [...many(10, null), ...many(50, L), ...many(20, null)]);
  run(g, 80, null);
  assert.equal(g.phase, "playing"); assert.equal(g.streak, 0); assert.equal(g.loopTick, 0);
  run(g, 10, R); assert.equal(g.streak, 0);
  run(g, 24, R); assert.equal(g.streak, 24); assert.equal(g.phase, "playing");
  run(g, 1, null); assert.equal(g.streak, 0);
  run(g, 24, R); assert.equal(g.phase, "playing");
  run(g, 1, R); assert.equal(g.phase, "complete");
  run(g, 200, null); assert.equal(g.phase, "complete");
  assert.equal(count(g.drainEvents(), "restored"), 1);
});

test("same-site live hand cannot win; the other site can", () => {
  const g = playing("right", many(80, R));
  run(g, 80, R); assert.equal(g.phase, "playing");
  run(g, 24, L); assert.equal(g.phase, "playing");
  run(g, 1, L); assert.equal(g.phase, "complete");
});

test("an all-missing echo never wins", () => {
  const g = playing("left", many(80, null));
  run(g, 400, R); assert.equal(g.phase, "playing"); assert.equal(g.streak, 0);
});

test("capture radius: 7.9 misses, 8.0 qualifies", () => {
  const g = playing("left", many(80, L));
  run(g, 100, hand(7.9)); assert.equal(g.phase, "playing"); assert.equal(g.streak, 0);
  run(g, 25, hand(8)); assert.equal(g.phase, "complete");
  assert.equal(C.occupiedSite(hand(12, 0, 12.1), C.TWO_GAPS.sites), null);
});

test("streak carries across the loop wrap", () => {
  const g = playing("left", many(80, L));
  run(g, 70, null); run(g, 25, R);
  assert.equal(g.phase, "complete");
});

test("dwell starts at 8 ticks and stores exactly 80 samples", () => {
  const g = new C.EchoGame(C.TWO_GAPS);
  run(g, 7, L); assert.equal(g.phase, "ready");
  run(g, 1, null); run(g, 7, L); assert.equal(g.phase, "ready", "dwell must be continuous");
  g.tick(L); assert.equal(g.phase, "recording");
  run(g, 78, L); assert.equal(g.phase, "recording");
  g.tick(L); assert.equal(g.phase, "playing");
  assert.equal(g.echoes[0].samples.length, 80); assert.equal(g.loopTick, 0);
});

test("movement and departures are kept, and samples are copies", () => {
  const g = new C.EchoGame(C.TWO_GAPS);
  run(g, 7, L);
  const moving: MaybeHand[] = Array.from({ length: 80 }, (_, i) => i >= 60 ? null : hand(-12 + i * 0.03));
  for (const h of moving) g.tick(h);
  assert.deepEqual(g.echoes[0].samples, moving);
  moving[5]!.palm.x = 99;
  assert.notEqual(g.echoes[0].samples[5]!.palm.x, 99);
});

test("under 1.5 s is discarded, 1.5 s is kept, retry works at once", () => {
  const attempt = (held: number) => {
    const g = new C.EchoGame(C.TWO_GAPS);
    run(g, 7, L); run(g, held, L); run(g, 80 - held, null);
    return g;
  };
  const bad = attempt(29);
  assert.equal(bad.echoes.length, 0); assert.equal(bad.phase, "ready");
  assert.equal(count(bad.drainEvents(), "recording-discarded"), 1);
  record(bad, L); assert.equal(bad.echoes.length, 1);
  assert.equal(attempt(30).echoes.length, 1);
});

test("lesson: finishes only after letting go", () => {
  const g = new C.EchoGame(C.LESSON);
  run(g, 24, L); run(g, 1, null); assert.equal(g.phase, "ready");
  run(g, 200, L); assert.equal(g.phase, "release"); assert.equal(g.echoes.length, 0);
  g.tick(null); assert.equal(g.phase, "complete"); assert.equal(g.connected, false);
});

test("finale: second echo starts on the loop boundary; live hand finishes", () => {
  const g = new C.EchoGame(C.FINALE);
  record(g, L); assert.equal(g.phase, "ready");
  run(g, 300, L); assert.equal(g.phase, "ready", "cannot record twice at one site");
  run(g, 10, M); assert.equal(g.phase, "armed"); assert.ok(g.countdownTicks > 0);
  while (g.phase === "armed") g.tick(M);
  assert.equal(g.phase, "recording"); assert.equal(g.loopTick, 1);
  record(g, M); assert.equal(g.echoes.length, 2); assert.equal(g.loopTick, 0);
  assert.equal(g.phase, "playing");
  run(g, 24, R); assert.equal(g.phase, "playing");
  g.tick(R); assert.equal(g.phase, "complete");
});

test("finale: leaving during countdown cancels; undo keeps the first echo", () => {
  const g = new C.EchoGame(C.FINALE);
  record(g, L); run(g, 20, M); assert.equal(g.phase, "armed");
  g.tick(null); assert.equal(g.phase, "ready"); assert.equal(g.echoes.length, 1);
  record(g, M); assert.equal(g.echoes.length, 2);
  g.undo(); assert.equal(g.echoes.length, 1); assert.equal(g.phase, "ready");
  record(g, M); run(g, 25, R); assert.equal(g.phase, "complete");
});

test("finale is unsolvable with one echo", () => {
  const g = new C.EchoGame(C.FINALE);
  record(g, L); g.phase = "playing"; // block a second recording
  for (const h of [L, M, R]) { run(g, 200, h); assert.equal(g.streak, 0); }
  assert.equal(g.connected, false);
});

test("reachability stops at the first gap", () => {
  assert.deepEqual([...C.reachable(C.TWO_GAPS, new Set(["right"]))], ["source"]);
  assert.deepEqual([...C.reachable(C.TWO_GAPS, new Set(["left"]))], ["source", "left"]);
  assert.ok(C.reachable(C.TWO_GAPS, new Set(["left", "right"])).has("destination"));
});

test("anchor loss clears progress, freezes time, keeps echoes, aborts recording", () => {
  const g = playing("left", many(80, L));
  run(g, 24, R); g.suspend(); assert.equal(g.streak, 0);
  const tick = g.loopTick; run(g, 50, R); assert.equal(g.loopTick, tick); assert.equal(g.phase, "playing");
  g.resume(); run(g, 24, R); assert.equal(g.phase, "playing"); g.tick(R); assert.equal(g.phase, "complete");
  const r = new C.EchoGame(C.TWO_GAPS);
  run(r, 20, L); r.suspend(); r.resume(); assert.equal(r.phase, "ready"); assert.equal(r.recordingProgress, 0);
});

test("re-record and reset during recording and playback leave nothing behind", () => {
  const g = new C.EchoGame(C.TWO_GAPS);
  run(g, 40, L); g.undo(); assert.equal(g.phase, "ready"); assert.equal(g.recordingProgress, 0);
  record(g, L); run(g, 13, R); g.undo();
  assert.equal(g.echoes.length, 0); assert.equal(g.loopTick, 0); assert.equal(g.streak, 0);
  record(g, R); run(g, 13, null); g.reset();
  assert.equal(g.echoes.length, 0); assert.equal(g.occupied.size, 0); assert.deepEqual(g.drainEvents(), []);
});

test("five full replays each succeed exactly once", () => {
  const g = new C.EchoGame(C.TWO_GAPS);
  for (let i = 0; i < 5; i++) {
    g.reset(); record(g, i % 2 ? R : L); run(g, 60, i % 2 ? L : R);
    assert.equal(g.phase, "complete"); assert.equal(count(g.drainEvents(), "restored"), 1);
  }
});

test("render rate does not change the outcome", () => {
  for (const fps of [20, 24, 30, 45, 60, 72, 120]) {
    const clock = new C.FixedStep(); const g = playing("left", many(80, L));
    let ticks = 0, wonAt = -1;
    for (let f = 0; f < fps * 4; f++) for (let n = clock.advance(1 / fps); n > 0; n--) {
      g.tick(R); ticks++;
      if (wonAt < 0 && g.phase === "complete") wonAt = ticks;
    }
    assert.equal(ticks, 80, `${fps} fps`); assert.equal(wonAt, 25, `${fps} fps`);
  }
});

test("a long stall cannot count as holding", () => {
  const clock = new C.FixedStep();
  assert.ok(clock.advance(10) <= 5); assert.equal(clock.advance(0.01), 0);
  assert.equal(clock.advance(-1), 0); assert.equal(clock.advance(NaN), 0);
});

test("ghost pose blends neighbours but not gaps or the wrap", () => {
  const s = many(80, null); s[0] = hand(50); s[3] = hand(0); s[4] = hand(2); s[79] = hand(9);
  const e = new C.Echo("left", s);
  assert.equal(e.pose(3, 0.5)!.palm.x, 1); assert.equal(e.pose(3, 0.5)!.joints[0].x, 1);
  assert.equal(e.pose(4, 0.5)!.palm.x, 2); assert.equal(e.pose(2, 0.9), null);
  assert.equal(e.pose(79, 0.9)!.palm.x, 9);
  assert.throws(() => new C.Echo("left", many(79, L)));
});

test("a second hand never takes over silently", () => {
  const lock = new C.HandLock();
  assert.equal(lock.select(L, null, true), L);
  assert.equal(lock.select(L, R, true), L);
  for (let i = 0; i < 39; i++) assert.equal(lock.select(null, R, true), null);
  assert.equal(lock.select(L, R, true), L, "original hand returns");
  for (let i = 0; i < 100; i++) assert.equal(lock.select(null, R, false), null);
  assert.equal(lock.select(null, R, true), R); assert.equal(lock.changed, true);
});
