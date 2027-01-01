/**
 * DEADZONE Echo Relay. Attach to the "Echo Relay" scene object.
 * Owns: placing the city, the fixed 20 Hz simulation step, and handing state to the views.
 * Never decides a win: that belongs to EchoCore, which sees only hand samples.
 */
import { FINALE, FixedStep, LOOP_TICKS, TICK_HZ, occupiedSite } from "./EchoCore";
import type { MaybeHand } from "./EchoCore";
import { Story } from "./Story";
import { HandInput } from "./HandInput";
import { HandView } from "./HandView";
import { CityView, STRIKE_AT } from "./CityView";
import { BEAT_EVERY, PULSE_SECONDS, RingView, SignalView } from "./SignalView";
import { PromptUI } from "./PromptUI";
import { ControlsUI } from "./ControlsUI";
import type { Action } from "./ControlsUI";
import { SoundBox } from "./SoundBox";
import { approach, child, CYAN, VIOLET } from "./Render";

/** Where the city sits relative to the player's eyes, in cm. */
const AHEAD = 60;
const BELOW = 31;
const SETTLE_SECONDS = 0.6;
/** Echoes stay for the whole solving pulse, then dissolve. Seconds after the win. */
const FAREWELL_AT = 2.3;
const FAREWELL_SECONDS = 1.1;

@component
export class DeadzoneMain extends BaseScriptComponent {
  @input cameraObject!: SceneObject;
  @input cityMaterial!: Material;
  @input lightsMaterial!: Material;
  @input glowMaterial!: Material;
  @input @hint("Baked by tools/bake-light.mts") lightMap!: Texture;
  @input @hint("Made by tools/make-grain.py") grainMap!: Texture;
  @input @allowUndefined font: Font;
  @input @hint("Sound effects and city hum") sound: boolean = true;
  @input @hint("Testing: print story events, frame rate and object count to the Logger") logEvents: boolean = false;
  @input @hint("Testing: seconds after start at which tracking is lost for 3 s. 0 = never") loseTrackingAt: number = 0;
  @input @hint("Testing: open on the restored city, so the optional outage can be started at once") startRestored: boolean = false;

  readonly story = new Story();
  input!: HandInput;
  private readonly step = new FixedStep();
  private camera!: Camera;
  private tracking: DeviceTracking | null = null;
  private wasTracking = false;
  private placed = false;
  private age = 0;
  private live: MaybeHand = null;
  private liveOpacity = 0;
  private echoOpacity = [0, 0];
  private liveView!: HandView;
  private echoViews: HandView[] = [];
  private city!: CityView;
  private signals!: SignalView;
  private rings!: RingView;
  private prompt!: PromptUI;
  private controls!: ControlsUI;
  private audio!: SoundBox;
  private stage!: SceneObject;
  /** Start-up work, one piece per frame, so the first picture comes early and no single frame stalls. */
  private loading: Array<() => void> = [];
  private frames = 0;
  private framesSince = 0;
  private slowest = 0;

  onAwake(): void {
    this.createEvent("OnStartEvent").bind(() => this.build());
  }

  private build(): void {
    this.camera = this.cameraObject.getComponent("Component.Camera") as Camera;
    this.tracking = this.cameraObject.getComponent("Component.DeviceTracking") as DeviceTracking;
    this.stage = child(this.getSceneObject(), "City anchor");
    this.input = new HandInput(this, this.camera, this.stage.getTransform());
    // Set before the first clone, so every district shares the same two maps.
    for (const m of [this.cityMaterial, this.lightsMaterial]) { m.mainPass.lightMap = this.lightMap; m.mainPass.grainMap = this.grainMap; }
    this.city = new CityView(this.stage, this.cityMaterial, this.lightsMaterial, this.glowMaterial);
    this.signals = new SignalView(this.stage, this.glowMaterial);
    this.rings = new RingView(this.stage, this.glowMaterial);
    const hands = child(this.stage, "Hands");
    for (let i = 0; i < 2; i++) this.echoViews.push(new HandView(hands, `Echo ${i + 1}`, this.glowMaterial, 20 + i * 2));
    this.liveView = new HandView(hands, "Live hand", this.glowMaterial, 30);
    this.prompt = new PromptUI(this.stage, this.camera, this.glowMaterial, this.font || null);
    this.controls = new ControlsUI(this.stage, this.glowMaterial, (action) => this.press(action));
    this.audio = new SoundBox(this.getSceneObject(), this.sound);
    this.loading = [...this.city.loading, ...this.audio.loading];
    if (this.startRestored) this.story.openRestored();
    this.place();
    this.createEvent("UpdateEvent").bind(() => this.update());
  }

