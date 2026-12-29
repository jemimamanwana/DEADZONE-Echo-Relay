// The invisible made visible: signal arcs between nodes, and the rings that invite a hand.
import type { EchoGame, Level } from "./EchoCore";
import { FINALE, occupiedSite } from "./EchoCore";
import { arc, BEACON, HUB_TOP, RING } from "./CityPlan";
import { MeshData } from "./MeshData";
import type { V3 } from "./MeshData";
import { FRONT, REROUTE } from "./Outage";
import type { LineState, PacketRun } from "./Outage";
import { FADE_TICKS, HOP_TICKS } from "./Outage";
import type { Mark, Story } from "./Story";
import { AMBER, approach, child, CYAN, Glow, Look, PALE, RED, show, smooth, toRenderMesh, VIOLET } from "./Render";

/** How long the solving pulse takes from the hub to the hospital. The hospital lights when it lands. */
export const PULSE_SECONDS = 1.8;
/** After the last win a quieter pulse repeats: every so many seconds, and how long it takes to reach the hospital. */
export const BEAT_EVERY = 7.5;
export const BEAT_TRAVEL = 2.8;

interface Segment { from: string; to: string; path: V3[]; object: SceneObject; glow: Glow; reveal: number }
const FRONT_RING: { [id: string]: V3 } = { west: [FRONT.west.x, FRONT.west.y, FRONT.west.z], east: [FRONT.east.x, FRONT.east.y, FRONT.east.z] };
const NODES: { [id: string]: V3 } = { source: HUB_TOP, destination: BEACON, ...RING, ...FRONT_RING };
/** The 2.0 lines, from the mast outward, so a signal always runs in downstream. */
const DOWNSTREAM = ["source-left", "left-middle", "middle-right", "left-west", "west-east", "east-right", "right-destination"];
/** Where along a line its break shows: near one end, or in the middle. */
const BREAK: { [state: string]: number } = { "open-a": 0.18, "open-b": 0.82, "damaged-a": 0.18, "damaged-b": 0.82, "damaged-cut": 0.5 };

/** Packets are drawn 1.3 times the size of the first version, so they stand out from the lines they ride on. */
const PACKET = 0.546;
const WHITE: V3 = [1, 1, 1];
/** A live line, slightly brighter than its colour. */
const LIVE = 1.25;

export class SignalView {
  private readonly segments: { [key: string]: Segment } = {};

  private readonly comet: SceneObject;
  private readonly core: Glow;
  private readonly halo: Glow;
  private reached = -1;
  private readonly balls: Array<{ object: SceneObject; glow: Glow; at: vec3; size: vec3; halo: Glow; tail: Glow; tailObject: SceneObject; way: vec3 }> = [];
  /** One quiet ring opens where a packet was lost. */
  private readonly loss: SceneObject;
  private readonly lossGlow: Glow;
  private readonly lossSize = new vec3(1, 1, 1);
  private readonly lossAt = new vec3(0, 0, 0);

