# GlowMotion 3D

Design renders of a concept. No physical prototype exists. In `system.png` and `scene_stick_dark.png` the watch is drawn 1.68x larger for legibility.

- `renders/` stills (transparent PNG, plus two 3840x2160 scenes)
- `anim/` 1920x1080, 30 fps, H.264, no audio: `stick_spin` 5 s (loops), `glimo_wave` 4 s (loops), `stick_explode` 4 s
- `export/` GLB for the web, real size in metres, Y up, front = +Z
- `print/` STL / 3MF and `PRINT_GUIDE.md`
- `src/` everything needed to rebuild

## Rebuild
Needs Blender 5.2, ffmpeg and Python 3.12 with `numpy scipy scikit-image opencv-python pillow manifold3d trimesh`. Run from `src/` in Git Bash. Use one Blender process at a time.
```
export GM_WORK=C:/path/to/work            # temporary data, outside the project
python textures.py $GM_WORK/tex
python glimo_sdf.py $GM_WORK/glimo.npz
B="python bl.py -P"                       # or: blender -b -P (bl.py works around a drive that hangs Blender at start)
$B render.py -- final $GM_WORK/raw stick_hero system      # any shot function in render.py; "draft" = quick
python post.py $GM_WORK/raw ../renders stick_hero system  # adds the glow
$B render.py -- final $GM_WORK/raw anim_spin              # also anim_explode, anim_wave
python anim_encode.py $GM_WORK/raw ../anim stick_spin     # also stick_explode, glimo_wave
$B export_glb.py -- ../export
python glb_info.py ../export/*.glb                        # material / emission table
python print3d.py ../print $GM_WORK statue keychain logo
python keychain_colour.py ../print $GM_WORK               # before rendering "keychain"
```
Create `$GM_WORK/raw` first. Animation frames that already exist are skipped, so an interrupted run resumes; delete them after a scene change.

## GLB materials that emit
Factors are linear RGB, strength 1. "tex" = multiplied by an emissive texture. Every material not listed has emission 0.

| File | Material | emissiveFactor |
|---|---|---|
| glimo | `ant_glow` (antenna balls) | 1, 0.468, 0.040 |
| glimo | `glimo_tummy` | 1, 1, 1 + tex |
| glimo, glowstick | `tube` (light tube) | 1, 1, 1 + tex |
| glowstick, dock | `cyan_glow` (collar ring, status LEDs, dock ring) | 0.036, 0.807, 1 |
| glowstick | `pink_glow` (button ring) | 1, 0.114, 0.552 |
| glowstick | `led_0` ... `led_15` (LED core, inside the tube) | gradient 0.020, 0.644, 1 to 1, 0.031, 0.376 |
| watch | `watch_ui` (screen) | 1, 1, 1 + tex |

Not emitting:
- glimo: `glimo_skin`, `glimo_eyes`, `glint`, `glimo_face`, `cheeks`, `smile`, `chrome`, `cyan_glow` (plain cyan collar in this file), `shell_grey`, `rubber`, `wing`
- glowstick: `cell`, `wrap`, `w#d23a55`, `w#17171f`, `chrome`, `button_black`, `shell_grey`, `gold`, `alu`, `white_pl`, `strip`, `rubber`, `pcb`, `pcb2`, `chip`, `steel`, `ind`, `smd1`
- dock: `dock_black`, `rubber`, `gold`
- watch: `watch_metal`, `watch_glass`, `strap`

Earlier exports gave every material full emission; a load-time workaround for that is no longer needed. `chrome` and `watch_metal` need an environment map to look metallic.
