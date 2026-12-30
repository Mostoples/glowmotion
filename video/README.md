# GlowMotion films
Rebuild, in this order (Python, Chrome, FFmpeg):
1. `python make_vo.py en-US-EmmaMultilingualNeural +9%` then `python schedule.py` (voice, subtitle cues, SRT)
2. `python make_music.py` (original synthesised score, sound design, stems in `audio/`, -14 LUFS master)
3. `python make_world.py` (patched snapshot of the website's 3D sea in `src/w/`)
4. `python cap_foot.py dance 155`, `dance_tall 95` (`web/play`), `run`, `run_tall`, `run_calm` (`web/run`): real captures into `src/assets/foot/`
5. `bash render.sh [showreel showreel_tall profile]` (frame-exact renders into `build/`); `python splice.py <name> a:b ...` re-renders frame ranges only
6. `python finish.py [name]` (mux, web versions, posters, QA numbers), `python textcheck.py` (lists all on-screen copy, flags component words)

Game footage: change `src/switch.js` only. Slot A = dance game with the coach (showreel 11.25-14.06 s, profile), slot B = Neon Run (showreel 14.06-16.9 s, drop on 15.0 s; null = slot A continues), B_calm = one Neon Run take for the profile card.
`finish.py` writes to `build/out/`. Copy the files here only after the checks pass. `archive/v2/` holds the previous approved cut.
Rule: no film shows the inside of the product or names a component. `src/kit.js` removes all internal parts from the scene. The v1 files in `archive/` break this rule: do not publish them.
