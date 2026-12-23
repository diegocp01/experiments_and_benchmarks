/** Everything the cockpit needs to know about the car for one frame. All fields are optional at runtime; missing values keep their last state. */
export interface CockpitState {
  /** steering wheel angle in radians, positive = left turn (counter-clockwise for the driver), about +-3.32 at full lock */
  steerWheelAngle: number;
  speed: number; rpm: number; gear: number; throttle: number; brake: number;
  lap: number; totalLaps: number; position: number;
  /** state of charge 0..1 and electric power flow -1 (harvesting) .. 1 (deploying) */
  battery: number; deploy: number;
  /** FL, FR, RL, RR: degrees C / remaining life 1..0 / degrees C */
  tyreTemps: ArrayLike<number>; tyreWear: ArrayLike<number>; brakeTemps: ArrayLike<number>;
  /** front brake bias as a fraction (0.56) or percent (56) */
  brakeBias: number;
  /** seconds; NaN / Infinity / undefined = no car */
  gapAhead: number; gapBehind: number;
  /** seconds against the reference lap, negative = faster */
  lapDelta: number;
  /** 'none' | 'green' | 'yellow' | 'doubleYellow' | 'blue' | 'red' | 'white' | 'chequered' | 'sc' | 'vsc' (string or list, first known one wins) */
  flags: string | string[];
  aeroMode: string | number | boolean; overtakeAvailable: boolean;
  /** body acceleration in the car frame (x left, y up, z forward), m/s2, gravity excluded */
  accelLocal: ArrayLike<number>;
  suspension?: ArrayLike<number>;
  /** any subset of: frontWing, rearWing, floor, suspension, puncture (wheel index or -1), engine; values 0..1 */
  damage?: Record<string, number>;
  time: number;
  /** 0 = tunnel darkness, 1 = open sun. Drives display and LED brightness when given. */
  ambient?: number;
  /** road texture and kerb energy 0..1, impact impulse in m/s (consumed by HeadMotion) */
  roughness?: number; kerb?: number; impact?: ArrayLike<number>;
  redline?: number;
}
export const defaultState = (): CockpitState => ({ steerWheelAngle: 0, speed: 70, rpm: 11200, gear: 7, throttle: 1, brake: 0, lap: 77, totalLaps: 78, position: 4, battery: .62, deploy: .4, tyreTemps: [98, 101, 94, 95], tyreWear: [.71, .68, .74, .73], brakeTemps: [520, 540, 410, 415], brakeBias: .565, gapAhead: .612, gapBehind: .874, lapDelta: -.128, flags: 'none', aeroMode: 'X', overtakeAvailable: false, accelLocal: [0, 0, 0], time: 0, ambient: 1, roughness: .35 });
