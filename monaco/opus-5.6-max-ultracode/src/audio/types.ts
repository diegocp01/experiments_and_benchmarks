// Public data contract of the audio module. All units SI, world frame as in docs/ARCHITECTURE.md (x east, y up, z south).
export type Vec3Like = { x: number; y: number; z: number } | ArrayLike<number>;

export interface CarAudio {
  id: number; pos: Vec3Like; vel: Vec3Like;
  /** unit vector of the nose; falls back to the direction of motion */ forward?: Vec3Like;
  rpm: number; /** 0..1 */ throttle: number; /** 1..8 (0 neutral, -1 reverse) */ gear: number;
  /** engine torque fraction, -0.3 (overrun) .. 1 (full torque) */ load: number; /** ground speed m/s */ speed: number;
  /** MGU-K power fraction: +1 full deployment, -1 full harvest */ deploy: number;
  /** combined slip per wheel, FL FR RL RR; 1 = peak grip, above 1 sliding */ slip: ArrayLike<number>;
  /** brake lock per wheel 0..1, FL FR RL RR */ locked: ArrayLike<number>;
  /** false/true or 0..1 */ onKerb: boolean | number; isPlayer: boolean; /** floor contact 0..1 (titanium skids, sparks) */ scrape: number;
  /** how much buildings block the straight path to the listener, 0 clear .. 1 fully hidden (smooth it, or let the engine do it) */ occlusion?: number;
  brake?: number; puncture?: number; damage?: number; /** index into the supplier timbres; defaults to a hash of the id */ team?: number;
}
export interface AudioEvent {
  /** impact: car into barrier; contact: car to car; debris; puncture; thump: suspension strike; crack: carbon breaking; crowdCheer, crowdGasp, airhorn, boathorn, glass, cork, gull, camera: ambience one-shots */
  type: 'impact' | 'contact' | 'debris' | 'puncture' | 'thump' | 'crack' | 'crowdCheer' | 'crowdGasp' | 'airhorn' | 'boathorn' | 'glass' | 'cork' | 'gull' | 'camera' | string;
  pos: Vec3Like; /** 0..1; 1 = race ending. For impacts pass impulse[N s] / 9000 clamped */ strength: number; /** id of the car involved, used to decide whether the player feels it through the chassis */ car?: number;
}
export interface AudioState {
  /** simulation seconds; may pause or run slower than real time */ time: number;
  listener: { pos: Vec3Like; vel: Vec3Like; forward: Vec3Like; up: Vec3Like };
  /** 0 = open air, 1 = inside the player's helmet */ inside: number;
  /** acoustic surroundings of the listener, weights should sum to about 1; wallL / wallR: metres to the nearest barrier or facade beside the car (0 = none) */
  env: { street: number; open: number; tunnel: number; interior: number; wallL?: number; wallR?: number };
  cars: CarAudio[];
  /** car-local acceleration m/s2: x to the left, y up, z forward (gravity removed) */
  player?: { accel: Vec3Like; brake: number; damage: number; /** 0..1 breathing effort */ exertion?: number; /** 0..1 turbulence behind another car */ dirtyAir?: number; /** 0..1 */ flatSpot?: number };
  crowd?: { pos: Vec3Like; /** number of people or relative size 0..1 */ size: number; /** 0..1 */ excitement: number }[];
  helicopters?: { pos: Vec3Like; vel: Vec3Like }[];
  tvs?: { pos: Vec3Like }[]; sea?: { pos: Vec3Like } | null;
  /** events since the previous update */ events?: AudioEvent[];
  /** collisions since the previous update and surfaces grinding now, see impacts.ts; focus: the car the camera follows, -1 none */ hits?: any[]; rubs?: any[]; focus?: number;
  /** replay slow motion: 1 = real time; lowers engine pitch */ timeScale?: number;
}
export interface LineInfo { id: string; speaker: string; text: string; language: string; duration: number; file: string; tags: string[]; priority: number; group?: string; energy?: number }

export const vx = (v: any): number => (v.x !== undefined ? v.x : v[0]);
export const vy = (v: any): number => (v.y !== undefined ? v.y : v[1]);
export const vz = (v: any): number => (v.z !== undefined ? v.z : v[2]);
