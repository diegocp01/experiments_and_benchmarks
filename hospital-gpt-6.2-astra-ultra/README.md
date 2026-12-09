# Night Shift

![Night Shift hospital cutaway with lit wards and a helicopter on the rooftop](render.jpg)

An interactive, procedural cross-section of a fictional city hospital at night.

Run `npm start` from this directory and open the local URL printed in the terminal. Node.js serves the included Three.js build. The scene runs offline in a WebGL 2 browser.

Drag to orbit through 360 degrees. Scroll or pinch to zoom. The camera resumes its slow orbit after four seconds without input. Use the view menu to visit individual rooms, the elevator, the parking garage, or the rooftop. Pause stops the animation and automatic orbit while preserving manual camera control. With the canvas focused, the arrow keys orbit and the plus and minus keys zoom.

The 72-second activity loop coordinates the emergency crew, stretcher, automatic entrance, helicopter, vehicles and elevator passengers. All geometry, markings, medical displays, materials and city scenery are built in JavaScript. The wet street uses a live planar reflection. Local shadowed lights, screen-space ambient occlusion and bloom finish the real-time image.

`render.jpg` is a path-traced still of the generated scene. Three.js is distributed under the MIT license in `vendor/THREE-LICENSE.txt`.
