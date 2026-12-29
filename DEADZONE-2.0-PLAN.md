# DEADZONE 2.0, Infrastructure Recovery: plan

**Built on 29 December 2026.** Results are in [QA.md](QA.md). A simplified, imaginary network for learning. It does not detect or repair real outages.

## Decisions already made by the creator
- The replay is a way to find a fault. A replay of a win is optional.
- Players go round damage with an echo and a live hand. They never repair it.
- The three current levels stay as the opening, unchanged. The new ones are optional.

## What the audit found
- `Network.ts` (faults, reachability, traceroute) and `Incident.ts` (recorder) exist and are tested. The game uses neither.
- Every win goes through `reachable()` in `EchoCore.ts`. `Level` has no faults.
- Arcs, rings and city light are written by hand for three levels.
- Working files matched checkpoint 22 exactly, and its 61 tests passed. MCP and CLAD both work.

## The network
Existing landmarks: mast, left relay, middle relay, right relay, hospital. The middle relay fails.

    mast -- left -- middle(X) -- right -- hospital      main line
              \                  /
               west ------- east                         way round, over the front of the square

- Left, right, mast and hospital are healthy and pass signal by themselves.
- West and east are two hand positions, not buildings. They pass signal only while a hand or an echo holds them.
- The middle relay never passes signal, even with a hand in it.

## Architecture
| Part | Change |
|---|---|
| `EchoCore.ts` | `Level` gains optional `faults`. Connection comes from `Network.signalFrom`. A damaged relay cannot be recorded on. No faults means the old behaviour |
| `Outage.ts` (new, pure) | The two new levels, the diagnostic replay (packets that follow the real network tick by tick), the inspection of a relay, and the state of each line |
| `Story.ts` | New stages after the finale: `outage`, `replay`, `diagnose`, `identified`, `reroute`. The old stages are untouched |
| `SignalView.ts` | Old levels keep their drawing code. New levels draw line states, packets and the damaged relay |
| `CityView.ts`, `GrandView.ts` | Districts follow the nodes that really receive signal |

## Level 4, Find the Fault
1. The city runs, then the hospital side goes dark. *Hospital connection lost*
2. Replay, about 9 s: packets arrive, then stop at one relay. *Watch where the signal stops*
3. The player holds a palm in a relay's ring until it fills. A healthy relay explains itself: the signal passes, or nothing is reaching it.
4. The right one breaks open in red with a cross. *Fault identified*

The replay can be watched again or stopped. Nothing is counted against the player.

## Level 5, The Alternative Route
Echo on one front ring, live hand on the other, held for 1.25 s. Then the signal turns off toward the front, the hospital and districts return, and the middle relay stays red and offline.

## Performance risks
- Baseline: checkpoint 22, same Preview, room, camera and panel size. Results go in QA.md.
- The city shader is the only large cost. New visuals are thin lines and small spheres, made once and switched off outside the new levels.
- Packets come from a fixed pool.
- Experiment: draw the city's depth first, so hidden pixels are never shaded. **Measured 3.1 ms slower, so it was dropped.**

## Decided while building
- The replay starts a few seconds before the break, so the player sees the network working first.
- A palm must rest in a ring for 1.2 s to inspect it, so passing through a ring is not an answer.
- The way round is hinted at only after 8 s in the stage, and the second prompt names the rule: two hands.
- The mouse's stand-in hand steps aside at *Fault identified*, because it covered the red cross. A tracked hand is never hidden.
- The replay of a win is not built. Tests show `Incident.ts` can record and replay a level 5 win, so it can be added later.
- Move city is not offered on *Whole city online*: four buttons do not fit the display. Approved by the creator on 29 December 2026.

## Accepted when
- The 61 earlier tests pass unchanged, and new tests cover each item in the brief.
- With the fault present, no way of holding the main line reaches the hospital. With west and east held, it does.
- The middle relay is still down after the win.
- Levels 1 to 3 look and play as in checkpoint 22.
- Five full Preview sessions in a row, with no script errors and a steady object count.
- New levels cost no measurable frame time in the old ones.

## Rollback
Checkpoint 22 is the submission fallback, fingerprinted before work began. Checkpoints are local copies, not in the repository. To go back: with the project closed, copy `Assets`, `Packages`, `tests`, `tools`, `Deadzone.esproj` and the documents from `.checkpoints/22-steadier-lines-2.0-groundwork` over the project. Development starts from `23-2.0-development-start`, an identical copy.