  /** Put the city on an imaginary table in front of the player. It then stays put in the room. */
  private place(): void {
    const eye = this.camera.getTransform(), at = eye.getWorldPosition(), look = eye.back;
    let x = look.x, z = look.z;
    const flat = Math.sqrt(x * x + z * z);
    if (flat < 0.05) { x = 0; z = -1; } else { x /= flat; z /= flat; }
    const t = this.stage.getTransform();
    t.setWorldPosition(new vec3(at.x + x * AHEAD, at.y - BELOW, at.z + z * AHEAD));
    t.setWorldRotation(quat.angleAxis(Math.atan2(-x, -z), vec3.up()));
    this.input.anchorMoved();
  }

  private update(): void {
    const dt = Math.min(getDeltaTime(), 0.25), time = getTime();
    const next = this.loading.shift();
    if (next) next();
    if (!this.placed) {
      // Follow the head for a moment while tracking settles, then fix the city in the room.
      this.age += dt;
      this.place();
      this.placed = this.age >= SETTLE_SECONDS && this.loading.length === 0 && this.isTracking();
      this.wasTracking = this.placed;
    }
    this.watchTracking();
    if (this.logEvents) this.measure(time);
    this.input.update(dt);

    if (this.placed) {
      for (let n = this.step.advance(getDeltaTime()); n > 0; n--) {
        const phase = this.story.game.phase, busy = phase === "recording" || phase === "armed";
        this.live = this.input.sample(!busy);
        if (this.input.lock.changed && this.story.playable && phase !== "ready") this.story.say("Following your other hand");
        const touched = this.story.touching;
        this.story.tick(this.live);
        if (this.story.touching && !touched) this.audio.play("touch");
        this.react();
      }
    }
    this.draw(dt, time);
  }

  private react(): void {
    const events = this.story.drainEvents();
    this.audio.events(events);
    for (const event of events) {
      if (this.logEvents) print(`[deadzone] ${event} stage=${this.story.stage} echoes=${this.story.game.echoes.length}`);
      const echoes = this.story.game.echoes;
      if (event === "recording-saved" && echoes.length > 0) this.rings.burst(echoes[echoes.length - 1].siteId);
    }
  }

  private draw(dt: number, time: number): void {
    const story = this.story, game = story.game, stage = story.stage;
    const intact = stage === "online" || (stage === "storm" && story.stageTicks < STRIKE_AT * TICK_HZ);
    const allOn = intact || stage === "restoring" || stage === "restored";
    this.city.draw(story, dt, time);
    if (story.advanced) this.signals.drawOutage(story.lines, dt, story.investigating && stage !== "identified", stage === "restoring" || stage === "restored"); else this.signals.draw(story.level, game.powered, game.occupied, allOn, dt);
    this.signals.drawPackets(stage === "replay" || stage === "diagnose" ? story.packets : null, this.step.alpha);
    const showRings = story.playable || stage === "bridge" || (stage === "restoring" && story.stageTicks < FAREWELL_AT * TICK_HZ);
    const prompt = story.prompt, invite = story.playable && prompt && prompt.target !== game.liveSite ? prompt.target : null;
    const crossed = this.signals.celebrate(story.level, stage === "restoring" ? (story.stageTicks + this.step.alpha) / TICK_HZ : null,
      stage === "restored" && story.whole ? ((story.stageTicks + this.step.alpha) / TICK_HZ) % BEAT_EVERY : null);
    if (crossed) this.rings.burst(crossed, CYAN);
    if (story.advanced) this.rings.drawOutage(story, invite, dt, time); else this.rings.draw(game, showRings, invite, dt, time);
    this.prompt.draw(this.placed ? prompt : null, dt, time);
    this.prompt.labelMouse(this.input.usingPreview);
    this.drawHands(dt);
    this.controls.face(this.camera.getTransform().getWorldPosition());
    this.controls.show(this.actions());
    this.audio.level(allOn || (story.investigating && story.service.has("destination")) ? 1 : story.investigating ? 0.35 : game.connected ? 0.5 : 0.1);
  }

