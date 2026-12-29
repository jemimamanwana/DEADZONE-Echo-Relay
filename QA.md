# QA: what was tested, and what wasn't

Last updated 29 December 2026. Lens Studio 5.26, Windows 11. Everything here ran in Lens Studio Preview or Node. **Nothing was run on glasses.**

"Mouse" means injected mouse events in a hidden Preview. "Tracked hand" means InteractionKit's own hand, posed by LEAF, so it goes through the same code as a hand on glasses.

## Submission candidate (current build, checkpoint 26)
29 December 2026, SPECS 27 Preview, Evening Room. Changed since checkpoint 25: packets, loss ring and alternative route; five captions; the bright button; one wrong sound. The city, camera, rings, hit areas and rules are unchanged.

| Check | Result |
|---|---|
| Logic tests | **108 of 108 pass**: the 98 earlier ones and 10 new. Two assertions in the earlier tests were updated because the captions they quote were reworded; one test passes the two new drawing arguments |
| Do the new tests catch mistakes? | Four deliberate faults (sound, bright button, loss ring, route) were each caught |
| CLAD script check | 23 files, 0 errors, 0 warnings |
| LEAF, tracked hand: five full sessions | **Pass.** All five levels, five times, no refresh, 6 min 55 s. 230 objects after every session, no script errors. It moves between levels by calling the game, not by pressing |
| LEAF: every button (new, `every_button_with_hand`) | **Pass.** 15 presses, 15 worked: Skip lesson, Re-record (levels 2 and 5), Undo, Replay, Next, Replay finale, New outage, Stop replay, Watch again, Leave, Move city, Start over |
| LEAF: tracking lost for 3 s and found again | **Pass** in level 2, during the replay and while looking for the fault. Stage and echoes kept, game time stood still |
| LEAF: `lesson_with_hand`, `stray_hand`, `whole_game_with_hand`, `outage_with_hand`, `press_skip_lesson` | All pass, one finished run each. `press_skip_lesson` was intermittent before (3 of 6) and nothing was done to fix it, so one pass doesn't settle it |
| Clean playthrough, logging off, on the saved build | **Pass.** All five levels with injected mouse input. No game log lines, no errors |
| New visuals | Seen in stills (`devpost/media/submission/`) and in one clip per level (not in the repository) |

**Failures on the way, for the record.** The first run of the new button scenario failed because its own check read the wrong clock; the check was corrected, not loosened, and the game was not touched. Two LEAF calls timed out while the LEAF panel was opening or after a compile error in the test. About every other injected mouse press still sticks and needs a second press; the 15 tracked-hand presses did not.

**Speed: 35.0 ms, 28.6 fps** in the lesson; 23.1 ms with nothing of ours drawn. Preview 1 was 1784 x 1590 this time, narrower than in earlier runs, so don't compare it with the figures below. The matched comparison was made with the prototype of these visuals: no measurable cost (`devpost/media/final-polish/PERFORMANCE.md`). 30 fps is still not reached at antialiasing x4, which the creator chose to keep.

**Pacing.** The opening storm lasts 4.2 s instead of 3.2 s, so the lightning caption can be read. No rule changed.

### Not tested
Glasses. A first-time player. A real mouse in this round. Tracking loss in the middle of a recording was last tried in Preview on the Grand City build, and is covered by logic tests since.

### Sound: what has been heard and what has not
The creator has listened to the game in an earlier build and confirmed that audio playback works. The latest sound change, the lesson fix, came after that: it is proven by a test of the real sound code, and has not been checked by ear. When the creator listened, and to which build, was not written down.

### Known and left alone
- The storm sound plays on if you press Skip lesson during the storm.
- Move city is missing on *Whole city online* (approved).
- `Assets/LeafTests`, `Assets/Profiling`, `Leaf.lspkg` and `Bitmoji 3D.lsc` are test tools the game doesn't use. They stay on the creator's decision: removing them has caused compilation problems before.