  constructor(parent: SceneObject, source: Material) {
    const root = child(parent, "Signal arcs");
    const add = (from: string, to: string, lift: number, bend = 0): void => {
      const data = new MeshData(), path = arc(NODES[from], NODES[to], lift, 26, bend);
      data.paint([1, 1, 1], 1).tube(path, 0.18, 6);
      const object = child(root, `${from} to ${to}`), glow = new Glow(source);
      show(object, toRenderMesh(data), glow.material, 6);
      this.segments[`${from}-${to}`] = { from, to, path, object, glow, reveal: 1 };
    };
    add("source", "left", 0.5); add("left", "right", 3.6); add("right", "destination", 3);
    add("left", "middle", 4); add("middle", "right", 1.6, 5); // swings toward the player, so it never crosses the H
    add("left", "west", 2.4); add("west", "east", 2.6); add("east", "right", 2.4); // the way round, over the front of the square
    const ball = new MeshData();
    ball.paint([1, 1, 1], 1).sphere(0, 0, 0, 1, 12);
    ball.lathe(0, -7, 0, [[0.05, 0], [0.42, 3.6], [0.9, 6.6]], 8); // a short tapered tail
    const round = new MeshData();
    round.paint([1, 1, 1], 1).sphere(0, 0, 0, 1, 12);
    const core = child(root, "Pulse"), halo = child(core, "Halo");
    this.comet = core; this.core = new Glow(source); this.halo = new Glow(source);
    halo.getTransform().setLocalScale(new vec3(2.3, 2.3, 2.3));
    show(core, toRenderMesh(ball), this.core.material, 34); show(halo, toRenderMesh(round), this.halo.material, 33);
    core.enabled = false;
    const packet = toRenderMesh(round), cone = new MeshData(), hoop = new MeshData();
    cone.paint([1, 1, 1], 1).lathe(0, -4.2, 0, [[0.05, 0], [0.4, 2.1], [0.85, 4.0]], 8); // shows which way a packet is going
    hoop.paint([1, 1, 1], 1).torus(1, 0.05, 48, 6);
    const tail = toRenderMesh(cone);
    for (let i = 0; i < 5; i++) {
      const object = child(root, `Packet ${i + 1}`), glow = new Glow(source);
      show(object, packet, glow.material, 34); object.enabled = false;
      const around = child(object, "Halo"), halo = new Glow(source), tailObject = child(object, "Tail"), trail = new Glow(source);
      around.getTransform().setLocalScale(new vec3(1.75, 1.75, 1.75));
      show(around, packet, halo.material, 33); show(tailObject, tail, trail.material, 33);
      this.balls.push({ object, glow, at: new vec3(0, 0, 0), size: new vec3(1, 1, 1), halo, tail: trail, tailObject, way: new vec3(0, 1, 0) });
    }
    this.loss = child(root, "Loss ring"); this.lossGlow = new Glow(source);
    show(this.loss, toRenderMesh(hoop), this.lossGlow.material, 32); this.loss.enabled = false;
  }

