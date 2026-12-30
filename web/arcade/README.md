# GlowMotion Arcade

Ten games for two light sticks, in four themes. Plain ES modules, no build step. Serve `web/` and open `/arcade/`.

| File | Contents |
|---|---|
| `js/kit.js` | Shared stage: renderer, themed materials and backdrop, particles, sticks, input, music clock, score |
| `js/themes.js` | Neon, Zen, Lantern and Deep Sea: palette, backdrop, blending and music |
| `js/games/*.js` | One file per game: `sky` (backdrop shader) and `make(k)` (rules). `auto()` is the built-in demo player |
| `js/main.js` | Menu, theme picker, instructions, HUD, results |
| `covers/` | Real gameplay pictures, made by `web/tools/arcade_covers.py`, which also measures flashing |

Links: `?theme=zen#lantern` opens a game in a theme, `&auto=1` lets the demo player run it.

To add a theme, add an entry in `themes.js` and make its covers. To add a game, add a file in `js/games/`, an entry in `GAMES` in `main.js`, and its covers.

Every game works with mouse, touch, keyboard and one hand; a game controller is supported but has not been tried on real hardware. Heart rate is simulated. Until the player says they take no medicine that lowers heart rate, the pace stays gentle.