## DEADZONE 2.0 (checkpoint 25): two optional levels after the finale
29 December 2026, SPECS 27 Preview, Evening Room.

| Check | Result |
|---|---|
| The 61 earlier logic tests, unchanged | 61 of 61 pass |
| New logic tests | 37 of 37 pass. Three deliberate faults (a faked win, stale marks, a relay that heals itself) were each caught |
| CLAD script check | 23 files, 0 errors, 0 warnings |
| LEAF, tracked hand: `outage_with_hand` (new), `whole_game_with_hand`, `lesson_with_hand`, `stray_hand` | All pass, one run each |
| LEAF: `five_sessions_with_hand` (new) | Passes: all five levels, five times in a row, no refresh. 219 objects after every session, no script errors. It moves on between levels by calling the game; it does not press the buttons |
| LEAF: `press_skip_lesson` | **Still intermittent: 3 of 6 runs passed.** See below |
| Levels 4 and 5 with the mouse | Played to the end. Wrong choices on both healthy relays, and a try at the dead relay, each explain themselves |
| Buttons pressed with the mouse | New outage, Watch again, Stop replay, Leave, Move city |
| Tracking loss for 3 s while looking for the fault | Packets freeze, *Look at the city to find it again*, then the same stage continues |
| Seen from both sides after the win | Red cross, broken line and new route are readable |

**The Skip Lesson test.** In the five runs whose logs were compared, the game received the press and moved to level 2 every time, the three failures included. The failures are LEAF reporting that it did not see the button's release within 1 s (`triggerEnd timed out`). So the button works; the test tool does not always see it. Why LEAF misses it is not known. The test was not changed or loosened.

**Injected mouse presses.** About every other injected press stayed "down" until the next one. InteractionKit clears a press as soon as a release arrives, so the likely cause is the injection tool. Not checked with a real mouse in this round.

### Speed against checkpoint 22
Preview 1, SPECS 27, Evening Room, 2306 x 1590, camera 12 degrees down, same profiler, no captures running. Middle values. The two builds ran in separate sessions on the same day, not side by side, and the laptop drifts by 2 ms or more between runs.

| | Checkpoint 22 (two runs) | 2.0, first level | 2.0, looking for the fault |
|---|---|---|---|
| Whole game | 38.3 and 36.1 ms (26.1 and 27.7 fps) | 34.5 ms (29.0 fps) | 34.7 ms (28.8 fps) |
| Preview with nothing of ours drawn | 25.9 and 25.3 ms | 24.2 ms | 24.8 ms |
| So the game adds | 12.4 and 10.8 ms | 10.3 ms | 9.9 ms |
| Antialiasing x2 | 35.5 and 34.1 ms | 31.4 ms (31.8 fps) | not run |

- **The new levels cost no measurable time.** Hiding every line, ring, packet and hand in level 4 saved 0.0 ms.
- **2.0 is not claimed to be faster.** Nothing was done that should make it faster; the difference is within the drift.
- **30 fps is not reached** with the approved look: 29.0 at best. Antialiasing x2 passed it in this run, with slightly rougher edges. Two later matched runs gave 29.8 and 30.1 fps, so it lands right at 30 (`devpost/media/final-polish/PERFORMANCE.md`). Not applied: the creator chose x4 after comparing matched pictures.
- Tried and dropped: drawing the city's depth first (3.1 ms **slower**). InteractionKit, ThemeManager, buttons and captions: under 1.5 ms each, not measurable.
- Objects: 219, up from 174. They are made once at the start and switched off when unused; packets come from a pool of five.
- Start-up: slowest frame about 1.0 s, while the city is built. No matched figure exists for checkpoint 22.

### Not tested
Glasses. A real mouse or a new player. Walking around while playing. Sound by ear. Undo and Re-record in level 5 in Preview (logic tests only). Tracking loss during the replay itself in Preview (logic tests only).

### Approved trade-off
On *Whole city online* the row shows Replay finale, New outage and Start over. **Move city is missing on that one screen**, because four buttons would run off the display. It returns with the next stage. The creator approved this on 29 December, provided Move city stays available in play.

