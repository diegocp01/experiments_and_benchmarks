# Passenger cabin and first officer

## Visual research

- [Airbus A320 cabin planning data](https://www.aircraft.airbus.com/sites/g/files/jlcbta126/files/2023-02/Airbus-techdata-AC_A320_0322.pdf#page=71) informed the six-abreast cabin cross section, armrest spacing and central aisle. The modeled seat pitch is 792 mm, with 496 mm between seats and a 494 mm aisle between the inner armrests.
- [Heston A320 photograph](https://heston.aero/media/fleet/1200x800/Image_%2814%29_%281%29.jpg) and [Valletta cabin photograph](https://www.valletta.aero/media/fleet/1200x800/Screenshot_2024-11-05_at_15.50.33.png) show the curved upper bins, cove lights, service panels, dark upholstery and yellow aisle guides. These are visual references. The game contains no airline photographs.
- [SAS A320 passenger trip report](https://www.youtube.com/watch?v=sCEshAYsLN4&t=518s) indexes the window seat at 8m38s, tray at 9m19s and occupied cabin at 20m06s.
- [Airbus Airspace design](https://www.aircraft.airbus.com/en/aircraft/a320-family/a320neo) informed window reveals and cabin lighting. The port aperture is enlarged to preserve peripheral visibility in a desktop viewport.
- Window target and cabin target supplied the golden-hour palette and composition. The game builds all cabin surfaces and people as three-dimensional meshes.
- The [Bose A30 description](https://www.bose.com/pressroom/a30-aviation-headset), [737 pilot article](https://medium.com/%40edununes737/5-facts-you-didnt-know-about-airline-pilots-9ac84f830b2) and [Just Planes cockpit video listing](https://www.youtube.com/watch?v=RiZpnvihkNY) provided context for the headset, uniform and crew. The first officer is fictional. The paper in his hands is a prop written for the game.

## Motion and detail

There are 162 occupants including the viewer. The closest 13 passengers use eight individually fitted character models. The 148 more distant passengers use lighter, instanced variants with the same skin, hair and clothing textures. Their eyes, expressions, head movement and torso sway continue into the rear rows. Seat assignments stay fixed as the viewer turns and zooms.

The foreground characters have independent gaze, posture and reaction timing. The book behind the viewer turns at 7.8 seconds. The reader looks up toward the window a few seconds later. One passenger adjusts his glasses, with a second set of finger normals and ambient occlusion values for the raised, curled hand. Two passengers across the aisle exchange a glance. The nearest passenger watches the screen as his thumbs type, looks out the window and reacts to the failure. The viewer's own folded hands tense with the jolt.

The nearest passenger and first officer use seven facial morphs with matching changes in surface normals. The iris rotates on a spherical eyeball fitted to each lid opening. Shade from the eyelids stays attached to the head as the pupil moves. A second layer of pore detail sits in the existing skin map. Short tapered whiskers use individual triangles at the silhouette, with filtered fibre coverage on the cheeks and upper lip. The groomed locks over each headset follow the curvature of the skull. The hand meshes have extra subdivision around the knuckles, with creases and relief on the fingers and palms.

The right-seat first officer has a separate seated rig. His eyes track the flight displays and the printed checklist. At 24.3 seconds he meets the captain’s eyes and gives a small nod. Inverse kinematics keeps both wrists attached to the moving card. His animated body is excluded from the static light bake.

## Assets and authors

The [MakeHuman asset license](https://static.makehumancommunity.org/about/license.html) and the [MPFB asset license](https://github.com/makehumancommunity/mpfb2/blob/master/LICENSE.ASSETS.md) release the core artwork under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The browser uses original, fully clothed seated characters baked with the following source art.

- [MPFB 2.0.18 artwork](https://github.com/makehumancommunity/mpfb2/tree/master/src/mpfb/data) includes the hm08 topology, rig weights, proportions and facial morph data.
- [MakeHuman system assets](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) provide the underlying clothes, hair, skin, shoes, eyes, teeth, brows and lashes.
- [CC0 shirts pack](https://static.makehumancommunity.org/assets/assetpacks/shirts01.html) includes the fisherman sweater by [MargaretToigo](http://www.makehumancommunity.org/node/1187) and the Male Polo Shirt by Namuhekam. The officer’s shirt adapts the polo mesh, colour and normal maps. The folded collar, shoulder boards, wings, nameplate, tie, restraints and headset are built in code.
- [CC0 natural male skin pack](https://static.makehumancommunity.org/assets/assetpacks/skins02.html) includes face and hand textures by [jartur69](http://www.makehumancommunity.org/node/1507) and [Mindfront](http://www.makehumancommunity.org/node/526). The closest passenger uses a blend of skin tones and [Aksel normal and specular detail by Mindfront](http://www.makehumancommunity.org/node/850).
- [CC0 female skin pack](https://static.makehumancommunity.org/assets/assetpacks/skins01.html) includes the [Indian Female Enhanced surface by Cutoff3D](http://www.makehumancommunity.org/node/3017).

The scene uses per-character texture atlases, mouth and eyelid morphs, local lighting, procedural grooming and a visibility bake. The officer’s face and hands use Mindfront’s African male skin, with normal and specular maps. No MakeHuman or Blender installation is needed at runtime. No extension code is included. The cabin, seats, drink, glasses, headphones, phone and printed matter are built in code.

## Offline character rebuild

The baked files live in `public/cabin`. Keep them with the game. An optional rebuild requires Python with NumPy, SciPy and Pillow, a C++17 compiler, MPFB's data directory and the unpacked system, shirts01, skins01 and skins02 CC0 packs in one assets directory. Run the following from the project root, using the actual data paths.

```sh
clang++ -O3 -std=c++17 -ffast-math src/cabin/occlusion.cpp -o /tmp/cabin-occlusion
python3 src/cabin/prepare.py /path/to/mpfb2/src/mpfb/data /path/to/assets /tmp/cabin-occlusion
npm install --prefix /tmp/cabin-build --ignore-scripts meshoptimizer@0.24.0
node src/cabin/reduce.mjs /tmp/cabin-build/node_modules/meshoptimizer
node src/cabin/check.mjs
```

To rebuild only the officer, append `--officer` to the Python command. The reduction step leaves his mesh at full resolution.

Each character’s `.bin` file is a gzip stream. The first little-endian uint32 gives the JSON header length, padded to two-byte alignment. The header records the skeleton and sparse facial and hand data. The following arrays store positions quantized to 1/32 mm, UVs, triangle indices, normals, joint indices and blend, two facial morphs, baked ambient visibility and a smile morph. Files whose header specifies seven expressions then store four more position deltas and seven sets of normal deltas. Optional reduced and middle-distance index buffers come last. The separate `rows.bin` file stores a 24-byte name, uint32 index count and uint16 triangle indices per character. These reuse the primary mesh’s vertex attributes and expressions. The optional [meshoptimizer](https://github.com/zeux/meshoptimizer) step by Arseny Kapoulkine (MIT) reduces triangles for distant seats and the shadow pass. The loader animates joints and expressions on the GPU.

The Node checks use the shipped geometry to test joint weights, eye centres and surface normals, rigid eye motion, expression data, repeatable animation, screen taps, reading and gaze targets, checklist contact, camera culling and clearance from the actual yoke geometry in 1,482 configurations across six sampled poses. Visual verification of shaders, textures and motion still requires the running game.
