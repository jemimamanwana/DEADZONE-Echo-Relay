import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { waitUntil } from "Leaf.lspkg/Utils/common/Utils";
import { findInteractableByName } from "Leaf.lspkg/Interactors/InteractableUtils";
import { LeafHandInteractor } from "Leaf.lspkg/Interactors/interactor/LeafTwoHandInteractor";
import { Player, describe, echoes, game, reach, says } from "./EchoPlayer";

/**
 * Presses every button with a hand, and loses tracking in play, in the replay and while looking for the fault.
 * The game's own state decides whether a press worked. LEAF sometimes reports a missed release after a press that did work;
 * those are counted and printed, never hidden, and a press the game did not receive fails the scenario.
 */
@component
export class EveryButtonWithHand extends Scenario {
  async run(): Promise<void> {
    const main = game(), s = main.story, player = new Player(main), pressed: string[] = [];
    let missed = 0;
    const press = async (name: string, worked: () => boolean): Promise<void> => {
      await player.away();
      await waitUntil(() => { const b = findInteractableByName(name); return b !== null && b !== undefined && b.getSceneObject().isEnabledInHierarchy; }, 9000, () => `no button "${name}", ${describe(main)()}`);
      try { await LeafHandInteractor.get("right").trigger(findInteractableByName(name)!); } catch (error) { missed++; print(`[deadzone] LEAF on "${name}": ${error}`); }
      await waitUntil(worked, 2500, () => `"${name}" did nothing, ${describe(main)()}`);
      pressed.push(name);
    };
    const loseTracking = async (): Promise<void> => {
      const stage = s.stage, saved = s.game.echoes.length;
      main.loseTrackingAt = getTime() + 0.05;
      await says(main, "Look at the city to find it again", 3000);
      const clock = (): number => s.investigating ? s.stageTicks : s.game.loopTick, ticks = clock();
      await waitUntil(() => s.prompt === null || s.prompt.text.indexOf("Look at the city") !== 0, 6000, describe(main));
      expect(s.stage).toBe(stage); expect(s.game.echoes.length).toBe(saved);
      expect(Math.abs(clock() - ticks) < 10).toBe(true); // three seconds passed, but not in the game: the replay, or the echo loop, stood still
      main.loseTrackingAt = 0;
      print(`[deadzone] tracking lost and found in ${stage}`);
    };
    const echoAt = async (site: string, n: number): Promise<void> => { await player.toSite(site); await echoes(main, n); };

    await reach(main, "lesson", 20000);
    await press("Skip lesson", () => s.stage === "two-gaps");
    await echoAt("left", 1);
    await press("Re-record", () => s.game.echoes.length === 0);
    await echoAt("left", 1); await player.away();
    await loseTracking();
    await player.toSite("right"); await reach(main, "restored", 16000);
    await press("Replay", () => s.stage === "two-gaps" && s.game.echoes.length === 0);
    await echoAt("left", 1); await player.toSite("right"); await reach(main, "restored", 16000);
    await press("Next: three relays", () => s.stage === "finale");
    await echoAt("left", 1); await echoAt("middle", 2);
    await press("Undo", () => s.game.echoes.length === 1);
    await echoAt("middle", 2); await player.toSite("right"); await reach(main, "restored", 18000);
    await press("Replay finale", () => s.stage === "finale" && s.game.echoes.length === 0);

    s.openRestored();
    await press("New outage", () => s.stage === "outage");
    await reach(main, "replay", 8000);
    await loseTracking();
    await press("Stop replay", () => s.stage === "diagnose");
    await loseTracking();
    await press("Watch again", () => s.stage === "replay");
    await press("Stop replay", () => s.stage === "diagnose");
    await press("Leave", () => s.stage === "restored");
    await press("New outage", () => s.stage === "outage");
    await reach(main, "diagnose", 18000);
    await player.toSite("middle"); await reach(main, "reroute", 9000);
    await echoAt("west", 1);
    await press("Re-record", () => s.game.echoes.length === 0);
    // Push the city aside, then let the button bring it back in front of the player.
    const root = main.getSceneObject(); let city = root.getTransform();
    for (let i = 0; i < root.getChildrenCount(); i++) if (root.getChild(i).name === "City anchor") city = root.getChild(i).getTransform();
    const home = city.getWorldPosition(); city.setWorldPosition(home.add(new vec3(3, 0, 0)));
    await press("Move city", () => city.getWorldPosition().distance(home) < 0.1);
    await echoAt("west", 1); await player.toSite("east"); await reach(main, "restored", 16000);
    await press("Start over", () => s.stage === "online" || s.stage === "storm");
    expect(s.game.echoes.length).toBe(0);
    print(`[deadzone] ${pressed.length} presses worked, ${missed} missed releases reported by LEAF: ${pressed.join(", ")}`);
  }
}
