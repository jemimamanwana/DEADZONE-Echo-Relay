// The city on the table: light per district, traffic, water, the storm, and the hospital beacon.
// Every response comes from the story's real state. The order in which things light is built into the mesh (CityPlan.Turn).
import { BEACON, buildCity, buildCloud, buildDish, buildFountain, buildVehicle, DISH, FOUNTAIN, HUB_TOP } from "./CityPlan";
import type { Vehicle } from "./CityPlan";
import { GRAND } from "./GrandPlan";
import { GrandView } from "./GrandView";
import { MeshData } from "./MeshData";
import type { V3 } from "./MeshData";
import { AMBER, approach, child, CYAN, Glow, Look, show, smooth, toRenderMesh } from "./Render";
import { BEAT_EVERY, BEAT_TRAVEL, PULSE_SECONDS } from "./SignalView";
import { STRIKE_TICKS } from "./Story";
import type { Story } from "./Story";
import { TICK_HZ } from "./EchoCore";

/** `halt` is where it stops for a while: a bus shelter or a crossing. */
interface Car { object: SceneObject; x: number; z: number; way: number; top: number; speed: number; halt: number; wait: number; stopped: number }
type Power = [number, number, number, number, number]; // hub, left, middle, right, hospital
/** The strike hits the mast at 1.4 s. The dark then spreads outward from it, and the hospital goes last. */
export const STRIKE_AT = STRIKE_TICKS / TICK_HZ;
const FALLS: Power = [1.45, 1.65, 2.0, 2.35, 2.75];
/** Emergency supply: the exchange's own lights and nothing else. */
const BLACKOUT: Power = [0.3, 0, 0, 0, 0];
/** A held relay lights its own building and the street lamps around it. Homes and offices wait for the whole city. */
const SERVED = 0.22;
/** First win: the hospital, and the relays that feed it. The rest stays dark on purpose. */
const CORRIDOR: Power = [0.3, SERVED, 0, SERVED, 1.15];
const WHOLE: Power = [1.15, 1.15, 1.15, 1.15, 1.15];
/** Last win: districts start filling just after the hospital answers. Lamps, offices, homes, fountain, tower crown. */
const FILLS: Power = [PULSE_SECONDS + 0.1, PULSE_SECONDS + 0.3, PULSE_SECONDS + 0.2, PULSE_SECONDS + 0.1, PULSE_SECONDS];
const FILL_RATE = 0.47;
/** The network node that feeds each district. */
const NODE = ["source", "left", "middle", "right", "destination"];
/** The lamps, homes and fountain have all come back. Seconds after the last win. */
const WATER_AT = PULSE_SECONDS + 1.05; // the jets take a moment to rise, so they read just before the tower crown
const TRAFFIC_AT = PULSE_SECONDS + 2.1;
const EDGE = GRAND.half - 0.7;

export class CityView {
  private readonly power: Power = [1, 1, 1, 1, 1];
  private readonly material: Material;
  private readonly pools: Material;
  private readonly zones = new vec4(1, 1, 1, 1);
  private readonly extra = new vec4(1, 0, 0, 0);
  private readonly poolExtra = new vec4(1, 0, 1, 0);
  private readonly cloudExtra = new vec4(1, 0, 0, 1);
  private readonly cloudMaterial: Material;
  private readonly cars: Car[] = [];
  private readonly ambulance: SceneObject;
  private ambulanceX = -EDGE;
  private readonly dish: Transform;
  private readonly water: SceneObject;
  private readonly waterGlow: Glow;
  private flow = 1;
  private readonly beacon: Glow;
  private readonly halo: Glow;
  private readonly haloObject: SceneObject;
  private readonly transmitter: Glow;
  private readonly cloud: SceneObject;
  private readonly bolt: SceneObject;
  private readonly boltGlow: Glow;
  private cloudSize = 0;
  private readonly grand: GrandView;

