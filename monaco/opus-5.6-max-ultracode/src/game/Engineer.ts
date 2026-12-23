// @ts-nocheck
import TEXT from '../data/radio.json';
import { F, W, CS } from '../sim/Sim.ts';
type Say = { id: string; pr: number; until: number };
const near = (s, a, b) => s > a && s < b;
/** Race engineer: watches the race and chooses what to say. Spoken when a recording exists, always shown as a caption. Uses only game time, so captures and tests repeat exactly. */
export class Engineer {
  private t = 0; private busy = 0; private pr = 0; private quietUntil = 0; private q: Say[] = []; private used = new Map<string, number>(); private group = new Map<string, number>(); private lastGapA = 9; private lastGapB = 9; private pos = 4; private sideT = 0; private side = 0; private battArmed = false; private lapSeen = -1; private lastLap = false; private rival = -1; private done = new Set<string>(); private hist: number[] = []; log: { t: number; id: string }[] = []; enabled = true;
  constructor(private game: any) {}
  reset() { this.t = 0; this.busy = 0; this.pr = 0; this.quietUntil = 0; this.q.length = 0; this.group.clear(); this.pos = 4; this.sideT = 0; this.side = 0; this.lapSeen = -1; this.lastLap = false; this.rival = -1; this.done.clear(); this.lastGapA = this.lastGapB = 9; this.hist.length = 0; this.log.length = 0; }
  /** ids: one of these is chosen (the one used longest ago); pr 0 chatter .. 10 must be heard; cool: seconds before the same group may speak again */
  say(ids: string | string[], pr = 5, cool = 14, maxAge = 2.5) {
    if (!this.enabled) return; const L = (Array.isArray(ids) ? ids : [ids]).filter((i) => TEXT['eng_' + i]); if (!L.length) return; const g = L[0].replace(/_[a-z0-9]+$/, ''); if (this.t - (this.group.get(g) ?? -99) < cool) return; if (pr < 5 && this.t < this.quietUntil) return; let id = L[0], b = 1e9; for (const i of L) { const u = this.used.get(i) ?? -1e3; if (u < b) { b = u; id = i; } } this.group.set(g, this.t); this.used.set(id, this.t); this.q = this.q.filter((x) => x.pr >= pr - 2 || x.pr > 6); this.q.push({ id, pr, until: this.t + maxAge }); this.q.sort((a, c) => c.pr - a.pr);
  }
  private start(x: Say) { const text = TEXT['eng_' + x.id], snd = this.game.sound, line = snd?.engine?.bank?.lines?.get('eng_' + x.id); const d = line?.duration ?? .9 + text.split(' ').length * .33; if (line) snd.say('eng_' + x.id, { interrupt: true, force: true, priority: 9 }); this.busy = d + .15; this.pr = x.pr; this.quietUntil = this.t + d + (x.pr > 6 ? 4 : 7.5); this.game.hud.caption('ENGINEER', text, d + .7); this.log.push({ t: +this.t.toFixed(1), id: x.id }); }
  event(e) {
    const s = this.game.ctx.sim, o = s.out, me = s.player, b = me * CS, A = o[b + F.pos] > 1 ? s.order(o[b + F.pos] - 2) : -1; if (this.game.ctx.state.phase !== 'race') return;
    if (e.a === me) {
      if (e.kind === 'lock') this.say(['lock_a', 'lock_b', 'lock_c'], 4, 30); else if (e.kind === 'spin') this.say('spin', 9, 8, 4); else if (e.kind === 'puncture') { const k = Math.round(e.b); this.say(k === 2 ? 'punc_rl' : k === 3 ? 'punc_rr' : 'punc_fr', 9, 20, 6); } else if (e.kind === 'suspension') this.say('dam_sus', 9, 20, 6); else if (e.kind === 'winglost') this.say('dam_fw2', 9, 20, 6); else if (e.kind === 'wing') this.say('dam_fw', 8, 25, 5); else if (e.kind === 'wall') { if (e.k > 2) this.say(e.k > 9 ? 'dnf_a' : ['dam_ok', 'wall'], 6, 14, 4); } else if (e.kind === 'car' && e.k > 1.2) this.say('dam_hit', 6, 18, 4); else if (e.kind === 'retire') this.say('dnf_b', 10, 60, 9);
    } else if (e.a === A && (e.kind === 'lock' || e.kind === 'mistake' || e.kind === 'spin') && o[b + F.gapA] < 2.2) { const c = s.info(A).code; this.say([({ REY: 'err_rey', MOR: 'err_mor', VAR: 'err_var' } as any)[c] ?? 'err_any'], 8, 9, 1.6); }
  }
  update(dt: number) {
    if (dt <= 0) return; this.t += dt; const g = this.game, S = g.ctx.state, s = g.ctx.sim, o = s.out, me = s.player, b = me * CS, at = o[b + F.s], v = o[b + F.speed]; this.busy -= dt; this.q = this.q.filter((x) => x.until > this.t);
    if (S.phase === 'race') {
      const pos = o[b + F.pos], ga = o[b + F.gapA], gb = o[b + F.gapB], laps = o[b + F.laps], bat = o[b + F.battery], last = laps >= s.global(2) - 1, B = pos < 20 ? s.info(s.order(pos)) : null, A = pos > 1 ? s.info(s.order(pos - 2)) : null, corner = Math.abs(o[b + F.ax]) > 1.1 || o[b + F.brake] > .3;
      if (pos < this.pos && o[b + F.dead] < .5) { this.say(pos === 1 ? ['p1', 'p1_b'] : pos === 2 ? ['p2', 'p2_b'] : pos === 3 ? ['p3', 'p3_b'] : ['gen_pass', 'back'], 9, 3, 4); this.rival = -1; } else if (pos > this.pos) this.say(pos === 5 && B ? ['lost_p5', 'lost_a'] : ['lost_a', 'lost_b'], 7, 6, 4); this.pos = pos;
      if (laps !== this.lapSeen) { if (this.lapSeen >= 0 && last && !this.lastLap) { this.lastLap = true; this.say(['final_a', 'final_b'], 9, 30, 6); } this.lapSeen = laps; }
      // a car beside us
      let sd = 0; for (let k = 0; k < 20; k++) { const i = s.order(k); if (i === me || o[i * CS + F.gone] > .5) continue; let ds = o[i * CS + F.s] - at; if (ds > 1600) ds -= 3288; if (ds < -1600) ds += 3288; if (Math.abs(ds) < 4.4 && Math.abs(o[i * CS + F.n] - o[b + F.n]) < 4.2) sd = o[i * CS + F.n] > o[b + F.n] ? 1 : -1; } if (sd && !this.side) this.say(sd > 0 ? 'side_l' : 'side_r', 8, 5, .8); if (sd) { this.sideT += dt; if (this.sideT > 2.4) { this.say('side_still', 7, 4, .6); this.sideT = 0; } } else if (this.side) { this.say('side_clear', 7, 4, .9); this.sideT = 0; } this.side = sd;
      this.hist.push(ga); if (this.hist.length > 480) this.hist.shift(); const trend = this.hist.length > 300 ? this.hist[0] - ga : 0;
      // closing metres
      if (last) { if (near(at, 2480, 2560)) this.say('last_pool', 6, 60); if (near(at, 2790, 2830) && !this.done.has('ras')) { this.done.add('ras'); this.say(gb < .8 && pos < 4 ? 'last_two' : ga < .7 ? 'last_att' : 'last_ras', 8, 30); } if (near(at, 3010, 3080)) this.say('last_line', 9, 60, 3); if (near(at, 1395, 1440) && bat > .15) this.say('batt_last', 7, 60); }
      if (!corner) {
        const att = ga < 1.1 && pos > 1, def = gb < .75; const H = (id, a, c) => near(at, a, c) && this.say(id, 6, 45, 1.6);
        if (att) { H('att_dev', 3190, 3286); H('att_cas', 700, 760); H('att_mir', 1010, 1060); H('att_hai', 1140, 1175); H('att_por', 1310, 1350); H('att_tun', 1500, 1560); H('att_chi', 1880, 1920); H('att_ras', 2700, 2750); if (v > 62) this.say('slip', 4, 40, 1.5); } if (def) { H('def_dev', 3150, 3230); H('def_chi', 1700, 1800); H('def_ras', 2690, 2760); if (gb < .4 && this.lastGapB > gb + .02) this.say(['def_a', 'def_b', 'def_c'], 6, 22); }
        if (A && this.rival !== A.id && ga < 2.4) { this.rival = A.id; this.say(({ REY: 'riv_rey', MOR: 'riv_mor', VAR: 'riv_var' } as any)[A.code] ?? 'gain_a', 5, 20, 4); }
        if (pos > 1 && ga < 2.3) { if (trend > .22) this.say(ga < .7 ? 'gain_6' : ['gain_a', 'gain_b'], 4, 30); else if (trend < -.35) this.say('drop', 3, 40); const k = ga > 1.8 ? 20 : ga > 1.25 ? 15 : ga > .95 ? 10 : Math.max(1, Math.round(ga * 10)); this.say('gap_' + k, 3, 17); }
        if (B && gb < 1.3) this.say(gb > .9 ? 'beh_10' : gb > .7 ? 'beh_8' : gb > .5 ? 'beh_6' : gb > .3 ? 'beh_4' : 'beh_2', gb < .5 ? 5 : 3, 24); else if (gb > 2 && this.lastGapB > 1.2) this.say('beh_ok', 2, 60);
        if (this.battArmed && o[b + F.throttle] > .9 && v > 30 && bat > .35) { this.battArmed = false; this.say(['batt_exit_a', 'batt_exit_b'], 4, 38, 1.2); } if (bat > .93) this.say('batt_full', 4, 70); else if (bat < .12) this.say('batt_low', 4, 60); if (near(at, 1240, 1290) && bat < .6) this.say('batt_save', 3, 80);
        const T = (k) => o[b + F.wheel + k * 16 + W.Ts]; if (Math.max(T(0), T(1)) > 124) this.say('tyr_front', 4, 70); else if (Math.max(T(2), T(3)) > 126) this.say('tyr_rear', 4, 70); else if (this.t > 26) this.say('tyr_ok', 1, 1e3); if (s.global(22) > .5) this.say(['yel_a', 'yel_b'], 8, 30); if (this.t > 60) this.say(['good_a', 'good_b', 'calm'], 1, 50);
      }
      if (v < 24) this.battArmed = true; this.lastGapA = ga; this.lastGapB = gb;
    }
    const n = this.q[0]; if (n && (this.busy <= 0 || n.pr >= this.pr + 3)) { this.q.shift(); this.start(n); }
  }
  result(pos: number, dead: boolean) { this.q.length = 0; this.busy = 0; this.pr = 0; this.group.clear(); if (dead) this.say('dnf_b', 10, 1, 9); else if (pos === 1) this.say('win', 10, 1, 9); else this.say('res' + Math.min(9, pos), 10, 1, 9); }
}
