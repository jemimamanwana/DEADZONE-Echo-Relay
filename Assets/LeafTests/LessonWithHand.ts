import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { Player, game, reach, says } from "./EchoPlayer";

/** The lesson with a tracked hand: hold, let go, watch it break. */
@component
export class LessonWithHand extends Scenario {
  async run(): Promise<void> {
    const main = game();
    await reach(main, "lesson", 20000);
    const player = new Player(main);
    await player.toSite("left");
    await says(main, "Lift your hand", 5000);
    expect(main.input.usingPreview).toBe(false);
    expect(main.story.game.connected).toBe(true);
    await player.away();
    await reach(main, "bridge", 4000);
    await reach(main, "two-gaps", 6000);
  }
}
