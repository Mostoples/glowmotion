# GlowMotion Play

Browser rhythm game that introduces GlowMotion: GlowStick Controller, smartwatch biomarkers (simulated), AI assistant Glimo.
Static files, no build step. Three.js 0.170.0 and the addons used are in `vendor/three` (MIT, see its LICENSE), so the game runs without internet.

## Run
`python web/play/tests/serve.py` then open http://localhost:8123/play/
(Plain `python -m http.server` can send `.js` as text/plain on Windows, which browsers refuse.)

## URL options (booth kiosk and video capture)
| Option | Effect |
|---|---|
| `?auto=1` | Autoplay. Shows results for 14 s, then starts the next track, forever. A key press or "Play now" opens the normal game. |
| `&track=calm` / `groove` / `bright` / `tutorial` | First track (default `groove`) |
| `&loop=0` | Stop on the result screen |
| `&clean=1` | Hide the demo chip and lane labels |
| `&effort=high` / `max` | Shows easing above 76% / cool-down above 85% of HRmax |
| `&calm=1` | Calm mode |
| `&quality=high` / `medium` / `low` | Fixed graphics tier (default: automatic) |
| `&view=dance` / `lane` | Dance view (large coach, move cards) or Lane view (light road, default) |
| `&seated=1` | Autoplay with the coach on a stool |
| `&manual=1` | No real-time loop: call `GlowPlay.step(1/60)` for each frame, then take a screenshot. Frame-exact capture, silent. |

Kiosk with sound: `chrome --kiosk --autoplay-policy=no-user-gesture-required "<url>/play/?auto=1"`.
Without that flag the demo runs silently and offers a "Turn on sound" button.

## Coach and views
Nara, the coach in `js/dancer/` (own README), dances the chart of the running session like a mirror. One switch, on the track list and in the pause menu:
- Lane view: light road ending at the coach's round stage. Coach 40% of the screen height (30% in portrait). Default for keys, touch and swipe.
- Dance view: coach 60% (42% in portrait), and "Next move" cards that reach the frame on the beat (`js/cards.js`). Default for phone motion. Taps count by screen quarter.
Both cameras look at the same stage (`layout()` in `js/scene.js`), so sizes are set there as fractions of the screen. Camera shake and lens push are cancelled for the coach, which stays still on screen. In Dance view the coach is dimmed by 28%, because its light top would otherwise pass the flash limit; run `tests/flash.py` for both views after changing coach colours, size or lighting.
If the coach model cannot be loaded, the game runs without it. Dance view then has no cards.
"Seated" (track list and Settings) puts the coach on a stool. The chart stays the same.

## Two sticks
Left lane = left stick (cyan, one ring mark), right lane = right stick (magenta, two ring marks), up and down = both. Two rings joined by a line are a double note: left and right at the same time (Groove and Bright, two in the tutorial, none in Calm).
- Keyboard: left hand D F (or A S), right hand J K. Arrow keys work alone. Touch: two thumbs.
- Phone motion and mouse: one device moves both sticks, so one swing counts for both notes of a double. The game cannot tell two hands apart there and shows no left/right result.
- "One hand" (track list and Settings): doubles become single notes that count twice, so the highest score stays the same.
- Future controllers: `GlowPlay.controller('left' | 'right', {x,y,z}, gravity)` takes one motion sample per hand (`HandInput` in `js/core.js`). Tested with synthetic samples only; no real controller has been connected.

## Effects
`js/gmfx.js` is an unchanged copy of `brand/fx/gmfx.js`; Calm and sound are shared with the rest of the site. Effects never change timing. `prefers-reduced-motion` turns Calm on.

## Recording
- One bar of count-in plus 0.25 s comes before beat 0. Beat 0 is at `0.25 + 240/BPM` s after the session starts (calm 2.92, groove 2.43, bright 2.15, tutorial 2.75).
- Track lengths: calm 74.7 s (90 BPM), groove 78.5 s (110), bright 76.2 s (126), tutorial 30 s (96). High and max effort slow the music, so use normal effort when you add the soundtrack afterwards.
- Soundtrack as WAV: `const b = await GlowPlay.renderTrack('bright')` returns a 48 kHz stereo Blob. Beat 0 is at 0.05 s. Run it without `manual=1`. It contains the music only, without effect sounds.
- `window` receives a `glowplay:end` event with the session summary. `GlowPlay.state` gives live values.

## What is simulated
Heart rate, HRV, sleep and steps are all simulated. Heart rate follows swing rate (and swing strength with phone motion) with shortened time constants, so one track shows the whole adaptation. The "Demo effort" control changes its target. Nothing leaves the device; age and medicine answers are not stored; settings and scores are in localStorage.

`assets/glimo.glb` is `3d/export/glimo.glb` optimised with gltf-transform (1.6 MB to 177 KB). If it fails to load, a procedural Glimo is used.

## Safety setup
Before the first track the game asks about medicine that lowers heart rate. "Yes" or "Not sure" without a clinician limit gives a gentle fixed tempo (85%), no adaptive tempo.
A clinician limit is the heart rate to stay below: the game pauses there, and the zone scales with it (easing starts at 89% of the limit). It can lower the age-based ceiling but never raise it. This "stay below" rule is stricter than the one in the paper's simulation, where the clinician's value stands for the maximum heart rate. The simulation results therefore do not describe this rule. These answers are kept in memory only, so each page load asks again (useful at a booth). Autoplay always shows a simulated example person aged 30; the tutorial does too until the question is answered.

### Settings from the companion app
The app opens the game with `?track=groove&calm=0#tempo=fixed&hrlimit=120`. The setup screen then opens first and says what came from the app.
- `tempo=fixed`: gentle fixed tempo, whatever is answered in the game.
- `hrlimit=70..200`: fills in and applies the clinician limit. An unreadable value gives gentle tempo.
- `tempo=adaptive` alone does not turn adaptive tempo on; the game still asks its medicine question. `&med=no|yes|unsure` passes an answered state (the app does not send it yet).
The values stay in the address and are not saved.

## Tests
`python tests/flash.py 16 24 lane` (or `dance`) counts luminance changes on the bright track from second 24 for 16 s, including small areas. Last result: at most 2 per second in both views.
`node --test tests/` runs the logic tests. `python tests/e2e.py` runs the browser tests (Playwright and Chrome; start the server first). Add an output folder and test names to run a part: `python tests/e2e.py out t_coach t_two`. Set `PORT` when the server does not run on 8123.