  /** Carries one bright pulse along the solved route. Returns a relay's id in the frame the pulse crosses it. */
  celebrate(level: Level, seconds: number | null, beat: number | null = null): string | null {
    const quiet = seconds === null && beat !== null, k = seconds !== null ? seconds / PULSE_SECONDS : quiet ? (beat as number) / BEAT_TRAVEL : -1, running = k >= 0 && k < 1;
    if (this.comet.enabled !== running) this.comet.enabled = running;
    if (!running) { this.reached = -1; return null; }
    const route = this.route(level), at = k * route.length, i = Math.min(route.length - 1, Math.floor(at)), path = route[i].path;
    const f = (at - i) * (path.length - 1), n = Math.min(path.length - 2, Math.floor(f)), a = path[n], b = path[n + 1], t = f - n;
    const comet = this.comet.getTransform(), size = quiet ? 0.27 : 0.46;
    comet.setLocalPosition(new vec3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t));
    comet.setLocalRotation(quat.rotationFromTo(vec3.up(), new vec3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()));
    comet.setLocalScale(new vec3(size, size, size));
    this.core.set([0.86, 1, 1], quiet ? 0.75 : 1, Look.Plain); this.halo.set(CYAN, quiet ? 0.16 : 0.32, Look.Plain);
    if (quiet) { this.reached = i; return null; }
    const crossed = i > this.reached && i > 0 ? route[i].from : null;
    this.reached = i;
    return crossed;
  }

  /** The visible route for a level, in order from the hub. */
  private route(level: Level): Segment[] {
    const s = this.segments;
    if (level === REROUTE) return [s["source-left"], s["left-west"], s["west-east"], s["east-right"], s["right-destination"]];
    return level === FINALE
      ? [s["source-left"], s["left-middle"], s["middle-right"], s["right-destination"]]
      : [s["source-left"], s["left-right"], s["right-destination"]];
  }

  /** The 2.0 levels: each line shows its own state. Broken lines are dashed with a gap, so red is never the only sign.
   * `tracing`: the player is following packets, so the lines keep still and only packets move. `won`: the old line steps back. */
  drawOutage(lines: { [key: string]: LineState }, dt: number, tracing = false, won = false): void {
    for (const key in this.segments) {
      const s = this.segments[key], used = lines[key] !== undefined;
      if (s.object.enabled !== used) s.object.enabled = used;
      if (!used) s.reveal = 0;
    }
    let upstream = true;
    for (const key of DOWNSTREAM) {
      const s = this.segments[key], state = lines[key];
      if (!state) continue;
      if (state === "live") {
        if (upstream) s.reveal = approach(s.reveal, 1, dt * 3.2);
        upstream = s.reveal >= 1;
        if (tracing) s.glow.set(CYAN, 0.5, Look.Plain, s.reveal); else s.glow.set(CYAN, LIVE, Look.Flow, s.reveal, 3, 1.15);
        continue;
      }
      s.reveal = 0;
      if (state === "idle") s.glow.set(PALE, 0.57, Look.Dashes, 1, 15, 0);
      else if (state.indexOf("damaged") === 0) s.glow.set(RED, won ? 0.45 : 0.98, Look.Broken, BREAK[state], 15);
      else s.glow.set(AMBER, 0.9, Look.Dashes, 1, 11, 0.9); // the way round: one unbroken row of dashes, stepping toward the hospital
    }
  }
  /** Packets on their way. One that finds no answer swells, reddens, sinks and goes out, and a ring opens where it was lost. */
  drawPackets(run: PacketRun | null, alpha: number): void {
    let opened = -1;
    for (let i = 0; i < this.balls.length; i++) {
      const ball = this.balls[i], p = run ? run.packets[i] : null, on = p !== null && p.active;
      if (ball.object.enabled !== on) ball.object.enabled = on;
      if (!p || !on) continue;
      const path = this.segments[`${p.from}-${p.to}`].path, gone = p.lost > 0 ? Math.min(1, (p.lost - 1 + alpha) / FADE_TICKS) : 0;
      const f = Math.min(1, (p.ticks + (gone > 0 || p.lost > 0 ? 0 : alpha)) / HOP_TICKS) * (path.length - 1), n = Math.min(path.length - 2, Math.floor(f)), a = path[n], b = path[n + 1], t = f - n;
      ball.at.x = a[0] + (b[0] - a[0]) * t; ball.at.y = a[1] + (b[1] - a[1]) * t - gone * gone * 2.2; ball.at.z = a[2] + (b[2] - a[2]) * t;
      const size = PACKET + 0.65 * smooth(gone * 2) * (1 - gone);
      ball.size.x = ball.size.y = ball.size.z = size;
      const place = ball.object.getTransform(); place.setLocalPosition(ball.at); place.setLocalScale(ball.size);
      const lost = p.lost > 0;
      ball.glow.set(lost ? RED : WHITE, 1 - gone, Look.Plain);
      ball.halo.set(lost ? RED : CYAN, 0.34 * (1 - gone), Look.Plain);
      if (ball.tailObject.enabled === lost) ball.tailObject.enabled = !lost;
      if (!lost) {
        ball.way.x = b[0] - a[0]; ball.way.y = b[1] - a[1]; ball.way.z = b[2] - a[2];
        place.setLocalRotation(quat.rotationFromTo(vec3.up(), ball.way.normalize()));
        ball.tail.set(CYAN, 0.75, Look.Plain);
      } else if (opened < 0 || gone < opened) {
        opened = gone;
        this.lossAt.x = ball.at.x; this.lossAt.y = a[1] + (b[1] - a[1]) * t; this.lossAt.z = ball.at.z;
      }
    }
    const open = opened >= 0;
    if (this.loss.enabled !== open) this.loss.enabled = open;
    if (!open) return;
    this.lossSize.x = this.lossSize.y = this.lossSize.z = 1 + 2.2 * opened;
    const place = this.loss.getTransform(); place.setLocalPosition(this.lossAt); place.setLocalScale(this.lossSize);
    this.lossGlow.set(RED, 0.8 * (1 - opened), Look.Plain);
  }

  draw(level: Level, powered: Set<string>, occupied: Set<string>, allOn: boolean, dt: number): void {
    const route = this.route(level), broken = new Set(level.sites.map((x) => x.id));
    for (const key in this.segments) {
      const s = this.segments[key], used = route.indexOf(s) >= 0;
      if (s.object.enabled !== used) s.object.enabled = used;
      if (!used) s.reveal = 0;
    }
    let upstream = true; // the pulse only enters a segment once it has crossed the one before
    for (const s of route) {
      // A relay outside this level still works, so the signal passes straight through it.
      const through = (id: string): boolean => broken.has(id) || id === "source" ? powered.has(id) : powered.has("destination");
      const on = allOn || (through(s.from) && through(s.to));
      s.reveal = on ? (upstream ? approach(s.reveal, 1, dt * 3.2) : s.reveal) : 0;
      upstream = on && s.reveal >= 1;
      if (on) { s.glow.set(CYAN, LIVE, Look.Flow, s.reveal, 3, 1.15); continue; }
      const gapTo = broken.has(s.to) && !occupied.has(s.to), gapFrom = broken.has(s.from) && !occupied.has(s.from);
      if (gapTo || gapFrom) s.glow.set(AMBER, 0.98, Look.Broken, gapTo ? 0.82 : 0.18, 15);
      else s.glow.set(PALE, 0.57, Look.Dashes, 1, 15, 0);
    }
  }
}