  constructor(parent: SceneObject, city: Material, lights: Material, glow: Material) {
    const root = child(parent, "Miniature city"), meshes = buildCity(true);
    this.material = city.clone();
    this.pools = lights.clone();
    show(child(root, "Buildings and streets"), toRenderMesh(meshes.solid), this.material, 0);
    show(child(root, "Street light pools"), toRenderMesh(meshes.pools), this.pools, 1);

    this.grand = new GrandView(root, city, lights, this.material, GRAND);

    // Traffic keeps left. The bus calls at its shelter; the car waits at the crossing.
    const add = (kind: Vehicle, paint: V3, x: number, z: number, way: number, top: number, halt: number, wait: number): void => {
      const object = child(root, kind === "bus" ? "Bus" : "Car");
      show(object, toRenderMesh(buildVehicle(kind, paint)), this.material, 0);
      object.getTransform().setLocalRotation(quat.angleAxis(way < 0 ? Math.PI : 0, vec3.up()));
      this.cars.push({ object, x, z, way, top, speed: top, halt, wait, stopped: 0 });
    };
    add("bus", [0.70, 0.76, 0.72], 9, 4.78, -1, 2.3, -1.6, 3.2);
    add("car", [0.62, 0.36, 0.28], -13, 3.72, 1, 3.0, -5.3, 1.6);
    add("car", [0.42, 0.56, 0.66], 14, -3.72, -1, 2.7, 5.3, 1.4);
    this.ambulance = child(root, "Ambulance");
    show(this.ambulance, toRenderMesh(buildVehicle("ambulance", [0.88, 0.92, 0.92])), this.material, 0);

    const dish = child(root, "Turning dish", DISH);
    show(dish, toRenderMesh(buildDish()), this.material, 0);
    this.dish = dish.getTransform();
    this.water = child(root, "Fountain", FOUNTAIN);
    this.waterGlow = new Glow(glow);
    show(this.water, toRenderMesh(buildFountain()), this.waterGlow.material, 5);

    const ball = new MeshData();
    ball.paint([1, 1, 1], 1).sphere(0, 0, 0, 1, 12);
    const ballMesh = toRenderMesh(ball);
    this.beacon = new Glow(glow); this.halo = new Glow(glow); this.transmitter = new Glow(glow);
    const lamp = child(root, "Hospital beacon", BEACON);
    lamp.getTransform().setLocalScale(new vec3(0.32, 0.32, 0.32));
    show(lamp, ballMesh, this.beacon.material, 9);
    this.haloObject = child(root, "Beacon halo", BEACON);
    show(this.haloObject, ballMesh, this.halo.material, 9);
    const tip = child(root, "Transmitter", HUB_TOP);
    tip.getTransform().setLocalScale(new vec3(0.26, 0.26, 0.26));
    show(tip, ballMesh, this.transmitter.material, 9);

    this.cloudMaterial = city.clone();
    this.cloud = child(root, "Storm cloud");
    show(this.cloud, toRenderMesh(buildCloud()), this.cloudMaterial, 0);
    const zig = new MeshData(), [hx, hy, hz] = HUB_TOP;
    zig.paint([1, 1, 1], 1).tube([[-13.2, 19.0, -9.6], [-11.9, 18.2, -10.2], [-12.2, 17.7, -10.2], [-10.3, 16.9, -11], [-10.6, 16.5, -11], [-9.3, 15.9, -11.3], [hx, hy, hz]], 0.13, 5);
    zig.tube([[-12.2, 17.7, -10.2], [-12.9, 16.9, -10.4], [-12.6, 16.5, -10.4], [-13.3, 15.7, -10.6]], 0.065, 4);
    this.bolt = child(root, "Lightning");
    this.boltGlow = new Glow(glow);
    show(this.bolt, toRenderMesh(zig), this.boltGlow.material, 10);
  }

  /** Work left for the first frames: the outer districts, one at a time. */
  get loading(): Array<() => void> { return this.grand.loading; }

