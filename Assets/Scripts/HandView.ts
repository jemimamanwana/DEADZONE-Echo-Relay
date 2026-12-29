// Draws one hand, live or echo: a lightly shaded body that hides the city behind it, inside one bright silhouette edge.
import type { MaybeHand } from "./EchoCore";
import { buildHand } from "./HandMesh";
import { BONES } from "./HandPose";
import type { V3 } from "./MeshData";
import { child, Glow, Look, show } from "./Render";

const EDGE = 0.15; // cm

const meshes: { [grow: string]: RenderMesh } = {};
function handMesh(grow: number): RenderMesh {
  if (meshes[grow]) return meshes[grow];
  const builder = new MeshBuilder([
    { name: "position", components: 3 }, { name: "normal", components: 3, normalized: true },
    { name: "color", components: 4 }, { name: "texture0", components: 2 }, { name: "boneData", components: 4 },
  ]);
  builder.topology = MeshTopology.Triangles;
  builder.indexType = MeshIndexType.UInt16;
  const { verts, idx } = buildHand(grow);
  builder.setBones(BONES.map((_, i) => `bone${i}`), BONES.map((b) => mat4.fromTranslation(new vec3(0, -b.rest, 0))));
  builder.appendVerticesInterleaved(verts);
  builder.appendIndices(idx);
  builder.updateMesh();
  meshes[grow] = builder.getMesh();
  return meshes[grow];
}

export class HandView {
  readonly root: SceneObject;
  private readonly bones: Transform[] = [];
  private readonly body: Glow;
  private readonly edge: Glow;
  private readonly at = new vec3(0, 0, 0);
  private readonly size = new vec3(1, 1, 1);

  constructor(parent: SceneObject, name: string, source: Material, order: number) {
    this.root = child(parent, name);
    const skin = this.root.createComponent("Component.Skin") as Skin;
    skin.clearBones();
    BONES.forEach((_, i) => {
      const bone = child(this.root, `bone${i}`);
      skin.setSkinBone(`bone${i}`, bone);
      this.bones.push(bone.getTransform());
    });
    this.body = new Glow(source); this.edge = new Glow(source);
    this.body.material.mainPass.depthWrite = true;
    this.edge.material.mainPass.cullMode = CullMode.Front;
    for (const [part, glow, grow, o] of [["Body", this.body, 0, order], ["Edge", this.edge, EDGE, order + 1]] as Array<[string, Glow, number, number]>) {
      glow.material.mainPass.frustumCullMode = FrustumCullMode.Extend;
      glow.material.mainPass.frustumCullPad = 30;
      show(child(this.root, part), handMesh(grow), glow.material, o).setSkin(skin);
    }
    this.root.enabled = false;
  }

  /** `fill` is how solid the body is. `sweep` sends one slow light from wrist to fingertips: the mark of a recording. */
  draw(hand: MaybeHand, color: V3, opacity: number, fill: number, sweep: number): void {
    const visible = hand !== null && hand.joints.length > 0 && opacity > 0.01;
    if (this.root.enabled !== visible) this.root.enabled = visible;
    if (!visible || !hand) return;
    this.body.set(color, opacity * fill, Look.Body, 1, 0, sweep);
    this.edge.set([color[0] * 0.8 + 0.2, color[1] * 0.8 + 0.2, color[2] * 0.8 + 0.2], opacity, Look.Plain);
    const j = hand.joints, across = new vec3(j[17].x - j[5].x, j[17].y - j[5].y, j[17].z - j[5].z).normalize();
    const back = across.cross(new vec3(j[9].x - j[0].x, j[9].y - j[0].y, j[9].z - j[0].z)).normalize();
    for (let i = 0; i < BONES.length; i++) {
      const from = j[BONES[i].from], to = j[BONES[i].to];
      const along = new vec3(to.x - from.x, to.y - from.y, to.z - from.z), length = along.length;
      if (length < 0.01) continue;
      const d = along.uniformScale(1 / length);
      // Fingers curl around the knuckle line, so that line is a steady reference for their roll. The thumb follows the palm.
      const out = BONES[i].thumb ? back.sub(d.uniformScale(back.dot(d))) : across.cross(d);
      if (out.length < 0.01) continue;
      this.at.x = from.x; this.at.y = from.y; this.at.z = from.z;
      this.size.y = length;
      const bone = this.bones[i];
      bone.setLocalPosition(this.at);
      bone.setLocalRotation(quat.lookAt(out.normalize(), d));
      bone.setLocalScale(this.size);
    }
  }
}
