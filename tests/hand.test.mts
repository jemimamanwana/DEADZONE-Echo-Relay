import test from "node:test";
import assert from "node:assert/strict";
import { BONES, JOINTS, PROXY_SIZE, overCity, previewHand, rayToHeight } from "../Assets/Scripts/HandPose.ts";
import { HAND_STRIDE, buildHand } from "../Assets/Scripts/HandMesh.ts";
import { Story } from "../Assets/Scripts/Story.ts";
import { HandLock, HAND_RELEASE_TICKS, TICK_HZ } from "../Assets/Scripts/EchoCore.ts";

test("bones and the stand-in hand agree on the joint layout", () => {
  const h = previewHand({ x: 1, y: 8, z: 2 }, 0);
  assert.equal(h.joints.length, JOINTS.length); assert.equal(new Set(JOINTS).size, 21);
  for (const b of BONES) {
    assert.ok(b.from < 21 && b.to < 21 && b.from !== b.to);
    const [p, q] = [h.joints[b.from], h.joints[b.to]], d = Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
    assert.ok(d > 1 && d < 10, `bone ${b.from}-${b.to} is ${d} cm`);
  }
  assert.deepEqual(h.palm, { x: 1, y: 8, z: 2 });
});

test("the hand skin is well formed: two half weights on real bones, and a closed, outward surface", () => {
  for (const grow of [0, 0.15]) {
    const { verts, idx } = buildHand(grow), n = verts.length / HAND_STRIDE, at = (i: number, k: number) => verts[i * HAND_STRIDE + k];
    assert.ok(verts.every(Number.isFinite) && n < 1200 && Math.max(...idx) < n);
    for (let i = 0; i < n; i++) for (const k of [12, 13]) { const b = at(i, k); assert.ok(b % 1 === 0.5 && b < BONES.length); }
    let inward = 0;
    for (let i = 0; i < idx.length; i += 3) {
      const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]], u = [0, 1, 2].map((k) => at(b, k) - at(a, k)), w = [0, 1, 2].map((k) => at(c, k) - at(a, k));
      const f = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      if ([0, 1, 2].reduce((s, k) => s + f[k] * (at(a, 3 + k) + at(b, 3 + k) + at(c, 3 + k)), 0) < -1e-6) inward++;
    }
    assert.equal(inward, 0);
  }
});

