// DEADZONE 2.0: the outage after the finale. Two levels on one imaginary network, and the three ways of looking at it:
// packets that travel it, a relay that can be asked how it is, and the state of every line.
// Pure logic, no Lens Studio imports. Nothing here decides by timer or by name: every answer comes from Network.ts.
import { FINALE, TICK_HZ, occupiedSite } from "./EchoCore";
import type { Level, MaybeHand, Point, Site } from "./EchoCore";
import { check, fromLevel, signalFrom } from "./Network";
import type { Fault, Network } from "./Network";

const MAIN: Array<[string, string]> = [["source", "left"], ["left", "middle"], ["middle", "right"], ["right", "destination"]];
const BROKEN: Fault[] = [{ kind: "node-down", target: "middle" }];
/** Two places for a hand, over the front of the square. They are not relays: they carry a signal only while something holds them. */
export const FRONT: { [id: string]: Point } = { west: { x: -5, y: 8, z: 4 }, east: { x: 5, y: 8, z: 4 } };

/** Level 4. Its sites are the relays that can be inspected. It is never played through EchoGame. */
export const FIND_FAULT: Level = { id: "find-fault", sites: FINALE.sites, links: MAIN, maxEchoes: 0, finishOnRelease: false, faults: BROKEN };
/** Level 5. Left and right are healthy and need no hand. The middle can be held, but stays down. */
export const REROUTE: Level = {
  id: "reroute",
  sites: [{ id: "west", position: FRONT.west }, { id: "east", position: FRONT.east }, FINALE.sites[1]],
  links: [...MAIN, ["left", "west"], ["west", "east"], ["east", "right"]],
  maxEchoes: 1, finishOnRelease: false, faults: BROKEN,
};

/** In level 4 the relays run by themselves, as they did before the outage. */
const running = (level: Level): Set<string> => new Set(level.sites.map((s) => s.id));
const NONE: Fault[] = [];

export const HOP_TICKS = 12; // from one relay to the next: 0.6 s
export const LAUNCH_TICKS = 18; // a new packet every 0.9 s
export const FADE_TICKS = 12; // how long a lost packet takes to go out
export const BREAKS_AT = Math.round(3.2 * TICK_HZ);
export const REPLAY_TICKS = 9 * TICK_HZ;
const POOL = 5;

/** `lost` is 0 while travelling, then counts up. `at` is 0..1 between the two nodes. */
export interface Packet { active: boolean; from: string; to: string; hop: number; ticks: number; lost: number }

/** Sends packets down the line they have always used. Each one finds out for itself, on arrival, whether the next node answers. */
export class PacketRun {
  readonly packets: Packet[] = [];
  readonly level: Level;
  readonly breaksAt: number;
  tick = 0;
  delivered = 0;
  /** Where packets ended, and how many. */
  readonly lostAt: { [id: string]: number } = {};
  private readonly net: Network;
  private readonly held: Set<string>;
  private readonly path: string[];
  private readonly before: Set<string>;
  private readonly after: Set<string>;

  /** The faults begin after `breaksAt` ticks. 0 = already broken. */
  constructor(level: Level, breaksAt: number) {
    this.level = level; this.breaksAt = breaksAt;
    this.net = fromLevel(level);
    this.held = running(level);
    this.path = check(this.net, NONE, this.held, "source", "destination").path;
    this.before = signalFrom(this.net, NONE, this.held, "source");
    this.after = signalFrom(this.net, level.faults || NONE, this.held, "source");
    for (let i = 0; i < POOL; i++) this.packets.push({ active: false, from: "", to: "", hop: 0, ticks: 0, lost: 0 });
  }
  get broken(): boolean { return this.tick >= this.breaksAt; }
  /** Every node that receives a signal now. */
  get service(): Set<string> { return this.broken ? this.after : this.before; }

  step(): void {
    const faults = this.broken ? this.level.faults || NONE : NONE;
    for (const p of this.packets) if (p.active) this.move(p, faults);
    if (this.tick % LAUNCH_TICKS === 0) this.launch();
    this.tick++;
  }

