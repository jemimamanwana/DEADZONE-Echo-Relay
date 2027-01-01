// Shared hand layout. Pure data, no Lens Studio imports.
// Every HandSample.joints array uses JOINTS order, whichever input produced it.
import type { HandSample, Point } from "./EchoCore";

/** Property names on InteractionKit's TrackedHand, in sample order. */
export const JOINTS = [
  "wrist",
  "thumbBaseJoint", "thumbKnuckle", "thumbMidJoint", "thumbTip",
  "indexKnuckle", "indexMidJoint", "indexUpperJoint", "indexTip",
  "middleKnuckle", "middleMidJoint", "middleUpperJoint", "middleTip",
  "ringKnuckle", "ringMidJoint", "ringUpperJoint", "ringTip",
  "pinkyKnuckle", "pinkyMidJoint", "pinkyUpperJoint", "pinkyTip",
] as const;

/** `rest` is where the bone starts along its chain in the bind pose, in bone lengths. `thumb` bones roll with the palm. */
export interface Bone { from: number; to: number; rest: number; thumb: boolean }
const bone = (from: number, to: number, rest: number, thumb = false): Bone => ({ from, to, rest, thumb });
/** 0-3: wrist to each finger knuckle, which carry the palm. 4-7: thumb. Then three per finger. */
export const BONES: Bone[] = [
  bone(0, 5, 0), bone(0, 9, 0), bone(0, 13, 0), bone(0, 17, 0),
  bone(0, 1, 0, true), bone(1, 2, 1, true), bone(2, 3, 2, true), bone(3, 4, 3, true),
  ...[5, 9, 13, 17].reduce((all: Bone[], k) => all.concat([0, 1, 2].map((i) => bone(k + i, k + i + 1, i))), []),
];

// An open right hand with separated fingers, palm down, before tilting. cm, relative to the palm centre.
const REST: Array<[number, number, number]> = [
  [0.2, 0, 5.0],
  [-2.3, -0.4, 2.7], [-4.5, -0.5, 0.9], [-6.1, -0.5, -0.8], [-7.2, -0.5, -2.4],
  [-2.5, 0.2, -2.7], [-3.5, 0.1, -6.2], [-4.1, -0.2, -8.3], [-4.6, -0.6, -10.1],
  [-0.7, 0.35, -3.1], [-1.0, 0.25, -7.2], [-1.15, -0.1, -9.6], [-1.25, -0.6, -11.6],
  [1.1, 0.25, -2.7], [1.8, 0.1, -6.5], [2.15, -0.2, -8.8], [2.4, -0.7, -10.7],
  [2.7, 0, -1.9], [4.2, -0.1, -4.8], [5.0, -0.4, -6.5], [5.7, -0.8, -8.0],
];
/** Fingers lift toward the player's eyes, so the hand reads as a hand and not as an edge. */
const TILT = 0.95;

/** Drawn size of the stand-in hand. Tracked hands are never resized, and the palm, which is all the game reads, never moves. */
export const PROXY_SIZE = 0.6375;

/** How far each finger joint bends around a relay, in radians: knuckle, middle, upper. Index to pinky. */
const CLOSED = [[0.46, 0.84, 0.46], [0.54, 0.92, 0.50], [0.62, 0.98, 0.52], [0.70, 1.02, 0.54]];
/** Directions of the thumb's three bones when it swings under the palm to meet the fingers. */
const THUMB_CLOSED: Array<[number, number, number]> = [[-0.62, -0.58, -0.53], [-0.20, -0.66, -0.72], [0.16, -0.50, -0.85]];
/** A closing hand leans over the relay and turns its thumb side to the player, so the grip is seen and not hidden behind the knuckles. */
const LEAN = 0.10, ROLL = -0.35, TURN = -0.62;
/** A closing hand is drawn a little back from the palm point, so the relay sits inside the grip. Share of the way from palm to grip. */
const INTO_GRIP = 0.68;

const unit = (x: number, y: number, z: number): [number, number, number] => { const l = Math.sqrt(x * x + y * y + z * z); return [x / l, y / l, z / l]; };
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

