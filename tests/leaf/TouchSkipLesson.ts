import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { waitUntil } from "Leaf.lspkg/Utils/common/Utils";
import { findInteractableByName, isEnabled } from "Leaf.lspkg/Interactors/InteractableUtils";
import { IKBodyInteractor } from "Leaf.lspkg/Interactors/interactor/ik/IKBodyInteractor";
import { game, reach } from "./EchoPlayer";

/**
 * DIAGNOSTIC, NOT PROOF OF TOUCH. The name is kept so old logs still match.
 * It was written on the belief that press_skip_lesson touches the button with a fingertip. It does not: the button is
 * beyond LEAF's arm reach, so LEAF aims a far ray (targeting mode 2) and closes the hand. This test leaves out LEAF's own
 * explicit pinch. It passes only when the closing fingers alone already register as a press, which varies between runs,
 * with the original city as well as the larger one. No LEAF scenario covers a physical fingertip press. See QA.md.
 */
@component
export class TouchSkipLesson extends Scenario {
  async run(): Promise<void> {
    const main = game();
    await reach(main, "lesson", 20000);
    await waitUntil(() => isEnabled(findInteractableByName("Skip lesson")), 5000);
    const button = findInteractableByName("Skip lesson")!, body = new IKBodyInteractor();
    let starts = 0, ends = 0, startsAtPinch = -1, endsAtPinch = -1;
    button.onTriggerStart.add((e) => { starts++; const i = e.interactor as any; print(`[touch] press begins ${getTime().toFixed(3)} by input=${i.inputType} mode=${i.activeTargetingMode} previous=${i.previousTrigger} trigger=${i.currentTrigger}`); });
    button.onHoverEnter.add((e) => { const i = e.interactor as any; print(`[touch] hover begins ${getTime().toFixed(3)} by input=${i.inputType} mode=${i.activeTargetingMode}`); });
    button.onTriggerEnd.add(() => { ends++; print(`[touch] press ends ${getTime().toFixed(3)}`); });
    const right = body.right as any;
    for (const way of ["_directInteraction", "_indirectInteraction"]) {
      right[way]._host.pinchAndAwaitTriggerEnd = async (): Promise<void> => {
        startsAtPinch = starts; endsAtPinch = ends;
        print(`[touch] LEAF would pinch now ${getTime().toFixed(3)} path=${way} starts=${starts} ends=${ends} enabled=${isEnabled(button)}`);
      };
    }
    await body.trigger(button);
    await reach(main, "two-gaps", 3000);
    expect(startsAtPinch).toBe(1);
    expect(endsAtPinch).toBe(1);
    expect(starts).toBe(1);
    expect(main.story.level.id).toBe("two-gaps");
    expect(main.story.game.echoes.length).toBe(0);
  }
}