Checked by playing all five levels through the real story code: every playable stage offers it, and so do the *Hospital online* and *Connection restored* rows. While the opening or a win animation plays, no buttons are shown at all: about 3 s for the opening and 8 s after a win.

## The performance pass (checkpoint 22): steadier lines, no speed gain
28 December 2026. **The 30 fps target was not reached.** The speed changes that kept the look were measured and gave nothing, so they were not kept.

Conditions: Preview 1, SPECS 27, Evening Outdoor, 2306 x 1590, blackout lesson, same camera. Cases alternate inside one running game. Figures are middle values; differences under about 1 ms are noise.

| Question | Result |
|---|---|
| Preview with nothing of ours drawn | 27.6 ms (36 fps). At 1590 x 1590, hidden Preview: 32.9 ms (30 fps) |
| The whole game | about 41 to 44 ms (23 to 24 fps). At 1590 x 1590: 42.8 ms |
| City shader against the simplest possible one | about 9.5 ms: the only large cost |
| Room tracing behind windows | under 1 ms |
| Grain texture, baked light map | 0.7 ms, 1.4 ms |
| Light pools, vehicles, arcs and rings, buttons, captions | about 1 ms each, at the edge of noise |
| All city vertices (city shrunk to a dot) | about 2 ms, so simpler distant buildings would save at most a part of that |
| All game scripts | about 0.35 ms |
| Shader rewritten for cheaper maths | 2 to 3 ms **slower**. Dropped |
| River ground drawn after the buildings | 0.2 ms. Dropped |
| Antialiasing x2 instead of x4 | saves 3.1 ms, with rougher edges. Not applied: a choice for the creator |
| Antialiasing off | saves 5.8 ms, with jagged edges. Not applied |

**Kept: one change to the shader.** Paving joints, panel seams, window frames and blinds that are thinner than a pixel are now drawn one pixel wide and paler. Cost against checkpoint 21 in the same session: 43.9 against 43.6 ms (noise).

| Pixels that flicker when the camera moves 0.2 mm | Before | After | Camera still |
|---|---|---|---|
| Whole city | 4.76% | 4.24% | 0.9% |
| River band (the water moves by design) | 11.01% | 9.81% | 5% |
| Plaza paving | 3.28% | 3.05% | 0% |

The plaza grid, which was broken and uneven, now reads as even lines. Water itself was already filtered and was not changed.

Regression, after the change: the original 55 logic tests pass, plus 6 new ones for the 2.0 groundwork. Script check 22 files, 0 errors. LEAF on SPECS 27: 4 of 4 pass. `press_skip_lesson` failed in the previous round and passed now with no change to the button, so treat it as intermittent. The whole game was played to "Whole city online" with the mouse. Not repeated: tracking loss and Start over in Preview (the logic tests cover both), and the "after" speed at 1590 x 1590.

Test tools: `Assets/Profiling/PerfProbe.ts`, `tools/perf/`, `Assets/LeafTests`. None is in the scene, so none runs in the game.

## The realism pass (checkpoint 21): verified in Preview

28 December 2026, mouse input unless a row says otherwise.

| Check | Result |
|---|---|
| Logic tests | 55 of 55 pass (54 earlier, 1 new: the baked light map must match this exact city) |
| CLAD script check | 0 errors, 0 warnings, 20 files |
| Final clean run, logging off, on the saved build | **Pass.** Lesson skipped, hospital, three hands, whole city. No errors in the log |
| Five full sessions in a row, no refresh | Pass, 174 objects throughout. Run before the last shader change (texture reads only) |
| Skip, Next, Replay finale, Start over, Undo, Re-record, Move city in mid-game | Pass. Also before that shader change |
| Tracking lost for 3 s | Pass: paused and resumed. Checked during the lesson only, not in the middle of a recording |
| LEAF `lesson_with_hand`, `stray_hand`, `whole_game_with_hand` | Pass |
| LEAF `press_skip_lesson` | **Unreliable, still.** Failed on SPECS 27 ("Failed interactions detected"); passed once with Preview set to the opaque "Horizontal" device. The mouse press on Skip works |
| LEAF `touch_skip_lesson` | Known failure from the Grand City build, not rerun |
| Flicker, camera still | 0.10% of city pixels change strongly per frame, traffic and signals included |
| Shimmer, camera shifted 0.2 mm at a time | 0.5% of city pixels flicker strongly: mostly signals and vehicles, plus a slight twinkle on far tower windows and the river. Three frames, no comparison with the old city |
| On glasses | **Not tested** |

