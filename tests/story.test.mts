import test from "node:test";
import assert from "node:assert/strict";
import * as S from "../Assets/Scripts/Story.ts";
import { Echo, FINALE, TWO_GAPS, LOOP_TICKS } from "../Assets/Scripts/EchoCore.ts";
import type { MaybeHand } from "../Assets/Scripts/EchoCore.ts";

const hand = (x: number, z = 0): MaybeHand => ({ palm: { x, y: 8, z }, joints: [] });
const L = hand(-12), R = hand(12), M = hand(0, -8);
const run = (s: S.Story, n: number, h: MaybeHand) => { for (let i = 0; i < n; i++) s.tick(h); };
function until(s: S.Story, done: () => boolean, h: MaybeHand, limit = 1000) {
  for (let i = 0; i < limit; i++) { if (done()) return; s.tick(h); }
  assert.fail(`never reached; stage=${s.stage} phase=${s.game.phase}`);
}
const at = (stage: S.Stage) => (s: S.Story) => () => s.stage === stage;
function toTwoGaps() { const s = new S.Story(); s.skipLesson(); return s; }
function solveTwoGaps(s: S.Story) {
  until(s, () => s.game.phase === "playing", L);
  until(s, at("restoring")(s), R);
}

test("whole story: opening, storm, lesson, two gaps, finale", () => {
  const s = new S.Story();
  assert.equal(s.prompt, null);
  until(s, at("storm")(s), null); until(s, at("lesson")(s), null);
  assert.equal(s.prompt!.text, "Hold your hand in the ring\nYour hand powers this relay");
  s.tick(L); assert.equal(s.prompt, null, "prompt hides once the relay is held");
  until(s, () => s.game.phase === "release", L); assert.equal(s.prompt!.text, "Lift your hand");
  s.tick(null); assert.equal(s.stage, "bridge");
  until(s, at("two-gaps")(s), null); assert.match(s.prompt!.text, /^Leave an echo/);
  until(s, () => s.game.phase === "recording", L); assert.equal(s.prompt!.text, "Hold until the ring fills");
  assert.equal(s.prompt!.recording, true);
  until(s, () => s.game.phase === "playing", L);
  assert.deepEqual([s.prompt!.text, s.prompt!.target], ["The violet hand is your past self\nTake the next ring", "right"]);
  until(s, at("restoring")(s), R); until(s, at("restored")(s), null);
  assert.match(s.prompt!.text, /^Hospital online\n/); assert.equal(s.buttons.next, false, "let it breathe");
  run(s, S.BREATHE_TICKS, null); assert.deepEqual([s.buttons.next, s.buttons.replay], [true, true]);
  s.next(); assert.equal(s.stage, "finale"); assert.match(s.prompt!.text, /^The rest of the city needs two echoes/);
  until(s, () => s.game.phase === "recording", L); until(s, () => s.game.echoes.length === 1, L);
  assert.deepEqual([s.prompt!.text, s.prompt!.target], ["Echo saved. Take the next ring", "middle"]);
  until(s, () => s.game.phase === "armed", M); assert.match(s.prompt!.text, /^Hold\. Starting in [1-4]$/);
  until(s, () => s.game.echoes.length === 2, M); assert.equal(s.prompt!.text, "One left. Hold it");
  until(s, at("restoring")(s), R); until(s, at("restored")(s), null);
  assert.equal(s.prompt!.text, "Whole city online"); assert.equal(s.finaleDone, true);
  run(s, 60, null); assert.equal(s.buttons.next, false);
  assert.equal(s.drainEvents().filter((e) => e === "restored").length, 2, "the lesson is not a restoration");
});

test("nothing wins without input at any stage", () => {
  const s = new S.Story(); run(s, 4000, null); assert.equal(s.stage, "lesson");
  const t = toTwoGaps(); run(t, 4000, null); assert.equal(t.stage, "two-gaps");
});

