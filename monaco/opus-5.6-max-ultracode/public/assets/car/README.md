# Car exterior: integration contract

Built by `assets-src/car` (see its README to rebuild). Car-local metres, +X = car left, +Y up, +Z forward, origin on the ground at mid-wheelbase, exactly as `assets-src/car/hardpoints.json`. The cockpit GLBs share this frame.

GLBs use `EXT_meshopt_compression` (GLTFLoader needs `setMeshoptDecoder`; `src/core/assets.ts` does this). Textures are separate KTX2 files with mipmaps. KTX2 is never flipped, which matches the glTF UVs. No material in the GLB has textures: replace materials by **material name**.

| File | Triangles | Contents | Max. surface error |
|---|---|---|---|
| `car_lod0.glb` | about 140 k | all nodes | 0.6 mm |
| `car_lod1.glb` | about 33 k | same nodes, same names | 2.6 mm |
| `car_lod2.glb` | about 7 k | `chassis`, `wheel_FL/FR/RL/RR` | 9 mm |
| `car_lod3.glb` | about 2 k | same as LOD2 | 22 mm |
| `wheel_blur.glb` | 384 | `blur_FL/FR/RL/RR` discs for fast wheels | |

All LODs share UV0 and therefore the same liveries, AO and detail map. Choose the LOD whose error stays under about half a pixel: `error / (distance * 2 * tan(fov / 2) / screenHeight)`. Use the zoomed FOV on the balcony.

## Nodes (LOD0, LOD1)
Every node sits under root `car` with identity rotation; children are shown with `>`.
- `chassis`: everything rigid. `cockpit_floor`: plate that closes the opening; **hide it when the cockpit GLB is attached**. `nose`, `numbers`, `rain_light`, `tcam` (tint it fluorescent yellow on each team's second car).
- `front_wing_mid`, `front_wing_L > front_flap_L, endplate_L`, the same for `R`, `rear_wing > rear_flap`.
- `upright_XX`: origin wheel centre, steers and travels. `wheel_XX > spokes_XX`: origin wheel centre, spins; axle = local X, **positive X rotation rolls forwards**.
- `link_XX_<name>`: origin = inboard pickup, `userData.out` = vector to the outboard pickup at static ride. Pose: `quaternion.setFromUnitVectors(out0, out1)` (both normalised).
- `mirror_glass_L/R`: UV0 0..1 for a live texture, `userData.normal`, `userData.size`. The cockpit GLB brings its own glass nodes with the same names: hide these two on the car that carries it.
- Empties: `eye`, `exhaust`, `skid_front`, `skid_rear`, `cam_tcam`, `cam_nose`, `cam_frontWing`, `cam_rearWing`, `cam_wheelFL`, `cam_gearbox`, `cam_helmet`.
- Flaps: **negative** X rotation lowers the trailing edge. Range 0 to -0.30 rad in front, 0 to -0.42 rad at the rear (0 = the loaded Monaco position).

Attributes: `uv` = UV0, `uv1` = metric UV (1 unit = 0.1 m, for carbon weave and micro detail), `_ao` = baked occlusion per vertex (float, all meshes).

## Material slots
Normal maps are +Y up while glTF V runs down, so use `normalScale = (1, -1)`. ORM = R occlusion, G roughness, B metalness.

| Slot | Textures and use |
|---|---|
| `paint` | `livery_<TEAM>` sRGB, **A = paint coverage** (0 = bare carbon: show the `carbon_gloss` look there, not transparency). `livery_<TEAM>_mask` R = metallic flake, G = roughness, B = clearcoat. `car_detail_normal`, `car_ao` (R = AO, G = grime amount, B = panel-gap cavity: multiply colour by `1 - 0.8 B`), all on UV0. Also covers wheel cover rings, hub rings and nuts. |
| `carbon_gloss`, `carbon_matte` | `carbon_normal`, `carbon_orm` on UV1, repeat (B = tow direction, useful for anisotropy, not metalness). Base about (0.03, 0.03, 0.032). Gloss: clearcoat 1; matte: none. `car_ao` on UV0. |
| `rubber_tread` | `tyre_tread_albedo/normal/orm` on UV0, wrap S = repeat (U runs around, V across). |
| `rubber_side` | `tyre_side_<soft/medium/hard>_albedo`, `tyre_side_normal/orm` on UV0, wrap S = repeat, V = bead to shoulder. |
| `rim` | `rim_albedo`, `rim_orm`, planar UV0. |
| `brake_disc` | `brake_disc_albedo/normal/orm`, planar UV0 (0.34 m = 1). For glow: distance from UV centre x 0.34 m, front track 0.108-0.164 m, rear 0.092-0.140 m. |
| `decal` | node `numbers` only: `numbers.ktx2`, alpha blended, `polygonOffset`. |
| `glass_mirror`, `light_rain` | live mirror texture; emissive (rain light, and LED strips on the rear endplates inside `rear_wing`). |
| `metal_dark`, `metal_bright`, `titanium_heat`, `plastic_black` | the PBR factors stored in the GLB are final. `titanium_heat` is the tailpipe. |

LOD2 and LOD3 use only `paint`, `light_rain`, `rubber_tread`, `rubber_side`, `rim`; carbon and other parts are already coloured in the livery atlas.

## Switching
- **Livery**: swap `livery_<TEAM>.ktx2` and its mask. Teams VES KES ARD NOR MER KAG SOL LUM HAL IRH TUN (`src/data/grid.json`). VES is 4096 px UASTC with a 2048 px UASTC mask; the others are 2048 px ETC1S, livery and mask.
- **Race number**: `numbers.json` gives each number a cell `[cx, cy]` of a 5 x 5 atlas: `uv = uv0 * 0.2 + vec2(cx, cy) * 0.2`.
- **Tyre compound**: swap `tyre_side_soft / medium / hard_albedo.ktx2`. The tread is common.
- **Wheel blur**: above about 60 rad/s fade in `blur_XX` (attach to the car at the wheel centre with steer and camber but no spin; slot `wheel_blur`, `wheel_blur.ktx2`, alpha blended), then hide `spokes_XX`. Over the same range blend the sidewall albedo towards `tyre_side_<compound>_blur.ktx2` (same V) and fade the sidewall normal map. Livery rings keep spinning; sample them 4 to 8 times around the axle if they strobe.
- **Wing damage**: `front_wing_L/R` break off at x = +/-0.24 m and are closed solids. Light hit: hide or detach `endplate_X`. Heavy hit: `scene.attach(front_wing_X)`, its flap and endplate follow. Then `front_wing_mid`, `nose`, `rear_wing`, `mirror_glass_X`. There is no torn-edge or crumpled variant. LOD2 and LOD3 have no separate wings, so keep a damaged car on LOD1.

## Draw calls
LOD0 has about 145 primitives, LOD1 about 105. Merge by slot at load time: undamaged rigid nodes (`chassis`, `nose`, wings, `tcam`) into one mesh per slot, and put moving nodes in one skinned mesh per slot with the node index as joint. `_ao` survives merging.
