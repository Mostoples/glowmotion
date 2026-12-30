# GlowMotion companion app (`/app/`)

Static, installable web app. No build step, every path is relative, scope is this folder. All health data is simulated and labelled. State is kept only in `localStorage` (`glowmotion.app.v1`) on the device.

Serve `web/` over http with JavaScript sent as `text/javascript`, then open `/app/`. Three.js r170 (MIT) is vendored.

## Demo tour for video
Open `./?demo=1`. A hands-free tour runs once: Home, check-in, Biomarkers with chart scrub, Play with colour drag, Glimo score breakdown, Circle consent, back to Home. Same steps, data and timings every run. A soft circle shows each touch. Nothing is saved.

- `<html data-demo="running">` is set when the tour starts and `data-demo="done"` when it ends. Trim the recording to that window.
- Everything runs on `requestAnimationFrame`, `performance.now` and CSS animations, so real-time capture at 390x844 is the simplest route.
- Add `&hour=17` to fix the greeting and the last-24-hours axis, `&q=2` to lock full quality, `&loop=1` to repeat.
- Week and month labels follow the real calendar date.

| flag | effect |
|---|---|
| `?demo=1` | tour, in-memory demo profile |
| `?preview=1` | skips the introduction, in-memory demo profile, no tour |
| `?hour=0..23` | fixes the clock hour |
| `?q=0..2` | fixes the quality tier (otherwise it adapts to frame time) |
| `?nogl` | previews the fallback without WebGL |
| `#home` `#biomarkers` `#play` `#glimo` `#circle` | opens a tab |

## How it works
- `js/light.js`: one GLSL light. Panels are passed in as rounded rectangles, so refraction and rim light are computed in the shader. A luminance ceiling protects text contrast. The bar and sheets use `backdrop-filter`; Chromium also gets an SVG displacement lens on the bar.
- `js/data.js`: seeded data and the demonstration score, five signals at 0 to 20 points each.
- Score wording: "how different this week is from your usual", a conversation starter. The three bands share one colour because they are next steps, not danger levels. The limits note quotes AUROC 0.57 from `figures/data.json` (simulated).
- Tempo rule (`pace()` in `js/store.js`): a clinician limit gives adaptive tempo under that limit. Without one, only "no" to the heart-rate medicine question gives adaptive tempo. "Yes", "not sure" or no answer gives a gentle fixed tempo (Tidelight, 90 bpm).
- Link to the game: `../play/?track=calm|groove|bright&calm=0|1#tempo=fixed|adaptive&hrlimit=NNN`. The part after `#` stays in the browser. The game has to read it to apply it.
- `js/assistant.js`: fixed rules on the device, no AI model and no network. Crisis wording is checked first and always shows human help.
- Web Bluetooth (Play tab) reads the standard `heart_rate` service from a real watch after a tap. That reading is labelled live and is never stored. Needs https and a supporting browser.

## Screen sizes and full screen
- The app fills the window at every size: one column on phones and upright tablets, two columns from 720 px wide in landscape. The bottom bar stays on all of them.
- `js/full.js` turns on browser full screen at the first tap, click or key press, because browsers do not allow it on load. Leaving full screen is remembered. The button in the top bar (Settings on phones) switches it. iPhone browsers have no such function; installed to the home screen, the app opens without the browser.

## Effects (sound, wiggle, shake)
- `js/gmfx.js` is an unchanged copy of `brand/fx/gmfx.js`. Do not edit it here. `js/juice.js` holds the app's own rules and extras: tab splash, number shimmer, warp into the game.
- Full or Calm, and mute, sit in the top bar on every tab and share `localStorage` `gm.fx` with the site and game. Choosing Reduce motion also chooses Calm.
- Silent and still: urgent help, Reach out, sharing and score consent, medicine questions, finishing a check-in on a low day, and all of the Glimo tab while a help card is showing. The list is `QUIET` in `juice.js`, plus `hush()` in `main.js`.
- Shake moves `#main` only. The top bar, bottom bar and light stay in place.
- Off in `?demo=1` and `?preview=1`. Add `&fx=1` to a preview to see them.
