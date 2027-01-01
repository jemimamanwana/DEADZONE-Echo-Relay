// Turns hands into city-local samples. Two sources, one format:
//  - real tracking through InteractionKit (glasses, or a simulated tracked hand)
//  - PREVIEW INPUT ADAPTER: in Lens Studio only, the mouse moves a stand-in hand at relay height
// Neither knows anything about winning. Both feed the same EchoGame.
import { IK } from "InteractionKit.lspkg/IK";
import { CursorControllerProvider } from "InteractionKit.lspkg/Providers/CursorControllerProvider/CursorControllerProvider";
import type TrackedHand from "InteractionKit.lspkg/Providers/HandInputData/TrackedHand";
import { HandLock } from "./EchoCore";
import type { HandSample, MaybeHand, Point } from "./EchoCore";
import { JOINTS, PROXY_SIZE, overCity, previewHand, rayToHeight } from "./HandPose";
import { approach, smooth } from "./Render";

const RELAY_HEIGHT = 8;

export class HandInput {
  readonly lock = new HandLock();
  /** True while the mouse stand-in, not a tracked hand, is the live hand. */
  usingPreview = false;
  private readonly left: TrackedHand;
  private readonly right: TrackedHand;
  private readonly editor = global.deviceInfoSystem.isEditor();
  private cursor: vec2 | null = null;
  private shown: Point | null = null;
  /** How closed the stand-in hand is. Looks only: the game reads the palm. A tracked hand keeps its real fingers. */
  private grip = 0;
  private holding = false;
  private toCity: mat4 = mat4.identity();
  private hidden: Array<{ release(): void }> = [];

  constructor(host: BaseScriptComponent, private readonly camera: Camera, private readonly anchor: Transform) {
    this.left = IK.HandInputData.getHand("left");
    this.right = IK.HandInputData.getHand("right");
    if (!this.editor) return;
    host.createEvent("HoverEvent").bind((e: HoverEvent) => { this.cursor = e.getHoverPosition(); });
    host.createEvent("TouchStartEvent").bind((e: TouchStartEvent) => { this.cursor = e.getTouchPosition(); });
    host.createEvent("TouchMoveEvent").bind((e: TouchMoveEvent) => { this.cursor = e.getTouchPosition(); });
    host.createEvent("TouchEndEvent").bind((e: TouchEndEvent) => { this.cursor = e.getTouchPosition(); });
  }

  /** Call when the city is placed or moved. */
  anchorMoved(): void { this.toCity = this.anchor.getInvertedWorldTransform(); }

  /** Advance the stand-in once per frame so it glides rather than jumps. */
  update(deltaSeconds: number): void {
    if (!this.editor) return;
    const target = this.cursorOnCity();
    if (!target) { this.shown = null; this.grip = 0; return; }
    this.grip = approach(this.grip, this.holding ? 1 : 0, deltaSeconds * (this.holding ? 3.2 : 4.5));
    if (!this.shown) { this.shown = target; return; }
    const k = 1 - Math.exp(-deltaSeconds * 16);
    this.shown = { x: this.shown.x + (target.x - this.shown.x) * k, y: target.y, z: this.shown.z + (target.z - this.shown.z) * k };
  }

  /** The stand-in hand closes while it is on a relay, and opens when it leaves. */
  hold(on: boolean): void { this.holding = on; }

  /** While a palm rests on a relay, InteractionKit's pointer dot steps aside. Everywhere else it stays, for aiming and buttons. */
  hidePointer(hide: boolean): void {
    if (hide && this.hidden.length === 0) this.hidden = CursorControllerProvider.getInstance().getAllCursors().map((c) => c.acquireVisibilitySuppression());
    else if (!hide && this.hidden.length > 0) { this.hidden.forEach((h) => h.release()); this.hidden = []; }
  }

  /** The one followed hand right now, or null. Missing means missing: no old pose is reused. */
  sample(mayChangeHand: boolean): MaybeHand {
    const left = this.tracked(this.left), right = this.tracked(this.right);
    if (left || right) {
      if (this.usingPreview) { this.lock.reset(); this.usingPreview = false; }
      return this.lock.select(left, right, mayChangeHand);
    }
    if (this.shown) {
      if (!this.usingPreview) { this.lock.reset(); this.usingPreview = true; }
      return this.standIn(this.shown);
    }
    return this.usingPreview ? null : this.lock.select(null, null, mayChangeHand);
  }

  /** The followed hand as it is this frame, for drawing only. Leaves the hand lock untouched. */
  peek(): MaybeHand {
    if (this.usingPreview) return this.shown ? this.standIn(this.shown) : null;
    return this.lock.side === "left" ? this.tracked(this.left) : this.lock.side === "right" ? this.tracked(this.right) : null;
  }

  private standIn(at: Point): HandSample { return previewHand(at, getTime(), PROXY_SIZE, smooth(this.grip)); }

  private tracked(hand: TrackedHand): HandSample | null {
    if (!hand.isTracked()) return null;
    const palm = hand.getPalmCenter();
    if (!palm) return null;
    const joints: Point[] = [];
    for (const name of JOINTS) joints.push(this.local(hand[name].position));
    return { palm: this.local(palm), joints };
  }
  private local(world: vec3): Point {
    const p = this.toCity.multiplyPoint(world);
    return { x: p.x, y: p.y, z: p.z };
  }
  private cursorOnCity(): Point | null {
    if (!this.cursor) return null;
    const c = this.cursor;
    if (c.x < 0 || c.x > 1 || c.y < 0 || c.y > 1) return null;
    const from = this.toCity.multiplyPoint(this.camera.screenSpaceToWorldSpace(c, 1));
    const to = this.toCity.multiplyPoint(this.camera.screenSpaceToWorldSpace(c, 100));
    const hit = rayToHeight(from, to.sub(from), RELAY_HEIGHT);
    return hit && overCity(hit) ? hit : null;
  }
}
