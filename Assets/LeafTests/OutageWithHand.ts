import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { waitUntil } from "Leaf.lspkg/Utils/common/Utils";
import { DeadzoneMain } from "../Scripts/DeadzoneMain";
import { Player, describe, echoes, game, reach, says } from "./EchoPlayer";

/** Levels 4 and 5 with one tracked hand, a wrong answer and a try at the dead relay included. Starts and ends on a restored city. */
export async function playOutage(main: DeadzoneMain, player: Player): Promise<void> {
  const s = main.story;
  await waitUntil(() => s.buttons.outage, 8000, describe(main));
  await player.away();
  s.startOutage();
  await says(main, "Hospital connection lost", 6000);
  await reach(main, "replay", 8000);
  await reach(main, "diagnose", 15000);
  await player.toSite("right");
  await says(main, "This relay works", 6000);
  expect(s.stage).toBe("diagnose");
  await player.toSite("middle");
  await reach(main, "identified", 6000);
  await player.away();
  await reach(main, "reroute", 6000);
  await player.toSite("middle");
  await says(main, "This relay is offline", 4000);
  expect(s.game.connected).toBe(false);
  await player.toSite("west");
  await echoes(main, 1);
  await player.toSite("east");
  await reach(main, "restored", 16000);
  expect(s.service.has("destination")).toBe(true);
  expect(s.service.has("middle")).toBe(false);
  expect(s.marks.middle).toBe("damaged");
  await says(main, "One relay is still offline", 6000);
  await player.away();
}

@component
export class OutageWithHand extends Scenario {
  async run(): Promise<void> {
    const main = game();
    await reach(main, "lesson", 20000);
    main.story.openRestored(); // the way there is whole_game_with_hand
    await playOutage(main, new Player(main));
  }
}
