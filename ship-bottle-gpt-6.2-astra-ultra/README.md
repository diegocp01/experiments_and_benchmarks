# The Tempest

![A frigate sailing through a storm inside a glass bottle](render.jpg)

A three-masted frigate weathers a fourteen-second storm inside a corked glass bottle on a captain’s desk.

Run `npm start` from this folder and open the local URL printed in the terminal. The project uses Node.js and a WebGL 2 browser. Three.js is included, so the scene runs offline without an install step.

Drag to orbit through 360°, scroll to zoom, or use one finger to orbit and two to pinch. The camera eases back into its automatic orbit after four seconds of inactivity. With the canvas focused, the arrow keys orbit and the plus and minus keys zoom.

The ship, sails, rigging, bottle, ocean, cloud density, paper chart, wood grain, cork, and brass are generated in code. The glass refracts the rendered scene and reflects a cubemap captured from the procedural cabin. The same clock drives the wave field, hull motion, spray, rain, lightning, and candle.
