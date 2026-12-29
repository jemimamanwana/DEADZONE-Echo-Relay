// The one instruction, in one place above the skyline, plus the edge arrow that points back to the city.
// Turns to face the player.
import type { Prompt } from "./Story";
import { MeshData } from "./MeshData";
import type { V3 } from "./MeshData";
import { approach, child, CYAN, Glow, Look, show, smooth, toRenderMesh } from "./Render";

const INK = new vec4(0.01, 0.04, 0.07, 1);
const BACKING = new vec4(0.13, 0.22, 0.34, 0.9);

/** One fixed place, above the skyline and the buttons. It never jumps when the target changes: the ring's own arrow does the pointing. */
const CAPTION: V3 = [0, 25, 0];

export class PromptUI {
  private readonly root: SceneObject;
  private readonly label: Text;
  private readonly source: SceneObject;
  private readonly arrow: SceneObject;
  private readonly arrowGlow: Glow;
  private shown = "";
  private opacity = 0;
  private arrowOpacity = 0;
  private follow = 0;

  constructor(private readonly city: SceneObject, private readonly camera: Camera, glow: Material, font: Font | null) {
    this.root = child(city, "Caption");
    this.label = this.words(child(this.root, "Words"), font, 62);
    this.label.verticalAlignment = VerticalAlignment.Bottom;

    // Says plainly when a mouse, not a tracked hand, is playing.
    this.source = child(city, "Preview input label", [0, -2.4, 15.2]);
    this.source.getTransform().setLocalRotation(quat.angleAxis(-0.55, vec3.right()));
    const note = this.words(this.source, font, 30);
    note.text = "Preview input: mouse stands in for your hand";
    note.textFill.color = new vec4(0.80, 0.90, 0.96, 1);
    this.source.enabled = false;

    const chevron = new MeshData();
    chevron.paint([1, 1, 1], 1).tube([[-1.1, 0, 0], [0, 1.1, 0], [1.1, 0, 0]], 0.13, 6);
    this.arrow = child(camera.getSceneObject(), "City arrow", [0, 0, -70]);
    this.arrowGlow = new Glow(glow);
    this.arrowGlow.material.mainPass.depthTest = false;
    show(this.arrow, toRenderMesh(chevron), this.arrowGlow.material, 41);
    this.arrow.enabled = false;
  }

  /** Medium weight, a dark outline and a quiet backing, so it reads over a bright room or a lit city. */
  private words(object: SceneObject, font: Font | null, size: number): Text {
    const label = object.createComponent("Component.Text") as Text;
    if (font) label.font = font;
    label.size = size;
    label.horizontalAlignment = HorizontalAlignment.Center;
    label.verticalAlignment = VerticalAlignment.Center;
    label.horizontalOverflow = HorizontalOverflow.Overflow;
    label.depthTest = false;
    label.outlineSettings.enabled = true;
    label.outlineSettings.size = 0.12;
    label.outlineSettings.fill.color = INK;
    label.backgroundSettings.enabled = true;
    label.backgroundSettings.margins = Rect.create(0.9, 0.9, 0.35, 0.35);
    label.backgroundSettings.cornerRadius = 0.9;
    label.backgroundSettings.fill.color = BACKING;
    label.setRenderOrder(40);
    return label;
  }
  labelMouse(usingMouse: boolean): void {
    if (this.source.enabled !== usingMouse) this.source.enabled = usingMouse;
  }

  draw(prompt: Prompt | null, dt: number, time: number): void {
    const text = prompt ? prompt.text : "";
    if (text !== this.shown) {
      // Fade the old line out, then swap. Countdown digits change in place.
      const countdown = text.slice(0, 8) === this.shown.slice(0, 8) && text !== "";
      this.opacity = countdown ? this.opacity : approach(this.opacity, 0, dt * 9);
      if (countdown || this.opacity === 0) { this.shown = text; this.label.text = text; }
    } else this.opacity = approach(this.opacity, text ? 1 : 0, dt * 5);
    this.drawArrow(dt, time);

    const visible = this.opacity > 0.01 && this.shown !== "";
    if (this.root.enabled !== visible) this.root.enabled = visible;
    if (!visible) return;
    const a = smooth(this.opacity), eye = this.camera.getTransform(), t = this.root.getTransform();
    const home = this.city.getTransform().getWorldTransform().multiplyPoint(new vec3(CAPTION[0], CAPTION[1], CAPTION[2]));
    // Tracking lost and the city out of view: the line comes to the player instead of staying behind.
    this.follow = approach(this.follow, prompt !== null && prompt.follow && this.arrowOpacity > 0 ? 1 : 0, dt * 4);
    const front = eye.getWorldPosition().add(eye.back.uniformScale(60)).add(eye.up.uniformScale(5));
    t.setWorldPosition(vec3.lerp(home, front, smooth(this.follow)));
    t.setWorldRotation(quat.lookAt(eye.forward, vec3.lerp(vec3.up(), eye.up, smooth(this.follow)))); // flat to the eye, never skewed
    this.label.textFill.color = new vec4(1, 1, 1, a);
    this.label.outlineSettings.fill.color = new vec4(INK.x, INK.y, INK.z, a);
    this.label.backgroundSettings.fill.color = new vec4(BACKING.x, BACKING.y, BACKING.z, BACKING.w * a);
  }

  private drawArrow(dt: number, time: number): void {
    const eye = this.camera.getTransform(), toCity = eye.getInvertedWorldTransform();
    const middle = this.city.getTransform().getWorldTransform().multiplyPoint(new vec3(0, 8, -2));
    const p = toCity.multiplyPoint(middle), s = this.camera.worldSpaceToScreenSpace(middle);
    const seen = p.z < 0 && s.x > 0.06 && s.x < 0.94 && s.y > 0.04 && s.y < 0.96;
    this.arrowOpacity = approach(this.arrowOpacity, seen ? 0 : 1, dt * 3);
    const visible = this.arrowOpacity > 0.01;
    if (this.arrow.enabled !== visible) this.arrow.enabled = visible;
    if (!visible) return;
    const angle = Math.atan2(p.y, p.x), reach = 13 + Math.sin(time * 3.5) * 0.7, t = this.arrow.getTransform();
    t.setLocalPosition(new vec3(Math.cos(angle) * reach * 0.85, Math.sin(angle) * reach, -70));
    t.setLocalRotation(quat.angleAxis(angle - Math.PI / 2, vec3.forward()));
    this.arrowGlow.set(CYAN, this.arrowOpacity * 0.9, Look.Plain);
  }
}