  private launch(): void {
    const p = this.packets.find((x) => !x.active);
    if (!p) return;
    p.active = true; p.hop = 0; p.ticks = 0; p.lost = 0; p.from = this.path[0]; p.to = this.path[1];
  }
  private move(p: Packet, faults: Fault[]): void {
    if (p.lost > 0) { if (++p.lost > FADE_TICKS) p.active = false; return; }
    p.ticks++;
    const cut = p.ticks * 2 === HOP_TICKS && !this.crosses(p.from, p.to, faults);
    if (cut) { this.lose(p, `${p.from}-${p.to}`); return; }
    if (p.ticks < HOP_TICKS) return;
    if (!answers(this.net, faults, this.held, p.to)) { this.lose(p, p.to); return; }
    if (p.hop + 2 >= this.path.length) { p.active = false; this.delivered++; return; }
    p.hop++; p.ticks = 0; p.from = this.path[p.hop]; p.to = this.path[p.hop + 1];
  }
  private crosses(a: string, b: string, faults: Fault[]): boolean {
    return this.net.links.some((l) => ((l.a === a && l.b === b) || (l.a === b && l.b === a)) && !faults.some((f) => f.kind === "link-cut" && f.target === l.id));
  }
  private lose(p: Packet, where: string): void { p.lost = 1; this.lostAt[where] = (this.lostAt[where] || 0) + 1; }
}

/** Ask one node directly. A node that is down doesn't even reach itself. */
function answers(net: Network, faults: Fault[], held: Set<string>, id: string): boolean {
  return signalFrom(net, faults, held, id).size > 0;
}

/** damaged: it doesn't answer. passing: it answers and the signal is here. silent: it answers, but nothing arrives. */
export type Finding = "damaged" | "passing" | "silent";
export function inspect(level: Level, id: string): Finding {
  const net = fromLevel(level), faults = level.faults || NONE, held = running(level);
  if (!answers(net, faults, held, id)) return "damaged";
  return signalFrom(net, faults, held, "source").has(id) ? "passing" : "silent";
}

export const INSPECT_TICKS = Math.round(1.2 * TICK_HZ);
/** Holding a palm in a relay's ring asks that relay how it is. Brushing past does nothing. */
export class Inspection {
  site: string | null = null;
  ticks = 0;
  readonly findings: { [id: string]: Finding } = {};
  private answered = false;
  private readonly level: Level;
  constructor(level: Level) { this.level = level; }

  get progress(): number { return this.answered ? 0 : this.ticks / INSPECT_TICKS; }
  /** Returns what was found, once, in the tick the ring fills. The hand has to leave before it can ask again. */
  tick(live: MaybeHand): Finding | null {
    const site = occupiedSite(live, this.level.sites);
    if (site !== this.site) { this.site = site; this.ticks = 0; this.answered = false; }
    if (!site || this.answered || ++this.ticks < INSPECT_TICKS) return null;
    this.answered = true;
    return (this.findings[site] = inspect(this.level, site));
  }
  /** Tracking was lost: a half-filled ring doesn't survive, but answers do. */
  drop(): void { this.site = null; this.ticks = 0; this.answered = false; }
}

/**
 * live: carries a signal. idle: sound, but nothing arrives. open-*: waits for a hand at that end.
 * damaged-*: known to be broken at that end ("cut" = in the middle).
 */
export type LineState = "live" | "idle" | "open-a" | "open-b" | "damaged-a" | "damaged-b" | "damaged-cut";
/** `known`: the player has found the fault. Until then a line shows only what the signal does, never what is broken. */
export function lineStates(level: Level, service: Set<string>, held: Set<string>, known: boolean): { [key: string]: LineState } {
  const out: { [key: string]: LineState } = {}, faults = known ? level.faults || NONE : NONE;
  const down = (id: string): boolean => faults.some((f) => f.kind === "node-down" && f.target === id);
  const waits = (id: string): boolean => FRONT[id] !== undefined && !held.has(id);
  for (const [a, b] of level.links) {
    const key = `${a}-${b}`;
    if (down(b)) out[key] = "damaged-b";
    else if (down(a)) out[key] = "damaged-a";
    else if (faults.some((f) => f.kind === "link-cut" && f.target === key)) out[key] = "damaged-cut";
    else if (waits(b)) out[key] = "open-b";
    else if (waits(a)) out[key] = "open-a";
    // The signal does arrive at the door of a dead relay, so the line up to it is carrying.
    else if (service.has(a) && (service.has(b) || (!known && isDown(level, b)))) out[key] = "live";
    else out[key] = "idle";
  }
  return out;
}
/** For lines only: true for a node that is down, whether or not the player knows. */
export const isDown = (level: Level, id: string): boolean => (level.faults || NONE).some((f) => f.kind === "node-down" && f.target === id);
/** Sites where a hand is of use. */
export const openSites = (level: Level): Site[] => level.sites.filter((s) => !isDown(level, s.id));
