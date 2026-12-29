# DEADZONE 2.0: architecture for network troubleshooting and incident replay

Prepared 28 December 2026, before 2.0 was built. **Faults and the check tool are now in the game** (`Outage.ts`, `EchoCore.ts`). `Incident.ts` is tested but still not wired in. What was built and why: [DEADZONE-2.0-PLAN.md](DEADZONE-2.0-PLAN.md).

## What stays as it is
- `EchoCore.ts` decides every win. It is pure logic, runs in fixed 20 Hz ticks, and sees only hand samples.
- `Story.ts` holds stages, prompts and buttons. The views read the story and never change it.
- The city, its light map, the ring positions and the hit areas are frozen.

## What is ready
| File | What it does | Proven by |
|---|---|---|
| `Assets/Scripts/Network.ts` | A network of nodes and links that can have faults (`node-down`, `link-cut`). `check` works like a traceroute: how far did the signal get, and where should it have gone next? | With no faults it agrees with the game's own `reachable()` for every combination of held relays, in all three levels |
| `Assets/Scripts/Incident.ts` | Records one attempt as its inputs, then replays it on a separate game. Can seek both ways and gives a timeline of events | A finale with a tracking loss, an undo and two echoes replays tick for tick |
| `tests/groundwork.test.mts` | 6 tests, separate from the original 55 | |

Replay works from inputs alone because the core has no clock, no randomness and no other source of change. **Keep it that way:** any new rule that needs chance must take a seed stored in the incident.

## Where it plugs in
1. **Recorder**, in `DeadzoneMain`: call `begin(story.level)` on `level-started`; call `tick(live)` just before `story.tick(live)` while `story.playable`; call `command(...)` beside undo, suspend and resume. This is the order the replay test uses.
2. **Replay**, a new `Story` stage: step an `IncidentPlayer` and pass `player.game` to the ring and signal views, which already take a game as an argument. The live game is not touched.
3. **Faults**: give `Level` an optional fault list and let `EchoGame` ask `signalFrom` instead of `reachable`. With no faults the two are equal, so the 55 tests must still pass unchanged. A replay carries the level, so it carries the faults too.
4. **Check tool**: show the result of `check` as one pulse that travels the route and stops at the break. `SignalView.celebrate` already moves a pulse along a route.

`SignalView` is the one part that needs real work: its five arcs and its routes are written by hand. Build them from a `Network` first, with the picture unchanged, before adding any fault.

## Limits to design within
- **Speed.** On this laptop Preview alone takes about 28 ms a frame, and the city adds about 14 ms. The cost is shaded pixels, not objects or scripts. Thin arcs and small markers are cheap. Large see-through panels over the city are not.
- **Privacy.** An incident holds hand positions. It stays in memory, one attempt at a time, at most 3 minutes, and is never saved or sent. Any change to that needs the creator's decision.

## Suggested order
1. Build `SignalView` from a `Network`, picture identical.
2. Wire in the recorder, with nothing visible.
3. Replay after a win.
4. One fault in one new level, with the check tool.

## Questions for the creator
Answered on 29 December: the replay finds a fault; players route around it; the three levels stay as the opening.
- Is replay a reward after a win, or the way a player finds a fault?
- Does a player repair a fault by hand, or route around it with an echo?
- Do the three current levels stay as the opening of 2.0?