### Speed (Preview on this laptop, SPECS 27)
| Frame size | Mean fps |
|---|---|
| 1392 x 1842, five sessions, before the last shader change | 26 to 27, slowest frame 128 ms |
| 1590 x 1590, final build, blackout | 24.7, slowest frame 57 ms |
| 2306 x 1590, final build, all states | about 20 |
| 1590 x 1590, close to one block | 19 |

**The 30 fps goal is not met here.** With the same inputs, the realism city was 4% slower than the Grand City (27.5 against 28.65). Speed follows the size of the Preview panel, so compare only equal sizes. It says little about glasses.

### How LEAF was reconnected
LEAF first listed no scenarios because the scene's "LEAF Plugin Bridge" had gone stale. Closing and reopening the LEAF panel rebuilt it. No test file was changed.

## The Grand City (previous build)

28 December 2026, Lens Studio Preview, mouse input unless a row says otherwise.

| Check | Result |
|---|---|
| Logic tests | 54 of 54 pass (44 earlier, 10 new for the larger city) |
| CLAD script check | 0 errors, 0 warnings, 18 files |
| Five full sessions in a row, one run, no refresh | Pass. Mean 28.4 fps, slowest frame after start-up 99 ms, 174 objects throughout |
| Skip, Next, Replay finale, Start over, Undo, Re-record, Move city in mid-game | Pass |
| Tracking lost for 3 s in the middle of a recording | Pass: recording cancelled, paused, resumed, no broken echo, game then won |
| Start over halfway through the restoration | Pass in the logic test only. The game shows no buttons during the restoration, so a player cannot do it |
| LEAF `lesson_with_hand`, `stray_hand`, `whole_game_with_hand`, `pinch_skip_lesson` | Pass, 1 run each |
| LEAF `press_skip_lesson` (unchanged) | **Unreliable.** Failed 9 of 9 finished runs before the expansion, passed 5 of 5 after it. No button code changed, so this is not a fix |
| LEAF `touch_skip_lesson` (diagnostic) | **Fails**, and fails the same way with the original city. Its premise was wrong, see below |
| Final clean run with logging off | Not done on this build. Done on the realism build above |

### Speed, same Preview, same room, same inputs, no captures running
| State | Original city | Grand City | Change |
|---|---|---|---|
| Blackout | 30.6 | 29.9 | -2% |
| Recording | 30.6 | 29.0 | -5% |
| Three hands | 30.1 | 28.6 | -5% |
| Restored | 30.3 | 29.1 | -4% |
| Longest start-up pause | 2,096 ms | 1,005 ms | halved |

The original has 30 five-second samples, the Grand City 78. It sits just under the 30 fps goal. Preview speed says little about glasses.

### What blocked the clean run (cleared by one approved restart)
The clean-up removed three LEAF scripts from `Assets/LeafTests` through the editor. The design document says not to delete live test files, so that was a mistake. The other six are still there. One of them listed a removed script; it has been corrected on disk, but Lens Studio does not re-read those files while open, so its compiler still reports `Cannot find module './PinchSkipLesson'` and Preview stays blank. No game script is affected. Reopening the project should clear it. All nine sources are safe in `tests/leaf/`.

Still in the project from testing: `Assets/LeafTests` (6 files), `Leaf.lspkg`, `Bitmoji 3D.lsc`. The scene no longer uses them.