test("the stand-in hand shows its back to the player, with fingers apart", () => {
  const j = previewHand({ x: 0, y: 8, z: 0 }, 0).joints, eye = { x: 0, y: 23, z: 60 };
  const a = { x: j[17].x - j[5].x, y: j[17].y - j[5].y, z: j[17].z - j[5].z }, b = { x: j[9].x - j[0].x, y: j[9].y - j[0].y, z: j[9].z - j[0].z };
  const n = { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
  const facing = (n.x * eye.x + n.y * eye.y + n.z * eye.z) / (Math.hypot(n.x, n.y, n.z) * Math.hypot(eye.x, eye.y, eye.z));
  assert.ok(facing > 0.9, `${facing}`);
  const gap = (p: number, q: number) => Math.hypot(j[p].x - j[q].x, j[p].y - j[q].y, j[p].z - j[q].z), length = gap(0, 12);
  for (const [p, q] of [[8, 12], [12, 16], [16, 20]]) assert.ok(gap(p, q) > 0.192 * length, `${p}-${q}`); // as open as the 12.5 cm hand with 2.4 cm gaps
});

test("cursor ray meets relay height in front of the player only", () => {
  const p = rayToHeight({ x: 0, y: 31, z: 62 }, { x: 0, y: -23, z: -62 }, 8)!;
  assert.ok(Math.abs(p.z) < 1e-9 && p.y === 8);
  assert.equal(rayToHeight({ x: 0, y: 31, z: 62 }, { x: 0, y: 1, z: -1 }, 8), null);
  assert.equal(rayToHeight({ x: 0, y: 31, z: 62 }, { x: 1, y: 0, z: 0 }, 8), null);
});

test("the mouse is a hand over every relay but never over the buttons", () => {
  for (const [x, z] of [[-12, 0], [0, -8], [12, 0]]) assert.ok(overCity({ x, y: 8, z }));
  // Buttons sit above the skyline, at y 20.2, z 0. The eye's ray through them meets relay height far behind the city.
  for (const x of [-18, 0, 18]) {
    const eye = { x: 0, y: 31, z: 62 }, p = rayToHeight(eye, { x: x - eye.x, y: 20.2 - eye.y, z: 0 - eye.z }, 8)!;
    assert.equal(overCity(p), false);
  }
});

test("the stand-in hand plays the whole of level two through the shared simulation", () => {
  const s = new Story(); s.skipLesson();
  let i = 0; const hold = (x: number, until: () => boolean) => {
    for (let n = 0; n < 400 && !until(); n++) s.tick(previewHand({ x, y: 8, z: 0 }, i++ / TICK_HZ));
    assert.ok(until());
  };
  hold(-12, () => s.game.echoes.length === 1);
  assert.equal(s.game.echoes[0].samples.filter((h) => h!.joints.length === 21).length, 80, "finger motion is stored");
  assert.notDeepEqual(s.game.echoes[0].samples[0]!.joints[8], s.game.echoes[0].samples[9]!.joints[8]);
  hold(12, () => s.stage === "restoring");
});

test("a lost hand keeps its claim for the full two seconds of ticks", () => {
  const lock = new HandLock(), h = previewHand({ x: 0, y: 8, z: 0 }, 0);
  lock.select(null, h, true); let n = 0;
  while (!lock.select(h, null, true)) n++;
  assert.ok(n >= HAND_RELEASE_TICKS - 1, `${n}`);
});

test("closing the stand-in hand never moves the palm the game reads, and keeps every bone its length", () => {
  const palm = { x: -12, y: 8, z: 0 }, d = (h: any, b: any) => Math.hypot(h.joints[b.from].x - h.joints[b.to].x, h.joints[b.from].y - h.joints[b.to].y, h.joints[b.from].z - h.joints[b.to].z);
  const open = previewHand(palm, 0, PROXY_SIZE, 0);
  for (const grip of [0.25, 0.5, 0.75, 1]) for (const time of [0, 1.3, 7.7]) {
    const h = previewHand(palm, time, PROXY_SIZE, grip);
    assert.deepEqual(h.palm, palm); assert.equal(h.joints.length, 21);
    for (const b of BONES.filter((b) => b.from !== 0)) assert.ok(Math.abs(d(h, b) - d(open, b)) < 0.25, `${b.from}-${b.to}`);
  }
});

test("a closed hand is a grip: fingertips come back toward the thumb, and the relay is inside it", () => {
  const relay = { x: 0, y: 8, z: 0 }, gap = (p: any, q: any) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
  const open = previewHand(relay, 0).joints, shut = previewHand(relay, 0, PROXY_SIZE, 1).joints;
  for (const tip of [8, 12, 16, 20]) assert.ok(gap(shut[tip], shut[0]) < 0.85 * gap(open[tip], open[0]), `fingertip ${tip}`);
  assert.ok(gap(shut[4], shut[8]) < 0.75 * gap(open[4], open[8]), "thumb meets index");
  const hold = { x: (shut[4].x + shut[11].x) / 2, y: (shut[4].y + shut[11].y) / 2, z: (shut[4].z + shut[11].z) / 2 };
  assert.ok(gap(hold, relay) < 1.6, `${gap(hold, relay)}`);
});

test("the hand closes smoothly, with no jump", () => {
  let last = previewHand({ x: 0, y: 8, z: 0 }, 0).joints;
  for (let i = 1; i <= 20; i++) { const j = previewHand({ x: 0, y: 8, z: 0 }, 0, PROXY_SIZE, i / 20).joints; j.forEach((p, k) => assert.ok(Math.hypot(p.x - last[k].x, p.y - last[k].y, p.z - last[k].z) < 0.7, `joint ${k}`)); last = j; }
});

test("all five levels play the same whether the stand-in hand is open or closes on the relay", () => {
  const play = (closes: boolean) => {
    const s = new Story(), log: string[] = []; let t = 0, grip = 0;
    const run = (at: { x: number; z: number } | null, done: () => boolean) => {
      for (let n = 0; !done(); n++) {
        assert.ok(n < 3000, `stuck: ${s.stage}`);
        grip = closes && at ? Math.min(1, grip + 0.16) : 0;
        s.tick(at && previewHand({ x: at.x, y: 8, z: at.z }, t++ / TICK_HZ, PROXY_SIZE, grip));
        for (const e of s.drainEvents()) log.push(`${t} ${s.stage} ${e}`);
      }
    };
    const L = { x: -12, z: 0 }, R = { x: 12, z: 0 }, M = { x: 0, z: -8 }, W = { x: -5, z: 4 }, E = { x: 5, z: 4 };
    run(null, () => s.stage === "lesson"); run(L, () => s.game.phase === "release"); run(null, () => s.stage === "two-gaps");
    run(L, () => s.game.echoes.length === 1); run(R, () => s.buttons.next); s.next();
    run(L, () => s.game.echoes.length === 1); run(M, () => s.game.echoes.length === 2); run(R, () => s.buttons.outage); s.startOutage();
    run(null, () => s.stage === "diagnose"); run(M, () => s.stage === "reroute"); run(null, () => s.stageTicks > 5);
    run(W, () => s.game.echoes.length === 1); run(E, () => s.stage === "restored");
    return log;
  };
  const open = play(false); assert.ok(open.length > 20); assert.deepEqual(play(true), open);
});
