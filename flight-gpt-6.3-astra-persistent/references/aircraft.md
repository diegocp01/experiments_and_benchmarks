# Airframe references

This fictional twinjet uses an original procedural mesh and an original navy and copper livery. All skin maps, fasteners, markings and weathering are drawn locally in code. The linked photographs, videos and documents are research references only. The aircraft renderer ships no third-party aircraft models, photographs, footage or airline marks.

## Shape and scale

- The [Airbus A320neo dimensions](https://www.aircraft.airbus.com/en/aircraft/a320-family/a320neo) and [airport planning drawings](https://www.airbus.com/sites/g/files/jlcbta136/files/2023-05/Airbus-techdata-AC-A320_0523.pdf#page=46) establish proportions for a 37.6 m airliner with a 35.8 m span. The model is an approximation with the simulation origin at its centre of gravity.
- [Alexander Craker’s head-on view](https://commons.wikimedia.org/wiki/File:Airbus_A320neo_front_view.jpg) and [Adrian Pingstone’s side profile](https://commons.wikimedia.org/wiki/File:Airfrance.a320-200.f-glgm.arp.jpg) informed the nose loft, underwing clearance, cockpit glazing and rising tail cone.
- [Olivier Cleynen’s passenger window view](https://commons.wikimedia.org/wiki/File:CFM56_below_the_wing_of_a_Lufthansa_A320.jpg) shows the inboard strake, polished inlet lip, pylon joins and access panel sizes. The port-side game camera places the nose toward screen right. Its near-field paint reflections use approximate ray intersections with the fuselage and wing in addition to the environment map.
- [A320 wing photograph](https://commons.wikimedia.org/wiki/File:A320_winglets.jpg) and the illustrated [position light discussion](https://aviation.stackexchange.com/questions/65397/placement-of-positioning-lights-on-a320-winglets) informed the revised wingtip. The model has a curved cover in the leading-edge notch, a steady red or green lamp, a double-flash white strobe and three small discharge wicks along the trailing edge. The fittings follow the simulated wing flex. Their shapes and the pulse cadence are approximations.
- The [Jetstar A320 passenger view](https://flight-report.com/en/report/64716/jetstar-airways-jq812-sydney-syd-brisbane-bne/), [Lufthansa V2500 close-up](https://commons.wikimedia.org/wiki/File:IAE_V2500_on_a_Lufthansa_A320_(1).jpg) and [Gyrostat's A320neo takeoff photograph](https://commons.wikimedia.org/wiki/File:Airbus_A320neo_CFM_LEAP_nacelle.jpg) informed the strake shoe, fasteners and brushed pylon fairing. The [Airbus ACJneo engine photograph](https://www.acj.airbus.com/en/exclusive-aircraft/acjneo) illustrates how a blurred metal highlight differs from a blade face and the fixed inlet at speed.

## Motion and structures

- [Airbus test-flight footage](https://www.youtube.com/watch?v=7lOVBhEReOk) and [the passenger wing view](https://www.youtube.com/watch?v=pIkjusGJJuE) are motion reference links. [AAIU report 2026-004, section 1.9.2](https://aaiu.ie/wp-content/uploads/2026/05/Report-2026-004.pdf#page=13) and [Dalavich’s photograph of the raised spoilers](https://commons.wikimedia.org/wiki/File:Air_Brake_A320.JPG) informed the five spoiler panels on each wing. The slats, flaps, spoilers, ailerons, elevators and rudder take their deflections from the flight state. The flex model is a damped approximation driven by load.
- [Airbus wheel data](https://www.aircraft.airbus.com/sites/g/files/jlcbta126/files/2024-06/AC_A320_0624.pdf#page=146), [main strut by Vivan755](https://commons.wikimedia.org/wiki/File:A320-main-landing-gear.jpg), [nose gear by Gabriel Resende Veiga](https://commons.wikimedia.org/wiki/File:A320neo_Nose_Landing_Gear.jpg) and [Pingstone’s touchdown at Bristol](https://commons.wikimedia.org/wiki/File:Airbus_A320-200_of_EasyJet_%28G-EZOW%29_lands_at_Bristol_Airport%2C_England_15Aug2016_arp.jpg) informed the landing gear. Two tires share one simulated load point at each of the three axles. Their radii, hinges, steering, suspension strokes and angular motion follow the simulation. Contact shadows follow the runway surface beneath the tires.
- The [NTSB investigation DCA18MA142](https://www.ntsb.gov/investigations/Pages/DCA18MA142.aspx) and its [illustrated report](https://www.ntsb.gov/investigations/AccidentReports/Reports/AAR1903.pdf#page=94) document a failure on a different airframe. The fictional incident uses the possibility of fan-case deformation and cowling damage while keeping the pylon attached. The scorched panels, torn edges, exposed hoses and thermal shielding are artistic approximations. The sequence depicts no specific real accident.

## Engine failure and impact

The [FAA guide to turbofan malfunctions, pages 18–19](https://www.faa.gov/sites/faa.gov/files/aircraft/air_cert/design_approvals/engine_prop/engine_malf_famil.pdf#page=18) describes how pressure can escape through the inlet during a compressor surge. That brief reversal informed the forward flame. The [NTSB report on United 328, figure 1](https://data.ntsb.gov/carol-repgen/api/Aviation/ReportMain/GenerateFinalReport/102652/pdf#page=7) shows a passenger’s view of damaged cowling and a separate fire beneath it. The game combines those visual references in a fictional event. The timing, extent of the damage and flame colours are artistic estimates.

- At 18 seconds the intake lights up. The first pressure pulse peaks within a tenth of a second, followed by a weaker pulse. The cowl separates at 18.04 seconds. Small jets of burning residue bend aft through the torn side, intermittently lighting the exposed machinery. They die away over roughly 1.6 seconds, leaving a dark wake.
- The renderer samples a turbulent volume in engine coordinates and uses the scene depth to stop each ray at the fan, wing, window frame or passing debris. Two moving lights carry the changing glow onto nearby surfaces. Heat shimmer slightly displaces the view through the hot gas. The smoke follows distance flown and changes direction with sideslip and angle of attack. Farther downstream the renderer uses a coarser grid and checks depth again at full resolution.
- Curved panel fragments tumble away under gravity and quadratic drag. The game calculates paths at 240 steps per second, then samples them at the current simulation time. Short glowing streaks follow cooling fragments along those paths. These are repeatable visual trajectories in an estimated local airflow.
- During a ground impact each landing gear assembly follows its own collapse value. At full nacelle compression, the engine rises 22 cm on its mount and the lower shell folds by another 24 cm around the fan case. The deformation follows the contact state. It does not predict structural loads.

## Rendering choices

- The bright arc on the intake follows the metal's brushing direction. The sun's direct reflection respects the aircraft shadow map. A softer, elongated reflection of the surrounding sky varies with the observer, sun direction and cloud cover. Rolled sheet highlights turn with each moving wing panel.
- A fitted dark seal follows the intersection between the brushed pylon cap and the engine cowling. Fasteners, scratches and inspection markings are painted into the shell maps. Shallow metal relief on the upper wing and slats uses those maps to perturb the reflected light.
- A fractured shell replaces the intact left cowl during the incident. Each side of the shell has a different break with scorched backing, strips of foil and exposed wiring. The fairings and hoses remain attached after the initial break. The deformations are authored geometry, with no live structural or thermal model.
- The reflection of the bay uses a ray to a horizontal plane, the local aerial photographs, cloud shadows and a wave texture. The boundary between water and land is an estimate based on color. Hills, passing boats, roads and small objects can differ from a true reflected view. Separate local intersections approximate the wing, fuselage, windows and strake on the glossy paint.
- Each fan has 18 swept blades, a spinner and stationary outlet guide vanes. At higher shaft speeds the renderer blends toward a shutter-averaged surface. It accounts for the depth and overlap of the blades along the line of sight and keeps shorter highlights on their edges. A sampled video can still show apparent changes in blade direction at certain frame rates.
- Cabin window reflections sit over a patterned interior with varied shades and seat silhouettes. The exterior view does not render a second complete cabin. The landing lamps project onto the local airfield plane. The gear deforms at loaded contact while the axle positions and wheel angles continue to come from the flight simulation.

## Inspection

Run `node src/aircraft/inspect.mjs passenger intake damage failureport wingback gear nosegear landing` from the project root for independent daylight close-ups in Chrome. The optional `AIRFRAME_OUT` environment variable selects the output directory. These diagnostic renders isolate the mesh from the cabin, fire, smoke and ground. Run `node tools/capture.mjs window failure touchdown stop` against the running game to check those interactions.

The composition and incident were compared with the generated window, failure and landing targets. All three are development references.

For repeatable checks, use the following commands from the project root. The first runs without a server. The browser studies use the running game and save their results under the system temporary directory or `OUT`.

```sh
node --test src/aircraft/check.mjs
node src/aircraft/window.mjs window window:0:3:14:-7 window:0:3:14:3 failure
FULL_FAN=1 node src/aircraft/spin.mjs 0:60:1 9:30:1 18.27:60:1 20:60:1
node src/aircraft/landing.mjs flare smoke mains brake axle tyre windows nose damage outline trucks
OUT=/tmp/lf-default node src/aircraft/landing.mjs lettering reg outline mains trucks
LOGDEPTH=1 OUT=/tmp/lf-log node src/aircraft/landing.mjs lettering reg outline mains trucks
```

The last two commands compare the current browser's default depth mode and the logarithmic fallback. The fuselage lettering and registration should be legible in each. Pay particular attention to the tire shadows and lamp spill under the rescue truck.
