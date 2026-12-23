// AudioWorklet glue for race-dsp.wasm. Two processors share one wasm module: 'race-dsp' (all synthesis and propagation) and 'race-master' (final mix).
const Q = 128;
function boot(module) {
  const imp = {}; for (const i of WebAssembly.Module.imports(module)) (imp[i.module] ??= {})[i.name] = () => 0;
  const x = new WebAssembly.Instance(module, imp).exports; x._initialize?.(); x.init(sampleRate); return x;
}
const view = (x, p, n) => new Float32Array(x.memory.buffer, p, n);

class RaceDsp extends AudioWorkletProcessor {
  constructor(o) {
    super(); const { module, hrir } = o.processorOptions; const x = this.x = boot(module); if (hrir) view(x, x.hrirPtr(), hrir.length).set(hrir);
    this.inp = view(x, x.inPtr(), x.inLen()); this.out = view(x, x.outPtr(), 8 * Q); this.stat = view(x, x.statPtr(), 16); this.n = 0; this.cost = 0; this.meter = 0;
    this.port.onmessage = ({ data: m }) => {
      switch (m.k) {
        case 's': this.inp.set(m.buf); if (m.ev) for (const e of m.ev) x.event(e.t, e.type, e.x, e.y, e.z, e.s, e.seed, e.own); x.push(m.t, currentTime); this.port.postMessage({ k: 'b', buf: m.buf, a: m.a }, [m.buf.buffer]); break;
        case 'car': x.setCar(m.slot, m.team, m.car); break;
        case 'echo': x.setEcho(m.i, m.x, m.y, m.z, m.g, m.fc); break;
        case 'meter': this.meter = m.every | 0; break;
        case 'ping': this.port.postMessage({ k: 'pong', a: m.a }); break;
      }
    };
  }
  process(_, outs) {
    const { x, out } = this; const len = outs[0][0].length;
    for (let o = 0; o + Q <= len; o += Q) {
      x.setClock(currentTime + o / sampleRate); x.render();
      outs[0][0].set(out.subarray(0, Q), o); outs[0][1].set(out.subarray(Q, 2 * Q), o);
      for (let i = 0; i < 4; i++) outs[1 + i][0].set(out.subarray((2 + i) * Q, (3 + i) * Q), o);
      outs[5][0].set(out.subarray(6 * Q, 7 * Q), o); outs[5][1].set(out.subarray(7 * Q, 8 * Q), o);
    }
    if (this.meter && ++this.n % this.meter === 0) this.port.postMessage({ k: 'm', s: Array.from(this.stat.subarray(0, 4)) });
    return true;
  }
}
class RaceMaster extends AudioWorkletProcessor {
  constructor(o) {
    super(); const x = this.x = boot(o.processorOptions.module); this.inp = view(x, x.masterIn(), 10 * Q); this.out = view(x, x.masterOut(), 2 * Q); this.n = 0; this.meter = 0;
    this.port.onmessage = ({ data: m }) => { if (m.k === 'set') for (const [i, v] of m.v) x.masterSet(i, v); else if (m.k === 'meter') this.meter = m.every | 0; else if (m.k === 'ping') this.port.postMessage({ k: 'pong', a: m.a }); };
  }
  process(ins, outs) {
    const { x, inp, out } = this; const len = outs[0][0].length;
    for (let o = 0; o + Q <= len; o += Q) {
      for (let b = 0; b < 5; b++) for (let c = 0; c < 2; c++) { const ch = ins[b], src = ch.length ? ch[Math.min(c, ch.length - 1)] : null, k = (b * 2 + c) * Q; if (src) inp.set(o ? src.subarray(o, o + Q) : src.length === Q ? src : src.subarray(0, Q), k); else inp.fill(0, k, k + Q); }
      x.masterRender(); outs[0][0].set(out.subarray(0, Q), o); outs[0][1].set(out.subarray(Q, 2 * Q), o);
    }
    if (this.meter && ++this.n % this.meter === 0) { const p = x.masterStats(); this.port.postMessage({ k: 'm', s: Array.from(view(x, p, 10)) }); }
    return true;
  }
}
registerProcessor('race-dsp', RaceDsp); registerProcessor('race-master', RaceMaster);
