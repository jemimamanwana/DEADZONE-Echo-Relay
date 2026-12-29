# DEADZONE — Echo Relay
## Claude Code build assignment for Learn AR with SPECS

Run the plan-lens skill. Use this as my design input and proceed through implementation, testing, fixes and final verification in this session. I want a working Lens. Keep working after planning. Resolve routine design choices yourself. Collect any required human decisions early, respect explicit review steps and never invent a user reply. If a tool is blocked, finish independent work and leave precise recovery instructions.

### Start here

1. Confirm this is the intended new SPECS Base Template project. Check the open Lens Studio project via MCP, identify the .esproj, verify the CLAD plugin is available and check Git status. Do a harmless scene read before any scene edits. Keep work in this project. Preserve unrelated files. No publishing, external pushes, purchases, global configuration changes or permission bypasses.
2. Run the actual Devpost Learn planning workflow, including its preview constraints and design review. Preserve the generated documents under devpost/ at repository root. This file is input only. If missing, use the official project-local install command npx skills add challengepost/learn-specs --all -y and check discovery. If a restart is required, leave a resume note. Never fabricate planning output.
3. Build the new Lens through Snap CLAD and Lens Studio MCP. Use the installed version's supported APIs and examples. Use LEAF for suitable checks when available. Never substitute a website or pre-rendered sequence. If disconnected, diagnose, retry after a relevant fix, and document what is still blocked. Keep a short BUILD-STATUS.md updated after every milestone, including exact next action and last known working state.

### The experience

Pitch — A blackout has cut off a miniature city. Your only teammate is you, four seconds ago.

For curious students and puzzle players who want to feel how a broken link affects a network. In under a minute the player should discover that a route needs every link at once. This is a simplified simulation. No claim to measure real wireless signals.

The player looks down at a small city on their actual table. A luminous pulse runs from a power-backed communications hub through two relay sites to a hospital. A storm knocks out both relays. The pulse stops at the first gap. A tiny rooftop beacon keeps blinking at the hospital. No opening menu.

The player controls one live relay with one tracked hand. Lend that hand to the past, then work alongside it. Use a single active hand so anyone can play one-handed. A second detected hand must never silently switch the tracked identity or count as a second live relay.

* Teach by doing. First show one broken link. A ring above the rooftop invites the palm. “Hold here.” Hands stay comfortably above the table. Packets flow only through an occupied site. Withdrawing the hand breaks the route again. Keep this lesson short and skippable on replay.
* In the main challenge, show two gaps. “Leave an echo.” After a deliberate 0.4 s dwell over either site, start a four-second recording with a ring that fills in place. “Hold until the ring fills.” Capture actual movement, including small gestures and departures. Explain recording with a small distinct icon. Discard unusable recordings with under 1.5 s continuous occupancy and offer an immediate retry.
* At the end, a violet outline of the captured hand loops in the same physical spot. Show a brief time ripple, a dotted trail and a clear cue over the free site. “Now take the other relay.” The live hand can leave while the echo repeats. Let players see both hands at once. No camera video is stored. Clear in-memory samples on reset or exit.
* When both sites are occupied simultaneously for 1.25 s, latch restoration. A bright pulse crosses both hands, windows light up block by block, then the beacon becomes steady. “Hospital online.” Let the result breathe before offering Replay and, if implemented, Next. Provide an accessible re-record action throughout playback. Never require a pinch while holding a relay.
* After the core is stable, add a finale with three broken links and two echoes. Now even two real hands would be insufficient. Record the second echo on the existing loop boundary with a visible countdown, and replay both on the same clock. Make the final simultaneous connection with the live hand. Allow undo of the latest echo. Keep the two-site level playable independently. Cut the finale first if it compromises reliability.

### How it should look

A handcrafted tabletop diorama about 42 cm wide. Use a stable world or surface anchor supported in Preview. Keep labels above their objects and legible from a seated angle. Leave a clear sight line between the hands and the hospital. Use an asymmetric skyline, a slender mast, low houses, street lights and a recognizable hospital with a rooftop H. Graphite structures, warm windows, cyan live packets, dashed violet echoes, broken amber arcs for missing links. Distinguish states by motion and shape as well as colour. No full-screen HUD, stock dashboard, excessive bloom or dense text. Prefer original geometry built from a small set of reusable meshes. Pool particles. Keep visual feedback immediate. No external services or music needed.

