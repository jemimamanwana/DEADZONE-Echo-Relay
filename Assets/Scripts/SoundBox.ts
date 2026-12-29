// Original sounds, synthesised locally by tools/make-sounds.py.
import type { StoryEvent } from "./Story";

const CLIPS: { [name: string]: AudioTrackAsset } = {
  touch: requireAsset("../Audio/touch.wav") as AudioTrackAsset,
  record: requireAsset("../Audio/record.wav") as AudioTrackAsset,
  saved: requireAsset("../Audio/saved.wav") as AudioTrackAsset,
  linked: requireAsset("../Audio/linked.wav") as AudioTrackAsset,
  lost: requireAsset("../Audio/lost.wav") as AudioTrackAsset,
  storm: requireAsset("../Audio/storm.wav") as AudioTrackAsset,
  restored: requireAsset("../Audio/restored.wav") as AudioTrackAsset,
};
const CUES: { [event: string]: string } = {
  storm: "storm", "recording-started": "record", "recording-saved": "saved", "recording-discarded": "lost",
  "recording-cancelled": "lost", connected: "linked", disconnected: "lost", restored: "restored",
  outage: "lost", "relay-works": "touch", "fault-found": "saved",
};

export class SoundBox {
  private readonly players: { [name: string]: AudioComponent } = {};
  private bed: AudioComponent | null = null;
  private readonly on: boolean;
  /** Each clip takes the engine a while to prepare, so each gets its own frame. */
  readonly loading: Array<() => void> = [];
  constructor(parent: SceneObject, on: boolean) {
    this.on = on;
    for (const name in CLIPS) this.loading.push(() => { this.players[name] = this.player(parent, CLIPS[name], name === "storm" ? 0.7 : 0.55, true); });
    this.loading.push(() => { this.bed = this.player(parent, requireAsset("../Audio/city-hum.wav") as AudioTrackAsset, 0.16, false); if (on) this.bed.play(-1); });
  }
  /** Everything that happened in one step. Lifting the hand to finish the lesson is a success, so the broken-link sound stays out of it. */
  events(events: StoryEvent[]): void {
    const passed = events.indexOf("lesson-done") >= 0;
    for (const event of events) if (CUES[event] && !(passed && event === "disconnected")) this.play(CUES[event]);
  }
  play(name: string): void { if (this.on && this.players[name]) this.players[name].play(1); }
  /** The hum fades away with the power. */
  level(power: number): void { if (this.bed) this.bed.volume = 0.03 + 0.15 * power; }

  private player(parent: SceneObject, track: AudioTrackAsset, volume: number, quick: boolean): AudioComponent {
    const audio = parent.createComponent("Component.AudioComponent") as AudioComponent;
    audio.audioTrack = track;
    audio.volume = volume;
    audio.playbackMode = quick ? Audio.PlaybackMode.LowLatency : Audio.PlaybackMode.LowPower;
    return audio;
  }
}
