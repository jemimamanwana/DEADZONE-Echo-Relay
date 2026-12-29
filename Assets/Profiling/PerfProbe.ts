/**
 * Test tool. Never part of the game scene: attach it to a temporary object, read the log, remove the object.
 * Switches one part of the running game off at a time and prints the frame time of each case, several rounds in
 * alternating order, so a slow spell on the laptop hits every case alike. Changes nothing outside the running Preview.
 */
interface Case { name: string; on(): void; off(): void; frames: number[]; warm?: boolean }

@component
export class PerfProbe extends BaseScriptComponent {
  @input target!: SceneObject;
  @input @hint("Seconds to wait for the game to settle") wait: number = 14;
  @input @hint("Seconds per case and round") each: number = 1.6;
  @input rounds: number = 2;
  @input @hint("Which cases, by name, separated by commas. Empty = all") only: string = "";

  @input @allowUndefined v1: Material;
  @input @allowUndefined v2: Material;
  @input @allowUndefined v3: Material;
  @input @allowUndefined v4: Material;
  @input @allowUndefined v5: Material;
  @input @allowUndefined v6: Material;

  private cases: Case[] = [];
  private order: Case[] = [];
  private at = -1;
  private since = 0;
  private cheap: Pass[] = [];
  private stage = 0;
  private pairs: Array<{ from: Pass; to: Pass }> = [];
  private readonly spent: { [name: string]: number } = {};
  private ticks = 0;
  private done = false;

  onAwake(): void {
    this.createEvent("UpdateEvent").bind(() => this.step());
    // The game writes its light levels every frame, so the plain-shader case has to write after it.
    this.createEvent("LateUpdateEvent").bind(() => {
      for (const { from, to } of this.pairs) { to.zones = from.zones; to.extra = from.extra; }
      for (const p of this.cheap) { const e = p.extra as vec4; p.extra = new vec4(e.x, e.y, this.stage, e.w); }
    });
  }

