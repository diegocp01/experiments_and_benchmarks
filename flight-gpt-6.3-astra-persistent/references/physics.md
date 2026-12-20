# Flight dynamics

This fictional twinjet uses a 60,300 kg mass, a 35.8 m span and a 122.6 m² reference area. The coefficients, inertia, control laws, spring rates and failure limits are tuned for a browser game. They do not represent a certified airframe or provide real flight guidance.

## What drives the simulation

The simulation advances in 1/120 s increments. Wind relative to the moving airplane determines angle of attack, sideslip, indicated airspeed and dynamic pressure. The model integrates lift, induced and parasite drag, side force, gravity, engine spool and independent thrust. Pitch, roll and yaw accelerations come from aerodynamic moments, the separated engine arms and individual tire forces. Control authority depends on dynamic pressure. The airframe uses separate scalar angular inertias, a tuned lift curve, a progressive stall and an induced-drag approximation. The force and moment conventions draw on [NASA’s generic transport modelling report](https://ntrs.nasa.gov/citations/20100009713). No measured airline performance tables are assumed.

## Pilot authority

The approach starts 1.8 km right of 28R, 9.7 km before the pavement, on a ground track 12° left of runway heading. At 18 s, the left engine loses combustion. A transient force acts on the port wing while drag and thrust act through the engine arms. The resulting yaw, sideslip and roll evolve through the equations of motion. The working engine spools up as the crew arrests the descent. At 23 s the player inherits about 170 kt, a near-level path, 40% right lever and an oblique track.

- Up and Down change the flight-path trim by up to 1.5° per second. Releasing the key retains that setting. The elevator responds through a damped pitch loop. The actual path also depends on lift, bank, gusts, engine power, drag and inertia.
- W and S move the right lever by 18 percentage points per second. The actual fan takes time to follow. The pilot manages energy, configuration, descent and the flare.
- Left and Right command a bank of up to 18°. Small taps give finer corrections. Releasing the stick levels the wings over time. Yaw damping and rudder trim oppose engine asymmetry. There is no automatic runway alignment or ground steering. G and F extend the gear and landing flaps. Space applies brakes.
- The runway selection, track projection and glide deviation are advisory. After takeover neither the runway position nor the indicated target speed controls the aircraft. A high flyover can end as a missed approach with no impact.

Each landing gear axle represents a pair of tires. The model uses the same strut hinges, lengths, radii and deployment arcs as the aircraft. Airframe clearance probes cover the nacelles, wingtips, nose, belly and tail. The tire model includes road speed, wheel slip, spin-up, a friction limit shared between braking and lateral grip, and a progressive damped strut. The moment arms apply braking load transfer. Partial spoiler deployment begins after a single main contact, with full deployment after both main wheels have weight on them.

Attitude dynamics use separate scalar inertias and a limited normal-flight envelope. Turbulence is a deterministic continuous gust field. A missed approach without contact stays airborne. A ground or water impact starts an exterior replay camera while the contact model keeps integrating. Retry discards the impact history and restores the engine-out approach.

### Contact and damage

- [Ground solver](../src/flight/gear.js) uses suspension travel, normal load, slip, lift decay, braking and the velocity at each contact patch. A failed leg can fold independently while the remaining wheels support the airframe. Gear-up contact brings the nacelles, tail and lower fuselage into play. Sliding dissipates work and deforms each lower engine housing by up to 46 cm. Rough ground provides greater rolling resistance. Contact on pavement produces sparks. These are tuned game responses. Compare the [Polish commission’s gear-up landing report](https://pkbwl.gov.pl/wp-content/uploads/2023/11/2011_1400_RK_ENG.pdf), [FAA overrun discussion](https://www.faa.gov/documentLibrary/media/Advisory_Circular/AC_91-79A_Chg_2.pdf) and [transport landing-gear energy tests](https://www.law.cornell.edu/cfr/text/14/25.723).
- [Bay contact](../src/flight/water.js) integrates heave, pitch and bank at 120 Hz. Local immersion, normal entry speed and forward flow generate displacement, impact forces and drag at the lower fuselage, engine pods, wings and extended gear. The approach lights, wake and spray use the same sampled motion. [NTSB flight 1549 report](https://www.ntsb.gov/investigations/accidentreports/reports/aar1003.pdf) and [Airbus submission](https://data.ntsb.gov/Docket/Document/docBLOB?FileExtension=.PDF&FileName=Airbus+Submission-Master.PDF&ID=40329236) informed the distinction between shallow and steep water entry.
- The water model assumes a straight horizontal path, a stationary sea-level collision plane beneath the rendered waves and a simplified constrained stop if the aircraft reaches the bank. It approximates flooding and added mass. The game does not model full structural fracture, occupants’ injuries, evacuation or fluid dynamics inside the fuselage. The failure score indicates that the runway objective was missed.

## Runway distances

The origin is the start of the flat pavement on 28R. The parallel 28L strip is 228.6 m to port. Both painted landing thresholds sit 300 ft (91.44 m) farther down the pavement, as shown in the [FAA Chart Supplement for San Francisco](https://aeronav.faa.gov/afd/19MAR2026/SW_273_19MAR2026.pdf#page=1) and visible in the bundled aerial imagery. The airborne distance display counts down to the painted threshold, then shows distance beyond it. Approach lights, touchdown lights and markings use the same displacement.

For play, the wheels can touch down anywhere along the modeled pavement. Scoring measures touchdown and stopping distance from the start of this pavement. The ground display and final scorecard show the distance to its far end. The simulated 3,618 m and 3,469 m strips approximate the published takeoff runs. The FAA declares shorter landing distances of 11,236 ft and 10,275 ft. The four-light approach indicators use 3° for 28R and 2.85° for 28L. Both arrays sit 388 m from the pavement start to match the pilot's eye on the nominal approach. This gives different threshold crossing heights from the charted procedures. These runway details are for the fictional flight only.

## Repeatable checks

Run `node --test tests/physics*.test.mjs`. The [reference input tapes](../src/flight/tapes.js) record key-down and key-up times for both strips. These are repeatable examples. The game uses them only to prepare named development snapshots. Normal play accepts live input. The test pilot observes instruments and runway geometry, issuing discrete key events at different sampling intervals.

One example starts by trimming to about −2.9°, reducing power, lowering gear and selecting landing flaps. Restore some power near 145 kt. Lead the turn toward the runway by allowing for roll inertia. Use small corrections to follow the desired path, ease the nose up around 30–35 ft, close the throttle and brake after touchdown. This is guidance for the game only. Changes in configuration, speed and turn timing alter the trajectory.

Tests cover both arrival directions relative to each centreline, loss of control authority at low speed, staggered main-wheel contacts, bouncing, braking, misses and retry. A low water arrival tests contact with individual spans of the approach light bridges.

## References used

- [FAA approach plate for the Quiet Bridge Visual 28R](https://www.faa.gov/aero_docs/dtpp/2612/00375QUIETBRIDGE_VIS28R.PDF) and [AirNav KSFO runway records](https://www.airnav.com/airport/KSFO) for approach context, bearings, glide slope and dimensions.
- [Airbus A320 airport planning guide](https://www.aircraft.airbus.com/sites/g/files/jlcbta126/files/2025-07/AC_A320_20250715.pdf) for narrow-body scale.
- [NASA Glenn on lift](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/lift-equation/) and [induced drag](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/induced-drag-coefficient/) for the aerodynamic model.
- [FAA on angle of attack and stalls](https://www.faa.gov/sites/faa.gov/files/regulations_policies/handbooks_manuals/aviation/airplane_handbook/06_afh_ch5.pdf) and [ground effect](https://www.faa.gov/sites/faa.gov/files/2022-03/pilot_handbook.pdf#page=110) for the low-speed and low-altitude response.
- [NTSB AAR-19/03, p. 35](https://www-s.ntsb.gov/investigations/AccidentReports/Reports/AAR1903.pdf#page=51) for the sequence of impact, surge, rotor rundown and windmilling. [FAA engine malfunction guide](https://www.faa.gov/sites/faa.gov/files/aircraft/air_cert/design_approvals/engine_prop/engine_malf_famil.pdf) for asymmetric thrust.
- [Airbus on flare and bounce](https://safetyfirst.airbus.com/a-focus-on-the-landing-flare/), [ground spoiler logic](https://safetyfirst.airbus.com/app/themes/mh_newsdesk/documents/archives/a320-family-evolution-of-ground-spoiler-logic.pdf) and [braking](https://safetyfirst.airbus.com/take-care-of-your-brakes/) for landing behavior.
