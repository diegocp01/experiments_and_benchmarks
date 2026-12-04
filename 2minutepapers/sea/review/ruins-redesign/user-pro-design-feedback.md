**Yes, especially the ruins.** I would give the location a much stronger architectural identity, improve the water’s clarity, and make the interaction between water and stone more convincing.

Looking at your screenshots and the attached code, the biggest visual problems are that **the architecture looks newly constructed, the rocks have very similar surface detail, and the water sometimes reads as a dark, reflective sheet covered in white ribbons.** The physics also has a specific limitation that affects how realistic the breaking waves can become.

## 1. Make the ruins feel like an actual place

My preferred direction would be **an abandoned coastal stairway leading to the remains of a stone terrace or small sanctuary**. That fits your existing curved staircase, columns, and rocky shoreline.

Right now, the code constructs the columns from regular cylinders with perfectly flat caps, and the staircase uses box-shaped steps with smooth, continuous concrete walls. That explains why the architecture feels pristine. shore.js[Source: shore.js](sandbox:/workspace/scratch/c0d6becbd7d0/upload/shore.js)

Here is what I would change:

| Element | Enhancement |
|---|---|
| **Columns** | Give them different broken silhouettes: one tall remnant, one short stump, one with a diagonal fracture, and a fallen section partly buried in sand. |
| **Staircase** | Preserve the curve, add worn tread edges, damage a few corners, and let sand accumulate on the lowest steps. |
| **Side walls** | Build visible stone courses with joints, missing blocks, and fractured ends. |
| **Top of the stairs** | Add a small ruined landing or partial retaining wall, giving the staircase a clear destination. |
| **Rubble** | Place fragments beneath damaged structures so the collapse looks plausible. |
| **Weathering** | Add restrained salt staining, darker damp stone, and patches of algae near the waterline. |

**The largest improvement would come from the shapes and construction details.** A broken column should have a visibly fractured top and exposed interior. Surface cracks alone will have little effect on its silhouette.

I would also avoid damaging everything equally. A mostly intact staircase with a few strongly weathered sections will give the eye clearer features to recognize.

## 2. Make the water look clearer and less metallic

A significant part of the water’s appearance comes from the shader.

Your current water absorbs light very quickly, with very little light scattered back through it. Its reflections come from a gray studio environment that does not include the surrounding rocks or architecture. Together, those choices help explain the nearly black body and broad silver highlights. water-optics.js[Source: water-optics.js](sandbox:/workspace/scratch/c0d6becbd7d0/upload/water-optics.js)

I would aim for:

- **Readable shallows:** submerged sand, rock edges, and column bases should remain visible where the water is thin.
- **A gradual depth transition:** clearer blue-green water near shore, becoming darker farther out.
- **A consistent reflection environment:** the water’s reflected light should match the lighting of the beach.
- **More separation between water and foam:** leave visible patches of clear water around and between the whitewater.

This would make it much easier to understand the surface shape and see how deep the water is. Simply making everything brighter or more turquoise would lose that distinction.

The broad highlights can remain, but they should help describe the waves without dominating the entire surface.

## 3. Improve the contact between water, rocks, and ruins

**This is probably the most valuable area for making the whole scene feel physically connected.**

I would want the viewer to clearly see a sequence:

1. A wave rises against a rock or column.
2. Water splits around its sides.
3. Foam concentrates at the impact.
4. Thin trails follow the returning flow.
5. The exposed stone and sand remain visibly wet.

Your implementation already transports and fades foam. However, its strongest impact source depends on water speed and terrain steepness, without directly checking whether the flow is moving into the obstacle. That is a useful approximation, but it can generate whitewater in places that are less convincing. water-transport.js[Source: water-transport.js](sandbox:/workspace/scratch/c0d6becbd7d0/upload/water-transport.js)

I would improve three things:

**Foam placement.** Concentrate dense whitewater at actual impact fronts and breaking crests. Let sheltered pockets stay relatively clear, with thinner residual foam drifting through them.

**Foam shape.** The current foam textures are stretched in one direction before the flow deforms them further. That is a plausible contributor to the long white strings in the screenshots. Use more irregular patches, holes, and clusters, while preserving streaks where the flow warrants them. water.js[Source: water.js](sandbox:/workspace/scratch/c0d6becbd7d0/upload/water.js)

