// Registers the touch-only button check. Attach beside EchoScenarioIndex on "LeafIndex", only while testing.
import { scenariosIndex } from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator";
import { ScenarioMetadata } from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata";
import { TouchSkipLesson } from "./TouchSkipLesson";

@component
export class TouchScenarioIndex extends BaseScriptComponent {
  @scenariosIndex
  static readonly scenarios: ScenarioMetadata[] = [
    { id: "touch_skip_lesson", typename: TouchSkipLesson.getTypeName(), parameters: {} },
  ];
}