  private setUp(): void {
    const visuals: Array<{ path: string; v: Visual }> = [];
    const walk = (o: SceneObject, path: string): void => {
      const here = `${path}/${o.name}`;
      for (const c of o.getComponents("Component.Visual") as Visual[]) visuals.push({ path: here, v: c });
      for (let i = 0; i < o.getChildrenCount(); i++) walk(o.getChild(i), here);
    };
    walk(this.target, "");
    const hide = (name: string, match: (path: string) => boolean): void => {
      const mine = visuals.filter((x) => match(x.path)).map((x) => x.v);
      let was: boolean[] = [];
      this.cases.push({ name: `${name} (${mine.length})`, frames: [], on: () => { was = mine.map((v) => v.enabled); mine.forEach((v) => { v.enabled = false; }); }, off: () => mine.forEach((v, i) => { v.enabled = was[i]; }) });
    };
    const city = (p: string): boolean => p.indexOf("/Miniature city") >= 0, pools = (p: string): boolean => p.indexOf("ight pools") >= 0;
    const core = (p: string): boolean => p.indexOf("Buildings and streets") >= 0;
    const moving = (p: string): boolean => /\/(Bus|Car|Ambulance|River bus|Far bank car|Turning dish|Storm cloud|Lightning|Fountain|Hospital beacon|Beacon halo|Transmitter)$/.test(p);
    this.cases.push({ name: "everything", frames: [], on: () => {}, off: () => {} });
    hide("without anything drawn", () => true);
    hide("without core block", core);
    hide("without outer districts", (p) => city(p) && !core(p) && !pools(p) && !moving(p));
    hide("without light pools", (p) => city(p) && pools(p));
    hide("without vehicles and small parts", (p) => city(p) && moving(p));
    hide("without signals, rings, hands", (p) => /\/(Signal arcs|Relay rings|Hands)/.test(p));
    hide("without buttons", (p) => p.indexOf("/Controls") >= 0);
    hide("without captions", (p) => /\/(Caption|Preview input label)/.test(p));
    const passes: Pass[] = [];
    for (const x of visuals) if (city(x.path) && !pools(x.path)) {
      const pass = (x.v as MaterialMeshVisual).mainMaterial.mainPass;
      if ((pass.extra as vec4 | undefined) && passes.indexOf(pass) < 0) passes.push(pass);
    }
    // 1 is always there (the light-pool path). 2 to 6 need the staged shader: python tools/make-shader.py --stages
    for (const [name, stage] of [["plain city shader", 1], ["stage flat", 2], ["stage lit", 3], ["stage no rooms", 4], ["stage plain walls", 5], ["stage no curve", 6]] as Array<[string, number]>)
      this.cases.push({ name, frames: [], on: () => { this.cheap = passes; this.stage = stage; }, off: () => { this.cheap = []; for (const p of passes) { const e = p.extra as vec4; p.extra = new vec4(e.x, e.y, 0, e.w); } } });
    // City materials with other shaders, made by tools/perf/variants.py.
    [this.v1, this.v2, this.v3, this.v4, this.v5, this.v6].forEach((other, k) => {
      if (!other) return;
      // The same meshes with the other shader, fed the same light levels. Both exist from the start, so nothing loads mid-run.
      const swaps = visuals.filter((x) => city(x.path) && (x.v as MaterialMeshVisual).mainMaterial.mainPass.extra as vec4 | undefined).map((x) => {
        const v = x.v as MaterialMeshVisual, now = v.mainMaterial, old = other.clone(), from = now.mainPass, to = old.mainPass;
        to.lightMap = from.lightMap; to.grainMap = from.grainMap; to.blendMode = from.blendMode; to.depthWrite = from.depthWrite; to.depthTest = from.depthTest;
        return { v, now, old, from, to };
      });
      this.cases.push({ name: `variant ${k + 1}`, frames: [], on: () => { this.pairs = swaps; swaps.forEach((s) => { s.v.mainMaterial = s.old; }); }, off: () => { this.pairs = []; swaps.forEach((s) => { s.v.mainMaterial = s.now; }); } });
    });
    // Checkpoint 21's draw order: the river part before the far bank and the wings.
    const late = visuals.filter((x) => /\/(Far bank|Market wing|Transit wing)$/.test(x.path)).map((x) => x.v);
    this.cases.push({ name: `river first (${late.length})`, frames: [], on: () => late.forEach((v) => v.setRenderOrder(1)), off: () => late.forEach((v) => v.setRenderOrder(0)) });
    // Antialiasing of the shared picture.
    const picture = (global.scene.liveTarget.control as RenderTargetProvider), mode = picture.antialiasingMode, quality = picture.antialiasingQuality;
    this.cases.push({ name: "no antialiasing", frames: [], on: () => { picture.antialiasingMode = RenderTargetProvider.AntialiasingMode.Disabled; }, off: () => { picture.antialiasingMode = mode; } });
    this.cases.push({ name: "antialiasing x2", frames: [], on: () => { picture.antialiasingQuality = RenderTargetProvider.AntialiasingQuality.X2; }, off: () => { picture.antialiasingQuality = quality; } });
    // All the vertex work, almost no pixels.
    const miniature = this.child(this.target, "Miniature city")!.getTransform();
    this.cases.push({ name: "city shrunk to a dot", frames: [], on: () => miniature.setLocalScale(new vec3(0.005, 0.005, 0.005)), off: () => miniature.setLocalScale(vec3.one()) });
    // The solid city drawn once into depth only, with the cheapest shader, so the city shader never runs for a hidden pixel.
    const simple = visuals.map((x) => (x.v as MaterialMeshVisual).mainMaterial).filter((m) => m && (m.mainPass.shape as vec4 | undefined))[0];
    if (simple) {
      const depth = simple.clone(), pass = depth.mainPass;
      pass.colorMask = new vec4b(false, false, false, false); pass.depthWrite = true; pass.depthTest = true; pass.blendMode = BlendMode.Disabled; pass.cullMode = CullMode.Back;
      const extra = visuals.filter((x) => city(x.path) && !pools(x.path) && ((x.v as MaterialMeshVisual).mainMaterial.mainPass.extra as vec4 | undefined) !== undefined).map((x) => {
        const real = x.v as RenderMeshVisual, copy = real.getSceneObject().createComponent("Component.RenderMeshVisual") as RenderMeshVisual;
        copy.mesh = real.mesh; copy.mainMaterial = depth; copy.setRenderOrder(-50); copy.enabled = false; return copy;
      });
      this.cases.push({ name: `depth first (${extra.length})`, frames: [], on: () => extra.forEach((v) => { v.enabled = true; }), off: () => extra.forEach((v) => { v.enabled = false; }) });
    }
    // InteractionKit runs with or without a city, so "without anything drawn" hides its cost.
    for (const name of ["InteractionKit", "ThemeManager"]) {
      let root: SceneObject | null = null;
      for (let i = 0; i < global.scene.getRootObjectsCount(); i++) if (global.scene.getRootObject(i).name === name) root = global.scene.getRootObject(i);
      if (root) { const kit = root; this.cases.push({ name: `off: ${name}`, frames: [], on: () => { kit.enabled = false; }, off: () => { kit.enabled = true; } }); }
    }
    const main = this.target.getComponent("Component.ScriptComponent") as ScriptComponent;
    this.cases.push({ name: "game scripts paused", frames: [], on: () => { main.enabled = false; }, off: () => { main.enabled = true; } });
    const wanted = this.only.split(",").map((s) => s.trim()).filter((s) => s);
    if (wanted.length) this.cases = this.cases.filter((c, i) => i === 0 || wanted.some((w) => c.name.indexOf(w) >= 0));
    // The full game again after every third case, so the comparison is always a recent one.
    const full = this.cases.shift()!;
    for (let r = 0; r < this.rounds; r++) (r % 2 ? this.cases.slice().reverse() : this.cases).forEach((c, i) => { if (i % 3 === 0) this.order.push(full); this.order.push(c); });
    this.order.push(full); this.cases.unshift(full);
    // Every case once, unrecorded: the first use of a shader stalls while it compiles.
    this.order.unshift(...this.cases.map((c) => ({ ...c, frames: [], warm: true })));
    // Script time per part of the game.
    const game = main as unknown as { [k: string]: { [f: string]: (...a: unknown[]) => unknown } };
    for (const [part, f] of [["city", "draw"], ["signals", "draw"], ["rings", "draw"], ["prompt", "draw"], ["controls", "face"], ["input", "update"], ["input", "sample"], ["story", "tick"]]) {
      const owner = game[part], real = owner && owner[f]; if (!real) continue;
      this.spent[`${part}.${f}`] = 0;
      owner[f] = (...a: unknown[]): unknown => { const t = getRealTimeNanos(), out = real.apply(owner, a); this.spent[`${part}.${f}`] += getRealTimeNanos() - t; return out; };
    }
    print(`[probe] ${visuals.length} visuals, ${visuals.filter((x) => x.v.enabled && x.v.getSceneObject().isEnabledInHierarchy).length} on, ${passes.length} city materials`);
  }

