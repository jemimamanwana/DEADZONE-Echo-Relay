// DEADZONE Echo Relay: deterministic simulation core.
// No Lens Studio imports: the Lens and the Node tests run this same file.
// Units: centimetres in city-local space. Time: 20 Hz ticks.

import { fromLevel, signalFrom } from "./Network";
import type { Fault, Network } from "./Network";

export const TICK_HZ = 20;
export const TICK_SECONDS = 1 / TICK_HZ;
export const LOOP_TICKS = 80; // 4.00 s
export const DWELL_TICKS = 8; // 0.40 s
export const CONNECT_TICKS = 25; // 1.25 s
export const MIN_OCCUPANCY_TICKS = 30; // 1.50 s
export const CAPTURE_RADIUS_CM = 4;
export const HAND_RELEASE_TICKS = 40; // 2.00 s before another hand may take over
const MAX_CATCH_UP_TICKS = 5;
const EPSILON = 1e-6;

export interface Point { x: number; y: number; z: number }
/** Palm centre plus whatever joints the tracker supplied, always in the same order. */
export interface HandSample { palm: Point; joints: Point[] }
/** null means "not tracked this tick". Never carry an old position forward. */
export type MaybeHand = HandSample | null;

export interface Site { id: string; position: Point }
export interface Level {
  id: string;
  sites: Site[];
  /** Undirected links. "source" and "destination" are always powered. */
  links: Array<[string, string]>;
  maxEchoes: number;
  /** Lesson: finishes when the player lets go after connecting, so they see the link break. */
  finishOnRelease: boolean;
  /** What is broken, if anything. A node named in a link but not in `sites` is healthy and conducts by itself. */
  faults?: Fault[];
}

const at = (x: number, z: number): Point => ({ x, y: 8, z });
export const LESSON: Level = {
  id: "lesson",
  sites: [{ id: "left", position: at(-12, 0) }],
  links: [["source", "left"], ["left", "destination"]],
  maxEchoes: 0,
  finishOnRelease: true,
};
export const TWO_GAPS: Level = {
  id: "two-gaps",
  sites: [{ id: "left", position: at(-12, 0) }, { id: "right", position: at(12, 0) }],
  links: [["source", "left"], ["left", "right"], ["right", "destination"]],
  maxEchoes: 1,
  finishOnRelease: false,
};
export const FINALE: Level = {
  id: "finale",
  sites: [
    { id: "left", position: at(-12, 0) },
    { id: "middle", position: at(0, -8) },
    { id: "right", position: at(12, 0) },
  ],
  links: [["source", "left"], ["left", "middle"], ["middle", "right"], ["right", "destination"]],
  maxEchoes: 2,
  finishOnRelease: false,
};

/** Turns variable frame times into whole 20 Hz ticks. */
export class FixedStep {
  private accumulated = 0;
  /** Long stalls are dropped, so a stale hand pose can't fill in seconds of holding. */
  advance(deltaSeconds: number): number {
    if (!(deltaSeconds > 0)) return 0;
    this.accumulated += deltaSeconds;
    let ticks = Math.floor(this.accumulated / TICK_SECONDS + EPSILON);
    this.accumulated = Math.max(0, this.accumulated - ticks * TICK_SECONDS);
    if (ticks > MAX_CATCH_UP_TICKS) { ticks = MAX_CATCH_UP_TICKS; this.accumulated = 0; }
    return ticks;
  }
  /** Fraction of the way to the next tick. For rendering only. */
  get alpha(): number { return Math.min(1, this.accumulated / TICK_SECONDS); }
  reset(): void { this.accumulated = 0; }
}

export type HandSide = "left" | "right";
/** Follows one hand. A second hand is ignored while the first is tracked or only briefly lost. */
export class HandLock {
  private missing = 0;
  side: HandSide | null = null;
  /** True for the tick in which the followed hand changed, so the UI can say so. */
  changed = false;

  select(left: MaybeHand, right: MaybeHand, mayChange: boolean): MaybeHand {
    this.changed = false;
    const current = this.side === "left" ? left : this.side === "right" ? right : null;
    if (current) { this.missing = 0; return current; }
    if (this.side !== null) {
      this.missing++;
      if (!mayChange || this.missing < HAND_RELEASE_TICKS) return null;
    }
    const next: HandSide | null = right ? "right" : left ? "left" : null;
    if (next === null) return null;
    this.changed = this.side !== null && this.side !== next;
    this.side = next;
    this.missing = 0;
    return next === "left" ? left : right;
  }
  reset(): void { this.side = null; this.missing = 0; this.changed = false; }
}

