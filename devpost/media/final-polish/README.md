# Final polish review
**Since built:** the creator approved the prototype, the captions, the bright button and the lesson sound. They are in checkpoint 26. The rest of this page describes the review as it was.

29 December 2026. Lens Studio Preview, SPECS 27. **Nothing here is in the game.** The build is unchanged, and stays so until the creator approves a change.

**Start with `compare.html`**: pick a moment, then press the space bar to flip between looks.

| What to compare | Files |
|---|---|
| Thicker, brighter connections | `01`, `02` |
| More visible packets | `03`, `04` |
| Prototype: both, made calmer, plus clearer faults and route | `05` to `09`, clips `13`, `14` |
| Current view against the complete city | `10` to `12` |
| Antialiasing x4 against x2 | `../antialiasing/compare.html` |
| Reports | `PERFORMANCE.md`, `AUDIO-AUDIT.md`, `USABILITY.md`, `REPOSITORY-CHECK.md` |

**How it was matched.** The real game was stopped at the same moment for every look, with the same camera, light and 1590 x 1590 size. Traffic and the dishes keep moving, so ignore those. In the clips the game runs at normal speed; the two sides were filmed one after the other and lined up to within a fraction of a second.

## The prototype
| Need | Change |
|---|---|
| Follow a packet | 1.3 times larger, pure white, one faint halo, a short tail showing direction. During the outage the lines go calm, so only packets move. |
| See the point of failure | One quiet red ring opens where a packet is lost. |
| Understand the new route | The way round is one unbroken row of amber dashes stepping toward the hospital. After the win, the old red line fades back. |
| Connections | 1.2 times thicker and slightly brighter |

No particles or post-processing, and no change to buildings or materials.

## Recommendation
Take the prototype, without the thicker-lines-only version: that one is hardly noticeable. The halo makes packets look large up close, so if it feels too much, keep the size and drop the halo.

**View of the complete city:** good for the video's opening and the cover picture, not for play. It puts the eye about 130 cm from the city instead of about 60, so the rings are out of arm's reach and words are half the size. On glasses the player's own head decides the view.

`data/` holds the prototype's code and the raw sound logs.
