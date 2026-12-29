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

/** Stand-in hand for the Preview mouse. `time` gives the fingers a little life. The palm stays exactly where it's told. */
export function previewHand(palm: Point, time: number, scale = PROXY_SIZE): HandSample {
  const c = Math.cos(TILT), s = Math.sin(TILT);
  const joints = REST.map(([x, y, z], i): Point => {
    const finger = i === 0 ? 0 : Math.floor((i - 1) / 4), along = i === 0 ? 0 : (i - 1) % 4;
    const curl = Math.sin(time * 1.9 + finger * 0.8) * 0.2 * along, spread = Math.sin(time * 1.1 + finger) * 0.06 * along;
    const h = y + curl;
    return { x: palm.x + (x + spread) * scale, y: palm.y + (h * c - z * s) * scale, z: palm.z + (z * c + h * s) * scale };
  });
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
