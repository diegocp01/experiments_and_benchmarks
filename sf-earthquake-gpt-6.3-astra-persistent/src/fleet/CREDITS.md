# Traffic art and research

The seven vehicle classes, body styles, wheels, interiors, rider equipment, clothes, hair, eyes, registration graphics and signs were built for this scene. The automaker badges, carrier names and emergency liveries are fictional. Vehicle dimensions in `specs.js` are shared with the collision model.

## Character data

The meshes and skin texture in `public/fleet/heads.bin`, `portraits.bin` and `skin.jpg` derive from the [VitruvianGodot character assets](https://github.com/ibrews/VitruvianGodot/blob/8b643c3e72f39cb2f775ddeeac1612f70a9e1606/NOTICE.md) under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Sean Buckley and Olaf Delgado-Friedrichs created the Vitruvian base from Antonia Polygon. Additional character credits include SirMaxim, Upliner, Mindfront and J Hill.

To regenerate the assets, put [vitruvian_head.glb](https://raw.githubusercontent.com/ibrews/VitruvianGodot/8b643c3e72f39cb2f775ddeeac1612f70a9e1606/godot_project/vitruvian_head.glb) and [vit_face_bc.png](https://raw.githubusercontent.com/ibrews/VitruvianGodot/8b643c3e72f39cb2f775ddeeac1612f70a9e1606/godot_project/vit_face_bc.png) in one folder. On macOS with Python and NumPy installed, run

```sh
python3 tools/fleet-head.py PATH_TO_FOLDER
sips -Z 768 -s format jpeg -s formatOptions 76 PATH_TO_FOLDER/vit_face_bc.png --out public/fleet/skin.jpg
```

Both meshes retain the source UV seams, surface normals and blink, smile and alarm motion. The family and player use the full 6,848 vertices and 12,952 triangles per face. The commuter model uses 1,998 vertices and 3,355 triangles. The game bundles these files for offline play. No upstream tool or shader code is included.

## Exterior and cockpit

The player SUV shares the hood profile, windscreen curvature, dust exposure and windshield impact maps with the cockpit. The exterior cabin is a lighter model for outside views. The lights, grille, camera, wheels, seat belts and compass badge are geometry. Nearby reflections combine an environment map and an analytic approximation of the traffic and bridge. The external view uses the five strongest panel contacts per vehicle, plus the player's shared windshield map. Distant vehicles use simplified body shapes and lighting.

## Visual studies

The photographs in `qa/fleet/research` are local research references only. Exclude them from exported game files and public distributions. The game does not load them.

- [NBC Bay Area](https://www.nbcbayarea.com/news/local/golden-gate-bridge-tolls-increase-2/3578069/) and [AARoads](https://www.aaroads.com/california/us-101sg_ca.html) informed vehicle spacing, size relative to lane width, light patterns and the road-level view through the span.
- [Sedan](https://www.edmarktoyota.com/2022-toyota-camry-trim-levels/), [crossover](https://www.webcg.net/articles/gallery/38460), [sport SUV](https://www.thedrive.com/car-reviews/2024-porsche-cayenne-review-great-suv-keeps-getting-better) and [sportback](https://www.timeslive.co.za/motoring/new-models/2021-11-18-sleek-new-audi-q5-sportback-touches-down-in-mzansi/) reference photographs informed the window rake, fender volumes, rear stampings, lenses and trim.
- [Marin transit photographs](https://patch.com/california/sananselmofairfax/local-bus-service-will-stay-with-golden-gate-transit-883f69f10d), the [Golden Gate Transit 101 route](https://www.goldengate.org/bus/route-schedule/santa-rosa-san-francisco-101/) and [cab-over truck photographs](https://www.soarr.com/for-sale/trucks/specs/16405422/2019-Isuzu-NPR-HD) informed the coach livery, destination signs and commercial vehicle bodies.
- [RevZilla](https://www.revzilla.com/common-tread/2018-ktm-1290-super-adventure-s-first-ride-motorcycle-review) and [Rider Magazine](https://ridermagazine.com/2020/02/10/2019-kawasaki-versys-1000-se-lt-road-test-review/) informed the rider stance, helmet, layered gear, fairing, brake rotors and windscreen.
- [IIHS small-overlap test](https://www.iihs.org/ratings/vehicle/ford/escape-4-door-suv/2019) and [post-test photographs](https://www.autoevolution.com/news/seeing-a-crashed-2019-honda-hr-v-at-nyias-is-like-buying-chewed-up-food-133684.html) informed asymmetric hood folding, exposed front structure, wheel angles and airbags. Deformation is a visual approximation driven by vehicle-local contacts.