function distance(a: Point, b: Point): number {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2);
}
function mix(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
}
function copyHand(hand: MaybeHand): MaybeHand {
  return hand && { palm: { ...hand.palm }, joints: hand.joints.map((j) => ({ ...j })) };
}

/** The one site this hand occupies: the nearest within the capture radius, or null. */
export function occupiedSite(hand: MaybeHand, sites: Site[]): string | null {
  if (!hand) return null;
  let best: string | null = null;
  let bestDistance = CAPTURE_RADIUS_CM + EPSILON;
  for (const site of sites) {
    const d = distance(hand.palm, site.position);
    if (d <= bestDistance) { best = site.id; bestDistance = d; }
  }
  return best;
}

/** Every node reachable from the source through occupied sites, with nothing broken. The game asks Network.ts, which also knows faults. */
export function reachable(level: Level, occupied: Set<string>): Set<string> {
  const conducts = (n: string) => n === "source" || n === "destination" || occupied.has(n);
  const seen = new Set<string>(["source"]);
  const queue = ["source"];
  while (queue.length > 0) {
    const node = queue.shift() as string;
    for (const [a, b] of level.links) {
      const next = a === node ? b : b === node ? a : null;
      if (next !== null && conducts(next) && !seen.has(next)) { seen.add(next); queue.push(next); }
    }
  }
  return seen;
}

