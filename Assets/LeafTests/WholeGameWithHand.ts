import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { waitUntil } from "Leaf.lspkg/Utils/common/Utils";
import { Player, echoes, game, reach, says } from "./EchoPlayer";

/** Both puzzles with one tracked hand, including the countdown before a second echo, then Start over. */
@component
export class WholeGameWithHand extends Scenario {
  async run(): Promise<void> {
    const main = game();
    await reach(main, "lesson", 20000);
    main.story.skipLesson();
    const player = new Player(main);
    await player.toSite("left");
    await echoes(main, 1);
    expect(main.input.usingPreview).toBe(false);
    await player.toSite("right");
    await reach(main, "restoring", 8000);
    await reach(main, "restored", 12000);
    expect(main.story.prompt!.text.indexOf("Hospital online")).toBe(0);
    await waitUntil(() => main.story.buttons.next, 5000);
    await player.away();
    main.story.next();
    await reach(main, "finale", 1000);

    await player.toSite("left");
    await echoes(main, 1);
    await player.toSite("middle");
    await says(main, "Hold. Starting in", 6000);
    await says(main, "Hold until the ring fills", 6000);
    await echoes(main, 2);
    await player.toSite("right");
    await reach(main, "restoring", 10000);
    expect(main.story.finaleDone).toBe(true);
    await reach(main, "restored", 12000);
    expect(main.story.prompt!.text).toBe("Whole city online");
    await player.away();
    main.story.restart();
    await reach(main, "storm", 6000);
    expect(main.story.game.echoes.length).toBe(0);
  }
}
