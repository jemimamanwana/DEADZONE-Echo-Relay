// Small helpers that turn pure MeshData into Lens Studio objects.
import { MeshData, STRIDE } from "./MeshData";
import type { V3 } from "./MeshData";

export function toRenderMesh(data: MeshData): RenderMesh {
  const builder = new MeshBuilder([
    { name: "position", components: 3 },
    { name: "normal", components: 3, normalized: true },
    { name: "color", components: 4 },
    { name: "texture0", components: 2 },
  ]);
  builder.topology = MeshTopology.Triangles;
  builder.indexType = MeshIndexType.UInt16;
  const chunk = STRIDE * 4096;
  for (let i = 0; i < data.verts.length; i += chunk) builder.appendVerticesInterleaved(data.verts.slice(i, i + chunk));
  for (let i = 0; i < data.idx.length; i += 12288) builder.appendIndices(data.idx.slice(i, i + 12288));
  builder.updateMesh();
  return builder.getMesh();
}

export function child(parent: SceneObject, name: string, position?: V3): SceneObject {
  const object = global.scene.createSceneObject(name);
  object.setParent(parent);
  object.layer = parent.layer;
  if (position) object.getTransform().setLocalPosition(new vec3(position[0], position[1], position[2]));
  return object;
}

export function show(object: SceneObject, mesh: RenderMesh, material: Material, order = 0): RenderMeshVisual {
  const visual = object.createComponent("Component.RenderMeshVisual") as RenderMeshVisual;
  visual.mesh = mesh;
  visual.mainMaterial = material;
  visual.setRenderOrder(order);
  return visual;
}

export const enum Look { Plain = 0, Body = 1, Flow = 2, Broken = 3, Fill = 4, Dashes = 5 }

/** One clone of the Glow material with its colour and shape kept in reusable vectors. */
export class Glow {
  readonly material: Material;
  private readonly color = new vec4(1, 1, 1, 1);
  private readonly form = new vec4(0, 1, 0, 0);
  constructor(source: Material) { this.material = source.clone(); }
  set(rgb: V3, alpha: number, look: Look, amount = 1, dash = 0, speed = 0): void {
    const c = this.color, f = this.form;
    c.x = rgb[0]; c.y = rgb[1]; c.z = rgb[2]; c.w = alpha;
    f.x = look; f.y = amount; f.z = dash; f.w = speed;
    this.material.mainPass.baseColor = c;
    this.material.mainPass.shape = f;
  }
}

export const CYAN: V3 = [0.10, 0.88, 1.0];
export const VIOLET: V3 = [0.70, 0.34, 1.0];
export const AMBER: V3 = [1.0, 0.62, 0.16];
/** Damaged infrastructure, and nothing else. */
export const RED: V3 = [1.0, 0.25, 0.20];
export const PALE: V3 = [0.62, 0.78, 0.92];

export const approach = (value: number, target: number, step: number): number =>
  value < target ? Math.min(target, value + step) : Math.max(target, value - step);
export const smooth = (t: number): number => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
