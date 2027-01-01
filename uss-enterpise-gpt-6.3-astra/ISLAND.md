# Enterprise island

The three configurations in [src/island.js](src/island.js) share the same deck datum. The local origin is directly below the centre of the pedestal. One metre is one scene unit and the bow points toward negative Z.

| Arguments to `makeIsland` | Exterior details |
| --- | --- |
| `true` | Original SCANFAR arrays, beehive, masthead cap, low pedestal numbers |
| `false, false` | Post-overhaul mast, rotating radar sets, signal galleries, illuminated side numbers |
| `false, true` | Additional domes on the forward, after and outboard bulkheads and signal deck |

Call `island.userData.update(seconds, nightFraction, mode, cameraPosition)` to animate the antennas, ensign and lights. The camera position sets the sectors for the steady red and green sidelights. The optional mode `launch` flies the Foxtrot flag in daylight. [Review photographs](REVIEW.md#bridge-watch) show the period lettering and ensign. All geometry, lettering and fabric patterns are generated locally. The references below informed the reconstruction. No photograph is projected onto the model.

## Scale and interpretation

The pedestal is about 11 m square and 7 m tall. The bridge structure is about 19.3 m square before the galleries and overhangs. The early masthead reaches about 39.2 m above the flight deck, the refitted masthead about 45.9 m. These are model dimensions estimated from published descriptions and photographs. The positions of smaller instruments, access fittings and lights, the rigging, paint wear and antenna speeds are illustrative. Equipment changed between deployments and neither refit configuration records every individual cruise alteration.

- The [November 1963 Naval Aviation News](https://www.history.navy.mil/research/histories/naval-aviation-history/naval-aviation-news/back-issues/1960/1963/november.html) explains how the four pairs of radar screens determined the island's shape.
- The [construction history, pp. 27–28](https://www.willsonscott.biz/image/data/PDF/USS_E_1_chapter_1_Pages_from_Enterprise.pdf) describes the 30 ft aluminium beehive. The [radar history, pp. 105–106](https://www.scribd.com/document/203399413/USS-E-4-Chapter-4-Pages-From-Enterprise) gives the large array dimensions and left–right arrangement. The model uses 40 × 20 ft and 20 × 25 ft panels.
- The [secondary overview of the island](https://de.wikipedia.org/wiki/Enterprise_(Schiff,_1961)#Insel) supplied approximate proportions for the pedestal, bridge and two masts.
- [Bill Larkins's 1967 photograph](https://commons.wikimedia.org/wiki/File:USSEnterpriseIsland67_(4409751346).jpg) and [the 1971–72 Navy cruise gallery](https://www.navsource.net/archives/02/cvn-65/65wp.htm) show the original cap, antenna banks, low number placement and the port-side projection of Primary Flight Control.
- The [1982 starboard view](https://nara.getarchive.net/media/a-starboard-view-of-the-rebuilt-superstructure-aboard-the-nuclear-powered-aircraft-1f5ae0) and [1990 side detail](https://nara.getarchive.net/media/a-close-up-view-of-the-starboard-side-of-the-island-structure-aboard-the-nuclear-7790e5) show the new mast, offset illuminated numerals and open galleries.
- [U.S. Navy photograph 071111-N-5887M-004 by Lt. Scott Miller](https://commons.wikimedia.org/wiki/File:USS_Enterprise_island_superstructure.jpg) shows the forward lettering, unequal bridge wings and high yardarms. Additional [port](https://i.pinimg.com/originals/68/f3/28/68f328df1c651f273284daddbf457b7e.jpg) and [aft](https://i.pinimg.com/originals/bf/9e/52/bf9e524358d9c38cec4ffc526bc2226f.jpg) views informed the gallery layout, control bubble, large E and late antenna arrangement.

The [1986 Toulon photograph by Marius Bar](https://www.navsource.net/archives/02/0265ct.jpg) informed the clear aft face of the 1986 island. The larger letter E and additional aft platforms are confined to the final-deployment model. The pedestal is set 23.2 m to starboard and about 53.6 m aft of the scene origin. See [scale and photography](SHIP.md) for placement and sources.

## Hull references

The [2003 stern view](https://www.maritimequest.com/warship_directory/us_navy_pages/aircraft_carriers/enterprise_cvn_65/02_uss_enterprise_cvn_65.jpg) informed the recessed mooring deck, asymmetric platforms and ramp markings. The [HII dry-dock photograph](https://newsroom.hii.com/file?fid=5547c8fe5e8eef651490e629) and [anchor close-up](https://pbase.com/klipshy/image/147639102) informed the bow profile, fairleads and hawse fittings. Smaller fittings, interior arrangements and weathering are artistic reconstructions.