  draw(story: Story, dt: number, time: number): void {
    const { stage, game } = story, s = story.stageTicks / 20, last = story.whole;
    // One restrained flash, at the mast only.
    const strike = stage !== "storm" ? 0 : this.pulse(s, STRIKE_AT, 0.55);
    for (let d = 0; d < 5; d++) {
      let target = 1, rate = 0.55;
      if (stage === "storm") { target = s > FALLS[d] ? BLACKOUT[d] : 1; rate = 3; }
      else if (stage === "restoring") {
        const due = last ? FILLS[d] : d === 4 ? PULSE_SECONDS : 0;
        target = s < due ? this.power[d] : (last ? WHOLE : CORRIDOR)[d]; rate = d === 4 ? 0.75 : FILL_RATE;
      } else if (stage === "restored") { target = (last ? WHOLE : CORRIDOR)[d]; rate = 0.6; }
      else if (story.investigating) { target = story.service.has(NODE[d]) ? WHOLE[d] : 0; rate = target > this.power[d] ? 0.9 : 1.8; }
      else if (story.playable || stage === "bridge") { target = this.playing(d, story); rate = target > this.power[d] ? 0.9 : 1.2; }
      this.power[d] = approach(this.power[d], target, dt * rate);
    }
    const p = this.power;
    this.zones.x = p[0]; this.zones.y = p[1]; this.zones.z = p[2]; this.zones.w = p[3];
    this.extra.x = this.poolExtra.x = p[4];
    this.extra.y = strike * 1.1;
    this.extra.w = this.poolExtra.w = (p[1] + p[2] + p[3]) / 3;
    // Heartbeat, second half: once the pulse reaches the hospital, a ripple walks outward through the street lamps.
    const beat = stage === "restored" && last ? s % BEAT_EVERY - BEAT_TRAVEL : -1;
    this.poolExtra.y = beat > 0 && beat < 2 ? beat / 2 + 0.01 : 0;
    this.material.mainPass.zones = this.zones; this.material.mainPass.extra = this.extra;
    this.pools.mainPass.zones = this.zones; this.pools.mainPass.extra = this.poolExtra;

    this.drawStorm(stage === "storm" || (stage === "online" && s > 1.6), strike, dt, time);
    const intact = stage === "online" || (stage === "storm" && s < STRIKE_AT);
    const served = story.investigating && story.service.has("destination"); // in the replay, the city as it was before
    const hospitalOn = served || stage === "online" || (stage === "storm" && s < FALLS[4]) || stage === "restored" || (stage === "restoring" && s > PULSE_SECONDS);
    const wholeOn = last && (stage === "restored" || stage === "restoring");
    this.drawBeacon(hospitalOn, stage === "restoring" ? s : -1, beat, time);
    const sending = intact || stage === "restored" || stage === "restoring" || game.connected || story.advanced;
    this.transmitter.set(sending ? CYAN : AMBER, sending ? 0.95 : 0.35 + 0.35 * Math.max(0, Math.sin(time * 2.1)), Look.Plain);
    this.drawWater(served || stage === "online" || (stage === "storm" && s < FALLS[2]) || (wholeOn && (stage === "restored" || s > WATER_AT)), dt, time);
    const wander = 0.5 + 0.55 * Math.sin(time * 0.22);
    if (p[0] > 0.9) this.dish.setLocalRotation(quat.angleAxis(wander, vec3.up()));
    const moving = served || intact || (wholeOn && (stage === "restored" || s > TRAFFIC_AT));
    this.drive(moving, dt);
    this.grand.draw(story, dt, moving, strike * 1.1, this.cars);
    this.driveAmbulance((stage === "restoring" && s > PULSE_SECONDS) || stage === "restored", dt);
  }

