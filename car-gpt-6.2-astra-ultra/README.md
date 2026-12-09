# Nightshift Motor Works

![Nightshift Motor Works car factory diorama at night](render.jpg)

An interactive, procedurally modeled automotive factory at night. From this directory, run `npm start` and open the local address printed in the terminal. Node.js and a WebGL 2 browser are required. The viewer works offline with the bundled Three.js runtime and fonts.

Drag to orbit through 360 degrees. Scroll or pinch to zoom. The camera eases back into its automatic orbit after five seconds without input. The camera views take you to individual workstations, the parts store, or the test track. The top-right control pauses production. The orbit button controls camera movement independently.

For keyboard control, focus the scene and use the arrow keys to orbit, plus and minus to zoom, and Home to return to the overview.

Seven original fastbacks share a staggered production loop. Welders trace the bare frame, a transfer head lowers the body stamping, and grippers supply the doors. A paint pass changes the finish across the car before the wheels and windshield seat. The finished car drives around the proving lane and returns through the shuttered transfer station. The shutters conceal the handoff to the next bare chassis. Overhead body carriers and warehouse lifts run alongside the line.

Geometry, surface grain, signage, the reflection environment, and effects are built in JavaScript. The bundled library and font licenses are in `vendor/`.
