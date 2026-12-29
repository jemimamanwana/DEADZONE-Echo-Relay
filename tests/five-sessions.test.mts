import test from "node:test";
import assert from "node:assert/strict";
import { Story } from "../Assets/Scripts/Story.ts";
import type { MaybeHand } from "../Assets/Scripts/EchoCore.ts";

// Five complete play sessions on one Story, separated by Start over. Logic only: no rendering, no Lens Studio.
const at = (x: number, z = 0): MaybeHand => ({ palm: { x, y: 8, z }, joints: [] });
const L = at(-12), R = at(12), M = at(0, -8);

function session(s: Story): { ticks: number; events: string[] } {
  let ticks = 0;
  const until = (done: () => boolean, hand: MaybeHand) => {
    for (let i = 0; !done(); i++) { assert.ok(i < 1000, `stuck: ${s.stage} ${s.game.phase}`); s.tick(hand); ticks++; }
  };
  until(() => s.stage === "lesson", null);
  until(() => s.game.phase === "release", L); until(() => s.stage === "two-gaps", null);
  // A mistake first, then Re-record, then a solve.
  until(() => s.game.echoes.length === 1, L); s.undo(); assert.equal(s.game.echoes.length, 0);
  until(() => s.game.echoes.length === 1, L);
  s.suspend(); assert.equal(s.game.echoes.length, 1, "tracking loss keeps echoes"); s.resume();
  until(() => s.stage === "restored", R); until(() => s.buttons.next, null);
  s.replay(); assert.deepEqual([s.stage, s.game.echoes.length], ["two-gaps", 0]);
  until(() => s.game.echoes.length === 1, L); until(() => s.stage === "restored", R); until(() => s.buttons.next, null);
  s.next();
  until(() => s.game.echoes.length === 1, L); until(() => s.game.echoes.length === 2, M);
  s.undo(); assert.equal(s.game.echoes.length, 1, "undo keeps the first echo");
  until(() => s.game.echoes.length === 2, M); until(() => s.stage === "restored", R);
  return { ticks, events: s.drainEvents() };
}

test("five sessions in a row, with Start over between them, are identical", () => {
  const s = new Story(), runs = [];
  for (let i = 0; i < 5; i++) {
    runs.push(session(s));
    s.restart();
    assert.deepEqual([s.stage, s.stageTicks, s.game.echoes.length, s.game.liveSite, s.prompt], ["online", 0, 0, null, null]);
    s.drainEvents();
  }
  assert.equal(runs[0].events.filter((e) => e === "restored").length, 3);
  for (const run of runs) assert.deepEqual(run, runs[0]);
});
