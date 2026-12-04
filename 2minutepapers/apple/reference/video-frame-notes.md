# Video frame inspection

Source: https://www.youtube.com/watch?v=CWdTBLsbaQs

Inspected through the YouTube player, paused and advanced with its period-key frame-step control. The player advanced by approximately 1/60 second per step.

- 20.000, 20.016666, 20.033333 seconds: technical geometry and water-grid presentation.
- 21.999998 seconds: transition to filled technical surfaces.
- 22.999997 seconds, then the following two individual frames: bright cyan-white tips visibly advance along thin straight segments, leaving paths behind. The camera and fruit are essentially fixed during this inspection interval.
- 23.999995 seconds: more pulses have entered the scene and changed direction around droplets. A ray continues below the water.
- 24.499994 seconds: pulses are distributed across the scene; some direction changes and a warm-colored pulse are visible.

Implementation change: replace the static-only ray field with continuously traveling bright tips, short fading trails, and faint complete paths. Recompute the optical polylines against the animated droplets and fruit. Keep the existing text-free composition and automatic/manual divider.

Evidence: video-rays-24s.png; rays-motion-a.png and rays-motion-b.png show the local app at different times with its divider held fixed.
