# DEADZONE: Echo Relay

**A blackout has cut off a miniature city. Your only teammate is you, four seconds ago.**

DEADZONE is an augmented reality puzzle for SPECS, built in Lens Studio for [Learn AR with SPECS](https://learn-specs.devpost.com/), Round 3. A small city stands on your table. Lightning knocks out its signal network, and your hand becomes the missing piece: hold it in a broken relay and the signal flows through you. But every link has to hold at once, and you only have one hand to give. So you record it. Hold a relay for four seconds and you leave a violet **echo** of your past self, looping where you left it. Then you move on and work beside yourself.

![The whole city back online](devpost/media/submission/01-complete-city.jpg)

> A simplified, educational simulation. The network is imaginary: DEADZONE doesn't measure real wireless signals, and it can't detect or repair a real outage.

- [Set up](#set-up) · [How to play](#how-to-play) · [Architecture](#architecture) · [Testing](#testing) · [Limitations](#limitations)

## Set up

**You need** Lens Studio 5.26 or newer. No glasses, account, paid service or network connection.

1. Clone or download this repository and open `Deadzone.esproj`. The packages it needs are in `Packages/`; Lens Studio builds its own `Cache/` and `Support/` folders the first time.
2. In the Preview panel choose **Interactive Preview** with a **SPECS** device.
3. Click the refresh button. The city appears in front of you, below eye level.
4. **Look down at it:** right-drag, or hold Shift and move the mouse. W A S D moves you; Q and E go down and up.

## How to play

| To do this | With the mouse in Preview | On glasses (by design) |
|---|---|---|
| Hold a relay | Point at the ring and keep the cursor there. No click needed. | Put your palm in the ring |
| Leave an echo | Keep pointing until the ring fills (4 s) | Keep your palm there |
| Let go | Move the cursor away | Move your hand away |
| Press a button | Click it | Pinch or poke it |

While the mouse is standing in for a hand, the city says so.

### Restore the city
1. **Hold.** Lightning has broken one relay. Hold your hand in its ring and the signal gets through; let go and it stops.
2. **Leave an echo.** Two relays are broken. Record a hand on one, then hold the other yourself for 1.25 seconds.
3. **Three relays.** Two echoes and your live hand. The second echo waits for the loop to come round, then records.

![Violet hands are echoes of your past self; the cyan hand is live](devpost/media/realism/final/05-three-hands.jpg)

### New outage
With the whole city online, press the bright **New outage** button. A relay fails, and this time holding it won't help.

4. **Find the fault.** A replay shows white signal packets crossing the city. A red ring opens where they are lost. Hold your hand in the ring of the relay you suspect. A healthy relay tells you what it's doing; a wrong guess costs nothing.
5. **Go around it.** The relay is burnt out and can't be repaired. An amber dashed line shows the way round. Leave an echo in one front ring and hold the other yourself. The hospital comes back, and the damaged relay stays offline.

![Signal lost at one relay](devpost/media/submission/05-signal-lost.jpg)

### Buttons
| Button | What it does |
|---|---|
| Skip lesson | Goes straight to level 2 |
| Re-record, Undo | Removes your latest echo |
| Replay, Replay finale | Plays the last puzzle again |
| Stop replay, Watch again | Ends or repeats the outage replay |
| Leave | Goes back to the restored city |
| Move city | Puts the city in front of where you're looking, echoes included. Not shown on *Whole city online* |
| Start over | Back to the opening |

If the glasses lose track of the room, the game pauses, keeps your echoes, and says *Look at the city to find it again*.

## Architecture

**There is no scripted win.** `EchoCore.ts` runs at a fixed 20 steps a second and knows nothing about Lens Studio. It takes a hand position, records it in the city's own coordinates, replays it, and asks the network whether the signal can reach the hospital. Hand tracking and the Preview mouse both produce the same hand samples, so the mouse has to solve the puzzle too.

```
hand or mouse → HandInput → Story → EchoCore / Outage → Network
                              ↓ state, 20 times a second
        CityView · SignalView · HandView · PromptUI · ControlsUI · SoundBox
```

| `Assets/Scripts` | Job |
|---|---|
| `EchoCore.ts` | Recording, looping, relays, winning. Pure logic |
| `Network.ts`, `Outage.ts` | Faults, the replay's packets, inspecting a relay, levels 4 and 5. Pure logic |
| `Story.ts`, `Incident.ts` | Stages, captions, which buttons apply. Pure logic |
| `CityPlan.ts`, `GrandPlan.ts`, `GrandDistricts.ts`, `MeshData.ts` | Every building, tree and car, generated from code |
| `HandInput.ts`, `HandPose.ts` | InteractionKit hand tracking, and the labelled mouse stand-in |
| `CityView.ts`, `GrandView.ts`, `SignalView.ts`, `HandView.ts` | City light and storm, signal lines and packets, hands and echoes |
| `PromptUI.ts`, `ControlsUI.ts`, `SoundBox.ts` | The one caption, the buttons, the sounds |
| `DeadzoneMain.ts` | Places the city and connects everything |

| Folder | Holds |
|---|---|
| `tests/` | Logic and view tests that run in Node, without Lens Studio |
| `tests/leaf/`, `Assets/LeafTests/` | The same LEAF scenarios twice: a safe copy, and the one Lens Studio runs |
| `Assets/Profiling/` | The speed probe. Not used by the scene |
| `tools/` | Scripts that made the baked light, grain, shader and sounds |
| `devpost/` | The approved [design brief](devpost/design-brief.md), an [index of the planning documents](devpost/README.md), the write-up and the final pictures. Video clips are not in the repository, for size |

More: [DEADZONE-2.0-Architecture.md](DEADZONE-2.0-Architecture.md), [design of levels 4 and 5](DEADZONE-2.0-PLAN.md), [the original spec](ECHO-RELAY.md).

## Testing

```
node --experimental-strip-types --import ./tests/resolve.mjs --test tests/*.test.mts
```

Run with Node 26.14; older versions are untested.

Results for this version, 29 December 2026, Lens Studio Preview:

| Check | Result |
|---|---|
| Logic tests | 108 of 108 pass |
| Five full sessions in a row, all five levels, with a tracked hand (LEAF) | Pass, 230 objects throughout |
| Every button pressed by a tracked hand | 15 of 15 presses work |
| Tracking lost and found: in play, in the replay, while finding the fault | Pass, echoes kept |
| Clean playthrough, logging off | Pass |
| Script checker | 23 files, 0 errors, 0 warnings |

Full results, failures included, are in [QA.md](QA.md).

## Limitations
- **Never run on real glasses.** Hand tracking, arm comfort, brightness, text size and speed on SPECS are unproven.
- **Below 30 frames a second in Preview** on the development laptop, at 28.6 in the last measurement.
- **No first-time player has tested it.** The [usability review](devpost/media/final-polish/USABILITY.md) was a walk-through by its makers.
- The creator has confirmed by ear that audio playback works, in an earlier build. The latest sound change (no failure sound after the lesson) is covered by an automated test but has not been listened to.
- The project contains test tools the game doesn't use (`Assets/LeafTests`, `Assets/Profiling`, `Leaf.lspkg`, `Bitmoji 3D.lsc`). They are kept on purpose: removing them has caused compilation problems before.
- One tracked hand plays at a time, by design.
- It stores no camera images. An echo is a list of hand positions, kept in memory and dropped on reset.

## Made with
- Lens Studio 5.26, InteractionKit and UIKit (Snap / Specs Inc.)
- The [Barlow](https://github.com/jpt/barlow) typeface by Jeremy Tribby, SIL Open Font License 1.1
- The environment light (`Echopark.hdr`) comes with Lens Studio's base template
- City, shaders, city textures and sounds are original and made by code in this repository. No AI-generated models, images or audio.
- Built with Claude Code and the CLAD plugin, from the creator's own design.
