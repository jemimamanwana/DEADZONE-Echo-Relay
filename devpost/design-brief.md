---
status: approved
---

# Design brief: DEADZONE, Echo Relay

<!-- Drafted from the creator's own spec, ECHO-RELAY.md, instead of a live interview. Values the spec didn't choose are marked (default). -->

## The one spatial moment
A blackout has cut off a miniature city, and your only teammate is you, four seconds ago. You leave a violet echo of your hand over one broken relay, take the other relay with your live hand, and a bright pulse crosses both hands as the windows light up block by block to the hospital.

## Why it belongs on glasses
- Uses: draws in the world; leaves your body free
- Why it's better than the phone or laptop version: the echo stays in the same physical spot over the table while your real hand moves away and works beside it. You see both hands at once.

## Product or overlay
- Type: product. The virtual city is the experience.
- What the real version would sense: one tracked hand (palm and available joints) and the table surface. It does not measure real wireless signals.
- Stand-in for the preview: a virtual table, plus a clearly labelled "Preview input" adapter that moves a hand with supported mouse controls. It feeds the same simulation as real tracking and is never a scripted win.

## Where things live
- Where the user is looking during the main task: down at the table, with a clear line between the hands and the hospital
- City: handcrafted diorama about 42 cm wide, on a stable world or surface anchor, about 60 cm from the player and below eye level (default)
- Relay sites: local x = -12 and +12 cm, same depth, about 8 cm above the table, 4 cm capture radius
- Hospital: at the end of the route, with a rooftop H and a tiny blinking beacon
- Labels: above their objects, legible from a seated angle
- Look: graphite structures (light enough for an additive display (default)), warm windows, cyan live packets, dashed violet echoes, broken amber arcs. States also differ by motion and shape.

## Hands and input
- Hold a relay: place one palm in the ring. No pinch is ever needed while holding.
- Leave an echo: dwell 0.4 s, then hold while the ring fills over four seconds
- Re-record, Undo, Skip lesson, Replay, Next: large SIK buttons
- One active hand. A second hand never takes over silently.
- Targets are big and highlight when aimed at.
- Voice (if any) and the button that does the same job: none

## When things show
- "Hold here.": shows over the one broken link in the lesson, hides once held
- "Leave an echo." and "Hold until the ring fills.": show before and during recording
- "Now take the other relay.": shows when the echo starts looping, hides when that relay is held
- Re-record: available throughout playback
- "Hospital online.": shows after 1.25 s of continuous connection. Replay and Next follow after a pause.
- No opening menu and no full-screen HUD
- If something needs attention out of view: a small arrow toward the city (default)

## Done criteria
Each one can be checked in Lens Studio's preview.
1. Holding the single broken relay makes packets flow. Letting go stops them.
2. Recording at either relay leaves a violet echo that repeats the captured movement and stays fixed to the city when I walk around.
3. An echo on one relay and my live hand on the other for 1.25 s restores the city once, block by block, ending on a steady hospital beacon.
4. A recording that is too short is discarded and I can retry at once. Re-record and Replay leave nothing behind.
5. If the finale ships: three gaps can be solved only with two echoes and my live hand.

## Out of scope
- Measuring real wireless signals, storing camera video, external services, music, multiplayer
- The finale is cut first if it makes the two-relay level less reliable

## Risks and open questions
- The preview's mouse acts as one pinching hand, so real palm tracking, finger detail, dropouts and arm comfort can't be shown there. They stay "feel unproven" without glasses.
- The hand-recording mechanic goes beyond standard SIK interactions. The creator's spec keeps it, with the labelled adapter carrying the demo.

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.

## After the build: judge it
This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the step card 15 cm lower and next to the pan. Make the Next button twice as big. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit.** Record a video under 3 minutes of your Lens in the preview, public on YouTube. Make your repo public with your Lens Studio project and this `devpost/` folder. Details are on the hackathon site: https://learn-specs.devpost.com/resources

---
*Added 29 December 2026: this is the approved brief for the original three levels, kept as written. Levels 4 and 5 are described in [DEADZONE-2.0-PLAN.md](../DEADZONE-2.0-PLAN.md).*

*Added 29 December 2026: step 7 above says "under 3 minutes". The Round 3 rules say under **two** minutes; follow [DEMO.md](../DEMO.md).*