### Known weakness
From standing height, the far skyline sits behind the button row. The labels stay readable on their plates.

### Bug found and fixed
Solar panels, one duplex roof and the shop awnings faced downwards, so they were never visible from above, in the original city too.

## The city art upgrade (previous build): NOT fully verified

Lens Studio crashed at 22:40, before the last checks could run. Rows are mouse input in Preview unless they say otherwise.

| Check | Result |
|---|---|
| Logic tests | 44 of 44 pass on 28 December: the earlier 41, plus 3 new ones for restoration timing. **One older test was changed, see below.** |
| Script checks (CLAD `verify-scripts`) | 0 errors, 0 warnings, 15 files, rerun 28 December |
| Compiles in Lens Studio | Pass, again after reopening at 22:56 |
| Opening, storm, both wins, heartbeat | Pass, by video |
| Skip, Re-record, Replay, Next, Undo, Replay finale, Start over, Move city | Pass |
| Left early, too short, tracking lost for 3 s, looking away while lost | Pass |
| A second blackout clears the restored lights | Pass |
| Countdown before a second echo | Pass, captured |
| Object count | 167 throughout (was 144) |
| LEAF, tracked hand: `lesson_with_hand`, `stray_hand`, `whole_game_with_hand` | Pass |
| LEAF, simulated body: `press_skip_lesson` | **Fails, 8 of 8 finished runs** |

### The failing button test
The button works in this test: every run logs one press and moves on to the two-relay puzzle. LEAF then reports `triggerEnd timed out`. It passed on checkpoint 07, where the buttons sat elsewhere.

**Correction, evening of 28 December.** An earlier note here said the fingertip touches the button and LEAF then misses the release. The first half was wrong. The log shows the hover arriving with targeting mode 2, a far ray: the button is beyond LEAF's arm reach, so LEAF points at it from a distance and closes the hand. Sometimes the press lands before LEAF starts listening, most likely because InteractionKit already reads the closing fingers as a pinch, and LEAF then waits for a release that is over. Sometimes it doesn't, and the test passes. See the Grand City section for current results.

**No LEAF scenario covers a physical fingertip press.**

### The test that was changed
`tests/hand.test.mts` required 2.4 cm between fingertips. The mouse stand-in hand was deliberately made 15% smaller, so the check now scales with hand size. It is exactly as strict as before for the original hand.

### Restoration timing: passes in Node, not yet seen on video
`tests/restoration.test.mts` runs the real `CityView` and `Story` with a stand-in for the Lens API. It proves order and timing, not looks.

| Last win | Seconds after the final link |
|---|---|
| Hospital answers | 1.87 |
| Offices, then homes | 2.27, 2.78 |
| Fountain starts, reaches half height, is full | 2.92, 3.40, 4.15 |
| Tower crown | 3.40 |
| Traffic moves | 3.95 |
| "Whole city online" | 6.00 |

The first win lights only the hospital and its relays. A second blackout clears everything, and the next win brings it back. As a check on the test itself, a deliberately late fountain makes it fail.

### The crash
I deleted the LEAF test scripts and put them back seconds later while Lens Studio had them loaded. Its TypeScript compiler hit an internal assertion and the program closed. The game's files were not affected. The test tools were then moved out of the project. **Next time:** remove the index object, then the scripts, and recompile before adding them again.

### Still to do
- Settle `press_skip_lesson`, and run `pinch_skip_lesson`
- Five full runs in a row, watching objects and memory
- See the fountain timing on video (the timing itself now passes, below), and take the last Evening Room captures
- Turn off `logEvents` (it is **on** in the saved scene), then one clean play-through

### Speed: slightly slower, by measurement
One Preview, Sunlit Room, same camera, window and input. Average fps over 5 s windows.