export function longestOccupancy(samples: MaybeHand[], site: Site): number {
  let run = 0;
  let best = 0;
  for (const sample of samples) {
    run = occupiedSite(sample, [site]) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

export class Echo {
  readonly siteId: string;
  readonly samples: MaybeHand[];
  constructor(siteId: string, samples: MaybeHand[]) {
    if (samples.length !== LOOP_TICKS) throw new Error(`An echo needs ${LOOP_TICKS} samples, got ${samples.length}`);
    this.siteId = siteId;
    this.samples = samples.map(copyHand);
  }
  /** Rendering only. Never blends across a missing sample or the loop wrap. */
  pose(tick: number, alpha: number): MaybeHand {
    const a = this.samples[tick];
    if (!a) return null;
    const b = tick + 1 < LOOP_TICKS ? this.samples[tick + 1] : null;
    if (!b || a.joints.length !== b.joints.length) return copyHand(a);
    return { palm: mix(a.palm, b.palm, alpha), joints: a.joints.map((j, i) => mix(j, b.joints[i], alpha)) };
  }
}

export type Phase =
  | "ready" // waiting for a hand to settle on a site
  | "armed" // second echo: counting down to the loop boundary
  | "recording"
  | "playing" // every allowed echo exists
  | "release" // lesson connected: waiting for the hand to leave
  | "complete";

export type GameEvent =
  | "recording-started" | "recording-saved" | "recording-discarded" | "recording-cancelled"
  | "connected" | "disconnected" | "restored" | "suspended" | "resumed";

export class EchoGame {
  level: Level;
  phase: Phase = "ready";
  echoes: Echo[] = [];
  streak = 0;
  loopTick = 0;
  suspended = false;
  connected = false;
  occupied = new Set<string>();
  powered = new Set<string>(["source"]);
  liveSite: string | null = null;
  recordingSite: string | null = null;
  private dwellSite: string | null = null;
  private dwellTicks = 0;
  private buffer: MaybeHand[] = [];
  private events: GameEvent[] = [];
  private net: Network;

  constructor(level: Level) { this.level = level; this.net = fromLevel(level); }

  get dwellProgress(): number { return Math.min(1, this.dwellTicks / DWELL_TICKS); }
  get recordingProgress(): number { return this.buffer.length / LOOP_TICKS; }
  get connectionProgress(): number { return this.streak / CONNECT_TICKS; }
  get countdownTicks(): number { return this.phase === "armed" ? (LOOP_TICKS - this.loopTick) % LOOP_TICKS : 0; }
  drainEvents(): GameEvent[] { const out = this.events; this.events = []; return out; }

  /** Advance one tick. A missing hand must be passed as null. */
  tick(live: MaybeHand): void {
    if (this.suspended || this.phase === "complete") return;

    this.liveSite = occupiedSite(live, this.level.sites);
    if (this.phase === "armed") {
      if (this.liveSite !== this.recordingSite) this.cancelRecording();
      else if (this.loopTick === 0) this.beginRecording();
    } else if (this.phase === "ready") {
      this.updateDwell();
    }

    const occupied = new Set<string>();
    if (this.liveSite) occupied.add(this.liveSite);
    for (const echo of this.echoes) {
      const site = occupiedSite(echo.samples[this.loopTick], this.level.sites);
      if (site) occupied.add(site);
    }
    this.occupied = occupied;
    this.updateConnection();

    if (this.phase === "recording") {
      this.buffer.push(copyHand(live));
      if (this.buffer.length === LOOP_TICKS) this.finishRecording();
    }
    if (this.echoes.length > 0) this.loopTick = (this.loopTick + 1) % LOOP_TICKS;
  }

  /** Remove the latest echo (or abandon the current recording). */
  undo(): void {
    if (this.phase === "complete" || this.phase === "release") return;
    if (this.phase === "recording" || this.phase === "armed") this.cancelRecording();
    else this.echoes.pop();
    if (this.echoes.length === 0) this.loopTick = 0;
    this.phase = "ready";
    this.clearProgress();
  }

  /** Start again, dropping every stored hand sample. */
  reset(level: Level = this.level): void {
    this.level = level;
    this.net = fromLevel(level);
    this.phase = "ready";
    this.echoes = [];
    this.loopTick = 0;
    this.suspended = false;
    this.connected = false;
    this.events = [];
    this.clearProgress();
  }

  /** Call when the city anchor stops tracking. Saved echoes stay; partial progress does not. */
  suspend(): void {
    if (this.suspended || this.phase === "complete") return;
    if (this.phase === "recording" || this.phase === "armed") this.cancelRecording();
    this.clearProgress();
    if (this.connected) { this.connected = false; this.events.push("disconnected"); }
    this.suspended = true;
    this.events.push("suspended");
  }
  resume(): void {
    if (!this.suspended) return;
    this.suspended = false;
    this.events.push("resumed");
  }

  private clearProgress(): void {
    this.streak = 0;
    this.dwellSite = null;
    this.dwellTicks = 0;
    this.buffer = [];
    this.recordingSite = null;
    this.liveSite = null;
    this.occupied = new Set();
    this.powered = new Set(["source"]);
  }

  private updateDwell(): void {
    const taken = this.echoes.some((e) => e.siteId === this.liveSite);
    const down = (this.level.faults || []).some((f) => f.kind === "node-down" && f.target === this.liveSite); // an echo there could carry nothing
    const site = this.level.maxEchoes > this.echoes.length && !taken && !down ? this.liveSite : null;
    this.dwellTicks = site !== null && site === this.dwellSite ? this.dwellTicks + 1 : site ? 1 : 0;
    this.dwellSite = site;
    if (site === null || this.dwellTicks < DWELL_TICKS) return;
    this.recordingSite = site;
    this.dwellSite = null;
    this.dwellTicks = 0;
    // The first echo starts the clock. Later ones wait for its loop boundary.
    if (this.echoes.length === 0 || this.loopTick === 0) this.beginRecording();
    else this.phase = "armed";
  }

  private beginRecording(): void {
    this.buffer = [];
    this.phase = "recording";
    this.events.push("recording-started");
  }

  private cancelRecording(): void {
    this.buffer = [];
    this.recordingSite = null;
    this.phase = "ready";
    this.events.push("recording-cancelled");
  }

  private finishRecording(): void {
    const site = this.level.sites.find((s) => s.id === this.recordingSite) as Site;
    const usable = longestOccupancy(this.buffer, site) >= MIN_OCCUPANCY_TICKS;
    if (usable) {
      // The tick that ends the first recording is not part of playback, so playback starts at 0.
      const first = this.echoes.length === 0;
      this.echoes.push(new Echo(site.id, this.buffer));
      if (first) this.loopTick = LOOP_TICKS - 1; // tick() advances this to 0
    }
    this.buffer = [];
    this.recordingSite = null;
    this.phase = this.echoes.length === this.level.maxEchoes ? "playing" : "ready";
    this.events.push(usable ? "recording-saved" : "recording-discarded");
  }

  private updateConnection(): void {
    this.powered = signalFrom(this.net, this.level.faults || [], this.occupied, "source");
    const now = this.powered.has("destination");
    if (now !== this.connected) this.events.push(now ? "connected" : "disconnected");
    this.connected = now;

    if (this.phase === "release") {
      if (!now) this.complete();
      return;
    }
    this.streak = now ? this.streak + 1 : 0;
    if (this.streak < CONNECT_TICKS) return;
    if (this.level.finishOnRelease) this.phase = "release";
    else this.complete();
  }

  private complete(): void {
    this.phase = "complete";
    this.events.push("restored");
  }
}