test("short recording explains itself, then the next attempt works", () => {
  const s = toTwoGaps();
  until(s, () => s.game.phase === "recording", L); run(s, 10, L); run(s, 80, null);
  assert.equal(s.game.echoes.length, 0); assert.equal(s.prompt!.text, "Too short. Stay in the ring");
  run(s, S.NOTICE_TICKS, null); assert.match(s.prompt!.text, /^Leave an echo/);
  solveTwoGaps(s);
});

test("leaving a recording early calls the hand back, as seen in the first mouse playtest", () => {
  const s = toTwoGaps();
  until(s, () => s.game.phase === "recording", L); run(s, 12, L);
  run(s, S.STRAY_TICKS - 1, R); assert.equal(s.prompt!.text, "Hold until the ring fills", "a brief slip is not nagged");
  run(s, 1, R); assert.deepEqual([s.prompt!.text, s.prompt!.target], ["Come back to this ring", "left"]);
  s.tick(L); assert.equal(s.prompt!.text, "Hold until the ring fills");
  until(s, () => s.game.echoes.length === 1, L);
  assert.equal(s.stage, "two-gaps");
});

test("re-record clears the echo and the level is still winnable", () => {
  const s = toTwoGaps(); assert.equal(s.buttons.rerecord, false);
  until(s, () => s.game.phase === "playing", L); assert.equal(s.buttons.rerecord, true);
  s.undo(); assert.equal(s.game.echoes.length, 0); assert.match(s.prompt!.text, /^Leave an echo/);
  until(s, () => s.game.phase === "playing", R); assert.equal(s.prompt!.target, "left");
  until(s, at("restoring")(s), L);
});

test("five replays each restore exactly once and keep nothing", () => {
  const s = toTwoGaps();
  for (let i = 0; i < 5; i++) {
    solveTwoGaps(s); until(s, at("restored")(s), null);
    assert.equal(s.drainEvents().filter((e) => e === "restored").length, 1);
    s.replay(); assert.equal(s.stage, "two-gaps"); assert.equal(s.game.echoes.length, 0);
  }
});

test("finale echoes that never overlap are called out, and undo recovers", () => {
  const s = toTwoGaps(); solveTwoGaps(s); until(s, at("restored")(s), null); s.next();
  const half = (h: MaybeHand, first: boolean) => Array.from({ length: LOOP_TICKS }, (_, i) => (i < 40) === first ? h : null);
  assert.equal(S.sharedHoldTicks([new Echo("left", half(L, true)), new Echo("middle", half(M, false))], FINALE), 0);
  assert.equal(S.sharedHoldTicks([new Echo("left", half(L, true)), new Echo("middle", half(M, true))], FINALE), 40);
  // Played for real: hold the first half only, then hold the second half only.
  until(s, () => s.game.phase === "recording", L); run(s, 38, L); until(s, () => s.game.echoes.length === 1, null);
  until(s, () => s.game.phase === "recording", M); run(s, 5, M); run(s, 33, null); until(s, () => s.game.echoes.length === 2, M);
  assert.equal(s.echoesCanWork, false); assert.equal(s.prompt!.text, "Your echoes miss each other. Undo one");
  s.undo(); assert.equal(s.game.echoes.length, 1); assert.equal(s.echoesCanWork, true);
});

test("shared hold wraps around the loop", () => {
  const ends = Array.from({ length: LOOP_TICKS }, (_, i) => (i < 20 || i >= 60 ? L : null));
  assert.equal(S.sharedHoldTicks([new Echo("left", ends)], TWO_GAPS), 40);
});

test("tracking loss pauses play and says so; buttons ignore wrong stages", () => {
  const s = toTwoGaps(); until(s, () => s.game.phase === "playing", L); run(s, 20, R);
  s.suspend(); assert.match(s.prompt!.text, /find it again/); assert.equal(s.prompt!.follow, true); run(s, 100, R); assert.equal(s.stage, "two-gaps");
  s.resume(); until(s, at("restoring")(s), R);
  s.undo(); s.next(); s.replay(); s.skipLesson(); assert.equal(s.stage, "restoring");
  s.restart(); assert.equal(s.stage, "online"); assert.equal(s.game.echoes.length, 0);
});