/** Stand-in hand for the Preview mouse. `grip` closes it, 0 to 1. `time` gives the fingers a little life. The palm stays exactly where it's told. */
export function previewHand(palm: Point, time: number, scale = PROXY_SIZE, grip = 0): HandSample {
  // Every bone turns from its open direction to its closed one and keeps its length. At grip 0 this is the open hand, unchanged.
  const at: Array<[number, number, number]> = [REST[0]];
  for (let i = 1; i < REST.length; i++) {
    const finger = Math.floor((i - 1) / 4), along = (i - 1) % 4, q = REST[i];
    if (along === 0) { at[i] = finger === 0 ? [mix(q[0], -2.0, grip), mix(q[1], -1.1, grip), q[2]] : q; continue; }
    const p = REST[i - 1], from = at[i - 1], x = q[0] - p[0], y = q[1] - p[1], z = q[2] - p[2], length = Math.sqrt(x * x + y * y + z * z);
    let d: [number, number, number];
    if (finger === 0) {
      const shut = THUMB_CLOSED[along - 1];
      d = unit(mix(x / length, shut[0], grip), mix(y / length, shut[1], grip), mix(z / length, shut[2], grip));
    } else {
      // Fingers don't close in step: the pinky leads and the index follows. Spread fingers draw together as they close.
      const f = finger - 1, late = Math.min(1, Math.max(0, grip * 1.3 - (3 - f) * 0.1)), shut = CLOSED[f].slice(0, along).reduce((sum, v) => sum + v, 0);
      const spread = Math.atan2(x, -z) * (1 - 0.7 * grip), bend = mix(Math.asin(-y / length), shut + Math.sin(time * 1.9 + f * 0.8) * 0.02 * along, late);
      d = [Math.sin(spread) * Math.cos(bend), -Math.sin(bend), -Math.cos(spread) * Math.cos(bend)];
    }
    at[i] = [from[0] + d[0] * length, from[1] + d[1] * length, from[2] + d[2] * length];
  }
  const tilt = TILT - LEAN * grip, c = Math.cos(tilt), s = Math.sin(tilt), cr = Math.cos(ROLL * grip), sr = Math.sin(ROLL * grip), ct = Math.cos(TURN * grip), st = Math.sin(TURN * grip);
  const joints = at.map(([rx, ry, z0], i): Point => {
    const finger = i === 0 ? 0 : Math.floor((i - 1) / 4), along = i === 0 ? 0 : (i - 1) % 4, loose = (1 - grip) * along;
    const x0 = rx + Math.sin(time * 1.1 + finger) * 0.06 * loose, y0 = ry + Math.sin(time * 1.9 + finger * 0.8) * 0.2 * loose;
    const x1 = x0 * cr - y0 * sr, y1 = x0 * sr + y0 * cr, y = y1 * c - z0 * s, z = z0 * c + y1 * s;
    return { x: palm.x + (x1 * ct - z * st) * scale, y: palm.y + y * scale, z: palm.z + (z * ct + x1 * st) * scale };
  });
  // Halfway between the thumb tip and the bent middle finger is where a hand holds things.
  const a = joints[4], b = joints[11], k = INTO_GRIP * grip * 0.5, dx = (a.x + b.x - 2 * palm.x) * k, dy = (a.y + b.y - 2 * palm.y) * k, dz = (a.z + b.z - 2 * palm.z) * k;
  for (const j of joints) { j.x -= dx; j.y -= dy; j.z -= dz; }
  return { palm: { ...palm }, joints };
}

/** Where a ray meets the plane y = height, or null when it points away. */
export function rayToHeight(origin: Point, direction: Point, height: number): Point | null {
  if (Math.abs(direction.y) < 1e-5) return null;
  const t = (height - origin.y) / direction.y;
  return t > 0 ? { x: origin.x + direction.x * t, y: height, z: origin.z + direction.z * t } : null;
}
/** The mouse is a hand only while it is over the city, so it can still press buttons. */
export function overCity(p: Point): boolean {
  return Math.abs(p.x) <= 19.5 && p.z >= -14 && p.z <= 9;
}