  /** Local response: a held relay warms its own block, a powered one lights its street too. */
  private playing(district: number, story: Story): number {
    if (district === 0) return story.advanced ? WHOLE[0] : BLACKOUT[0];
    const id = NODE[district], game = story.game;
    // In the last puzzle the left side never lost its power, and the right side answers as soon as a signal gets round.
    if (story.advanced) return district === 1 ? WHOLE[1] : district === 3 && game.powered.has(id) ? SERVED : 0;
    if (district === 4 || !story.level.sites.some((x) => x.id === id)) return 0;
    return game.powered.has(id) ? SERVED : game.occupied.has(id) ? 0.12 : 0;
  }
  private pulse(s: number, at: number, length: number): number {
    return s < at || s > at + length ? 0 : Math.min(1, (s - at) / 0.05) * (1 - (s - at) / length);
  }
  private drawBeacon(on: boolean, restoring: number, beat: number, time: number): void {
    // Steady when the hospital is up. One slow amber blink on emergency power.
    const glow = on ? 0.94 + 0.06 * Math.sin(time * 1.6) : Math.max(0, Math.sin(time * 3.2)) ** 2;
    const bloom = restoring >= 0 ? Math.max(0, 1 - Math.abs(restoring - PULSE_SECONDS - 0.45) / 0.6) : beat > -0.5 && beat < 0.7 ? 0.22 * (1 - Math.abs(beat - 0.1) / 0.6) : 0;
    this.beacon.set(on ? CYAN : AMBER, 0.2 + 0.8 * glow, Look.Plain);
    const size = (on ? 0.8 : 0.7) + glow * 0.15 + bloom * 2.6;
    this.haloObject.getTransform().setLocalScale(new vec3(size, size, size));
    this.halo.set(on ? CYAN : AMBER, 0.18 * glow + bloom * 0.14, Look.Plain);
  }
  /** Still while the power is out. On return the jet rises once, then settles into a slow swell. */
  private drawWater(on: boolean, dt: number, time: number): void {
    this.flow = approach(this.flow, on ? 1 : 0, dt * (on ? 0.8 : 1.6));
    const visible = this.flow > 0.02;
    if (this.water.enabled !== visible) this.water.enabled = visible;
    if (!visible) return;
    const lift = smooth(this.flow) * (1 + 0.35 * Math.sin(this.flow * Math.PI)) * (1 + 0.07 * Math.sin(time * 0.9)), wide = 0.4 + 0.6 * smooth(this.flow);
    this.water.getTransform().setLocalScale(new vec3(wide, lift, wide));
    this.waterGlow.set([0.62, 0.88, 0.96], 0.62 * this.flow, Look.Flow, 1, 2, 0.8);
  }
  private drawStorm(present: boolean, strike: number, dt: number, time: number): void {
    this.cloudSize = approach(this.cloudSize, present ? 1 : 0, dt * 0.9);
    const visible = this.cloudSize > 0.01;
    if (this.cloud.enabled !== visible) this.cloud.enabled = visible;
    if (visible) {
      const k = smooth(this.cloudSize), t = this.cloud.getTransform();
      t.setLocalScale(new vec3(k, k, k));
      t.setLocalPosition(new vec3(-14.4 - (1 - k) * 8, 19.7 + Math.sin(time * 1.4) * 0.15, -9.5));
      this.cloudExtra.y = strike * 5;
      this.cloudMaterial.mainPass.zones = this.zones; this.cloudMaterial.mainPass.extra = this.cloudExtra;
    }
    const lit = strike > 0.05;
    if (this.bolt.enabled !== lit) this.bolt.enabled = lit;
    if (lit) this.boltGlow.set([0.85, 0.96, 1], Math.min(1, strike * 1.6), Look.Plain);
  }
  private drive(moving: boolean, dt: number): void {
    for (const car of this.cars) {
      const gap = (car.halt - car.x) * car.way; // distance still to go to the stop
      let want = moving ? car.top : 0;
      if (moving && car.stopped <= car.wait && gap > -0.1) {
        want = Math.min(want, 0.12 + Math.max(0, gap) * 1.1);
        if (gap < 0.06) { want = 0; car.stopped += dt; }
      }
      car.speed = approach(car.speed, want, dt * (want < car.speed ? 5 : 1.6));
      if (car.speed < 0.001) continue;
      car.x += car.way * car.speed * dt;
      if (Math.abs(car.x) > EDGE) { car.x = -EDGE * car.way; car.stopped = 0; }
      this.pose(car.object, car.x, car.z, 0);
    }
  }
  /** Arrives along the back avenue and turns in under the hospital canopy. */
  private driveAmbulance(called: boolean, dt: number): void {
    if (this.ambulance.enabled !== called) { this.ambulance.enabled = called; this.ambulanceX = -EDGE; }
    if (!called || this.ambulanceX > 7.5) return;
    this.ambulanceX += Math.min(8.5, 0.15 + (7.6 - this.ambulanceX) * 1.3) * dt;
    const x = this.ambulanceX, bend = (at: number): number => -4.78 - 2.1 * smooth((at - 4.2) / 2.8);
    this.pose(this.ambulance, x, bend(x), Math.atan2(bend(x) - bend(x + 0.1), 0.1));
  }
  private pose(object: SceneObject, x: number, z: number, turn: number): void {
    const size = Math.min(1, Math.max(0.01, (EDGE - Math.abs(x)) / 1.4)), t = object.getTransform();
    t.setLocalPosition(new vec3(x, 0.03, z));
    t.setLocalScale(new vec3(size, size, size));
    if (turn !== 0) t.setLocalRotation(quat.angleAxis(turn, vec3.up()));
  }
}
