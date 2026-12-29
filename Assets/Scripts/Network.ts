// DEADZONE 2.0: a network that can have faults, and the questions a troubleshooter asks of it.
// Pure logic, no Lens Studio imports. EchoCore asks it whether the hospital is connected, in every level.
import type { Level } from "./EchoCore";

/** "relay" passes a signal only while a hand or an echo holds it. "fixed" always does. */
export interface NetNode { id: string; kind: "fixed" | "relay" }
export interface NetLink { id: string; a: string; b: string }
export interface Network { nodes: NetNode[]; links: NetLink[] }
/** What is broken. The player sees only what a check reports, never this list. */
export interface Fault { kind: "node-down" | "link-cut"; target: string }

export type Check =
  | { reached: true; path: string[] }
  /** `path` ends at the last node that answered. `next` is where the signal should have gone. */
  | { reached: false; path: string[]; next: string | null };

/** Today's levels, seen as networks with no faults. */
export function fromLevel(level: Level): Network {
  const relays = new Set(level.sites.map((s) => s.id)), ids: string[] = [];
  for (const [a, b] of level.links) for (const id of [a, b]) if (ids.indexOf(id) < 0) ids.push(id);
  return {
    nodes: ids.map((id): NetNode => ({ id, kind: relays.has(id) ? "relay" : "fixed" })),
    links: level.links.map(([a, b]): NetLink => ({ id: `${a}-${b}`, a, b })),
  };
}

/** Throws on a network or fault list that could not be played, so bad content fails in a test and not on someone's face. */
export function validate(net: Network, faults: Fault[] = []): void {
  const nodes = new Set(net.nodes.map((n) => n.id)), links = new Set(net.links.map((l) => l.id));
  if (nodes.size !== net.nodes.length) throw new Error("Two nodes share an id");
  if (links.size !== net.links.length) throw new Error("Two links share an id");
  for (const l of net.links) if (!nodes.has(l.a) || !nodes.has(l.b) || l.a === l.b) throw new Error(`Link ${l.id} needs two different known ends`);
  for (const f of faults) if (!(f.kind === "node-down" ? nodes : links).has(f.target)) throw new Error(`No ${f.kind} target called ${f.target}`);
}

function steps(net: Network, faults: Fault[], held: Set<string>, from: string): Map<string, string | null> {
  const down = new Set(faults.filter((f) => f.kind === "node-down").map((f) => f.target));
  const cut = new Set(faults.filter((f) => f.kind === "link-cut").map((f) => f.target));
  const passes = new Set(net.nodes.filter((n) => !down.has(n.id) && (n.kind === "fixed" || held.has(n.id))).map((n) => n.id));
  const cameFrom = new Map<string, string | null>();
  if (!passes.has(from)) return cameFrom;
  cameFrom.set(from, null);
  const queue = [from];
  while (queue.length > 0) {
    const node = queue.shift() as string;
    for (const l of net.links) {
      const next = cut.has(l.id) ? null : l.a === node ? l.b : l.b === node ? l.a : null;
      if (next !== null && passes.has(next) && !cameFrom.has(next)) { cameFrom.set(next, node); queue.push(next); }
    }
  }
  return cameFrom;
}

/** Every node a signal from `from` reaches. With no faults this is EchoCore's `reachable`; a test holds the two together. */
export function signalFrom(net: Network, faults: Fault[], held: Set<string>, from: string): Set<string> {
  return new Set(steps(net, faults, held, from).keys());
}

/** Send a test signal, like a traceroute: how far did it get along the route it would take if nothing were wrong? */
export function check(net: Network, faults: Fault[], held: Set<string>, from: string, to: string): Check {
  const walk = (came: Map<string, string | null>): string[] => {
    const path: string[] = [];
    for (let n: string | null = came.has(to) ? to : null; n !== null; n = came.get(n) as string | null) path.unshift(n);
    return path;
  };
  const real = steps(net, faults, held, from);
  if (real.has(to)) return { reached: true, path: walk(real) };
  const ideal = walk(steps(net, [], new Set(net.nodes.map((n) => n.id)), from));
  let n = 0;
  while (n < ideal.length && real.has(ideal[n])) n++;
  return { reached: false, path: ideal.slice(0, n), next: n < ideal.length ? ideal[n] : null };
}
