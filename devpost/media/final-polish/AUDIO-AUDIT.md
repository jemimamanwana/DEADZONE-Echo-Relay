# Audio audit
29 December 2026. A script played the whole game once at normal speed, mistakes included, and logged every sound. Then each clip was played alone while Windows' level meter was read. **This audit is a measurement, not a listening test.** The creator has separately confirmed by ear, in an earlier build, that audio playback works. Of the faults found below, the failure sound after the lesson has since been fixed; that fix has not been checked by ear. All sounds are original, made by `tools/make-sounds.py`. No copyrighted audio.

## Every sound
All eight play in Preview. The seven clips start within 0.05 s and play to the end at their expected strength.

| Sound | Length | Plays when |
|---|---|---|
| `city-hum` | 8 s loop | Always. Follows the power: volume 0.03 to 0.18 |
| `storm` | 4.2 s | The blackout |
| `touch` | 0.35 s | A hand enters a ring; any button; a relay is checked and works |
| `record` | 0.7 s | Recording starts |
| `saved` | 2.0 s | Echo saved; fault identified |
| `linked` | 1.4 s | The connection is made |
| `lost` | 0.6 s | Recording too short or cancelled; connection dropped; second outage |
| `restored` | 6.0 s | The city comes back |

## Checks
| Check | Result |
|---|---|
| Clipping | None in the files. The full game mix, calculated from the log, peaks at 0.60 of the limit. |
| Clicks | None expected: clips begin and end at silence, and the hum's loop joins smoothly |
| Repeats | No clip cut itself off in the run. Very fast button tapping was not tested. |
| Overlaps | At each win `saved`, `linked` and `restored` run together, peaking at 0.49. No clipping; whether it is muddy needs ears. The storm's last second runs into the lesson. |

**About this laptop:** its own sound processing appears to lift quiet sounds. The hum at one tenth volume came out only about half as loud, and the final output touched its limit once, during the storm. Turn off sound enhancements, or use another device, before judging balance.

## Problems, most important first
1. **The first success sounds like a failure.** The player lifts their hand as asked, finishes the lesson, and hears `lost`.
2. **One sound, opposite meanings.** `lost` is both "too short" and "the hospital went dark". `saved` is both "echo saved" and "fault found".
3. **A dead relay sounds alive.** Touching it in level 5 plays the normal `touch`. A working relay's answer in level 4 is also just `touch`.
4. **Silent moments:** a packet being lost in the replay, the countdown before an automatic recording, losing and finding tracking, the reveal of the alternative route.
5. **Skipping the lesson does not stop the storm.** It can play on for up to 4 seconds. Found in the code, not heard.

## Proposed, not built
- Lesson: no `lost` when the player lifts their hand as asked.
- Three short new original sounds: *packet lost*, *relay dead*, *relay works*.
- A deeper version of `lost` for the second outage.
- Fade the storm out on skip.
