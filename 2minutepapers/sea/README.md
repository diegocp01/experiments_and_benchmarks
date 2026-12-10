# Sea and Shore — Three.js r187

![Waves break around the white house in the Sea and Shore simulation](readme-preview.jpg)

A cutaway block of sea running on a real-time GPU wave solver, in two landscapes: a **modern white house** the sea has started to take, and **coastal ruins**. A toggle at the top flips between them. The water never restarts: both shores run from the same swell and the same clock the whole time.

Open [the scene](http://127.0.0.1:8012/). Start the server from this folder if it is stopped:

```bash
python3 tests/serve.py
```

Everything runs locally; there are no runtime API calls or remote asset dependencies. The bundled coastal recordings were generated in the user’s ElevenLabs account with Sound Effects v3.

Both scenes have a pure white background. Click **Sound off** at the lower right to enable the water and wind; adjust the adjacent volume slider. Headphones bring out the stereo detail. Each shore has its own ambience, with gentle crossfades, seamless loops and a shared wind layer. Audio pauses with the simulation and while the tab is hidden.

Drag to orbit, scroll to zoom. **T** flips the landscape, **Space** pauses, **R** restores the camera. `?scene=ruins` opens on the ruins. Your orbit is kept across a flip; otherwise each landscape takes its own framing.

## The water

- **Bulk flow.** HLL shallow water at 720 Hz on 512 × 256 cells, with wetting and drying, an exact lake at rest and a mass ledger.
- **Dispersion.** A Madsen-Sørensen Boussinesq term solved by multigrid on a coarse grid, so long waves outrun short ones and wave groups form. It switches off where a wave breaks. The swell is an irregular spectrum with crossing directions.
- **Whitewater.** Up to a million foam and bubble particles ride the flow. They set how much foam there is; a bubble net carried by the flow gives it its crisp shape: thin veins where foam is sparse, a lace of bubbles where it is thick, blue creases between lit clumps.
- **Falling water.** Spray particles land and press on the water, make rings, throw up smaller droplets, add foam and wet the stone.
- **Light.** Caustics come from refracting a grid of sun rays through the live surface, drawn with the fold lines where rays cross. The floor web is held at focus by giving the ripples a fixed throw, an artistic exaggeration. Water colour comes from path length through the water, with bloom and a film curve on top.
- **The flood.** A low kerb around the house's floors keeps what the waves throw over it, so about 5 to 10 cm of water stands on the floors and runs in through the broken glass.

## The house

The terrace fire extinguishes when water or recorded splash contact reaches its burner. Its flame and amber illumination switch off together and stay off after the water recedes, including across landscape switches. Resetting the simulation starts a fresh fire only if the burner is dry. `tests/fire.html` checks dry, low-water, flooding, splash, persistence and reset cases on the GPU.

Laid out from the supplied top view, with its glass square to the waves. The block is cut shorter than the sea that feeds it, so the swell builds over a stretch hidden past its seaward face. Boulders are placed from measurements of the same image.

## Scope and checks

This is a **hybrid rendering simulation**. The water surface is a heightfield and cannot form a true overturning sheet. Spray mass is not exchanged with the bulk water. Foam shape, caustic focus, the flood's mirror and the rock runs are visual models driven by the flow, not derived physics.

The references are AI-generated and disagree with themselves: their perspective and house angle cannot all be true of one real block. The scene matches their layout, colours and character from one fixed camera, not pixel for pixel. See [results and comparison images](review/dispersive-sea/RESULTS.md).

Use `?debug=1` for live diagnostics, **D** for an explicit GPU snapshot and **H** to hide the overlay. `?still=1` disables wave forcing; `?paused=1` starts paused. `tests/verify.html` runs the physics checks, reloading between flat-bed and scene checks. `tests/contact.html` and `tests/optics.html` cover contact and optics.

Earlier versions are in `previous/`; the state before this pass is `previous/pre-dispersive-sea/`. The rejected volumetric experiment stays at `prototype-3d/`.

Official release: [Three.js r187](https://github.com/mrdoob/three.js/releases/tag/r187).

Audio provenance and generation prompts are in `assets/audio/PROVENANCE.md`. `tests/ambience.html` checks decoding, loop boundaries, scene switching, mute, volume and pause/resume in a real browser.
