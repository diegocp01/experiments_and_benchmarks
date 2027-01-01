// Distances in metres. Positive X starboard, negative Z forward.
export const H = 19.6;
// Published early and late dimensions. Use the later hull as the base
// for the 1986 refit where no intermediate survey is available.
// Station coordinates run from -158 to 159 along the load waterline.
const ft = 0.3048;
export const stationScale = (1040 * ft) / 317;
export function dimensions(year) {
  const original = year === 1963;
  return {
    // Use the Navy's 1,123 ft overall measurement for the projecting
    // catcher lips. The main deck is modeled as a separate 1,088 ft run.
    overall: 1123 * ft,
    waterline: 1040 * ft,
    beam: 133 * ft,
    deckWidth: (original ? 252 : 248) * ft,
    draft: (original ? 35 : 39) * ft,
  };
}
// Estimate of planform from the 1963 bow photograph, and overheads
// taken in 1976 and 1982. Width is set by the survey dimensions.
// X is a transverse ordinate from the centreline, Z a station.
export const bridgeX = 23.2,
  bridgeZ = 53.6;
export const deckFore = 162 - (1088 * ft) / stationScale;
export const lipFore = 163.205 - (1123 * ft) / stationScale;
export const bowHalf = 12.18,
  starboard = 33.7,
  portLift = 39.1;
export const waistZ = -56,
  waistX = -19.82;
export function limits(year) {
  const left = starboard - dimensions(year).deckWidth;
  return [
    [-bowHalf, deckFore],
    [bowHalf, deckFore],
    [19.68, -96.8],
    [19.88, -73],
    [starboard, -50.5],
    [starboard, 106],
    [29.7, 110],
    [29.7, 120.8],
    [22.8, 127.9],
    [22.8, 140.8],
    [19.2, 140.8],
    [17.5, 162],
    [-20.8, 162],
    [-21.22, 143.8],
    [-30.52, 143.8],
    [-30.52, 132.5],
    [-portLift, 125.3],
    [-portLift, 78],
    [-38.46, 47],
    [-38.46, 23.6],
    [-40.38, 17.55],
    [-40.38, -12],
    [-39.09, -19],
    [left, -48],
    [left, waistZ],
    [waistX, waistZ],
    [-19.68, -96.8],
    [-bowHalf, deckFore],
  ];
}
export const outline = limits(2012);
export const lifts = [
  [1, -31.4, starboard],
  [1, 17, starboard],
  [1, 92.5, starboard],
  [-1, 104, portLift],
];
export const cats = [
  [7.1, -65, 6.1, -158],
  [-8.4, -61, -6.3, -158],
  [-15.1, 39, -25.8, waistZ + 0.8],
  [-24.5, 46, -34.38, waistZ + 0.8],
];
export const wires = [121, 109, 97, 85];
export const slope = 37.12 / (162 - waistZ),
  lane = (z) => (z - 162) * slope + 3.62;
export const landingHalf = 8.65;
export const catX = (z) => 7.1 + (z + 65) / 93;
export function edge(z, s, plan = outline) {
  let mx = -1e5;
  for (let i = 1; i < plan.length; i++) {
    const [x1, z1] = plan[i - 1],
      [x2, z2] = plan[i];
    if (z1 === z2 || z < Math.min(z1, z2) || z > Math.max(z1, z2)) continue;
    mx = Math.max(mx, s * (x1 + ((x2 - x1) * (z - z1)) / (z2 - z1)));
  }
  return mx * s;
}
