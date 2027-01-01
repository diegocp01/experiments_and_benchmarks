# Enterprise in three years

Use the year buttons or the [1963](http://127.0.0.1:4165/#1963), [1986](http://127.0.0.1:4165/#1986) and [2012](http://127.0.0.1:4165/#2012) views. Press **I** to read dimensions measured on the current scene. **3** shows the flight deck, **5** the island, **B** the bow and **W** the stern. Press **K** for the [measured elevation](http://127.0.0.1:4165/#2012/hull). Press **U** for [Underwater](http://127.0.0.1:4165/#1986/shaft) and adjust ship speed to see the shafts turn. Press **D** during free exploration to pick two model surfaces. The ruler reports their straight-line separation. Zoom in to position a point precisely.

## Scale

The hull, airframes, crew and ocean share a metre scale. The figures below are the model targets rounded to centimetres. The waterline beam is the hull width at the reference water plane. The deck width uses the published extreme beam as a proxy, excluding antennas and projecting safety nets. Draft is the distance from that plane to the bottom of the modeled hull.

| Year | Length overall | Waterline length | Deck width | Waterline beam | Draft |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1963 | 342.29 m | 316.99 m | 76.81 m | 40.54 m | 10.67 m |
| 1986 | 342.29 m | 316.99 m | 75.59 m | 40.54 m | 11.89 m |
| 2012 | 342.29 m | 316.99 m | 75.59 m | 40.54 m | 11.89 m |

- The [Naval History and Heritage Command ship history](https://www.history.navy.mil/content/history/nhhc/research/histories/ship-histories/danfs/e/enterprise-cvan-65-viii-1961-1965.html) gives the original 1,101 ft overall, 133 ft beam, 252 ft extreme width and 35 ft draft.
- The [11 July 2012 NAVSEA historical evaluation, page 1](https://www.navsea.navy.mil/Portals/103/Documents/TeamShips/SEA21/InactiveShips/Historic/2012/ENTERPRISE_CVN65_FINAL_DOE11Jul2012.pdf#page=1) gives 1,088 ft length, 133 ft beam, 248 ft extreme beam and 39 ft draft. The [Naval Vessel Register entry reproduced on page 6](https://burriscj.sites.wfu.edu/capstone/wp-content/uploads/2011/04/lis-620-burris-pathfinder-uss-enterprise.pdf#page=6) also lists a 1,040 ft waterline. That waterline is shared across all three scenes. The refitted 1986 hull uses the late figures as an estimate.
- The overall dimension follows a different pair of Navy references. [Naval Aviation News in December 1978](https://www.history.navy.mil/research/histories/naval-aviation-history/naval-aviation-news/back-issues/1970/1978/december.html#page=26) and the [2013 Naval Nuclear Propulsion Program, page 59](https://www.navsea.navy.mil/Portals/103/Documents/PSNSY_IMF/News%20Releases/2013%20Naval%20Nuclear%20Propulsion%20Program.pdf?ver=2017-03-02-113143-683#page=59) give 1,123 ft. The [NHHC Carrier Operations gallery](https://www.history.navy.mil/our-collections/art/galleries/abstraction-in-the-navy-art-collection/carrier-operations.html) uses 1,123 ft for the flight deck. A [2003 shipyard release](https://www.globenewswire.com/en/news-release/2003/07/02/298341/189/en/photo-release-northrop-grumman-awarded-contract-for-work-on-uss-enterprise.html) gives 1,101 ft 2 in and 252 ft. The records do not consistently identify the end points and appendages included. The mesh uses a common 1,123 ft overall including the catcher tips, with 1,088 ft allocated to the main flight deck outline as a modeling assumption. That choice gives the stem room to turn into the projecting hurricane bow shown in the elevation and photographs. A different figure in a later record alone cannot establish a change in length.

## Underwater geometry and running gear

The [side elevation reproduced on page 110](https://lynceans.org/wp-content/uploads/2018/07/Marine-Nuclear-Power-1939-2018_Part-2B_USA_surface-ships.pdf#page=110) guides the forefoot, afterbody, bilge keels and longitudinal staggering of the four screws. The [November 1960 construction photographs](https://www.history.navy.mil/research/histories/naval-aviation-history/naval-aviation-news/back-issues/1960/1960/november.html#page=10) give a 22 ft diameter and five blades per screw. [Captain de Poix’s account](https://www.history.navy.mil/research/histories/naval-aviation-history/naval-aviation-news/back-issues/1960/1963/november.html#page=29) describes one rudder almost directly behind each propeller. The [Hunters Point shipyard photograph in the 1986 cruise book](https://www.navysite.de/cruisebooks/cvn65-86/031.htm) shows the broad rounded blades, radial marks, shafts, bearing housings and supporting struts.

[sections.js](src/sections.js) uses 665 longitudinal stations. The submerged plating curves through 48 steps on each side into a joined centerline. Cross sections are fitted to full-load figures of 85,600 tons in the original ship history and 93,284 tons in the 2012 evaluation. We interpret these as long tons in seawater at 1,025 kg/m³. The fit is for the bare shell, excluding appendages, trim, flooding and varying stores. The 1986 model uses the late calibration. Many different shapes satisfy these figures.

[Screws and rudders](src/screws.js) and the four wake streams share the same axes. Transverse spacing, pitch distribution, handedness, rudder shapes, slip, advance of 6.56 m per turn, lighting and bubble behavior are estimates. The slider is a time-compressed speed preview. The water chamber uses the normal and displacement fields of the surface ocean, including refraction through the surface. The lit underwater view and isolated profile are inspection aids.

[Forecastle fittings](src/forecastle.js) follow the [homecoming photograph from November 2012](https://commons.wikimedia.org/wiki/File:USS_Enterprise_(CVN-65)_returning_from_her_last_deployment_2012.jpg), [later dry-dock detail](https://www.navsource.net/archives/02/0265cx.jpg) and the [shipyard’s photo of a 1962 casting transferred to Abraham Lincoln](https://www.hii.com/news/video-release-newport-news-shipbuilding-installs-uss-enterprise-cvn-65-anchor-on-uss-abraham-lincoln-cvn-72). Anchor dimensions are photo estimates. The [Navy draft-mark reference](https://www.history.navy.mil/research/library/online-reading-room/title-list-alphabetically/n/nomenclature-naval-vessels.html) specifies six-inch numerals with the bottoms one foot apart. Each scale conforms to the actual hull triangles. The positions of the scales are approximate.

## Matching the photographs

The bow photograph supplied with the project and the [May 1963 Navy aerial view KN-5074](https://commons.wikimedia.org/wiki/File:USS_Enterprise_%28CVAN-65%29_underway_in_the_Mediterranean_Sea_on_30_May_1963_%28KN-5074%29.jpg) guide the forward deck taper, bow outriggers, lettering, parade aircraft and crew. A [1976 overhead](https://www.navsource.net/archives/02/0265dr.jpg) and a [1982 overhead](https://www.navsource.net/archives/02/026587.jpg) help place the deck-edge elevators, island, port overhang and angled landing area. The approximate deck height is 19.6 m above the reference water plane. The landing centreline is angled about 9.65° from the keel. Positions away from the reference plane depend on perspective.

| Feature | 1963 | 1986 | 2012 |
| --- | --- | --- | --- |
| Island | SCANFAR panels, circular beehive and short mast | Rebuilt lattice mast, rotating antennas, clear aft wall | Additional platforms, white radomes and markings |
| Hull | Lighter grey topsides, dark anchors and early overhangs | Weathered grey, revised platforms | More streaking, metallic gold anchors |
| Flight deck | Charcoal nonskid, outlined numerals, projecting waist bridle catcher | Outlined bow numerals and revised striping | Faded bow markings, worn dark surface and later deck equipment |
| Exterior mounts | Early arrangement | Forward port Phalanx and starboard launch boxes | Forward port and aft starboard RAM housings |
| Aircraft coupling | Bridle or pendant | Nose launch bar | Nose launch bar |

The mid-career reference set includes the [port bow](https://www.navsource.net/archives/02/0265eh.jpg), [starboard bow](https://www.navsource.net/archives/02/0265dba.jpg), [aft view](https://www.navsource.net/archives/02/0265cr.jpg) and [Marius Bar’s Toulon photograph](https://www.navsource.net/archives/02/0265ct.jpg). A [1984 view of the stern](https://www.navsource.net/archives/02/0265bkf.jpg) supplements the 1986 pictures. The final-deployment references include the [11 March departure](https://www.navsource.net/archives/02/0265bnd.jpg), [21 March bow view](https://www.navsource.net/archives/02/0265bxb.jpg) and [flight operations](https://www.navsource.net/archives/02/0265dn.jpg).

The colors are visual matches under the simulated sky. Exposure, film, time of day, paint wear and reflections all affect their appearance. The aft platforms, hangar spaces, individual fittings, aircraft markings, staffing and operations remain reconstructions. See [island construction](ISLAND.md), [aircraft dimensions and stores](AIRCRAFT.md) and [recorded sounds](SOUND.md).

[The optical landing aid](src/landing-aid.js) sits on the port catwalk. [The review notes](REVIEW.md#flight-deck) describe the evidence for the lens changes and the assumptions behind the display.

## Model dimensions and clearance

[plan.js](src/plan.js) defines the survey targets and deck stations. [sections.js](src/sections.js) interpolates the hull curves. [main.js](src/main.js) computes the bounds of the hull assembly, the waterline vertices of its shell and the deck surface independently. The browser check compared the rendered geometry against those reference dimensions to 0.001 m. That tolerance describes consistency of the model with its chosen targets. No as-built, millimetre-accurate survey of the complete ship was available.

The hull check looks for open edges below the load waterline, integrates the triangulated shell and checks the swept propeller discs for clearance. It also measures each blade’s outer radius and verifies opposite rotations.

The parking check covers sampled parking geometry, the jet blast deflector and tire positions on deck. The contact check compares the hull triangles to their representation in the water shader. The crew checks sample walking routes. Those checks sample specific positions and times and cannot rule out every intersection between frames.
