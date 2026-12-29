# DEADZONE — Grand City expansion

*A working brief, kept as history. The review captures and ZIP files it asks for are not in the repository.*

## Claude Code implementation prompt

Build the next version of the existing DEADZONE — Echo Relay Lens through CLAD and Lens Studio MCP. The player should see a miniature capital city stretching beyond the hospital, with a working downtown, a river crossing and a second neighbourhood that comes alive in the finale. Keep the existing Midnight Circuit colours and handcrafted model character. Make the expansion visible in actual playable Preview. Work through implementation, comparison, refinement and verification.

## 1. Start with the current build

Read BUILD-STATUS.md, QA.md, the approved brief, the previous city art direction, and any newer project notes. This request supersedes the earlier freeze on artistic changes. Keep the existing game, story and puzzle rules. Preserve all previous checkpoints, including 14-city-art-unverified and 16-offline-checks-unverified if present. Use the latest working files and save a separate baseline. Never overwrite uncommitted work or revert to an older checkpoint just because its name appears here.

Confirm the open project via a live MCP scene read. Respect project instructions. Never close, relaunch or recover Lens Studio without fresh user permission. Do not change antivirus settings, delete or reimport live test files, publish or push. If the editor is unreachable, keep the current project safe and report the blocker. Work only through supported tools.

Before editing, capture the current city from the starting pose, a 30-degree side view and a slightly elevated view. Capture a normal full game and record the current state of the known Skip Lesson test. Use the same room, resolution, input and single visible Preview for all speed comparisons. Preserve baseline images. Do not mix an older speed measurement with a new capture.

## 2. Change the scale of the place

In the supplied final-win image, the existing city already reaches both edges of the frame. The camera sees one foreground neighbourhood, one central square and one line of towers, and then the board ends. Simply enlarging the parent will crop the ends and could change hand reach. Build more city beyond the current roads. Make the first view gain depth even before the player turns their head.

Measure the actual city width W and depth D in its own coordinate system. Define left and right from the normal player view. Put the existing front edge at depth 0 and rear at depth 1D. Preserve the central board, anchors, world scale of buildings, relay positions and hit volumes. Keep new geometry under the same placement root so Move city and recovery move everything together. Avoid rescaling a parent that contains gameplay transforms.

Build two cheap grey-box options using the same reusable layout controls before investing in final assets.

| Variant | Total width | Total depth | Approximate area |
|---|---:|---:|---:|
| A, compact | 1.20 W | 1.35 D | 1.62 times existing |
| B, preferred | 1.40 W | 1.50 D | 2.10 times existing |

If W is still 42 cm, option B is roughly 59 cm wide. These are art targets. Confirm actual supported placement and usable surface space. Add most extra depth beyond the skyline, almost none in front. Give the base a coherent edge. Never let floating extensions overhang a detected support surface when its bounds are available. If the larger option does not fit, switch scenery to A or the original footprint without changing gameplay. Do not promise automatic surface detection unless it works.

Compare A and B with the same camera. Choose the largest version that keeps the hospital, mast, active rings and instructions comfortably visible from the normal play pose. Peripheral scenery can invite exploration, but no required action belongs there. Keep the centre large. Do not solve cropping by making the original city tiny or forcibly moving the player's view.

## 3. The new map

Imagine looking from the front garden toward the skyline. A boulevard leads past the fountain and between the central buildings to a river. Warm lights on a small cable-stayed bridge lead the eye to a second skyline beyond it. On the left is a neighbourhood market. On the right is a transit district. The hospital stays the brightest civic landmark. The point of the bridge is to show how far the player's signal travels.

### Centre — preserve the familiar puzzle

Keep the current broadcast drum, lattice tower, plaza fountain, hospital H, stepped tower, gardens and model houses. Open a sight line to the river by narrowing or stepping back one or two secondary roof volumes behind the plaza. Keep the physical relay mounts fixed. Use a pair of street trees and streetlight pools to guide the eye down the boulevard. Give the existing road ends believable destinations. Maintain a clear pedestrian route from the hospital canopy to a crossing.

### Rear — a river and two crossings

For variant B, try a shallow curving river around 1.05–1.18 D, with a far bank up to 1.50 D. Compress these proportions for A. Angle the water so a visible section appears between the central roofs and another along one side. A straight blue stripe hidden behind towers fails this pass.

Use a dark petrol water surface with restrained highlights, a pale stone retaining wall, a stepped riverside path and small clusters of reeds. Paint the impression of a few short vertical reflections below illuminated bridge lights. Keep reflections local and cheap. Avoid real-time scene reflection and full-screen effects.

Build one asymmetric low cable-stayed bridge with a single leaning pylon, four or five readable stays and a road deck continuing the boulevard. Its top must stay visually separate from the main mast and the centre echo. Use warm white deck lights, not network cyan. Add a second low service bridge near the opposite edge. If the bridge looks like a second puzzle target, simplify the pylon and lights.

### Far bank — give the city a second skyline

Use three groups of buildings with openings between them. Build one slim, split-crown office landmark off the central axis, two terraced apartment buildings with shaded balconies and a low campus of sandstone buildings under solar canopies. Use the current stepped tower as a height reference. Try one new landmark around 1.15 times that tower's height only if it clears the UI and fingers. Keep the valley directly behind the centre hand low. Show a strip of roof garden, vertical fins or a rooftop terrace on selected silhouettes. Use irregular groups of lit windows. Avoid lining up identical rectangular towers.

