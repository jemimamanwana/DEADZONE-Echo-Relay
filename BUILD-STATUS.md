# BUILD-STATUS: DEADZONE Echo Relay

**29 December 2026: development is frozen. This is the submission candidate, checkpoint 26.** All tests pass in Lens Studio Preview. Nothing has run on glasses. It is not submitted: the video and the personal parts of the write-up are still to be made.

## Which build to submit
**`26-DEADZONE-SUBMISSION-CANDIDATE`**, protected. Fallbacks, also protected: `25-2.0-playable`, then `22-steadier-lines-2.0-groundwork`.

## What the final pass changed
- Packets are larger and white with a tail, a red ring opens where the signal is lost, and the way round is one dashed amber line. Lines are slightly thicker, as in the approved prototype.
- Captions say that lightning caused the outage, that the violet hand is your past self, and that the damaged relay can't be repaired.
- *New outage* is the bright button after *Whole city online*.
- Finishing the lesson no longer plays the failure sound.
- The opening storm is one second longer, so its caption can be read.

Results and gaps: top of [QA.md](QA.md). Pictures: `devpost/media/submission/`. The clips are beside them on the creator's computer only.

## Next, for the creator
1. Finish the first lesson once with sound on. Audio playback was confirmed by the creator in an earlier build; the latest sound fix has not been heard.
2. Record the video: [DEMO.md](DEMO.md).
3. Fill in the bracketed parts of `devpost/submission-draft.md` in your own words, and check the Devpost rules and deadline.
4. Give the word to publish the repository, and choose a licence for it if others may reuse the code.

## If the city's shape changes
Rebake the light, or a test fails: `node --experimental-strip-types --import ./tests/resolve.mjs tools/bake-light.mts`. The shader is edited in `tools/shader/city.glsl`, then `python tools/make-shader.py`.

## Before submitting
`Assets/Profiling`, `Assets/LeafTests`, `Leaf.lspkg` and `Bitmoji 3D.lsc` are test tools the scene does not use. **Decided 29 December: they stay.** Removing them has caused compilation problems before.

If Lens Studio calls return `InvalidHTTPResponse`, suspect Avast Web Shield. The commands still run; only the reply is lost.

## Checkpoints (local only)
`26-DEADZONE-SUBMISSION-CANDIDATE` is now, and must not change. `25-2.0-playable` is the build before the final polish, and must not change. `24-2.0-levels-playable` and `23-2.0-development-start` are steps on the way. `22-steadier-lines-2.0-groundwork` is the submission fallback and must not change. `21-realism-verified-in-preview` is the stable reference and must not change. `19-grand-city-clean-run-not-done` is the city before the realism pass. `17-pre-grand-city` is the original city.

## Accounts
Nothing built so far needs sign-in. Not attempted, and may need an account: sending to glasses and publishing.

## Repository
A local Git repository holds the project. It has no remote and nothing was published. Every commit was scanned for credentials and personal data. A clean clone passes the 108 logic tests and compiles, using Lens Studio's own type declarations. Not yet done: opening a clean clone in Lens Studio itself. `.gitignore` leaves out the local MCP configs (they hold an access token), key files, caches, checkpoints, review packages and working captures.
