// DEADZONE Echo Relay: story flow, prompts and hints, on top of EchoCore.
// Pure logic, no Lens Studio imports. The Lens and the Node tests run this same file.
import { CONNECT_TICKS, EchoGame, FINALE, LESSON, LOOP_TICKS, TICK_HZ, TWO_GAPS, occupiedSite } from "./EchoCore";
import type { Echo, GameEvent, Level, MaybeHand } from "./EchoCore";
import { BREAKS_AT, FIND_FAULT, FRONT, Inspection, PacketRun, REPLAY_TICKS, REROUTE, isDown, lineStates, openSites } from "./Outage";
import type { LineState } from "./Outage";

export type Stage =
  | "online" // opening: the whole route works
  | "storm" // blackout
  | "lesson"
  | "bridge" // short pause between the lesson and the main challenge
  | "two-gaps"
  | "finale"
  | "outage" // 2.0: the hospital side goes dark
  | "replay" // how it happened, in packets
  | "diagnose" // the player asks the relays
  | "identified" // short pause on the broken relay
  | "reroute"
  | "restoring" // light rolls through the city
  | "restored";

export type StoryEvent = GameEvent | "storm" | "lesson-done" | "level-started" | "outage" | "relay-works" | "fault-found";
/** Which marker the prompt floats above. */
export type PromptTarget = "left" | "middle" | "right" | "west" | "east" | "city" | "hospital";
/** What a ring says about its relay in the 2.0 levels. "hand": an ordinary ring that wants one. */
export type Mark = "check" | "passing" | "silent" | "damaged" | "stable" | "hand";
/** `follow`: keep this line in front of the player even when the city is out of view. */
export interface Prompt { text: string; target: PromptTarget; recording: boolean; follow: boolean }
export interface Buttons {
  skip: boolean; rerecord: boolean; undo: boolean; replay: boolean; next: boolean;
  /** Start the optional outage; watch or stop its replay; go back to the restored city. */
  outage: boolean; watch: boolean; stop: boolean; leave: boolean;
}

const seconds = (s: number): number => Math.round(s * TICK_HZ);
export const ONLINE_TICKS = seconds(3);
/** The bolt hits the mast, and the caption says so. The storm then lasts as long as its sound. */
export const STRIKE_TICKS = seconds(1.4);
export const STORM_TICKS = seconds(4.2);
export const BRIDGE_TICKS = seconds(2.6);
export const RESTORING_TICKS = seconds(6);
export const NOTICE_TICKS = seconds(2.6);
/** How long a hand may stray from a recording before the prompt calls it back. */
export const STRAY_TICKS = seconds(0.3);
/** Buttons appear only after the player has had a moment with the lit city. */
export const BREATHE_TICKS = seconds(2);
export const OUTAGE_AT = seconds(1.4);
export const OUTAGE_TICKS = seconds(4.2);
export const IDENTIFIED_TICKS = seconds(3.2);
/** Answers about a relay are longer lines, so they stay longer. */
export const ANSWER_TICKS = seconds(3.6);
/** In the last level the player looks for the way round alone for this long before a ring is pointed out. */
export const HINT_TICKS = seconds(8);
export const CLOSING_TICKS = seconds(2.6);
/** After the win the front rings still show the hands for this long, then show that the line holds by itself. */
export const HANDOVER_TICKS = seconds(2.3);

