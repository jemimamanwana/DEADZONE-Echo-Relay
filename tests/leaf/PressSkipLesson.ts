import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { waitUntil } from "Leaf.lspkg/Utils/common/Utils";
import { findInteractableByName, isEnabled } from "Leaf.lspkg/Interactors/InteractableUtils";
import { IKBodyInteractor } from "Leaf.lspkg/Interactors/interactor/ik/IKBodyInteractor";
import { game, reach } from "./EchoPlayer";

/** A person can physically reach and press the button. */
@component
export class PressSkipLesson extends Scenario {
  async run(): Promise<void> {
    const main = game();
    await reach(main, "lesson", 20000);
    await waitUntil(() => isEnabled(findInteractableByName("Skip lesson")), 5000);
    const body = new IKBodyInteractor();
    await body.trigger(findInteractableByName("Skip lesson")!);
    await reach(main, "two-gaps", 3000);
    expect(main.story.level.id).toBe("two-gaps");
    expect(main.story.game.echoes.length).toBe(0);
  }
}
