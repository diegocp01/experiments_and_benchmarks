/** What the driver's hands do with the wheel. The front wheels react to every bump and slide; hands do not: they follow with a little inertia,
 *  never faster than a person turns a wheel, and the arms never cross. Only the picture uses this, the car is steered by the simulation. */
export class Hands {
  angle = 0; private v = 0; private k = 0;
  /** key or stick, -1..1: with driving help the car needs only a degree or two at speed, the hands still show what the driver asks for */ lead = 0;
  /** steer: -1..1 from the simulation; returns the angle of the wheel in radians, + = left */
  step(steer: number, dt: number) {
    this.k += (this.lead - this.k) * Math.min(1, dt * 7); const raw = steer * 3.32 + this.k * .17, goal = 1.78 * Math.tanh(raw / 2); if (!(dt > 0)) return this.angle; if (dt > .25) { this.angle = goal; this.v = 0; return goal; }
    const n = Math.ceil(dt / .008), h = dt / n, w = 8.5; for (let i = 0; i < n; i++) { this.v += (w * w * (goal - this.angle) - 2 * w * this.v) * h; this.v = Math.max(-4.2, Math.min(4.2, this.v)); this.angle += this.v * h; } return this.angle;
  }
}
