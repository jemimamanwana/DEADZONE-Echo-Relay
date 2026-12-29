// The larger city, live: power for the bridge, the far bank and the two wings, and the bus that crosses the river.
// It reads the story and never changes it. Everything here is a function of stage and time, so a reset needs no clean-up.
import { buildVehicle } from "./CityPlan";
import type { Vehicle } from "./CityPlan";
import { DECK_X, DECK_Z0, deckEnd, deckY } from "./GrandPlan";
import type { Layout } from "./GrandPlan";
import { districtParts } from "./GrandDistricts";
import { MeshData } from "./MeshData";
import type { V3 } from "./MeshData";
import { approach, child, show, toRenderMesh } from "./Render";
import { PULSE_SECONDS } from "./SignalView";
import type { Story } from "./Story";

type Five = [number, number, number, number, number]; // bridge, far bank, market, transit, wing homes
/** The outage runs outward from the mast: market first, then over the bridge, the far bank, and the interchange. The hospital is still last. */
const FALLS: Five = [1.95, 2.3, 1.75, 2.5, 2.1], FALL_RATE: Five = [2.2, 2.6, 3, 3, 3];
/** Last win, seconds after the link closes. The hospital answers at PULSE_SECONDS; the light then crosses the river and comes home through the wings. */
export const GRAND_FILLS: Five = [PULSE_SECONDS + 0.7, PULSE_SECONDS + 1.55, PULSE_SECONDS + 2.1, PULSE_SECONDS + 2.6, PULSE_SECONDS + 0.5];
const FILL_RATE: Five = [0.95, 0.72, 1.1, 1.1, 0.6];
export const BUS_AT = PULSE_SECONDS + 3.1;
const FULL = 1.15, SPEED = 2.5;
/** In the 2.0 outage only the market, on the left relay's side, keeps its power. */
const KEPT: Five = [0, 0, 1, 0, 0];

export interface Traffic { x: number; z: number; way: number }

export class GrandView {
  readonly loading: Array<() => void>;
  readonly power: Five = [1, 1, 1, 1, 1];
  private readonly material: Material;
  private readonly poolMaterial: Material;
  private readonly zones = new vec4(1, 1, 1, 1);
  private readonly extra = new vec4(1, 0, 0, 1);
  private readonly poolExtra = new vec4(1, 0, 1, 1);
  private readonly layout: Layout;
  private readonly bus: SceneObject;
  private readonly car: SceneObject;
  private readonly route: V3[];
  private readonly reach: number[] = [0];
  private went = 19;
  private speed = SPEED;
  private carX: number;
  private carSpeed = 2.2;