**Wet materials.** The existing stone material gets darker when wet, but its roughness stays the same. Newly wetted rock should also develop a restrained sheen. Wetness on vertical surfaces should follow the height actually reached by water and spray, then fade as the surface dries.

These changes would help the water feel as though it is touching and affecting the environment.

## 4. The water physics has a real ceiling

The code uses a **shallow-water heightfield**: at every horizontal location, it stores one water depth and two horizontal flow components. It can simulate surging, retreating water, shallow wave fronts, and flow around obstacles. swe.js[Source: swe.js](sandbox:/workspace/scratch/c0d6becbd7d0/upload/swe.js)

But a curling wave needs water above an air pocket, with more water underneath. A single height value cannot describe that shape. The same limitation affects detached sheets of water and substantial three-dimensional splashes. This is a known limitation of pure heightfield simulations. [matthias-research.github.io](https://matthias-research.github.io/pages/publications/breakingWaves.pdf?utm_source=chatgpt.com)

**Increasing resolution will not remove that limitation.**

For your scene, there are two sensible upgrade paths:

| Goal | Suitable approach |
|---|---|
| **A convincing interactive scene with better-looking breakers** | Extend the heightfield with localized breaking-wave sheets and improved splash effects. This is an established visual approximation. |
| **Physically richer curling waves and impacts around the ruins** | Prototype a small three-dimensional fluid region around the main breaking area, coupled to the existing water outside it. This is a substantial engineering change that needs performance testing. |

Research has demonstrated the first approach by detecting steep wave fronts and generating connected particle sheets that fall back onto the water surface. It improves the appearance of breaking waves while retaining the heightfield underneath. [matthias-research.github.io](https://matthias-research.github.io/pages/publications/breakingWaves.pdf?utm_source=chatgpt.com)

My recommendation would be to **prototype one convincing wave hitting one major rock or broken column** before expanding the more expensive simulation across the scene. That gives you a clear standard for whether the physics upgrade is worthwhile.

### One important connection to your ruins

The current collision system records the highest solid surface at each horizontal position. Consequently, **a stone arch over the water would become a solid obstruction in the simulation**, even though you could see an opening underneath it. The same issue applies to gaps beneath overhanging rocks or fallen columns. collision.js[Source: collision.js](sandbox:/workspace/scratch/c0d6becbd7d0/upload/collision.js)

You can create much richer ruins with the current system, but water flowing beneath overhead geometry needs a different collision and fluid representation.

## 5. Give the landscape clearer shapes and better lighting

The rock pile currently has a lot of similarly strong texture. I would organize it around **a few dominant boulders, smaller supporting rocks, and two or three clearly visible water channels**.

One sheltered pool behind a large rock would be especially useful. It would create a calmer area where the viewer could see depth, submerged stone, and lingering foam. That would make the more energetic water nearby easier to appreciate.

For the overall look, I would use:

- Warm, weathered limestone for the ruins.
- Slightly cooler rocks with less uniform crack detail.
- Pale dry sand transitioning into darker damp sand.
- A lighter, softer cast shadow beneath the cutaway.
- Strong contact shadows where stones and masonry meet.

In your screenshots, the large dark shadow occupies a lot of visual attention, while the stairs, rocks, sand, and background sit close together in color. Better separation would make the scene easier to read without adding more objects.

## What I would prioritize

**First:** water transmission, foam patterns, and wet stone response. These directly address the dark, stringy appearance.

**Second:** rebuild the architectural silhouettes, especially the columns, stair walls, and the landing at the top.

**Third:** arrange the rocks into readable flow channels and refine lighting.

**Fourth:** prototype the breaking-wave upgrade once the existing water is visually clear enough to judge its motion.

The next version I would aim for is **a weathered stone stairway above a partially submerged ruined terrace, with one clear wave impact, water splitting through rock channels, and retreating foam revealing wet sand and broken masonry.** That would give both the setting and the simulation a much stronger focal point.

*This assessment is based on the screenshots and source code; I have not measured the animation’s motion, stability, or frame rate.*