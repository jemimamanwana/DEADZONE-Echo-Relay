// Registers the LEAF scenarios. Attach to a root "LeafIndex" object only while testing.
import { scenariosIndex } from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator";
import { ScenarioMetadata } from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata";
import { EveryButtonWithHand } from "./EveryButtonWithHand";
import { FiveSessionsWithHand } from "./FiveSessionsWithHand";
import { LessonWithHand } from "./LessonWithHand";
import { OutageWithHand } from "./OutageWithHand";
import { PressSkipLesson } from "./PressSkipLesson";
import { StrayHand } from "./StrayHand";
import { WholeGameWithHand } from "./WholeGameWithHand";

@component
export class EchoScenarioIndex extends BaseScriptComponent {
  @scenariosIndex
  static readonly scenarios: ScenarioMetadata[] = [
    { id: "press_skip_lesson", typename: PressSkipLesson.getTypeName(), parameters: {} },
    { id: "lesson_with_hand", typename: LessonWithHand.getTypeName(), parameters: {} },
    { id: "stray_hand", typename: StrayHand.getTypeName(), parameters: {} },
    { id: "whole_game_with_hand", typename: WholeGameWithHand.getTypeName(), parameters: { __leaf__timeout_secs: "150" } },
    { id: "outage_with_hand", typename: OutageWithHand.getTypeName(), parameters: { __leaf__timeout_secs: "150" } },
    { id: "five_sessions_with_hand", typename: FiveSessionsWithHand.getTypeName(), parameters: { __leaf__timeout_secs: "900" } },
    { id: "every_button_with_hand", typename: EveryButtonWithHand.getTypeName(), parameters: { __leaf__timeout_secs: "300" } },
  ];
}
