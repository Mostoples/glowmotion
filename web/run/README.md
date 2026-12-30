# GlowMotion: Neon Run

Rhythm runner in a procedural neon city, for the GlowStick Controllers. The runner carries two sticks, cyan-led with one ring mark on the left and magenta-led with two on the right. Static files, no build step, works without internet. Three.js r170 is loaded from `../vendor/three` (MIT).

Nothing chases the player and a run never ends early: a stumble only dims the light for a moment. Heart rate, HRV and zones are **simulated**.

## Run
`python web/run/tests/serve.py`, then open http://localhost:8157/run/ (plain `http.server` can send `.js` with the wrong type on Windows).

## Controls
| | Move | Strike in place |
|---|---|---|
| Keyboard | arrows or WASD | F left, J right, Space both |
| Touch | swipe | tap the left or right side, or both |
| Phone motion | swing (Settings, asks permission). One phone moves both sticks on screen | collected automatically |
| Game controller | stick, D-pad, A/B | shoulder buttons |

`NeonRun.controller(hand, dir)` is the entry point for the real sticks: hand 0 left or 1 right, `dir` `'left' 'right' 'up' 'down'` or `null` for a strike.
Options: One hand (one stick, same maximum score), Seated (counts slightly less effort in the simulated heart rate; the road is the same), Calm (gentle speed, soft score without drops, no shake, zooms or particles). Calm and mute use the shared `gm.fx` setting.

## URL options
| Option | Effect |
|---|---|
| `?auto=1` | Autoplay, repeats forever. `&loop=0` stops at the summary, `&clean=1` hides the demo bar, `&seed=7` fixes the road |
| `&mode=endless`, `tutorial`, `menu` | Start mode (`menu` keeps the city flyover) |
| `&calm=1`, `&effort=high` / `max` | Calm mode; easing above 76%, cool-down walk above 85% |
| `&quality=high` / `medium` / `low` | Fixed graphics tier (default: automatic) |
| `?capture&auto=1` | Frame-exact capture, silent. `NeonRun.step(1/60)` draws the next frame, `NeonRun.seek(beat)` jumps ahead. `&hud=0&clean=1` hides the HUD |
| `#tempo=fixed&hrlimit=120` | Settings from the companion app, as in web/play |

## Soundtrack for video
`const b = await NeonRun.renderScore('full'); NeonRun.toWav(b)` gives a 48 kHz stereo WAV (`'calm'` too). Beat 0 is at `b.lead` seconds. In capture mode beat 0 is at `4 * 60/BPM + 0.5` s. Drops: beat 64 and 176 at 140 BPM. Do not use `effort=max` with it.

## Files
`bank.js` sound synthesis, `music.js` arrangement, mix and effects, `limiter.worklet.js`, `course.js` obstacles on the beat, `engine.js` timing, scoring, adaptation (no DOM), `city.js` streaming city, `gfx.js` shared shaders and post, `runner.js` motion and IK, `figure.js` runner model, `props.js` road objects, `world.js` camera and districts, `main.js` screens and input. `core.js` and `gmfx.js` are copies from web/play and brand/fx. `assets/runner.glb` is the project's own figure (3d/coach); if it is missing a simpler built-in runner is used.

## Safety
Same rules as web/play: question about heart-rate-lowering medicine, optional clinician limit (stay below), easing above 76%, cool-down walk above 85% or the limit. Answers stay in memory only. Scores and settings are in localStorage.
Luminance (`tests/flash.py`, two drops, the lane and calm): no opposing changes of 10% for the whole picture. Small patches (2.5% of the picture) reach up to 5 per second where bright objects move past; about 30% of patches go above 2 during a drop. That is under the three-flash limit of WCAG 2.3.1 but above the project target of 2. Calm stays at or below 2 in 98% of patches.

## Tests
`node --test tests/` (road, fairness, scoring, heart rate). With the server running: `python tests/e2e.py ui|touch|auto|calmauto|miss`, `python tests/audio.py full|calm`, `python tests/flash.py 57 11`, `python tests/shot.py`, `python tests/runner.py`.

Glimo (`assets/glimo.mesh`) is baked from `3d/export/glimo.glb` with `python tests/make_glimo.py`; run it again when the model changes.