### Left wing — evening market

Extend an existing side street into a small public square with six to eight grouped awnings in muted rust, ochre and cream, one small delivery van, a covered walkway and two broad flat-topped trees. Give the awnings real depth and a warm strip of evening light underneath. Use tiny groups of boxes and benches to suggest activity. No illegible signage, unnecessary crowds or unrelated floating icons.

### Right wing — transport and residential district

Extend the hospital road to a bus interchange. Give it a gently folded solar roof, two sheltered bays, one identifiable bus and a low apartment courtyard. Add a few shaded balconies, a paved footpath and two parked cars. Place taller architecture toward the outside rear. Keep the hospital H readable when the live hand is present.

### Foreground — scale and texture

Preserve the existing front edge and gardens. Give the near homes a few courtyard walls and roof details. Add a bus stop, one pedestrian crossing or a pair of street lamps only where it connects to an actual path. Keep visual noise out of the front centre. Carry warm local stone, broad tree canopies and solar shade structures through all districts. Make this a fictional city with southern African character.

## 4. Give the expansion a role in the game

Use the real state transitions. Leave the current timing and activation order for existing landmarks intact. No new relay requirement, tutorial or extra level. Let the new districts amplify the difference between the two victories.

- Opening. One bus heads toward the bridge, market canopies glow and the far bank appears inhabited. Use staggered, quiet movement.
- Blackout. The new districts darken in the direction of the existing outage. The bridge loses lights in sequence and the far bank goes quiet. Keep silhouettes legible. Vehicles coast to a safe stop. No sudden teleportation.
- Hospital win. Keep the rescue corridor and hospital lit. The far bank stays dark. The river becomes a visible boundary between the rescued district and the work still ahead.
- Three-hand connection. Keep moving vehicles and decorative brightness subdued while the packet crosses the two violet palms and the live cyan palm. Every active ring remains more distinct than the scenery.
- Finale. Follow the real hospital acknowledgement. As the existing homes and fountain return, send warm deck lights across the bridge in succession. Light the far bank in groups, then the market and bus interchange. Let the bus resume with existing traffic. For one brief moment, a viewer should be able to follow the same restoration wave all the way from the hospital across the water. Keep Replay responsive throughout.
- Reset and Move city. Reset every additional vehicle, light, animation and timer. No orphaned props, duplicate buses or far-bank lights surviving a new blackout.

## 5. Keep the playable view clean

Check the clipped top caption visible in the earlier Whole city online screenshot. Give the full caption backing comfortable headroom at the default camera angle. Check the tallest building against the control row. Keep the actual hit areas large and leave the player's hand tracking and recorded positions untouched. Preserve the last approved simulated hand scale unless you can show a regression.

Use quiet cool stone, blue-grey glass, charcoal roads and warm windows. Reserve violet for echoes, saturated cyan for the signal and live hand, and amber highlights for actionable gaps. Use solid building silhouettes, restrained shading and a few windows of different brightness. Avoid dense transparent geometry, extra HUD panels, sky domes or replacing the real room.

## 6. Work in measured passes

1. Grey-box both footprints. Save baseline, A and B at equal camera pose. Check whether the bridge reads from the default angle. Revise the gap between roofs before adding fine detail.
2. Finish river, crossings and far-bank silhouette. Capture daytime room and Evening Room. Solve sight-line issues now.
3. Finish market, transit and foreground. Reuse assets. Combine static geometry by district. Share materials, window masks and simple vehicle paths. Prefer painted lighting to individual dynamic lamps. No separate update callback per building or mesh per window.
4. Connect district lighting and traffic to real gameplay. Verify restoration, interruptions and reset. Capture the bridge before, during and after the wave.
5. Compare current and expanded scenes in blackout, recording, three-hand connection and restored idle. Aim for sustained 30 FPS on the same laptop with one visible Preview. Investigate repeated slowdowns over 5% versus the fresh baseline. Check the startup hitch separately. Reduce tiny props, water effects and decorative traffic first. Preserve silhouettes, framing and input responsiveness.
6. Inspect the results at full size and thumbnail size. If the skyline still looks one row deep, the bridge disappears or the hands get lost, adjust layout and capture again. Make up to three targeted revisions to each unresolved visual issue. Keep the strongest tested result. No endless retries.

## 7. Proof of completion

Run the current logic suite, the original LEAF scenarios including Skip Lesson, five full consecutive Preview sessions and a final clean run after disabling debug logging. Keep the original failing scenario intact. Document any alternative test separately. Check tracking loss mid-recording, Undo, Re-record, Move city, Replay and Start over during the restoration. Report unavailable tests honestly. Keep any outstanding failure visible in the checkpoint name and QA report.

Save the new captures separately under devpost/media/grand-city/. Include matched before/after pairs at the default view, a left or right three-quarter view, the hospital-only win and the full restoration. Also capture an unobstructed view of all three hands, a short genuine Preview clip of the bridge lighting up and the best Evening Room city view. Keep the simulated input disclosure. If recording is unavailable, document that and capture consecutive stills.

Create DEADZONE-Grand-City-Review.zip in Downloads with the new media and a short index only. Report original and final footprint in centimetres, which layout won and why, matched FPS, startup cost, regressions and the saved checkpoint. Keep the earlier art intact in its checkpoint.

Begin with the project check and both 3D layout prototypes. Continue through the build, visual critique and verification without waiting for routine design decisions.
