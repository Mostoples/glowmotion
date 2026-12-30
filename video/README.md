# GlowMotion films
Rebuild, in this order (Python, Chrome, FFmpeg):
1. `python make_vo.py en-US-EmmaMultilingualNeural +9%` then `python schedule.py` (voice, subtitle cues, SRT)
2. `python make_music.py` (original synthesised score, sound design, stems in `audio/`, -14 LUFS master)
3. `python make_world.py` (patched snapshot of the website's 3D sea in `src/w/`)
4. `python cap_foot.py game` and `game_tall` (real captures of `web/play`, into `src/assets/foot/`)
5. `bash render.sh [showreel showreel_tall profile]` (frame-exact renders into `build/`); `python splice.py <name> a:b ...` re-renders frame ranges only
6. `python finish.py [name]` (mux, web versions, posters, QA numbers), `python textcheck.py` (lists all on-screen copy, flags component words)

Game footage: change `src/switch.js` only. Slot A = dance game (showreel 13.1-16.9 s, profile "Move"), slot B = Neon Run (showreel 15.0-16.9 s; null = slot A continues).
Rule: no film shows the inside of the product or names a component. `src/kit.js` removes all internal parts from the scene. Files in `archive/` break this rule: do not publish.