/** Longest run, around the loop, in which every echo holds its own relay at once. */
export function sharedHoldTicks(echoes: Echo[], level: Level): number {
  if (echoes.length === 0) return LOOP_TICKS;
  let run = 0;
  let best = 0;
  for (let i = 0; i < LOOP_TICKS * 2; i++) {
    const held = new Set<string>();
    for (const echo of echoes) {
      const site = occupiedSite(echo.samples[i % LOOP_TICKS], level.sites);
      if (site) held.add(site);
    }
    run = held.size === echoes.length ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return Math.min(best, LOOP_TICKS);
}

export class Story {
  readonly game = new EchoGame(LESSON);
  stage: Stage = "online";
  stageTicks = 0;
  /** The level being played, or the one just restored. */
  level: Level = LESSON;
  finaleDone = false;
  private notice: string | null = null;
  private noticeTicks = 0;
  private strayTicks = 0;
  private events: StoryEvent[] = [];
  private sharedHold = LOOP_TICKS;
  /** The packets travelling now, in the outage and its replay. */
  packets: PacketRun | null = null;
  inspection: Inspection | null = null;
  /** The outage stages have no game to suspend, so they wait here while tracking is lost. */
  private paused = false;
  /** How to draw each line and relay in the 2.0 levels. Worked out once per tick. */
  lines: { [key: string]: LineState } = {};
  marks: { [id: string]: Mark } = {};

  drainEvents(): StoryEvent[] { const out = this.events; this.events = []; return out; }

  get playable(): boolean {
    return this.stage === "lesson" || this.stage === "two-gaps" || this.stage === "finale" || this.stage === "reroute";
  }
  /** Between the finale and the last puzzle: something is broken and the player is finding out what. */
  get investigating(): boolean {
    return this.stage === "outage" || this.stage === "replay" || this.stage === "diagnose" || this.stage === "identified";
  }
  /** One of the two optional levels, from the outage to the end. */
  get advanced(): boolean { return this.level === FIND_FAULT || this.level === REROUTE; }
  /** Levels whose win brings back the whole city. */
  get whole(): boolean { return this.level === FINALE || this.level === REROUTE; }
  /** Every node that receives a signal now, by asking the network. */
  get service(): Set<string> { return this.investigating && this.packets ? this.packets.service : this.game.powered; }
  /** The relay under the hand, in a puzzle or an inspection. */
  get touching(): string | null { return this.playable ? this.game.liveSite : this.stage === "diagnose" && this.inspection ? this.inspection.site : null; }

  /** False when two echoes never overlap for long enough, so no live hand could finish. */
  get echoesCanWork(): boolean { return this.sharedHold >= CONNECT_TICKS; }

  tick(live: MaybeHand): void {
    if (this.paused) return;
    this.advance(live);
    if (this.advanced) this.describe();
  }
  private advance(live: MaybeHand): void {
    this.stageTicks++;
    if (this.noticeTicks > 0 && --this.noticeTicks === 0) this.notice = null;
    switch (this.stage) {
      case "online": if (this.stageTicks >= ONLINE_TICKS) this.enter("storm"); break;
      case "storm": if (this.stageTicks >= STORM_TICKS) this.start(LESSON); break;
      case "bridge": if (this.stageTicks >= BRIDGE_TICKS) this.start(TWO_GAPS); break;
      case "restoring": if (this.stageTicks >= RESTORING_TICKS) this.enter("restored"); break;
      case "restored": break;
      case "outage":
        this.packets!.step();
        if (this.stageTicks === OUTAGE_AT) this.events.push("outage");
        if (this.stageTicks >= OUTAGE_TICKS) this.watch();
        break;
      case "replay": this.packets!.step(); if (this.stageTicks >= REPLAY_TICKS) this.investigate(); break;
      case "diagnose": this.packets!.step(); this.ask(live); break;
      case "identified": this.packets!.step(); if (this.stageTicks >= IDENTIFIED_TICKS) this.start(REROUTE); break;
      default: this.play(live);
    }
  }

  skipLesson(): void {
    if (this.stage === "online" || this.stage === "storm" || this.stage === "lesson" || this.stage === "bridge") {
      this.start(TWO_GAPS);
    }
  }
  /** Re-record in the two-relay level, undo the latest echo in the finale. Same rule. */
  undo(): void {
    if (this.stage !== "two-gaps" && this.stage !== "finale" && this.stage !== "reroute") return;
    this.game.undo();
    this.sharedHold = sharedHoldTicks(this.game.echoes, this.level);
    this.clearNotice();
  }
  replay(): void {
    if (this.stage === "restored") this.start(this.level);
  }
  next(): void {
    if (this.stage === "restored" && this.level === TWO_GAPS) this.start(FINALE);
  }
  /** The optional levels, only from a fully restored city. */
  startOutage(): void {
    if (this.stage !== "restored" || !this.whole) return;
    this.start(FIND_FAULT);
    this.packets = new PacketRun(FIND_FAULT, OUTAGE_AT);
    this.inspection = new Inspection(FIND_FAULT);
    this.describe();
  }
  /** Testing only: the city as the finale leaves it. */
  openRestored(): void { this.level = FINALE; this.game.reset(FINALE); this.finaleDone = true; this.enter("restored"); }
  /** Shows how it happened, from the beginning. */
  watch(): void {
    if (this.stage !== "outage" && this.stage !== "diagnose") return;
    this.packets = new PacketRun(FIND_FAULT, BREAKS_AT);
    this.inspection!.drop();
    this.clearNotice();
    this.enter("replay");
    this.describe();
  }
  /** Cuts the replay short. Nothing is lost by it. */
  stopReplay(): void { if (this.stage === "replay") { this.investigate(); this.describe(); } }
  /** Leaves the outage unfinished and goes back to the city as the finale left it. */
  leave(): void {
    if (!this.investigating && this.stage !== "reroute") return;
    this.clearOutage();
    this.level = FINALE;
    this.game.reset(FINALE);
    this.clearNotice();
    this.enter("restored");
  }
  /** From the very beginning, lesson included. */
  restart(): void {
    this.clearOutage();
    this.game.reset(LESSON);
    this.level = LESSON;
    this.clearNotice();
    this.enter("online");
  }
  suspend(): void {
    if (this.playable) { this.game.suspend(); this.collect(); }
    else if (this.investigating && !this.paused) { this.paused = true; this.inspection!.drop(); this.events.push("suspended"); }
  }
  resume(): void {
    if (this.paused) { this.paused = false; this.events.push("resumed"); }
    this.game.resume(); this.collect();
  }
  say(text: string, ticks = NOTICE_TICKS): void { this.notice = text; this.noticeTicks = ticks; }

  get buttons(): Buttons {
    const challenge = this.stage === "two-gaps" || this.stage === "finale";
    const busy = this.game.echoes.length > 0 || this.game.phase === "recording" || this.game.phase === "armed";
    const rested = this.stage === "restored" && this.stageTicks >= BREATHE_TICKS;
    return {
      skip: this.stage === "storm" || this.stage === "lesson",
      rerecord: (this.stage === "two-gaps" || this.stage === "reroute") && busy,
      undo: this.stage === "finale" && busy && challenge,
      replay: rested && this.level !== REROUTE,
      next: rested && this.level === TWO_GAPS,
      outage: rested && this.whole,
      watch: this.stage === "diagnose",
      stop: this.stage === "replay",
      leave: this.stage === "diagnose" || this.stage === "reroute",
    };
  }

  get prompt(): Prompt | null {
    const game = this.game;
    const say = (text: string, target: PromptTarget, recording = false): Prompt => ({ text, target, recording, follow: game.suspended || this.paused });
    if (this.stage === "restored" && this.level === REROUTE) {
      return say(this.stageTicks < CLOSING_TICKS ? "Connection restored" : "One relay is still offline\nYour alternative route kept the city connected", "hospital");
    }
    if (this.stage === "restored") {
      return say(this.level === FINALE ? "Whole city online" : "Hospital online\nRestore the neighbourhoods", "hospital");
    }
    if (this.stage === "storm") return this.stageTicks >= STRIKE_TICKS ? say("Lightning knocked out the network", "city") : null;
    if (this.stage === "bridge") return say("Every link has to hold at once", "city");
    if (this.paused) return say("Look at the city to find it again", "city");
    if (this.stage === "outage") return this.stageTicks >= OUTAGE_AT ? say("Hospital connection lost\nA relay has failed", "hospital") : null;
    if (this.stage === "replay") return say(this.packets!.broken ? "Watch where the signal stops" : "Replay: just before the outage", "city");
    if (this.stage === "identified") return say("Fault identified", "middle");
    if (this.stage === "diagnose") {
      if (this.notice) return say(this.notice, "city");
      return say(this.inspection!.progress > 0 ? "Checking this relay" : "Find the damaged relay\nHold your hand in its ring", "city");
    }
    if (!this.playable) return null;
    if (game.suspended) return say("Look at the city to find it again", "city");

    if (this.stage === "lesson") {
      if (game.phase === "release") return say("Lift your hand", "left");
      return game.connected ? null : say("Hold your hand in the ring\nYour hand powers this relay", "left");
    }
    const recordingAt = game.recordingSite as PromptTarget | null;
    if (game.phase === "recording" && recordingAt) {
      const strayed = this.strayTicks >= STRAY_TICKS;
      return say(strayed ? "Come back to this ring" : "Hold until the ring fills", recordingAt, true);
    }
    if (game.phase === "armed" && recordingAt) {
      return say(`Hold. Starting in ${Math.max(1, Math.ceil(game.countdownTicks / TICK_HZ))}`, recordingAt, true);
    }
    const free = this.freeSite();
    if (this.stage === "reroute" && game.liveSite && isDown(this.level, game.liveSite)) return say("This relay is offline\nNo signal can pass here", "city");
    if (this.notice) return say(this.notice, free);
    if (this.stage === "reroute" && game.phase === "ready" && game.echoes.length === 0) {
      if (this.stageTicks < HINT_TICKS) return say("This relay is burnt out and can't be repaired\nFind another way to the hospital", "city");
      return say("Go around it: the front route needs two hands\nLeave an echo in this ring", free);
    }
    // The first echo is introduced once. After that the player knows whose hand it is.
    const saved = this.stage === "two-gaps" ? "The violet hand is your past self\nTake the next ring" : "Echo saved. Take the next ring";
    if (game.phase === "ready") {
      if (game.echoes.length > 0) return say(saved, free);
      return say(this.stage === "finale" ? "The rest of the city needs two echoes\nHold your hand in a ring" : "Leave an echo of your hand\nHold it in the ring", free);
    }
    if (!this.echoesCanWork) return say("Your echoes miss each other. Undo one", "city");
    if (game.liveSite === free) return null; // holding it: let the city do the talking
    return say(this.stage === "finale" ? "One left. Hold it" : saved, free);
  }

  /** The first working relay no echo is responsible for. */
  freeSite(): PromptTarget {
    const site = openSites(this.level).find((s) => !this.game.echoes.some((e) => e.siteId === s.id));
    return (site ? site.id : "city") as PromptTarget;
  }

  private play(live: MaybeHand): void {
    this.game.tick(live);
    const strayed = this.game.phase === "recording" && this.game.liveSite !== this.game.recordingSite;
    this.strayTicks = strayed ? this.strayTicks + 1 : 0;
    for (const event of this.collect()) {
      if (event === "recording-discarded") this.say("Too short. Stay in the ring");
      if (event === "recording-saved") {
        this.sharedHold = sharedHoldTicks(this.game.echoes, this.level);
        this.clearNotice();
      }
      if (event === "restored") this.finishLevel();
    }
  }
  private ask(live: MaybeHand): void {
    const inspection = this.inspection!, found = inspection.tick(live);
    if (!found) return;
    if (found === "damaged") { this.clearNotice(); this.events.push("fault-found"); this.enter("identified"); return; }
    this.events.push("relay-works");
    this.say(found === "passing" ? "This relay works\nThe signal passes through it" : "This relay works\nNo signal is reaching it", ANSWER_TICKS);
  }
  private investigate(): void {
    this.packets = new PacketRun(FIND_FAULT, 0);
    this.enter("diagnose");
  }
  /** What the lines and rings show. Only the network and what the player has found out go into it. */
  private describe(): void {
    const known = this.level === REROUTE || this.stage === "identified", service = this.service, won = this.stage === "restoring" || this.stage === "restored";
    this.lines = lineStates(this.level, service, this.game.occupied, known);
    const marks: { [id: string]: Mark } = {};
    if (this.stage === "diagnose" || this.stage === "identified") {
      for (const s of this.level.sites) { const f = this.inspection!.findings[s.id]; marks[s.id] = f || (this.stage === "diagnose" ? "check" : service.has(s.id) ? "passing" : "silent"); }
    }
    if (this.level === REROUTE) {
      for (const id in FRONT) marks[id] = won && !(this.stage === "restoring" && this.stageTicks < HANDOVER_TICKS) ? "stable" : "hand";
      for (const id of ["left", "right"]) if (!won) marks[id] = service.has(id) ? "passing" : "silent";
      marks.middle = "damaged";
    }
    this.marks = marks;
  }
  private clearOutage(): void { this.packets = null; this.inspection = null; this.paused = false; this.lines = {}; this.marks = {}; }
  private collect(): GameEvent[] {
    const fresh = this.game.drainEvents();
    // The lesson ends on a broken link, so it isn't a restoration.
    for (const e of fresh) this.events.push(e === "restored" && this.level === LESSON ? "lesson-done" : e);
    return fresh;
  }
  private finishLevel(): void {
    if (this.level === LESSON) { this.enter("bridge"); return; }
    if (this.level === FINALE) this.finaleDone = true;
    this.enter("restoring");
  }
  private start(level: Level): void {
    this.clearOutage();
    this.level = level;
    this.game.reset(level);
    this.sharedHold = LOOP_TICKS;
    this.clearNotice();
    this.enter(level === LESSON ? "lesson" : level === TWO_GAPS ? "two-gaps" : level === FINALE ? "finale" : level === FIND_FAULT ? "outage" : "reroute");
    this.events.push("level-started");
    if (level === REROUTE) this.describe();
  }
  private enter(stage: Stage): void {
    this.stage = stage;
    this.stageTicks = 0;
    if (stage === "storm") this.events.push("storm");
  }
  private clearNotice(): void { this.notice = null; this.noticeTicks = 0; }
}
