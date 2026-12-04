# Coastal ruins redesign

The user supplied a separate GPT-6 Pro design critique, retained verbatim in
`user-pro-design-feedback.md`. That critique is separate from the pending second
technical review of `../sea-reviewed-update.zip`.

After approving a clarity, foam and masonry pass, the user clarified:

> yes my goal is get a new archiectyure that was the goal of the prompt, different ruins

The implemented direction is a weathered coastal terrace and drowned colonnade:
broken fluted columns on stone bases, a fallen drum, scattered architectural
fragments, a curved stair built from individual tread stones, interrupted masonry
retaining walls, and a ruined upper landing. The shoreline, boulders and cutaway
remain the scene's frame; the architecture deliberately departs from the video.

Water priorities: reveal shallow sand and submerged stone, reduce the broad
silver reflection, stop imposing a directional stretch on the foam texture,
generate impact foam only from flow into an obstacle slope, and remember the
height of water contact so exposed stone darkens and gains a wet sheen.

The pressure solver and simulation clock are unchanged. Directional impact foam,
spray and contact wetness remain visual approximations. This pass does not add
overturning waves, underwater arches, a volumetric liquid solver or conservative
3D coupling. The technical review ZIP is unchanged; old source and preview are
preserved under `../../previous/pre-ruins-redesign/`.
