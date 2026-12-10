# Marina Bay Sands

![Marina Bay Sands SkyPark infinity pool diorama at dusk](Marina%20Bay%20Sands.jpg)

A procedural WebGL 2 diorama of the SkyPark infinity pool at dusk. The waterfront uses a compressed miniature scale to bring the three hotel towers, skyline, ArtScience Museum, Singapore Flyer, and Helix Bridge into one view.

## Run

From this directory, run `npm start` and open the local address printed in the terminal. Node.js and npm are the only runtime tools. The Three.js library is bundled, so the scene runs offline.

## Explore

- Drag with a mouse or one finger to orbit through 360°. Scroll or pinch to zoom. Automatic orbit eases back in after 3.7 seconds of inactivity.
- Select **Pool edge** for the waterline or **Sky bar** to follow the guests and waiter. **Overview** restores the complete composition.
- The pause button controls the automatic camera. The water, people, boats, and dusk cycle keep moving. The camera starts paused if the browser requests reduced motion.
- Focus the 3D view and use the arrow keys to orbit or the plus and minus keys to zoom.

## Rendering

All geometry, foliage, people, surface textures, and the sky are generated locally. The pool combines directional waves, swimmer-driven ripples, a refracted mosaic floor, ray-density caustics, and a clipped mirror render of the actual rooftop. A curved spillway falls into an aerated catch channel in front of the laminated glass. The bay uses a separate directional wave spectrum and projects reflections from the nearby buildings and lamps. The supplied sea project informed the water optics.

The guests follow a 48-second seamless loop. A 144-second dusk cycle changes the sky, lighting and room occupancy lights. The three boats follow closed paths. The time in the upper right represents the scene's simulated local time.

For a reproducible lighting study, append `?still&t=15&view=pool` to the local address. Available views are `overview`, `pool`, and `bar`. The number is the animation time in seconds.

The accompanying [full-resolution render](Marina%20Bay%20Sands.jpg) was captured from the running scene. Three.js is distributed under the [MIT license](vendor/three/LICENSE).
