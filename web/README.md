# GlowMotion site

Static, no build step, every path relative. Three.js r170 is vendored in `vendor/three` (MIT). Serve over http, because browsers block ES modules on `file://` (you then get the still fallback):

    python web/tools/serve.py 8801      # http://localhost:8801/ (sets the right MIME types on Windows)

`web/play/` is the game and belongs to another agent.

## Recording deterministic frames (video agent)
Open `index.html?capture`. The clock is frozen, adaptive quality is off, the loader is hidden, and each call draws one finished frame before it returns. The FX layer is not loaded, so there is no sound, shake or HUD. The same arguments give the same frame (measured: at most 1/255 rounding difference in about 0.002% of pixels).

```js
await window.__gm.ready;                 // resolves when shaders are compiled
__gm.seek(p, t);                         // p 0..1 = whole cinematic story, t = seconds on the world clock
__gm.act('swing', 0.5, t);               // or: act name, position 0..1 inside the act, seconds
__gm.set({ ui:false });                  // hide all HTML (true shows it again)
__gm.set({ nav:false });                 // hide only the navigation
__gm.set({ fx:{ rings:[[12,1]], split:.6 } }); // optional FX still: sea rings [radius, strength], chromatic split; fx:null clears
__gm.acts;                               // ['hero','problem','raise','swing','measure','understand','reach','dawn']
```
Film loop: for frame `i` at 60 fps call `seek(path(i), i/60)`, then take a page screenshot. Move `t` forward by `1/fps` for real-time motion of sea, crowd and beat (84 bpm).

URL form for single stills: `?capture&p=0.42&t=12`, or `?capture&act=raise&l=0.6&t=12`. Add `&ui=0` for a clean plate.

| flag | effect |
|---|---|
| `?capture` | frozen clock, fixed quality, `__gm` control |
| `?tier=0..3` | force a quality tier (3 is best) |
| `?reduced` | preview reduced-motion mode |
| `?nogl` | preview the no-WebGL fallback |
| `?fps` | frame meter |

## Assets from other folders
Run `python web/tools/sync_assets.py` whenever the 3D or app agents finish, and once more before deploy. It copies the app screenshots and 3D renders as WebP, rewrites `js/gallery.js`, and lists missing downloads and films. Until then the site uses clean stand-ins. Put films in `web/media/` and PDFs plus the STL in `web/downloads/` with the names used in `index.html`.

Glimo's web model is a 1 MB version of `3d/export/glimo.glb`. If the source changes, rebuild it:

    npx @gltf-transform/cli@4 quantize 3d/export/glimo.glb tmp.glb
    npx @gltf-transform/cli@4 simplify tmp.glb web/assets/models/glimo.glb --ratio 0.6 --error 0.0005

## Second game (Neon Run)
`js/games.js` holds one constant, `TWO_GAMES`. While it is `false` the page has no "Two games" section and no link to `./run/`. `sync_assets.py` turns it on when `web/run/READY.txt` exists (or set it to `true` by hand; a later sync keeps it on). Card pictures come from `web/play/shots/` and `web/run/shots/`: `cover.png` first, otherwise the first landscape image.

## Brightness rule
The beat swells once every two beats and is carried by colour, size and position. On the live page brightness follows the scroll at a limited rate. Calm lowers it further. Check with `python web/tools/flash_check.py --root web --mode full` (at most 2 changes a second at rest and on the beat); `--still` shows that what remains during scrolling is movement.

## How it is built
| file | role |
|---|---|
| `js/story.js` | the whole film as pure functions: value tracks, wide and tall camera paths, beat |
| `js/shaders.js` | GLSL: sky (simplex FBM, domain warp), Gerstner sea with planar reflection and Fresnel, Voronoi caustics, stone, crowd, frosted tube, trail, raymarched mist, ACES and grain |
| `js/world.js` | scene, reflection pass, mist pass, bloom, quality tiers |
| `js/models.js` | procedural controller, dock, watch (1 unit = 100 mm); loads and re-lights Glimo from `assets/models/glimo.glb` |
| `js/gmfx.js`, `js/fxlayer.js` | shared feedback engine (unchanged copy of `brand/fx/gmfx.js`) and the site's Full / Calm layer: sounds, shake, energy rings, trail, shimmer, warp |
| `js/ews.js`, `js/chat.js`, `js/audio.js` | simulated score, rule-based assistant, generated ambience |

The score only shows how different a week is from the person's usual. It does not predict relapse (simulated AUROC 0.57), and bands change the suggested next step, not a danger level, so no band uses an alarm colour. It uses five equal weights and personal deviations clipped at 3 SD, as in `paper/model/ews.py`, with simplified display scaling for the demo. HRmax is 208 - 0.7 x age, as in `paper/model/hr.py`.