| Moment | Before the city art | Now |
|---|---|---|
| Lesson, idle | 34.0 to 35.8 | 33.3 to 35.4 |
| Recording, or one echo | 33.6 to 34.3 | 32.6 to 33.3 |
| Two echoes and a live hand | 34.1 | 32.9 (3.5% slower) |
| Whole city restored | 34.7 | 33.9 (2.2% slower) |
| Worst frame at startup, before the first picture | 1,544 to 1,595 ms | 1,750 to 1,798 ms |

The city went from 23,479 to 47,707 vertices. Lens Studio used about 2.3 GB with either build. There are no figures from glasses, and these do not predict them.

# Results for the Midnight Circuit redesign, before the city art

What changed is in [REDESIGN.md](REDESIGN.md). Every row here is mouse input in a hidden Preview unless it says otherwise.

| Check | Result |
|---|---|
| Logic tests | 41 of 41 pass |
| Script checks (CLAD `verify-scripts`) | 0 errors, 0 warnings, 15 files |
| Compiles in Lens Studio | Pass |
| Start to finish: opening, lesson, two relays, finale | Pass, once, at 20:42. Four small visual fixes came after it. |
| Final scripts: Skip lesson, Re-record, Replay, Next, Undo, Play again, Start over | Pass, in one unbroken session with four wins and no script errors |
| Move city, pressed from the side, then the lesson at the new place | Pass |
| Short recording: "Come back to this ring", then "Too short" | Pass |
| Tracking lost for 3 s with an echo saved, city in view | Pass: paused, echo kept, resumed |
| Tracking lost for 3 s while looking away | Pass: the caption follows. Its last position tweak has not been looked at. |
| Caption and buttons from the front, two side views and a second room | Pass, by capture |
| Pulse reaches the hospital before the echoes dissolve | Pass, by capture |
| Object count | 144 throughout |

# Results for checkpoint 07, before the redesign

**Update:** the full play-through that was missing when this was written passed at 20:21 the same evening.

## Verified

| Check | Result | How |
|---|---|---|
| Logic tests | 39 of 39 pass | Node, rerun after cleanup |
| Script checks (CLAD `verify-scripts`) | 0 errors, 0 warnings | 14 files, rerun after cleanup |
| Compiles in Lens Studio | Pass | Rerun after cleanup |
| Five sessions in a row, start to Start over | Pass, all five with the same sequence of events | Mouse, one Preview, no refresh between them |
| Object count | 143 throughout all five | Log |
| Opening, lightning, blackout, lesson | Pass | Mouse and tracked hand, captures |
| Two relays solved, "Hospital online." | Pass | Mouse and tracked hand |
| Three relays solved, "Whole city online." | Pass | Mouse and tracked hand |
| Finale works in a different order (left, right, then middle) | Pass | Mouse |
| Skip lesson, Undo, Replay, Next, Start over | Pass | Mouse |
| Re-record | Pass: echo cleared, next recording worked | Mouse, by capture |
| Undo in the finale keeps the first echo | Pass | Mouse |
| Short recording thrown away, and explained | Pass | Mouse and tracked hand |
| Tracking lost for 3 s (simulated) | Pass: play paused, echo kept, puzzle then solved | Mouse, `loseTrackingAt` |
| All prompts and buttons fit, input label readable | Pass | Captures |
| Project closes and reopens | Pass | Earlier the same day |

## LEAF 4.0.0: 4 of 4 scenarios pass

| Scenario | Proves | Time |
|---|---|---|
| `press_skip_lesson` | A simulated body can reach and press the button | 9 s |
| `lesson_with_hand` | Hold, connect, let go, break, with a tracked hand | 11 s |
| `stray_hand` | "Come back to this ring.", then "Too short.", and no echo is kept | 11 s |
| `whole_game_with_hand` | Both puzzles, the countdown before a second echo, both endings, Start over | 45 s |

Four attempts failed or stalled first, none because of the game logic: a test helper read the palm before the hand was in view, one run was sent while the Preview was reloading, and the button test twice waited until it was cancelled because the camera wasn't looking down. That last one is worth noting: **from a level gaze the buttons are out of view, about 34 degrees below eye level.**

