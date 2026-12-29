# DEADZONE — Grand City at blue hour

*A working brief, kept as history. The review captures and ZIP files it asks for are not in the repository.*

## Final art direction for Claude Code

Implement this alongside DEADZONE-Grand-City.md in the existing SPECS Lens. This brief supersedes earlier preferences for painted resin, bright model edging and exaggerated miniature proportions. Keep the expanded districts, Gaborone-inspired character, river, bridge, hospital and interactive network. If the expansion is underway, finish the active safe checkpoint and integrate these changes into that work. If it is already built, refine it in place. Preserve the working game and prior checkpoints.

### The picture we want

Imagine a drone photograph of a real city district about twenty minutes after sunset, viewed at a shallow downward angle. The last cool sky light catches the upper floors. The street beneath the hospital canopy is lit by warm practical fixtures. A bus waits at a stop. One office floor is brightly occupied, the next is mostly dark, and you can just make out the blinds on a third. Across the river, a broken reflection follows the bridge piers. You can see where people live and how they travel.

Bring that place to tabletop scale. Keep the real room visible around it. The only overtly futuristic graphics should be the intentional AR layer of hands, relays, instructions and signal paths. The world underneath should look plausible even with that layer temporarily hidden for an art review.

## 1. Prove the style on one block

Read BUILD-STATUS.md and inspect the latest live scene through CLAD and Lens Studio MCP. Preserve the current working files and capture a baseline before changes. Never close or restart Lens Studio, change antivirus settings, reimport live test helpers or publish. If editor access fails, document the exact stopping point.

Start with the hospital, its adjoining road, one neighbouring office and a tree. This single view contains the materials and scale cues needed to judge the city. Capture the original and each revision from the same camera, in the same room, at the same exposure and game state. Complete the following passes and compare them before propagating the style across the city.

1. Proportions, contact shadows and light direction.
2. Surface materials, recessed windows and believable interiors.
3. Street detail, vegetation and restrained evening lighting.

Inspect at gameplay size, then close up. If the improvement only appears when zoomed in, spend the budget on larger visible differences. Proceed autonomously with the strongest tested version.

## 2. Establish a believable scale

Use a single internal scale for architecture, vehicles and streets. Measure the current effective storey height and road width. Use a typical 3.2–3.8 m storey, 2.1 m doorway, 4.5 m car, 3.2 m traffic lane and 10–12 m bus as approximate real-world proportion references. Convert them all through the same ratio. They are guides for scenery, never physical dimensions for the tabletop. Preserve the board, relay reach, recording samples and actual interaction geometry.

Check a car against a doorway, a bus against its bay, a tree against the first two floors, a kerb against a wheel and a lamp against a road. Fix oversized roof slabs, oversized road markings, thick bright borders, giant vegetation and impossibly narrow lanes. Give the hospital an entrance a person could actually approach. Make sure every painted crossing leads to a pavement. Keep the iconic H large enough to read.

## 3. Fix the lighting before adding detail

The current image has bright edges on many roofs, similarly bright faces on different sides and windows that appear like luminous tiles. Remove decorative edge glow on ordinary structures. Use a single broad cool sky direction with restrained fill. Roofs should receive sky light, side elevations should turn away from it, and undersides should feel sheltered. Use the same light direction for every district.

Ground each structure. Put soft, tight contact shading beneath walls, vehicles, trees, awnings and bridge piers. Darken recessed doorways, corners and undersides of overhangs. Keep longer shadows soft and consistent. Bake shading into vertex colours, shared textures or merged geometry where practical. Avoid a black outline around every footprint. Ensure there are no floating tyres, buildings or disconnected shadows after Move city.

Keep the darkest tones readable during blackout. Let pools of warm light come from actual entrance fixtures and streetlights. Each pool should fade naturally into the pavement. Avoid identical bright circles under lamps and global yellow washes. Preserve detail in the brightest hospital windows and avoid clipped white highlights. Never tint or darken the entire camera feed to fake night.

## 4. Replace the toy-like surfaces

Inspect the installed renderer and supported material features first. Use a small reusable material library. Where supported, use physically based materials for prominent surfaces. Otherwise use lightweight shading that preserves the intended light response. Do not promise a shader feature until it compiles and appears correctly in Preview.

