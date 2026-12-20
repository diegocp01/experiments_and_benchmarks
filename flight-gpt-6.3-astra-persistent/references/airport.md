# San Francisco International Airport

All terminals, vehicles, crews, other aircraft and ground equipment in the airport and rescue modules use original procedural geometry. The photographs, films, diagrams and architecture pages below informed the designs. None of their imagery, sound, logos or vehicle meshes are embedded.

## Site and buildings

- The layout follows the airport in the [SFO facilities inventory](https://www.flysfo.com/sites/default/files/default/about/Chapter_3_Inventory_Draft_Final.pdf#page=97) and the locally rectified aerial mosaic in `public/bay/field.jpg`. Its 1.5 m pixels put the reference crop at full-image column 421 and row 497. The same transform positions concourses, parked aircraft, service roads and articulated jet bridges. This represents an approximation of the site. Construction, stand occupancy, gate numbers, liveries and vehicle routes are fictional.
- [SFO's account of the new tower](https://www.flysfo.com/fil/node/15364) and [HNTB's tower project](https://www.hntb.com/projects/san-francisco-international/) informed the offset cab, curved shaft and illuminated vertical inset. The [Harvey Milk Terminal 1 structural overview](https://www.mka.com/projects/san-francisco-international-airport-sfo-harvey-milk-terminal-1/) and the [international terminal roof study](https://legacy.seaonc.org/structure/sfo-international-terminal/) show the different rooflines and facades.
- The [Superbay hangar construction account](https://www.weitz.com/building-a-legacy-sfo-superbay-hangar/) informed the scale and wide runway-facing door bays. [Airside footage at SFO](https://www.youtube.com/watch?v=8U73hOUFTjk) informed the level of detail visible from aircraft height.

## Activity and emergency response

The unbranded eight-wheel airport rescue tenders draw on [Oshkosh's SFO service photographs](https://www.oshkoshairport.com/oshkosh/news/sanfranciscostrikers), [its later SFO delivery announcement](https://www.oshkoshairport.com/oshkosh/news/san-francisco-fire-department-airport-division-takes-delivery-of-three-oshkosh-striker-8x8-arff-vehicles) and [airport rescue footage](https://www.youtube.com/watch?v=aS8qcw3GnMc). The vehicles follow staged approaches relative to the simulated stop, with wheel rotation driven by distance covered. This sequence illustrates an emergency response and does not reproduce real operating procedures.

The parked fleet shares instanced geometry in several sizes. Service traffic loops between fixed waypoints. Ground crew have simple articulated silhouettes intended to read from the flight path and apron. The local terrain, runways, airfield markings, other surface traffic and navigation lights are separate systems.

The rescue convoy uses the plane's actual position, heading, runway and stop time. It predicts the stopping point while braking, checks the sign plinths and instrument shelters along candidate paths, then takes a straight approach and a constant-radius turn. The port tender lifts its roof boom after stopping and aims toward the damaged cowl. Chassis lighting, the moving beacon and the articulated monitor have separate timing. The routes approximate an emergency response. A sudden change in braking, heading or terrain can move the predicted rendezvous during rollout.

Terminal shadows use a fixed sun projected into a shared mask with headroom for tire and jet bridge contact. The bridges have telescoping tunnel segments, paired columns, roller bogies and access stairs. Their extensions depend on aircraft size and stand occupancy. Their positions stay fixed for the duration of the approach.

## Inspection

Run `node src/world/airport/inspect.mjs airside tower pier hangar runway convoy:4 tenders:9 engine:11 lineup:12` for an independent lighting and geometry check in Chrome. Run `node tools/capture.mjs touchdown stop stop:0:0:1:11` against the local server to check scale and staging with the aircraft, sky, landscape and actual camera.

The unit checks cover aircraft clearance and wheel and boom geometry. The optional wider sweep reads the current sign and equipment footprints directly from the live scene. It samples both runways, five lateral offsets and three headings, checking the vehicle bodies at quarter-second intervals. It independently replays a braking trajectory translated along the runway to detect abrupt route changes. The sampled check is limited to the configured scenarios and rectangular ground footprints.

```sh
node --test src/world/airport/check.mjs
SAVE_OBSTACLES=1 node src/world/airport/inspect.mjs gate bridge wheels engine:8 engine:12
STEP=2 node src/world/airport/clearance.mjs
```