### Implementation order

1. Prove the hardest interaction first in Preview. Place two rings, read a tracked palm, record it, replay an outline, and light the second ring with the live hand. Check that moving the viewpoint does not move the echo relative to the city. Use the simplest supported spatial placement. If Preview cannot simulate the input, expose an explicitly labelled Preview input adapter using supported controls. Feed the same simulation, never a scripted win. Keep real tracked input implemented separately and report its verification status.
2. Separate input sampling, anchor transforms, recording, network state and rendering. Capture palm position and available joint positions in city-local coordinates at 20 Hz, exactly 80 samples per four seconds. Use elapsed time and a fixed-step accumulator. Interpolate valid adjacent samples for rendering only. Never join missing samples or draw a streak across loop wrap. If joint tracking is limited, use an oriented translucent palm and wrist trail. No need for a photoreal hand.
3. Start with sites at local x = -12 and +12 cm, same height and depth, about 8 cm above the table. Initial capture radius 4 cm. Tune reach, visibility and jitter in Preview. One relay can occupy only one site. A missing sample cannot conduct. If anchor tracking is lost, suspend the challenge, clear the success timer and guide recovery. Avoid silently anchoring in a different place.
4. Use a simple graph with source, relay sites and destination. Disable broken vertices unless occupied. Compute reachability when occupancy changes. Animate only reachable segments, from source to destination. Each site should respond locally even if upstream is broken. Full connectivity requires a continuous 25 valid ticks at 20 Hz. Reset the streak on any break. Latch success exactly once until reset. Route choice and Dijkstra are optional only if there are genuinely different weighted paths.
5. Save and verify the playable loop before adding set dressing. Then polish the blackout, recording cue, ghost reveal and restoration. Check for compile errors, runtime warnings, duplicate event handlers and increasing object counts after replay. Fix and rerun. Preserve the last working version before risky changes.

### Acceptance tests

Write and run deterministic tests against the actual logic used by the Lens. Keep test fixtures out of the shipped scene. These are reference cases for the playback engine, independent of the recording quality check.

- Record 10 absent ticks, 50 ticks at left, then 20 absent. Replay a complete loop without a live hand. No win. On the next loop hold right for the first 10 ticks. Streak stays zero. Continue 24 ticks. Still no win. Miss one tick. Streak resets. Hold right 25 more ticks. Exactly one success. Removing both hands now preserves the result.
- Record right for 80 ticks. Live right for 80 ticks cannot win. Live left for 25 ticks wins. An all-missing echo never wins. At 4 cm radius, with echo left, a live hand at x = 7.9 cm misses right and x = 8 cm qualifies when height and depth match.
- Check repeat playback at different render rates, invalid recording retry, hand loss, re-record, reset during playback and five complete replays. Test the finale separately if present.
- In real Lens Studio Preview, verify the full experience, including loss, recovery, replay and a fresh project reopen if safe. Capture evidence where supported. Distinguish actual observations, simulated input, unit tests and unverified device behaviour. Never mark a manual step passed without observing it.

### Morning handoff

Write README.md with exact setup and controls, QA.md with evidence and remaining issues, and DEMO.md with a concise Devpost description and an under-110-second shot list. Open with the ghost and live hand completing a route, then show one uninterrupted real Preview run from blackout through recording to restoration. Explain why the echo stays in the world, show how a failed attempt recovers, and end on the city lighting up. Disclose simulated inputs. Leave a place for the creator's genuine learning reflection. Do not claim a video was recorded if it was not.

Review repository contents for the saved Lens project, devpost/ documents and required assets. Exclude secrets, caches and machine-specific data from any proposed commit. Finish with a concise status, verified results, unresolved blockers, and the exact first action to reproduce the best demo. If interrupted, read BUILD-STATUS.md and resume from the last verified milestone.
