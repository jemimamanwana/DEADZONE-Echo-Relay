// Shared steps for the LEAF checks. The Preview camera must be looking at the city, as a player would. Test-only: not part of the shipped scene (see QA.md).
import { nextFrame, waitUntil } from "Leaf.lspkg/Utils/common/Utils";
import { LeafHandInteractor } from "Leaf.lspkg/Interactors/interactor/LeafTwoHandInteractor";
import { IK } from "InteractionKit.lspkg/IK";
import { DeadzoneMain } from "../Scripts/DeadzoneMain";
import { FINALE } from "../Scripts/EchoCore";
import { REROUTE } from "../Scripts/Outage";
import type { Stage } from "../Scripts/Story";

export function game(): DeadzoneMain {
  for (let i = 0; i < global.scene.getRootObjectsCount(); i++) {
    const o = global.scene.getRootObject(i);
    if (o.name === "Echo Relay") return o.getComponent(DeadzoneMain.getTypeName()) as DeadzoneMain;
  }
  throw new Error("Echo Relay is not in the scene");
}
function anchor(main: DeadzoneMain): Transform {
  const root = main.getSceneObject();
  for (let i = 0; i < root.getChildrenCount(); i++) {
    if (root.getChild(i).name === "City anchor") return root.getChild(i).getTransform();
  }
  throw new Error("City anchor has not been built");
}
export const describe = (m: DeadzoneMain) => (): string =>
  `stage=${m.story.stage} phase=${m.story.game.phase} on=${m.story.game.liveSite} echoes=${m.story.game.echoes.length} prompt=${m.story.prompt ? m.story.prompt.text : "none"}`;
export const reach = (m: DeadzoneMain, stage: Stage, ms: number): Promise<void> => waitUntil(() => m.story.stage === stage, ms, describe(m));
export const says = (m: DeadzoneMain, text: string, ms: number): Promise<void> =>
  waitUntil(() => { const p = m.story.prompt; return p !== null && p.text.indexOf(text) === 0; }, ms, () => `wanted "${text}", ${describe(m)()}`);

/** InteractionKit's own tracked hand, posed by LEAF. It takes the same path as a hand on the glasses. */
export class Player {
  private readonly hand = LeafHandInteractor.get("right").hand;
  constructor(private readonly main: DeadzoneMain) {}
  /** Put the palm centre, not the wrist, at a point in the city. */
  async to(x: number, y: number, z: number): Promise<void> {
    const goal = anchor(this.main).getWorldTransform().multiplyPoint(new vec3(x, y, z));
    for (let i = 0; i < 6; i++) {
      // Same three joints as TrackedHand.getPalmCenter(), which returns null until the hand is in view.
      const h = IK.HandInputData.getHand("right");
      const palm = h.indexKnuckle.position.add(h.pinkyKnuckle.position).add(h.middleToWrist.position).uniformScale(1 / 3);
      const off = goal.sub(palm);
      if (off.length < 0.3) return;
      await this.hand.setPosition(this.hand.wrist.position.add(off), i === 0 ? 300 : 0);
      await nextFrame();
    }
  }
  toSite(id: string): Promise<void> {
    const p = [...FINALE.sites, ...REROUTE.sites].filter((s) => s.id === id)[0].position;
    return this.to(p.x, p.y, p.z);
  }
  away(): Promise<void> { return this.to(0, 20, 16); }
}
export const echoes = (m: DeadzoneMain, n: number): Promise<void> => waitUntil(() => m.story.game.echoes.length === n, 12000, describe(m));