  private drawHands(dt: number): void {
    const story = this.story, game = story.game;
    // Draw the hand that is there now, not the last 20 Hz sample, so it never lags the real one.
    const now = this.placed ? this.input.peek() : null;
    const near = now !== null && Math.abs(now.palm.x) < 24 && Math.abs(now.palm.z) < 20 && now.palm.y > -4 && now.palm.y < 24;
    // Once the hospital has answered, or the fault is found, the mouse's stand-in hand steps out of the picture. A real hand is never hidden.
    const done = this.input.usingPreview && (story.stage === "restored" || story.stage === "identified" || (story.stage === "restoring" && story.stageTicks > (PULSE_SECONDS + 0.2) * TICK_HZ));
    this.liveOpacity = approach(this.liveOpacity, near && !done ? 0.9 : 0, dt * (done ? 1.6 : 6));
    // Live is always cyan, even while it is being recorded: the ring shows the recording.
    this.liveView.draw(now, CYAN, now ? this.liveOpacity : 0, 0.9, 0);
    const onSite = occupiedSite(now, story.advanced ? story.level.sites : FINALE.sites); // where the hand is, even while play is paused
    this.input.hidePointer(onSite !== null);
    this.input.hold(onSite !== null);

    // After the last connection the loop has stopped, so keep the echoes moving while the pulse passes through them.
    const finished = game.phase === "complete", since = story.stageTicks / TICK_HZ;
    const farewell = story.stage === "restoring" ? Math.min(1, Math.max(0, 1 - (since - FAREWELL_AT) / FAREWELL_SECONDS)) : 0;
    const tick = finished ? (game.loopTick + story.stageTicks) % LOOP_TICKS : game.loopTick, alpha = game.suspended ? 0 : this.step.alpha;
    for (let i = 0; i < 2; i++) {
      const echo = game.echoes[i], view = this.echoViews[i];
      const pose = echo && (!finished || farewell > 0) ? echo.pose(tick, alpha) : null;
      if (!pose) { this.echoOpacity[i] = 0; view.draw(null, VIOLET, 0, 0, 0); continue; }
      this.echoOpacity[i] = approach(this.echoOpacity[i], finished ? farewell : 1, dt * 3);
      // While the live hand is still in the same ring, the echo is only its outline, so the two never blur together.
      const shared = echo.siteId === onSite;
      view.draw(pose, VIOLET, this.echoOpacity[i], shared ? 0.12 : 0.92, 0.25);
    }
  }

  private actions(): Action[] {
    if (!this.placed) return [];
    const b = this.story.buttons, out: Action[] = [];
    if (b.skip) out.push("skip");
    if (b.rerecord) out.push("rerecord");
    if (b.undo) out.push("undo");
    if (b.replay) out.push(b.next ? "replay" : "again");
    if (b.next) out.push("next");
    if (b.outage) out.push("outage", "restart");
    if (b.watch) out.push("watch");
    if (b.stop) out.push("stop");
    if (b.leave) out.push("leave");
    // After a win the whole row arrives together, so nothing shifts under a reaching hand.
    const settled = this.story.stage !== "restored" || b.replay || b.outage;
    // Four buttons would run off the display, so after the finale Move city waits for the next stage.
    if (settled && out.length < 3 && this.story.stage !== "online" && this.story.stage !== "restoring") out.push("move");
    return out;
  }

  private press(action: Action): void {
    // A hand that is holding a relay can brush a button. That isn't a press.
    if (this.story.touching) return;
    if (this.logEvents) print(`[deadzone] press ${action}`);
    this.audio.play("touch");
    switch (action) {
      case "skip": this.story.skipLesson(); break;
      case "rerecord": case "undo": this.story.undo(); break;
      case "replay": case "again": this.story.replay(); break;
      case "next": this.story.next(); break;
      case "restart": this.story.restart(); break;
      case "outage": this.story.startOutage(); break;
      case "watch": this.story.watch(); break;
      case "stop": this.story.stopReplay(); break;
      case "leave": this.story.leave(); break;
      case "move": this.place(); break;
    }
    this.react();
  }

  /** Test aid: average frame rate, slowest frame and live object count, every five seconds. */
  private measure(time: number): void {
    this.frames++;
    this.slowest = Math.max(this.slowest, getDeltaTime());
    if (time - this.framesSince < 5) return;
    const count = (o: SceneObject): number => {
      let n = 1;
      for (let i = 0; i < o.getChildrenCount(); i++) n += count(o.getChild(i));
      return n;
    };
    print(`[deadzone] fps ${(this.frames / (time - this.framesSince)).toFixed(1)} slowest ${(this.slowest * 1000).toFixed(0)} ms objects ${count(this.getSceneObject())}`);
    this.frames = 0; this.slowest = 0; this.framesSince = time;
  }

  private isTracking(): boolean {
    if (this.loseTrackingAt > 0 && getTime() > this.loseTrackingAt && getTime() < this.loseTrackingAt + 3) return false;
    // Lens Studio Preview has no native tracker to ask, so there it counts as tracking.
    if (!this.tracking || global.deviceInfoSystem.isEditor()) return true;
    return this.tracking.getNativeARTrackingState() === NativeARTrackingState.Normal;
  }
  /** Losing the room pauses everything. The city is never quietly re-placed: echoes live where they were left. */
  private watchTracking(): void {
    if (!this.placed) return;
    const good = this.isTracking();
    if (good === this.wasTracking) return;
    this.wasTracking = good;
    if (good) this.story.resume(); else this.story.suspend();
    this.step.reset();
    this.react();
  }
}