class Ring {
  readonly object: SceneObject;
  private readonly rim: Glow;
  private readonly tip: Glow;
  private readonly tipObject: SceneObject;
  private readonly cue: Glow;
  private readonly cueObject: SceneObject;
  private readonly size = new vec3(1, 1, 1);
  private flash = 0;
  private flashColor: V3 = VIOLET;

  constructor(parent: SceneObject, id: string, position: V3, source: Material, meshes: { rim: RenderMesh; tip: RenderMesh; cue: RenderMesh }) {
    this.object = child(parent, `Ring ${id}`, position);
    this.rim = new Glow(source); this.tip = new Glow(source); this.cue = new Glow(source);
    show(child(this.object, "Rim"), meshes.rim, this.rim.material, 8);
    this.tipObject = child(this.object, "Progress tip");
    show(this.tipObject, meshes.tip, this.tip.material, 32);
    this.cueObject = child(this.object, "Marker");
    show(this.cueObject, meshes.cue, this.cue.material, 32);
  }
  burst(color: V3): void { this.flash = 1; this.flashColor = color; }

  /** Broken amber: needs you. Cyan: your live hand. Violet: a recording, or an echo holding its place. */
  draw(id: string, game: EchoGame, inviting: boolean, dt: number, time: number): void {
    const live = game.liveSite === id, echo = game.echoes.find((e) => e.siteId === id) || null;
    const echoHere = echo !== null && occupiedSite(echo.samples[game.loopTick], game.level.sites) === id;
    const recording = game.recordingSite === id, linking = game.streak > 0 && live;
    let progress = 0, tint: V3 = CYAN;
    if (recording && game.phase === "recording") { progress = game.recordingProgress; tint = VIOLET; }
    else if (recording) this.rim.set(VIOLET, 0.75, Look.Dashes, 1, 8, 0.12);
    else if (linking) progress = game.connectionProgress;
    else if (live) this.rim.set(CYAN, 1, Look.Plain);
    else if (echo) this.rim.set(VIOLET, echoHere ? 0.9 : 0.4, Look.Plain);
    else this.rim.set(AMBER, 0.95, Look.Dashes, 1, 5, 0);
    if (progress > 0) this.rim.set(tint, 1, Look.Fill, progress);

    this.finish(progress, tint, inviting, !recording, dt, time);
  }

  /** A relay in the 2.0 levels that isn't asking to be held: what is known about it, or an invitation to check it. */
  mark(mark: Mark, progress: number, dt: number, time: number): void {
    if (progress > 0) this.rim.set(CYAN, 1, Look.Fill, progress);
    else if (mark === "check") this.rim.set(AMBER, 0.95, Look.Dashes, 1, 5, 0);
    else if (mark === "damaged") this.rim.set(RED, 0.75 + 0.15 * Math.sin(time * 2.4), Look.Dashes, 1, 3, 0);
    else if (mark === "silent") this.rim.set(PALE, 0.4, Look.Plain);
    else this.rim.set(CYAN, mark === "stable" ? 0.8 : 0.55, Look.Plain);
    this.finish(progress, CYAN, false, mark !== "damaged", dt, time);
  }

