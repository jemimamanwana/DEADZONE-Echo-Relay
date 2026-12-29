// The few buttons, in their own clear strip between the caption and the skyline, so they share one view with the goal.
// Each button sits on its own small navy plate, so it reads over a busy wall. One bright plate at most: the thing to do next.
import { Button } from "UIKit.lspkg/Scripts/Components/Button/Button";
import { addContentToElement } from "UIKit.lspkg/Scripts/Components/Content/ElementContentFactory";
import { MeshData, rounded } from "./MeshData";
import type { V3 } from "./MeshData";
import { child, CYAN, Glow, Look, show, toRenderMesh } from "./Render";
import { createChildSceneObjectWithParentLayer } from "UIKit.lspkg/Scripts/Utility/SceneUtilities";

export type Action = "skip" | "rerecord" | "undo" | "replay" | "again" | "next" | "restart" | "move" | "outage" | "watch" | "stop" | "leave";
const WORDS: { [K in Action]: string } = {
  skip: "Skip lesson", rerecord: "Re-record", undo: "Undo", replay: "Replay", again: "Replay finale",
  next: "Next: three relays", restart: "Start over", move: "Move city",
  outage: "New outage", watch: "Watch again", stop: "Stop replay", leave: "Leave",
};
const WIDE: { [id: string]: number } = { next: 12.4, skip: 9.2, again: 10.8, outage: 9.2, watch: 9.2, stop: 9.2 };
/** The one bright button: the way on. After the finale that is the new outage, so levels 4 and 5 are not missed. */
export const MAIN_ACTIONS: Action[] = ["next", "outage"];
const WIDTH = 8;
const GAP = 0.9;

const NAVY: V3 = [0.15, 0.25, 0.38];
const TEAL: V3 = [0.03, 0.40, 0.52];
/** A capsule plate behind one button, with a fine keyline: cyan on the main action, quiet slate on the others. */
function plate(button: SceneObject, glow: Material, width: number, primary: boolean): void {
  const fill = new MeshData(), line = new MeshData(), h = 3;
  const outline = (grow: number): Array<[number, number]> => rounded(0, 0, width + grow, h + grow, (h + grow) / 2, 8);
  const edge = outline(0), rim = outline(0.22), n = edge.length;
  fill.paint([1, 1, 1], 1);
  const mid = fill.vertex([0, 0, 0], [0, 0, 1]);
  for (let i = 0; i <= n; i++) { fill.vertex([edge[i % n][0], edge[i % n][1], 0], [0, 0, 1]); if (i) fill.tri(mid, mid + i, mid + i + 1); }
  line.paint([1, 1, 1], 1);
  for (let i = 0; i <= n; i++) {
    line.vertex([edge[i % n][0], edge[i % n][1], 0], [0, 0, 1]); line.vertex([rim[i % n][0], rim[i % n][1], 0], [0, 0, 1]);
    if (i) { const q = i * 2; line.tri(q - 2, q - 1, q + 1); line.tri(q - 2, q + 1, q); }
  }
  const back = new Glow(glow), key = new Glow(glow), root = child(button, "Plate", [0, 0, -0.35]);
  back.set(primary ? TEAL : NAVY, primary ? 0.95 : 0.85, Look.Plain);
  key.set(primary ? CYAN : [0.36, 0.52, 0.64], primary ? 1 : 0.55, Look.Plain);
  show(child(root, "Fill"), toRenderMesh(fill), back.material, -2); show(child(root, "Keyline"), toRenderMesh(line), key.material, 12);
}

export class ControlsUI {
  private readonly objects: { [id: string]: SceneObject } = {};
  private readonly city: Transform;
  private readonly row: Transform;
  private shown = "?";

  constructor(city: SceneObject, glow: Material, onPress: (action: Action) => void) {
    const row = createChildSceneObjectWithParentLayer("Controls", city);
    this.city = city.getTransform();
    this.row = row.getTransform();
    this.row.setLocalPosition(new vec3(0, 20.2, 0));
    for (const action of Object.keys(WORDS) as Action[]) {
      const object = createChildSceneObjectWithParentLayer(WORDS[action], row);
      const button = object.createComponent(Button.getTypeName()) as Button;
      button.setVariant({ theme: "System3", shape: "Capsule", style: "Secondary" });
      button.size = new vec3(WIDE[action] || WIDTH, 3, 1);
      button.initialize();
      const label = addContentToElement(object, { text: WORDS[action] });
      label.useTextColorOverride = true; // full white: the default grey sinks into a bright room
      label.textColorOverride = new vec4(1, 1, 1, 1);
      plate(object, glow, WIDE[action] || WIDTH, MAIN_ACTIONS.indexOf(action) >= 0);
      button.onTriggerUp.add(() => { if (object.enabled) onPress(action); });
      this.objects[action] = object;
    }
  }

  /** Turns the row toward the player, so the labels read from beside the city as well as in front of it. */
  face(eye: vec3): void {
    const local = this.city.getInvertedWorldTransform().multiplyPoint(eye);
    this.row.setLocalRotation(quat.angleAxis(Math.atan2(local.x, local.z), vec3.up()).multiply(quat.angleAxis(-0.18, vec3.right())));
  }

  show(actions: Action[]): void {
    const key = actions.join();
    if (key === this.shown) return;
    this.shown = key;
    let total = -GAP;
    for (const a of actions) total += (WIDE[a] || WIDTH) + GAP;
    let x = -total / 2;
    for (const id in this.objects) {
      const on = actions.indexOf(id as Action) >= 0;
      if (this.objects[id].enabled !== on) this.objects[id].enabled = on;
    }
    for (const a of actions) {
      const w = WIDE[a] || WIDTH;
      this.objects[a].getTransform().setLocalPosition(new vec3(x + w / 2, 0, 0));
      x += w + GAP;
    }
  }
}
