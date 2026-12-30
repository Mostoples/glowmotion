# GlowMotion: 3D print guide

**Status:** the files were checked digitally (watertight, one solid, size, base, wall thickness). **No slicer was run and nothing has been printed yet.** Settings are starting points and material figures are calculated from the mesh. Preview the toolpaths in your own slicer first.

| File | Size X x Y x Z (mm) | Solid volume | Estimated PLA |
|---|---|---|---|
| `glimo_statue_100mm.stl` (one colour) | 79.1 x 69.3 x 100.0 | 138.0 cm3 | about 60-75 g plus 10-20 g support |
| `glimo_statue_100mm_multicolour.3mf` (11 coloured parts) | same | same | same, plus purge waste |
| `statue_colours/*.stl` (the same 11 parts) | same | same | same |
| `glimo_keychain_45mm.stl` | 39.0 x 47.3 x 8.1 (loop included) | 6.5 cm3 | about 8 g, solid |
| `glowmotion_logo_keychain.stl` | 47.1 x 53.7 x 4.8 (loop included) | 6.3 cm3 | about 8 g, solid |

Units are millimetres. Do not rescale: the 5 mm holes and wall sizes depend on it.

## Settings (FDM, 0.4 mm nozzle)
| | Statue | Keychains |
|---|---|---|
| Material | PLA or PLA+ | PETG (tougher), or PLA |
| Layer height | 0.16 mm (0.12 mm for a finer face) | 0.12-0.16 mm |
| Walls | 3 (1.2 mm) | 4 |
| Top / bottom layers | 5 / 4 | 5 / 5 |
| Infill | 15 % gyroid | 100 % |
| Supports | Tree, touching build plate where possible, 45 deg | None |
| Brim | Not needed on a clean plate | 3 mm if corners lift |
| Outer wall speed | 40-60 mm/s | 40-60 mm/s |

## Orientation and supports
- **Statue:** upright on its disc base (34 cm2 contact; the centre of mass is over the base). About 17 cm2 of surface hangs steeper than 45 deg: under the head, arms, hands, wings and the end of the controller. These need tree supports. The antennae slope outwards: support the balls as well.
- **Fragile while removing supports:** antennae, wing tips and the light tube. Cut supports away; do not pull on these parts.
- **Keychains:** flat back on the plate, face up. No overhang above 45 deg.
- **Raised "GlowMotion":** 7.3 mm high, 1.3 mm proud, strokes about 2 mm (thinnest about 1.5 mm). Keep the seam at the back of the base.

## Resin (SLA) alternative
Print the keychains solid. Hollow the statue to a 2.5 mm wall and add two 3.5 mm drain holes under the base; the supplied file is solid (about 150 g of resin). Tilt 30-45 deg and support from behind.

## Colour
- **Multi-filament printer:** open the `.3mf` as one object with 11 parts and give each part a filament. If your slicer ignores the 3MF colours, import all files in `statue_colours/` together and choose "load as a single object with multiple parts". Do not move them separately: they share one origin and fit without gaps.
- **Four filaments only:** violet (`body_violet`, `base_ink`), white (`face_lilac`, `handle_grey`), amber (`glow_amber`), cyan (`wings_cyan`, `collar_cyan`). Paint eyes, smile, cheeks, grip and tube.
- **Lettering** is the same dark colour as the base and reads by relief only; for more contrast, dry-brush the letters.
- **One filament:** print the single STL and paint with acrylics. Shallow grooves around the face and tummy guide the brush.
- **Keychains:** change filament at a height of 3.2 mm (Glimo) or 3.0 mm (logo) for a contrasting back plate.

| Part | Colour | Part | Colour |
|---|---|---|---|
| body_violet | #4A35A0 | tube_magenta | #FF4FC8 |
| base_ink | #1E183C | collar_cyan | #4FE3FF |
| face_lilac | #E1D6FF | handle_grey | #CFD0DA |
| glow_amber | #FFC24B | grip_black | #181820 |
| wings_cyan | #6EBEFF | eyes_smile_dark | #140C2E |
| cheeks_pink | #FF86BD | | |

## Keychain hardware
The 5 mm hole has 3 mm of material around it. Use a 6-8 mm jump ring of 1.0-1.5 mm wire, then a 20-25 mm split ring. The keychains are small parts: not suitable for children under 3.
