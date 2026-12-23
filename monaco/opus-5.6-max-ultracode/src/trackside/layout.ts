/** What stands beside the track, by side and by s in metres of the game track. Later rows override earlier ones. */
export interface Sect {
  /** beams on top of each other */ R: number; /** paint colour, '' = bare galvanised */ col: string; /** wear 0..1 */ wear: number;
  /** advert film over the beams: cell names, one after the other, len metres each */ film: string[]; len: number; /** one advert every n lengths, plain rail between */ gap: number;
  /** debris fence: 0 none, 1 top bent 45 degrees over the track, 2 straight, 3 long flat arm */ f: number; /** boards on the fence above the rail [height from, to] */ up: string[]; uh: [number, number];
  /** TecPro run in front of the rail, colours in order k r g b w, with optional advert sheet */ tec: string; sheet: string[];
  /** ground behind the barrier */ ap: 'asph' | 'conc' | 'brick' | 'stone' | 'pale'; /** low concrete strip under the rail */ base: number; /** no structure (tunnel builds its own ground) */ tun: boolean;
}
const D: Sect = { R: 3, col: '', wear: .6, film: [], len: 4.05, gap: 1, f: 1, up: [], uh: [1.15, 2.25], tec: '', sheet: [], ap: 'asph', base: 0, tun: false };
type Row = [number, number, Partial<Sect>];
const L: Row[] = [
  [2985, 3288, { col: '#e9e9e4', wear: .45, film: ['VALDORO'], gap: 3, ap: 'pale' }], [3040, 3090, { film: ['KORVANTE'], gap: 2 }], [3150, 3215, { film: ['LUXEMBRA'], gap: 2 }], [3215, 3262, { film: ['VALDORO'], gap: 1 }], [3262, 3288, { film: ['MONTECARLO'], gap: 1 }],
  [0, 160, { col: '#e9e9e4', wear: .45, film: ['VALDORO'], gap: 2, ap: 'pale' }], [18, 44, { film: ['GRANDPRIX'], gap: 1, f: 0 }], [60, 110, { film: ['AUREVIA'], gap: 2 }],
  [160, 206, { tec: 'kkkggrrr', f: 1, ap: 'brick', film: [], col: '' }], [206, 236, { R: 4, film: ['FERROWATT'], ap: 'brick', gap: 1 }],
  [236, 700, { R: 4, wear: .75, ap: 'brick', base: 1 }], [262, 300, { film: ['STRATEON'], gap: 2 }], [372, 420, { film: ['PELAGIQ'], gap: 2 }], [470, 520, { film: ['BELLERIVE'], gap: 2 }], [585, 640, { film: ['ORBIVIA'], gap: 2 }],
  [700, 778, { R: 4, f: 0, film: ['AUREVIA'], gap: 1, base: 1, ap: 'pale' }], [778, 905, { R: 3, ap: 'pale', film: ['KORVANTE'], gap: 3, base: 1 }], [838, 900, { film: ['LUXEMBRA'], gap: 1, f: 1 }],
  [905, 1070, { R: 3, ap: 'pale', film: ['SOLENNE'], gap: 4 }], [1070, 1122, { R: 4, tec: 'kkkkgggg', sheet: ['NIMBRIX'], ap: 'brick', f: 1 }], [1122, 1196, { R: 3, f: 2, ap: 'conc', film: ['HELIOR'], gap: 4, base: 1 }],
  [1196, 1248, { R: 3, f: 0, film: ['VALDORO'], gap: 1, ap: 'conc', wear: .5 }], [1248, 1365, { R: 4, f: 0, ap: 'conc', base: 1, wear: .8 }], [1290, 1322, { film: ['MARROWAY'], gap: 1 }], [1365, 1384, { R: 4, f: 2, base: 1, ap: 'conc' }], [1384, 1424, { tec: 'rrkk', f: 2, ap: 'conc', sheet: ['DATAFJORD'] }], [1424, 1467, { R: 4, f: 2, ap: 'conc', col: '#e9e9e4' }],
  [1467, 1822, { R: 3, f: 0, col: '#eceae4', wear: .7, tun: true, base: 1 }], [1822, 2028, { R: 3, f: 1, ap: 'conc', base: 1 }], [1850, 1900, { film: ['ROWEHALE'], gap: 2 }], [1960, 2028, { film: ['HELIOR'], gap: 1 }],
  [2028, 2112, { R: 3, f: 1, ap: 'conc', film: ['BRISKA'], gap: 1 }], [2112, 2300, { R: 3, f: 1, ap: 'conc', film: ['PELAGIQ'], gap: 4 }], [2300, 2346, { R: 4, f: 1, ap: 'conc', film: ['FERROWATT'], gap: 2 }], [2346, 2468, { R: 3, f: 1, ap: 'conc', film: ['TERRAVOLT'], gap: 3 }],
  [2468, 2494, { R: 4, f: 1, ap: 'conc', film: ['QUILLON'], gap: 1 }], [2494, 2550, { R: 3, f: 1, tec: 'bbww', ap: 'conc', sheet: ['ORBIVIA'] }], [2550, 2618, { f: 1, ap: 'conc', film: ['CIRRUSO'], gap: 2 }], [2618, 2662, { tec: 'gggg', f: 1, ap: 'conc', sheet: ['KAIRON'] }],
  [2662, 2815, { R: 3, f: 1, ap: 'conc', film: ['VENTORA'], gap: 3 }], [2815, 2880, { tec: 'gggk', f: 1, ap: 'conc', sheet: ['LUXEMBRA'] }], [2880, 2955, { R: 4, f: 1, ap: 'conc', film: ['MONTECARLO'], gap: 2, base: 1 }], [2955, 2985, { tec: 'kkgg', f: 1, ap: 'conc', sheet: ['VALDORO'] }],
];
const R: Row[] = [
  [2985, 3288, { col: '#ecebe6', wear: .4, film: ['BRISKA'], gap: 4, f: 2, ap: 'asph' }], [3080, 3150, { film: ['HELIOR'], gap: 2 }], [3215, 3288, { film: ['VALDORO'], gap: 2 }],
  [0, 140, { col: '#ecebe6', wear: .5, f: 2, film: ['AUREVIA'], gap: 5 }], [96, 140, { film: [], f: 0 }], [140, 236, { R: 3, f: 0, film: ['STRATEON'], gap: 1, ap: 'conc' }], [205, 236, { film: ['FERROWATT'], f: 2 }],
  [236, 690, { R: 4, wear: .7, f: 2, ap: 'conc', base: 1 }], [320, 372, { film: ['OXHALO'], gap: 3 }], [540, 600, { film: ['ZENTARO'], gap: 3 }],
  [690, 782, { R: 4, f: 1, ap: 'asph', film: ['HELIOR'], gap: 2, base: 1 }], [712, 756, { tec: 'kkrr', sheet: ['STRATEON'], film: [] }],
  [782, 905, { R: 3, f: 0, ap: 'pale', film: ['VALDORO'], gap: 1 }], [905, 1068, { R: 3, f: 2, ap: 'conc', up: ['NIMBRIX', 'NIMBRIX', 'SOLENNE', 'SOLENNE', 'PELAGIQ', 'PELAGIQ'], uh: [1.12, 2.45] }], [1068, 1124, { R: 4, f: 0, ap: 'conc', base: 1, film: ['ROWEHALE'], gap: 2 }],
  [1124, 1198, { R: 3, f: 2, ap: 'conc', film: ['CIRRUSO'], gap: 3 }], [1198, 1262, { tec: 'kkgg', sheet: ['LUXEMBRA'], f: 0, ap: 'brick' }], [1262, 1340, { R: 3, f: 0, ap: 'conc', film: ['FERROWATT', 'ORBIVIA'], gap: 1 }], [1340, 1467, { R: 4, f: 0, ap: 'conc', base: 1, wear: .8 }], [1376, 1408, { film: ['TERRAVOLT'], gap: 1 }], [1430, 1467, { col: '#e9e9e4' }],
  [1467, 1822, { R: 3, f: 0, col: '#eceae4', wear: .8, tun: true, base: 1 }], [1822, 1955, { R: 3, f: 0, ap: 'conc', base: 1 }], [1955, 2024, { R: 3, f: 3, ap: 'conc', base: 1, film: ['KAIRON'], gap: 3 }], [2024, 2102, { tec: 'rrww', sheet: ['HELIOR'], f: 1, ap: 'conc' }],
  [2102, 2330, { R: 3, f: 2, ap: 'conc', up: ['BRISKA', 'BRISKA', 'BRISKA', 'DATAFJORD', 'DATAFJORD', 'DATAFJORD'], uh: [1.12, 2.1] }], [2330, 2378, { tec: 'kkrr', sheet: ['VALDORO'], f: 1, ap: 'conc' }], [2378, 2490, { R: 4, f: 1, ap: 'conc', film: ['VENTORA'], gap: 4 }], [2490, 2530, { tec: 'bbbb', sheet: ['ORBIVIA'], f: 1, ap: 'conc' }],
  [2530, 2626, { R: 3, f: 2, ap: 'pale', film: ['OXHALO'], gap: 2 }], [2626, 2652, { R: 3, f: 2, film: ['QUILLON'], ap: 'pale' }], [2652, 2706, { tec: 'ggkk', sheet: ['STRATEON'], f: 2, ap: 'conc' }], [2706, 2836, { R: 3, f: 2, ap: 'conc', film: ['BELLERIVE'], gap: 3, up: ['VENTORA'], uh: [1.12, 2.2] }],
  [2836, 2888, { R: 4, f: 0, col: '#c4141f', wear: .6, film: ['MONACO'], gap: 2, ap: 'conc' }], [2888, 2934, { R: 3, f: 0, col: '#e9b400', wear: .5, ap: 'conc' }], [2934, 2985, { R: 3, f: 0, col: '#ecebe6', film: ['VALDORO'], gap: 1, ap: 'conc', wear: .4 }],
];
export function sect(side: 1 | -1, s: number): Sect { const o = { ...D }; for (const [a, b, p] of side > 0 ? L : R) if (s >= a && s < b) Object.assign(o, p, p.col !== undefined && p.film === undefined && p.R !== undefined ? {} : {}); return o; }
/** closed openings: [s, side, length, colour of the gate] with padded ends */
export const GATES: [number, 1 | -1, number, string][] = [[252, 1, 4.05, '#c8242b'], [336, 1, 4.05, '#c8242b'], [444, 1, 4.05, '#c8242b'], [560, 1, 4.05, '#c8242b'], [664, 1, 4.05, '#e2541b'], [820, 1, 4.05, '#e2541b'], [1010, 1, 4.05, '#e2541b'], [1176, -1, 4.05, '#e2541b'], [1508, -1, 4.05, '#e2541b'], [1604, -1, 4.05, '#e2541b'], [1716, -1, 4.05, '#e2541b'], [1836, -1, 4.05, '#e2541b'], [1932, 1, 4.05, '#e2541b'], [2168, -1, 4.05, '#e2541b'], [2264, 1, 4.05, '#e2541b'], [2400, -1, 4.05, '#e2541b'], [2584, 1, 4.05, '#e2541b'], [2744, 1, 4.05, '#e2541b'], [3106, -1, 4.05, '#e2541b'], [3180, 1, 4.05, '#e2541b'], [120, 1, 4.05, '#e2541b']];
/** light panels and marshal posts: [s, side] */
export const POSTS: [number, 1 | -1][] = [[70, 1], [214, 1], [345, -1], [515, -1], [660, 1], [770, 1], [925, 1], [1062, 1], [1150, -1], [1275, 1], [1420, -1], [1560, -1], [1740, -1], [1905, 1], [2110, 1], [2290, 1], [2455, 1], [2600, 1], [2790, 1], [2925, 1], [3060, 1], [3205, -1]];
