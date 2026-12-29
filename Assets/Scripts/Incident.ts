// DEADZONE 2.0 groundwork: record one attempt at a level and play it back exactly.
// The core moves in fixed 20 Hz ticks and has no other input, so the inputs alone are the whole incident.
// Pure logic, no Lens Studio imports. Nothing in the current game uses this file yet.
import { EchoGame, TICK_HZ } from "./EchoCore";
import type { GameEvent, Level, MaybeHand } from "./EchoCore";

export type Command = "undo" | "suspend" | "resume";
/** `tick`: the command came after this many ticks. */
export interface CommandAt { tick: number; command: Command }
export interface Incident { level: Level; hands: MaybeHand[]; commands: CommandAt[] }
export interface EventAt { tick: number; event: GameEvent }

/** Hand positions are personal. They stay in memory, one attempt at a time, and stop at this length. */
export const LONGEST_INCIDENT_TICKS = 180 * TICK_HZ;

const copy = (hand: MaybeHand): MaybeHand => hand && { palm: { ...hand.palm }, joints: hand.joints.map((j) => ({ ...j })) };

export class IncidentRecorder {
  private current: Incident | null = null;
  /** True once an attempt ran past the limit. What was kept is still an exact replay of its beginning. */
  full = false;

  /** Call when a level starts. Forgets the attempt before it. */
  begin(level: Level): void { this.current = { level, hands: [], commands: [] }; this.full = false; }
  /** Call with exactly the sample the game was given, once per tick in which the level is being played. */
  tick(hand: MaybeHand): void {
    if (!this.current || this.full) return;
    if (this.current.hands.length >= LONGEST_INCIDENT_TICKS) { this.full = true; return; }
    this.current.hands.push(copy(hand));
  }
  command(command: Command): void {
    if (this.current && !this.full) this.current.commands.push({ tick: this.current.hands.length, command });
  }
  /** A snapshot. Later ticks do not change it. */
  get incident(): Incident | null {
    return this.current && { level: this.current.level, hands: this.current.hands.slice(), commands: this.current.commands.slice() };
  }
  forget(): void { this.current = null; this.full = false; }
}

/** Plays an incident on its own EchoGame, so the live game is never touched. */
export class IncidentPlayer {
  readonly incident: Incident;
  game: EchoGame;
  tick = 0;
  private nextCommand = 0;
  private events: EventAt[] = [];

  constructor(incident: Incident) { this.incident = incident; this.game = new EchoGame(incident.level); this.obey(); }

  get length(): number { return this.incident.hands.length; }
  get finished(): boolean { return this.tick >= this.length; }
  /** The live hand as it was on the tick just played. */
  get hand(): MaybeHand { return this.tick > 0 ? this.incident.hands[this.tick - 1] : null; }
  /** Everything that has happened up to now: the marks on a timeline. */
  get timeline(): EventAt[] { return this.events.slice(); }

  step(): void {
    if (this.finished) return;
    this.game.tick(this.incident.hands[this.tick++]);
    this.collect();
    this.obey();
  }
  /** Forwards from here, or from the start again to go back. */
  seek(tick: number): void {
    const to = Math.max(0, Math.min(this.length, Math.floor(tick)));
    if (to < this.tick) { this.game = new EchoGame(this.incident.level); this.tick = 0; this.nextCommand = 0; this.events = []; this.obey(); }
    while (this.tick < to) this.step();
  }

  private obey(): void {
    const list = this.incident.commands;
    while (this.nextCommand < list.length && list[this.nextCommand].tick === this.tick) this.game[list[this.nextCommand++].command]();
    this.collect();
  }
  private collect(): void { for (const event of this.game.drainEvents()) this.events.push({ tick: this.tick, event }); }
}