| Surface | Treatment |
|---|---|
| Concrete | Slightly warm grey, matte, subtle panel joints, darker recesses, restrained variation at the base |
| Glass | Cool desaturated blue-grey, dark interior depth and a broad sky reflection broken by frames |
| Metal | Thin muted frames, selective highlights at useful edges, subdued roof equipment |
| Asphalt | Charcoal with faint aggregate and slight patch repairs, subdued lane paint and crisp kerbs |
| Roofs | Parapets, restrained seams, service access, small vents, grouped HVAC or solar panels on selected roofs |
| Water | Deep muted blue-green, gentle broken highlights aligned with the bank and bridge lights |
| Soil and planting | Warm sandy earth, olive foliage, darker tree interiors and visible patches of ground |

Use proper texture scale. A road grain should never be the size of a tyre. Avoid high-frequency noise, mirrored dirt, repeating stains, obvious tiling and glossy plastic concrete. Use a shared atlas, trim strips and subtle per-building variation. Prefer original procedural materials or existing licensed project assets. Keep an asset provenance note for any external additions. No unauthorised downloads or new paid services.

## 5. Make the buildings feel inhabited

Break up the identical window grid. Use repeating structural bays with recessed glazing and slim frames. The tallest commercial building can use a curtain wall, the hospital should have horizontal ward bands, apartments can have shaded balconies, and homes should have smaller recessed openings. Give each building a base, occupied middle and a believable roof termination.

Use a deterministic occupancy mask drawn in groups. Light one conference room across several panes, leave a stairwell faintly lit and keep entire rooms dark. Give homes a warmer hue than offices. Use a few dim silhouettes of blinds or interior partitions in hero façades. A single light should read as coming from behind the glass. Do not build separate interiors or light sources per window.

The restored city must still have dark windows. The blackout should remove ordinary occupied lights while leaving the rescue cues visible. The first win restores the hospital corridor. The finale restores the far bank, foreground and street network. Tie these variations to the current district state, so replay remains deterministic.

## 6. Replace obvious miniature shortcuts

- Trees should have visible trunk taper, asymmetric canopies, irregular gaps and a darker underside. Use several reusable broad-canopy profiles inspired by southern African streets. Replace round green balls and yellow spikes. Avoid scattering identical trees at equal intervals.
- Vehicles need tyres touching the road, dark glass, clear front and rear shapes, restrained headlamps and shadows. Cars should turn with the road, ease to a stop and avoid intersections occupied by the bus. Keep traffic sparse.
- The bridge should have a deck with believable thickness, supported abutments, piers meeting water and cables anchored at both ends. Use broken reflections under lit fixtures. Avoid a second glowing network across the river.
- Reduce the visual weight of the front board edge. Let the outer streets end in a landscaped setback or embankment. Keep the footprint legible for AR placement without a thick plastic pedestal.
- Use small edge bevels only where they create a readable highlight. Remove heavy cartoon outlines and exaggerated chamfers. Avoid artificial tilt-shift blur, cinematic black bars, lens dirt, heavy fog and camera shake. The player's viewpoint determines perspective.

## 7. Keep the interaction unmistakable

Retain cyan for the live hand, violet for echoes and amber for actionable gaps. Keep the luminous signal above the architecture, preserve the visible hospital H and leave clear space around the fingers. Do not reduce hand readability to make the city more realistic. Keep the full completion caption inside the Preview, with headroom at the default angle. Preserve the mouse-input disclosure.

## 8. Test the result honestly

Profile a single visible Preview before and after, with matched settings. Compare startup, blackout, recording, three hands and restored idle. Target sustained 30 FPS where feasible. Investigate any repeatable regression beyond 5%. Remove costly reflections, tiny roof details and decorative effects before sacrificing the skyline, contact shadows, window depth or interaction responsiveness. Keep materials shared, combine static geometry by district and avoid per-window updates. Check for texture shimmer as the viewer moves.

Capture the hospital block, a typical street, bridge, default whole city, blackout, hospital win, three hands and final restoration. Include both Evening Room and the busy original room. Use a side view to prove depth and one normal gameplay capture to prove readability. Compare at equal framing. Judge whether an unfamiliar viewer could identify the hospital, follow the route and distinguish the two victories without captions. Revise the weakest visible detail and recapture. Keep improvements that survive normal viewing distance.

Run the existing logic tests and original LEAF scenarios, preserve the reported Skip Lesson failure until genuinely resolved, perform five complete Preview sessions and a final clean playthrough with diagnostics disabled. Never change gameplay rules or weaken a test to claim success. Record what was actually verified.

Save a new checkpoint and a separate devpost/media/realism/ folder. Export DEADZONE-Realism-Review.zip to Downloads containing matched comparisons, a genuine restoration clip where supported, performance results and an index. Preserve prior evidence. Report remaining visual compromises and any unverified checks. Stop adding decorative detail once the city reads convincingly from the player's actual view.
