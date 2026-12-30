<p align="center"><img src="brand/app-icon.png" width="96" alt=""></p>

# GlowMotion

**A light stick rhythm exergame with smartwatch monitoring and an AI assistant for relapse prevention in schizophrenia.**

[Website](https://glowmotion-id.web.app) · [Neon Run](https://glowmotion-id.web.app/run/) · [Rhythm game](https://glowmotion-id.web.app/play/) · [Arcade](https://glowmotion-id.web.app/arcade/) · [Companion app](https://glowmotion-id.web.app/app/)

![Glimo, the GlowMotion mascot](3d/renders/glimo_hero.png)

## Status

GlowMotion is a concept with a playable browser demo and simulation studies.

- It has not been tested with patients, and it is not a medical device.
- Heart rate, heart rate variability and all other health data in the demos are **simulated**.
- The results in the paper come from computer simulations.
- GlowMotion is an add-on to medication and psychiatric care, never a replacement. The assistant does not diagnose.

The project is under active development, so the code here can be ahead of the live site.

## What is here

| Folder | Contents |
|---|---|
| `web/` | Website |
| `web/run/` | Neon Run, a rhythm runner in a procedural neon city |
| `web/play/` | Rhythm game |
| `web/arcade/` | Arcade: ten short games in four themes (Neon, Zen, Lantern, Deep Sea) |
| `web/app/` | Companion app prototype |
| `paper/` | Paper (PDF), simulation models and checks |
| `figures/` | Paper figures and the simulation results in `data.json` |
| `3d/` | Mascot and product models, renders, printable STL and 3MF files, print guide |
| `print/` | Poster, brochure, stickers and keychain |
| `video/` | Showreel, company profile and vertical cut |
| `tools/` | Build scripts. Copy `team.example.json` to `team.json`, fill it in and run `python tools/fill_team.py` |
| `brand/` | Logo, colours, fonts and the shared effects engine |

## Run it locally

The site is static and needs no build step.

```bash
python web/tools/serve.py
```

Open http://127.0.0.1:8801/, or add `/run/`, `/play/`, `/arcade/` or `/app/`. A recent desktop or mobile browser with WebGL 2 is needed.

Large video working files and third-party logos are not in this repository, so the video and print builds cannot be fully reproduced from it.

## Comfort and safety

The website and all games have a Calm mode and a mute button. The games ask about medicines that lower heart rate before they start.

If you are in Indonesia and need someone to talk to, call **119 ext 8**. In an emergency, contact your local emergency service.

## Rights

No open-source licence has been chosen yet, so all rights are reserved for GlowMotion's own work. Third-party parts, such as three.js (MIT) and the fonts Unbounded and Plus Jakarta Sans (SIL Open Font License), keep their own licences.
