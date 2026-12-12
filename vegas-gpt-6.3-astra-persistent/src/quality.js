// Fit the GPU work to the device. Use a time window as well as a frame
// count to detect overload quickly even at low frame rates.
export const scales = [1, 0.812, 0.641, 0.491]
export class FrameBudget {
  constructor(now) {
    this.reset(now)
  }
  reset(now) {
    this.tier = 0
    this.measureAfter = now + 2400
    this.fastSince = 0
    this.retryAfter = 0
    this.samples = []
  }
  sample(now, dt) {
    if (now < this.measureAfter || dt < 0.002 || dt > 2) return
    const a = this.samples
    a.push(dt)
    if (a.length < 96 && (a.length < 12 || now - this.measureAfter < 2300)) return
    a.sort((a, b) => a - b)
    const typical = a[Math.floor(a.length * 0.57)],
      slow = a[Math.floor(a.length * 0.9)]
    this.samples = []
    this.measureAfter = now
    // A steady 30 Hz display (including low power mode) is not a reason
    // to repeatedly halve the resolution. Check for sustained missed frames.
    const late = typical > 0.036 || (typical > 0.029 && slow > 0.042)
    if (typical > 0.019 || slow > 0.023) this.fastSince = 0
    else if (!this.fastSince) this.fastSince = now
    let next = this.tier
    if (late) next = Math.min(scales.length - 1, this.tier + (typical > 0.075 ? 2 : 1))
    else if (this.tier > 0 && this.fastSince && now - this.fastSince > 12500 && now > this.retryAfter) {
      next--
      this.retryAfter = now + 60000
    }
    if (next === this.tier) return
    this.fastSince = 0
    this.tier = next
    this.measureAfter = now + 1600
    return scales[next]
  }
}
