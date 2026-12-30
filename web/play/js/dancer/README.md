# Dance coach "Nara" (web/play/js/dancer)

A human demonstrator who dances to the song and shows each swing. Plain ES module, no global state, no network except its GLB.

```js
import { createCoach } from './dancer/coach.js';
const coach = await createCoach({ THREE, quality: 'high' });   // 'high' | 'medium' | 'low'
scene.add(coach.group);                                        // 1 unit = 1 metre, feet at y = 0, faces +Z
coach.setChart(session.notes, song.bpm, song.id);              // notes: [{ beat, lane, state? }], lane 0 Left 1 Up 2 Right 3 Down
// every frame
coach.update(session.t, dt, { beat: session.beat, combo, energy, calm, seated, state });
```

| Member | Meaning |
|---|---|
| `createCoach({ THREE, quality, url?, stage?, GLTFLoader? })` | `url` overrides the GLB location, `stage: false` leaves out the round stage. Needs `three/addons/` in the import map (or pass `GLTFLoader`). |
| `coach.group` | Add to the scene; move and scale freely. `coach.stage` is the round stage, inside the group. |
| `coach.setChart(notes, bpm, trackId, { beats? })` | Builds the choreography. `trackId`: `calm`, `groove`, `bright`, `tutorial`. `beats` = song length in beats (default: last note + 4). Two notes on the same beat are a double: Left + Right opens both arms, Left + Up is left stick out and right stick up. Notes marked `state: 'skipped'` later are left out automatically. |
| `coach.update(songTime, dt, opts)` | `songTime` in seconds, beat 0 at 0. **Pass `opts.beat` when the tempo adapts**: it replaces `songTime * bpm / 60`. |
| `opts.combo` | Number. Bigger movement with a long combo, small celebration at 25, 50, 100, ... |
| `opts.energy` | 0..1, default 0.7. Size of the movement. |
| `opts.calm`, `opts.seated` | Booleans, blended in over about half a second. |
| `opts.oneHand` | `false`, `true` (= `'right'`) or `'left'` / `'right'`: side of the screen that keeps its stick. That stick then shows all four directions; the other arm dances lightly, without a stick. |
| `opts.state` | `'play'` (default), `'intro'` / `'idle'` (menu), `'pause'` (breathing), `'cooldown'` (stretch and breath), `'finale'`. |
| `opts.missStreak` | Optional. At 3 the coach makes a small encouraging gesture. Without it, a combo falling to 0 from 5 or more does the same. `coach.encourage()` triggers it by hand. |
| `coach.poseIcon(direction, { size?, mono?, oneHand? })` | SVG element of the hit pose, both sticks with ring marks. Direction `'left' 'up' 'right' 'down'` or lane 0..3, or an array for a double. `coach.poseIconSVG(...)` gives the string. |
| `coach.nextMove(beat)` | `{ note, direction, beats }` of the next swing. |
| `coach.setQuality(q)`, `coach.setDim(0..1)`, `coach.dispose()` | |
| `coach.placeFor(camera, { size?, foot?, x?, distance? })` | Places and scales the coach for any camera. Defaults: standing height 45% of the screen with feet at 62% (landscape), 30% and 57% (portrait), 20 units away. Call it after a resize or when the play camera has settled, not during camera shake. |
| `coach.view(aspect)` | `{ fov, position, target }` for a camera of its own (menu, results). |

Dance pose is a pure function of `beat` and the chart: seeking and frame-by-frame capture give the same result. Only the blends between states (pause, calm, combo gestures) use `dt`; `update(t, 0, opts)` jumps to the target state at once.

Two sticks, mirrored like a dance mirror: LEFT lane = stick on the left of the screen (cyan-led, one ring mark), RIGHT lane = stick on the right of the screen (magenta-led, two ring marks), UP and DOWN = both together. The hit pose lands exactly on the note.

## In the game scene
1440x900: `coach.placeFor(cam, { size: .45, foot: .62, distance: 20 })`. 390x844: `{ size: .30, foot: .57, distance: 20 }`. Raised sticks reach about 25% of the coach's height above the head, so keep the combo ring behind the coach, not in front of the face. Road and notes should draw over the stage: give them a higher `renderOrder` or keep them nearer to the camera than `distance`.
The coach has its own light rig in the shader: scene lights, fog and shadows do not affect it. Tone mapping and colour space follow the renderer (or OutputPass).

The face blinks and its smile grows with the combo, at the finale and with the encouraging gesture; nothing to call.

## Files
`choreo.js` beat to pose (pure), `moves.js` 16 base moves and the swing poses, `solver.js` IK and stick avoidance, `look.js` shaders and props, `icon.js` pictograms, `test.html` viewer (open `/play/js/dancer/test.html`), `test.mjs` numeric checks (`node web/play/js/dancer/test.mjs`).
Model: `3d/coach/make.sh <work folder>` rebuilds `assets/dancer/coach.glb` (signed distance fields, Blender decimation, weights). Original design, no downloaded model.