  /** `vehicles` is the original city's material: headlights stay on emergency power there. */
  constructor(root: SceneObject, city: Material, lights: Material, vehicles: Material, layout: Layout) {
    this.layout = layout;
    this.material = city.clone(); this.poolMaterial = lights.clone();
    const pools: MeshData[] = [];
    this.loading = districtParts(layout, pools).map((part) => (): void => { show(child(root, part.name), toRenderMesh(part.build()), this.material, 0); });
    this.loading.push(() => { show(child(root, "Wing light pools"), toRenderMesh(joined(pools)), this.poolMaterial, 1); });
    const make = (name: string, kind: Vehicle, paint: V3): SceneObject => { const o = child(root, name); show(o, toRenderMesh(buildVehicle(kind, paint)), vehicles, 0); return o; };
    this.bus = make("River bus", "bus", [0.36, 0.55, 0.60]);
    this.car = make("Far bank car", "car", [0.70, 0.66, 0.58]);
    this.carX = -layout.half * 0.5;

    // In from the front street, up the boulevard, over the bridge, and away along the far road. Traffic keeps left.
    const lane = DECK_X - 0.42, turn = layout.road + 0.42, path: V3[] = [[-6.42, 0.03, 12.7], [-6.42, 0.03, -2.6], [-6.1, 0.03, -3.6], [-5.2, 0.03, -4.4], [-4.4, 0.05, -4.9], [lane, 0.2, -5.6], [lane, 0.2, DECK_Z0]];
    for (let i = 1; i <= 12; i++) { const z = DECK_Z0 + ((deckEnd(layout) - DECK_Z0) * i) / 12; path.push([lane, deckY(layout, z) + 0.01, z]); }
    path.push([lane - 0.25, 0.02, turn + 0.25], [lane - 0.9, 0.02, turn], [-(layout.half - 0.6), 0.02, turn]);
    this.route = path;
    for (let i = 1; i < path.length; i++) this.reach.push(this.reach[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2]));
    this.placeBus();
  }

  draw(story: Story, dt: number, moving: boolean, flash: number, traffic: Traffic[]): void {
    const { stage } = story, s = story.stageTicks / 20, last = story.whole, whole = last && (stage === "restoring" || stage === "restored");
    for (let d = 0; d < 5; d++) {
      let target = 0, rate = 1.6; // while the player works, the wings and the far bank stay quiet and dark
      if (stage === "online") { target = 1; rate = 0.8; }
      else if (stage === "storm") { target = s > FALLS[d] ? 0 : 1; rate = FALL_RATE[d]; }
      else if (whole) { target = stage === "restored" || s > GRAND_FILLS[d] ? FULL : this.power[d]; rate = FILL_RATE[d]; }
      else if (story.advanced) { target = story.investigating && story.service.has("destination") ? FULL : KEPT[d]; rate = target > this.power[d] ? 1.1 : 1.8; }
      this.power[d] = approach(this.power[d], target, dt * rate);
    }
    const p = this.power;
    this.zones.x = p[0]; this.zones.y = p[1]; this.zones.z = p[2]; this.zones.w = p[3];
    this.extra.x = this.poolExtra.x = p[4]; this.extra.y = flash;
    this.extra.w = this.poolExtra.w = (p[0] + p[1] + p[2] + p[3]) / 4;
    this.material.mainPass.zones = this.zones; this.material.mainPass.extra = this.extra;
    this.poolMaterial.mainPass.zones = this.zones; this.poolMaterial.mainPass.extra = this.poolExtra;

    const go = stage === "online" || (moving && (!whole || stage === "restored" || s > BUS_AT));
    this.speed = approach(this.speed, go && !this.mustWait(traffic) ? SPEED : 0, dt * (go ? 3 : 2.4)); // coasts to a stop in a blackout
    if (this.speed > 0.001) {
      this.went += this.speed * dt;
      if (this.went > this.reach[this.reach.length - 1]) this.went = 0;
      this.placeBus();
    }
    this.carSpeed = approach(this.carSpeed, go ? 2.2 : 0, dt * 2.4);
    const edge = this.layout.half - 0.7;
    this.carX += this.carSpeed * dt; if (this.carX > edge) this.carX = -edge;
    this.pose(this.car, this.carX, 0.02, this.layout.road - 0.42, 0, 0, edge - Math.abs(this.carX));
  }

  /** Give way at the two main roads, with the nose of a 3.1 cm bus still behind the line. */
  private mustWait(traffic: Traffic[]): boolean {
    const z = 12.7 - this.went, near = (lane: number): boolean => traffic.some((c) => Math.abs(c.z - lane) < 0.7 && (-6.4 - c.x) * c.way > -3 && (-6.4 - c.x) * c.way < 6);
    if (z < 8.2 && z > 7.0) return near(3.72) || near(4.78);
    return z < -0.3 && z > -1.5 && near(-3.72);
  }
  private placeBus(): void {
    let i = 1; while (i < this.reach.length - 1 && this.reach[i] < this.went) i++;
    const a = this.route[i - 1], b = this.route[i], t = (this.went - this.reach[i - 1]) / (this.reach[i] - this.reach[i - 1]);
    // Point it along the road a little ahead and behind, so it swings through corners instead of snapping.
    const nose = this.along(this.went + 0.7), tail = this.along(this.went - 0.7), dx = nose[0] - tail[0], dz = nose[2] - tail[2];
    const end = this.reach[this.reach.length - 1];
    this.pose(this.bus, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, Math.atan2(-dz, dx), Math.atan2(nose[1] - tail[1], Math.hypot(dx, dz)), Math.min(this.went, end - this.went));
  }
  private along(at: number): V3 {
    const n = this.reach.length - 1, w = Math.min(this.reach[n], Math.max(0, at));
    let i = 1; while (i < n && this.reach[i] < w) i++;
    const a = this.route[i - 1], b = this.route[i], t = (w - this.reach[i - 1]) / (this.reach[i] - this.reach[i - 1]);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }
  private pose(o: SceneObject, x: number, y: number, z: number, yaw: number, climb: number, room: number): void {
    const t = o.getTransform(), size = Math.min(1, Math.max(0.01, room / 1.4));
    t.setLocalPosition(new vec3(x, y, z)); t.setLocalScale(new vec3(size, size, size));
    t.setLocalRotation(quat.angleAxis(yaw, vec3.up()).multiply(quat.angleAxis(climb, vec3.forward())));
  }
}

function joined(list: MeshData[]): MeshData {
  const out = new MeshData();
  for (const m of list) { const base = out.vertexCount; for (const v of m.verts) out.verts.push(v); for (const i of m.idx) out.idx.push(base + i); }
  return out;
}
