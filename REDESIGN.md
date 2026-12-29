# Midnight Circuit: what the redesign changed

27 December 2026. Starting point: checkpoint `07-verified`. The rules of the game are untouched: `EchoCore.ts` is identical, and timing, reach, hand identity, anchoring and recovery are as they were. The original captures in `devpost/media/stages/` are unchanged; the new ones are in `devpost/media/redesign/`.

## Pass 1: hands
- Each echo is one solid hand with a clean edge and separate fingers. The stacked outlines and the trail are gone. The palm follows the recorded path exactly.
- The mouse stand-in now shows the back of the hand with fingers up. Tracked hands keep their real joints.
- Live is always cyan. The ring shows recording in violet, with a bright tip. A broken relay is a broken amber ring; the next one to take also gets one small arrow.
- While your hand shares a ring with its echo, the echo is outline only.
- On a win, a pulse runs through every held relay to the hospital while the echoes are still there. Then they dissolve.
- InteractionKit's cursor dot hides while your hand is on a relay.

## Pass 2: words and buttons
- One caption, in one place above the skyline, in Barlow Medium with a dark outline and backing. It no longer sits on the towers.
- If tracking is lost while you look away, the caption comes with you.
- Buttons moved from the front edge of the city to a row between the caption and the skyline. They turn to face you. One filled button at most.
- After a win the whole row arrives together. The finale offered *Play again*, since renamed *Replay finale*.

## Pass 3: light
- Cooler slate and stone, so warm windows are the only warm thing. The lavender haze is gone.
- Lightning hits the mast, the signal breaks there, and the dark spreads outward, hospital last. No strobing.
- **First win:** the hospital and the relay blocks that feed it. The streets stay dark, and the caption says so.
- **Last win:** light rolls out from the hospital across every district, with a wave along the ground, street traces, fountain and pond.
- City lighting is worked out per vertex instead of per pixel, and near surfaces are drawn first.

## Bugs found and fixed on the way
- While tracking was lost, the echo and the live hand filled the same space and blurred together.
- The caption tipped over when looking steeply up.
- The city arrow touched the caption. Fixed, but the fix has not been seen on screen yet.

## The dark diamond behind the fountain
It is a prop on the coffee table in the *Sunlit Room* preview. It is absent in *Evening Room* (capture 21), so nothing in the city was wrong. Evening Room also suits the look better for the video.

# City art: what the next pass changed

Starting point: checkpoint `11-pre-city-art`. The rules are still untouched. Pairs are in `devpost/media/city-art/pairs/`.

| Problem seen in a capture | Change | Evidence | Kept? |
|---|---|---|---|
| Buildings read as plain glass blocks, all one blue | New architecture, warm paving, roofs, planting | `pairs/01-city-online.jpg` | Yes |
| Button outlines vanished against the posters | Filled plates, drawn behind the words | `iterations/pass-c-recording-plates-missing.jpg`, `pairs/07-recording-echo.jpg` | Yes |
| The signal line crossed the hospital's H | Line lifted and bent around it | `iterations/pass-d-arc-crosses-H.jpg`, `pairs/11-hospital-online.jpg` | Yes |
| Hands covered the hospital and mast | Stand-in hand 15% smaller; 25% was tried and not needed | `iterations/hand-100.jpg`, `hand-085.jpg`, `hand-080.jpg` | Yes |
| The H faded out during the blackout | Brighter emergency level | `pairs/04-blackout.jpg` | Yes |
| The two wins looked alike | First win lights the hospital and its relay blocks only | `pairs/hospital-vs-whole-city.jpg` | Yes |
| The fountain came on last, after the tower | Moved earlier | Not seen on video yet | Pending |

**Remaining weakness:** in the Sunlit Room, a dark prop on the coffee table shows through the fountain. The paved disc softens it but can't hide it, because a see-through display only adds light and can't cover something dark. The city's edges are also slightly cut off at the sides of the display view.