  private child(o: SceneObject, name: string): SceneObject | null {
    if (o.name === name) return o;
    for (let i = 0; i < o.getChildrenCount(); i++) { const hit = this.child(o.getChild(i), name); if (hit) return hit; }
    return null;
  }

  private step(): void {
    const time = getTime();
    if (this.done || time < this.wait) return;
    if (this.at < 0) { this.setUp(); this.next(time); return; }
    this.ticks++;
    // The first 0.4 s of each case still holds frames of the last one.
    if (time - this.since > 0.4) this.order[this.at].frames.push(getDeltaTime() * 1000);
    if (time - this.since >= (this.order[this.at].warm ? 0.6 : this.each)) this.next(time);
  }
  private next(time: number): void {
    if (this.at >= 0) this.order[this.at].off();
    this.at++; this.since = time;
    if (this.at < this.order.length) { this.order[this.at].on(); return; }
    this.done = true;
    const mean = (l: number[]): number => l.reduce((a, b) => a + b, 0) / l.length, middle = (l: number[]): number => l.slice().sort((a, b) => a - b)[l.length >> 1], full = middle(this.cases[0].frames);
    for (const c of this.cases) {
      const s = c.frames.slice().sort((a, b) => a - b), m = mean(s);
      print(`[probe] ${c.name}: middle ${s[s.length >> 1].toFixed(1)} ms = ${(1000 / s[s.length >> 1]).toFixed(1)} fps, saves ${(full - s[s.length >> 1]).toFixed(1)} ms, mean ${m.toFixed(1)}, slow 5% ${s[Math.floor(s.length * 0.95)].toFixed(1)}, n=${s.length}`);
    }
    for (const k in this.spent) print(`[probe] script ${k}: ${(this.spent[k] / 1e6 / this.ticks).toFixed(3)} ms per frame`);
    print("[probe] finished");
  }
}
