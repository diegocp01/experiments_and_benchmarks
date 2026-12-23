# Credits: visual targets and generated 2D art

Covers `refs/targets/`, `assets-src/art/` and everything derived from them in `public/assets/art/`.
All pictures were generated locally on this Mac. No online generation service, account or API key was used.

## Image models

| Model | Used for | Licence | Weights downloaded from | Revision |
|---|---|---|---|---|
| Z-Image-Turbo (Tongyi-MAI, Alibaba) | all final visual targets and most game art | Apache-2.0 | `huggingface.co/mflux-community/z-image-turbo-mflux-q4` (4-bit conversion of `Tongyi-MAI/Z-Image-Turbo`, Apache-2.0) | `f427e257d8e6ffa03edd4d9ac554a05809da456c` |
| FLUX.2 [klein] 4B (Black Forest Labs) | composition drafts, some textures | Apache-2.0 | `huggingface.co/mflux-community/flux2-klein-4b-mflux-q4` (4-bit conversion of `black-forest-labs/FLUX.2-klein-4B`, Apache-2.0) | `794cd159538149ad9830848508c31f0ea7088e58` |

Only the 4B version of FLUX.2 [klein] is Apache-2.0. The 9B version has a non-commercial licence and was not used.
Neither licence places a claim on generated pictures. The weights stay in `tools/models/` and are not part of the game.

## Software

| Package | Version | Licence | Used for |
|---|---|---|---|
| mflux | 0.25.0 | MIT | runs the models on Apple Silicon |
| MLX | 0.32.5 | MIT | array framework below mflux |
| Pillow, NumPy, OpenCV | see `tools/env/art` | MIT-CMU, BSD-3-Clause, Apache-2.0 | layouts, retouching, contact sheet |

## Geographic data behind the layouts

Several targets start from a rough render of the real place, which the image model then turned into a photograph.
The pictures therefore contain shapes derived from these sources:

| Source | Used in | Licence and attribution |
|---|---|---|
| IGN LiDAR HD (surface model) and BD ORTHO (aerial photograph) | 01, 03, 04, 07, 10 | Licence Ouverte / Etalab 2.0: "Source: IGN" |
| Circuit line and widths from this project's geo module (`geo/out/track.npz`), which uses OpenStreetMap roads | 01, 03, 04, 07, 10 | ODbL 1.0: "(c) OpenStreetMap contributors". Other inputs of that file: see the geo module's credits |

## Content notes

- Cars, liveries, helmets and numbers are the fictional ones of this game. No real team, driver, sponsor, watch or champagne brand was requested.
- Every person is synthetic. No photograph of a real person was used as input.
- Real buildings (Casino de Monte-Carlo, Hotel de Paris, Sainte-Devote chapel) appear as the model imagines them, not as survey-accurate copies.
