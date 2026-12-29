import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { Player, game, reach, says } from "./EchoPlayer";

/** Leaving the ring mid-recording is explained, and the short echo is thrown away. */
@component
export class StrayHand extends Scenario {
  async run(): Promise<void> {
    const main = game();
    await reach(main, "lesson", 20000);
    main.story.skipLesson();
    const player = new Player(main);
    await player.toSite("left");
    await says(main, "Hold until the ring fills", 4000);
    await player.away();
    await says(main, "Come back to this ring", 2000);
    await says(main, "Too short. Stay in the ring", 6000);
    expect(main.story.game.echoes.length).toBe(0);
  }
}
