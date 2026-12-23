// @ts-nocheck
/**
 * Keeps 60 pictures per second on a busy or slower computer. It watches the real time between frames. When they come too slowly, it first saves
 * where nobody looks (reflections and mirrors less often), then gives the finished picture fewer pixels (a Retina screen has more than anybody needs in
 * motion), and only at the end renders the scene itself more coarsely, which the temporal filter mostly restores. When there is room
 * again, it goes back step by step, and waits longer each time a step back up did not hold.
 */
export class Governor {
  /** reflections, mirrors and big screens: 0 full rate, 1 half, 2 a third */ work = 0; /** 0 = full sharpness ... 6 = the coarsest, see Game.fit() */ res = 0;
  on = true; private t = 0; private n = 0; private bad = 0; private calm = 0; private wait = 10; private tried = 0; private start = 0; private pause = 0; private skip = 90; log: string[] = [];
  constructor(private g) {}
  /** ms between this frame and the last one, real time */
  frame(ms: number) {
    if (!this.on) return; if (ms > 250 || document.hidden) { this.t = this.n = 0; this.skip = 20; return; } if (this.skip > 0) { this.skip--; return; } if (this.pause > 0) { this.pause -= ms / 1000; return; }
    this.t += ms; if (++this.n < 45) return; const avg = this.t / this.n, cpu = this.g.stats.cpu, sec = this.t / 1000; this.t = this.n = 0; if (this.tried > 0) this.tried -= sec;
    if (avg > 17.8) { this.calm = 0; if (++this.bad < 2) return; this.bad = 0; if (this.tried > 0) { this.tried = 0; this.wait = Math.min(120, this.wait * 2); } this.down(avg, cpu); }
    else { this.bad = 0; this.calm += sec; if ((this.work || this.res) && this.calm > this.wait && cpu < 12.5) { this.calm = 0; this.tried = 6; if (this.res && (cpu > 9 || !this.work)) this.res--; else this.work--; this.apply(avg, cpu); } else if (this.calm > 90) this.wait = 10; }
  }
  private down(avg, cpu) {
    if (!this.work && !this.res) this.start = avg; const big = avg > 25 ? 2 : 1;
    // the main thread is the limit: fewer passes help; otherwise the graphics chip is: fewer pixels help
    if (this.work < (cpu > 12.5 ? 2 : 1)) this.work++; else if (this.res < 6) this.res = Math.min(6, this.res + big); else if (this.work < 2) this.work++;
    // nothing helped: the screen or the browser is capped (30 Hz, energy saver), so give the quality back
    else if (avg > this.start * .94) { this.work = this.res = 0; this.pause = 120; } this.apply(avg, cpu);
  }
  private apply(avg, cpu) { this.g.fit(); this.skip = 12; this.log.push(`${(this.g.ctx.time).toFixed(0)}s ${avg.toFixed(1)}ms cpu ${cpu.toFixed(1)} -> work ${this.work} res ${this.res}`); if (this.log.length > 60) this.log.shift(); }
  /** whether a side pass runs in this frame; the phases are spread, so that the passes do not meet in the same frame */
  due(kind: 'mirrors' | 'probe', f: number) { const w = this.work; return kind === 'mirrors' ? w < 2 || f % 2 === 0 : f % (w + 2) === 1; }
}