The scenarios are in `tests/leaf/`. To run them again: install Leaf, copy them to `Assets/LeafTests`, attach `EchoScenarioIndex` to a root object called `LeafIndex`, and tilt the Preview camera down about 25 degrees.

## Performance baseline

Laptop, Lens Studio Preview. This does not predict performance on glasses.

**One Preview running, after startup, two readings each:**

| What is drawn | Frames per second |
|---|---|
| Everything | 21.8, 19.9 |
| Everything except the city | 29.3 |
| Nothing from this Lens | 28.6 |

- **The city is the bottleneck.** It costs about 13 ms a frame. Rings, arcs, hands, prompt and buttons together cost too little to measure.
- **Scripts are not.** They take 1 to 2 ms a frame once settled.
- Within the city, the single buildings-and-streets mesh is the largest part. Hiding it helped in both tries (13.9 to 15.4, and about 14.5 to 18.5 fps). Hiding the cars or the street-light pools made no clear difference. That run was slower overall, so trust the direction, not the numbers.
- The city is 23,347 vertices and 15,634 triangles.
- **The first 15 to 20 seconds are slow** (8 to 14 fps, one pause of about 2 s while the city is built). The opening and the storm play during that time.
- Two Previews at once roughly halve each other. Close extra ones before recording.

| Session | Average fps | Slowest frame |
|---|---|---|
| 1 | 10.4 | 324 ms |
| 2 | 13.7 | 355 ms |
| 3 | 15.6 | 126 ms |
| 4 | 16.4 | 260 ms |
| 5 | 16.7 | 141 ms |

These ran with two Previews open, so they are lower than the baseline. The point is that play did not slow down over five sessions.

**Memory:** Lens Studio as a whole held steady at 4.26 to 4.37 GB across the five sessions. It rose to 4.9 GB while a video was being captured at the end. There is no per-Lens figure.

**For the redesign:** aim for no more city geometry than now, and measure again with the city hidden and shown. Moving the city build out of the opening would help the storm most.

## Not tested
- Whether sounds are well balanced and pleasant. All eight are now confirmed to play in full in Preview without clipping, by measurement; see `devpost/media/final-polish/AUDIO-AUDIT.md`. The creator has confirmed by ear that playback works, in an earlier build
- A first-time player. The usability review is an expert walk-through (`devpost/media/final-polish/USABILITY.md`)
- Walking around the city while an echo plays
- **Anything on SPECS:** real hand tracking, arm comfort, brightness, text size, anchoring in a real room, performance

## Known issues
- InteractionKit and UIKit print deprecation warnings at start. They come from the packages.
- Lens Studio warns that some text and the cursor can't be batched. Harmless here.

## Cleanup

| Item | Now |
|---|---|
| InteractionKit, UIKit | Kept, used |
| Motion, Icons | Kept, UIKit imports both |
| AiPreviewAgent (object and two packages), LEAF bridge and index objects | Removed |
| Leaf, Bitmoji 3D | Removed, scenarios kept in `tests/leaf/` |
| `SimpleVertexBaseColor`, `codeNode.graphShader`, `UV Reference.png` | Removed, nothing referenced them |
| Hand-position trace in the log | Removed |
| `logEvents`, `loseTrackingAt` inputs | Kept, both off. The redesign needs them for retesting. |

Copies of everything removed are in a local checkpoint, not in the repository. Leaf and Bitmoji 3D were added back later for testing.

## Design-brief criteria

| # | Criterion | Status |
|---|---|---|
| 1 | Holding makes packets flow, letting go stops them | Passed in Preview, mouse and tracked hand |
| 2 | Echo repeats and stays fixed while walking around | Echo passed in Preview; walking around not checked |
| 3 | Echo plus live hand for 1.25 s restores the city once | Passed in Preview, mouse and tracked hand |
| 4 | Short recordings discarded; replay leaves nothing behind | Passed in Preview |
| 5 | Finale needs two echoes and a live hand | Passed in Preview, mouse and tracked hand |

Feel on real glasses: unproven for all five.