  private finish(progress: number, tint: V3, inviting: boolean, mayFlash: boolean, dt: number, time: number): void {
    const travelling = progress > 0 && progress < 1;
    if (this.tipObject.enabled !== travelling) this.tipObject.enabled = travelling;
    if (travelling) {
      const a = progress * Math.PI * 2;
      this.tipObject.getTransform().setLocalPosition(new vec3(Math.sin(a) * RADIUS, 0, -Math.cos(a) * RADIUS));
      this.tip.set([tint[0] * 0.4 + 0.6, tint[1] * 0.4 + 0.6, 1], 1, Look.Plain);
    }

    // One small arrow, dipping into the ring that wants a hand. It is the caption's partner.
    if (this.cueObject.enabled !== inviting) this.cueObject.enabled = inviting;
    if (inviting) {
      this.cueObject.getTransform().setLocalPosition(new vec3(0, 3.4 + 0.45 * Math.sin(time * 2.6), 0));
      this.cue.set(AMBER, 1, Look.Plain);
    }

    // A saved echo, or the solving pulse passing through, swells the rim once.
    this.flash = Math.max(0, this.flash - dt / 0.7);
    const grow = 1 + 0.16 * smooth(this.flash);
    this.size.x = grow; this.size.z = grow;
    this.object.getTransform().setLocalScale(this.size);
    if (this.flash > 0.02 && mayFlash) this.rim.set([this.flashColor[0] * (1 - this.flash * 0.6) + this.flash * 0.6, this.flashColor[1] * (1 - this.flash * 0.6) + this.flash * 0.6, 1], 1, Look.Plain);
  }
}

const RADIUS = 3.95;
export class RingView {
  private readonly rings: { [id: string]: Ring } = {};
  /** One cross for the one broken relay: a shape, not only a colour. */
  private readonly cross: SceneObject;
  private readonly crossGlow: Glow;
  constructor(parent: SceneObject, source: Material) {
    const root = child(parent, "Relay rings"), rim = new MeshData(), tip = new MeshData(), cue = new MeshData();
    rim.paint([1, 1, 1], 1).torus(RADIUS, 0.15, 72, 7);
    tip.paint([1, 1, 1], 1).sphere(0, 0, 0, 0.42, 10);
    cue.paint([1, 1, 1], 1).tube([[-1.0, 1.0, 0], [0, 0, 0], [1.0, 1.0, 0]], 0.17, 6);
    const meshes = { rim: toRenderMesh(rim), tip: toRenderMesh(tip), cue: toRenderMesh(cue) };
    for (const id in RING) this.rings[id] = new Ring(root, id, RING[id], source, meshes);
    for (const id in FRONT_RING) { this.rings[id] = new Ring(root, id, FRONT_RING[id], source, meshes); this.rings[id].object.enabled = false; }
    const bars = new MeshData();
    bars.paint([1, 1, 1], 1).tube([[-1.5, 0, -1.5], [1.5, 0, 1.5]], 0.2, 6); bars.tube([[-1.5, 0, 1.5], [1.5, 0, -1.5]], 0.2, 6);
    this.crossGlow = new Glow(source); this.cross = child(root, "Offline mark");
    show(this.cross, toRenderMesh(bars), this.crossGlow.material, 32); this.cross.enabled = false;
  }
  burst(id: string, color: V3 = VIOLET): void { if (this.rings[id] && this.rings[id].object.enabled) this.rings[id].burst(color); }
  drawOutage(story: Story, invite: string | null, dt: number, time: number): void {
    let broken: string | null = null;
    for (const id in this.rings) {
      const ring = this.rings[id], mark = story.marks[id], used = mark !== undefined;
      if (ring.object.enabled !== used) ring.object.enabled = used;
      if (!mark) continue;
      if (mark === "damaged") broken = id;
      const check = story.inspection;
      if (mark === "hand") ring.draw(id, story.game, invite === id, dt, time);
      else ring.mark(mark, story.stage === "diagnose" && check && check.site === id ? check.progress : 0, dt, time);
    }
    this.markBroken(broken, time);
  }
  private markBroken(id: string | null, time: number): void {
    if (this.cross.enabled !== (id !== null)) { this.cross.enabled = id !== null; if (id) this.cross.getTransform().setLocalPosition(new vec3(NODES[id][0], NODES[id][1], NODES[id][2])); }
    if (id) this.crossGlow.set(RED, 0.8 + 0.15 * Math.sin(time * 2.4), Look.Plain);
  }
  draw(game: EchoGame, visible: boolean, invite: string | null, dt: number, time: number): void {
    if (this.cross.enabled) this.markBroken(null, time);
    for (const id in this.rings) {
      const ring = this.rings[id], used = visible && game.level.sites.some((s) => s.id === id);
      if (ring.object.enabled !== used) ring.object.enabled = used;
      if (used) ring.draw(id, game, invite === id, dt, time);
    }
  }
}
