import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { waitUntil } from "Leaf.lspkg/Utils/common/Utils";
import { Player, describe, echoes, game, reach } from "./EchoPlayer";
import { playOutage } from "./OutageWithHand";

/** All five levels, five times, in one Preview without a refresh. The number of objects must not change. */
@component
export class FiveSessionsWithHand extends Scenario {
  async run(): Promise<void> {
    const main = game(), s = main.story, player = new Player(main);
    const count = (o: SceneObject): number => { let n = 1; for (let i = 0; i < o.getChildrenCount(); i++) n += count(o.getChild(i)); return n; };
    let objects = 0;
    for (let i = 1; i <= 5; i++) {
      await reach(main, "lesson", 20000);
      if (i === 1) objects = count(main.getSceneObject());
      await player.toSite("left");
      await waitUntil(() => s.game.phase === "release", 6000, describe(main));
      await player.away();
      await reach(main, "two-gaps", 6000);
      await player.toSite("left"); await echoes(main, 1);
      await player.toSite("right"); await reach(main, "restored", 16000);
      await player.away(); await waitUntil(() => s.buttons.next, 5000); s.next();
      await player.toSite("left"); await echoes(main, 1);
      await player.toSite("middle"); await echoes(main, 2);
      await player.toSite("right"); await reach(main, "restored", 18000);
      await playOutage(main, player);
      expect(count(main.getSceneObject())).toBe(objects);
      print(`[deadzone] session ${i} of 5 done, objects ${objects}`);
      s.restart();
      expect(s.game.echoes.length).toBe(0); expect(s.packets).toBe(null);
    }
  }
}
