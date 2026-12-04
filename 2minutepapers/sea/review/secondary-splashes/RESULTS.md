# Falling-water pass: observed results

Build `r187-splash-6`, checked October 31, 2026 in the in-app browser.

## The feedback chain

Before this pass a droplet was deleted on contact and nothing else happened. Now each strike is recorded by the spray solver and scattered into an impact field at solver resolution. That field drives ripples, a bulk pressure impulse, foam, stone wetness and new droplets.

## Falling-water impact check (512 x 256)

| Measure | Result |
|---|---|
| Volume drift after strike | -1.6e-12 relative |
| Ring mean radius at t = 1, 2, 4 s | 0.43, 0.75, 1.51 |
| Spreading rate, t = 2 to 4 s | 0.38 units/s; deep-water group speed at wavelength 0.5 is 0.38 |
| Ring drift on a 1.5 units/s current over 1.25 s | 1.870, expected 1.875 |
| Restoring force vs ideal, wavelength 6 / 8 / 12 / 16 / 24 cells | 0.91 / 1.02 / 0.95 / 0.80 / 0.58 |
| Direction error, axis vs diagonal | at most 2% |

The check also passes at 360 x 180, with a ring drift of 1.853. Wavelengths above about 16 cells are deliberately weak in the ripple layer. They are meant to belong to the bulk solver, and the hand-over between the two around 24 to 40 cells is not accurate.

## Regressions (512 x 256)

| Check | Result |
|---|---|
| Rest, 60 s | PASS; ripple, foam, spray and strikes all exactly 0 |
| Forced, 10 s | PASS; CFL 0.409, mass residual 6.4e-8 |
| Frame grouping 30 / 60 / 120 / jitter | PASS; 0 word mismatches, now including ripple and strike fields |
| Collision | PASS; max height error 4.7e-7 |
| Long run, 120 s | PASS; CFL 0.443, mass residual 3.3e-7, late mean change 3.4e-4 |
| Contact | PASS; all 8 checks |

These harness runs use 32 x 32 spray particles. The full budget was run separately.

## Full scene, 192 x 192 particles, 120 simulated seconds

Active droplets 15.8k to 25.0k of 36.9k, with no growth trend, so spray creating spray does not run away. CFL stays at or below 0.448, there are no nonfinite values or negative-depth corrections, and the mass residual is at most 5.6e-7. Ripple peak stays at or below 0.111, below the 0.3 limit.

## A bug found and fixed along the way

The first ripple scheme applied the wave restoring force before transporting the field. That feeds energy into short waves wherever water moves, about 2/s at wavelength 0.3 and speed 1, against 0.22/s of damping. Ripple heights hit the 0.3 limit in open water. The still-water test could not see this. Transport and restoring are now separate passes, and the check includes a current.

## Performance

58.7 fps was measured at 1632 x 1323 with the pane visible, before the separate transport pass was added. The final build could not be timed live because the pane was hidden, which throttles animation. A direct GPU timing of the final build gives about 90 to 140 ms of simulation per simulated second and about 9 ms median per rendered frame, with an occasional 400 ms outlier while hidden. Treat these as rough figures.

## Scope

The bulk water is still a heightfield and cannot form an overturning sheet. Spray mass is not exchanged with the bulk. Strike strengths are tuned for appearance, not derived from droplet mass, so ring spreading and drift are checked against physics but ring height is not. The rethrown-droplet rate was reduced after the close-up image was taken; `final-reference-camera.jpg` shows the final build from the normal camera, and the final build has not been inspected up close.

## Reproduce

Open `/?splash=6`. In `/tests/verify.html`, run **Falling-water impact** from a fresh page, and reload before switching between flat-bed and scene checks.
