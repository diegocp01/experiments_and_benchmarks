#pragma once
#include "qss.h"
// Racing intelligence. Every driver plans in track space (25 Hz) over ~190 m, scoring candidate lines against predicted rivals,
// then steers/brakes/accelerates the same physical car the player drives.
struct Driver { real pace = .97, brake = .95, aggr = .5, defend = .5, risk = .5, react = .2, steady = .9, wearGrip = 1; };
struct VTable {  // corner speed by (grip, curvature)
  static const int NM = 41, NKv = 96; float v[NM][NKv];
  static real kOf(int i) { real u = i / (real)(NKv - 1); return .0002 + .135 * u * u; }
  void build() { for (int m = 0; m < NM; m++) { Limits l; l.mu = .55 + m * .015; for (int i = 0; i < NKv; i++) v[m][i] = (float)qss::vCorner(kOf(i), 0, 0, l); } }
  real get(real mu, real k) const { real a = clampv((mu - .55) / .015, 0.0, NM - 1.001), b = std::sqrt(std::max(0.0, std::fabs(k) - .0002) / .135) * (NKv - 1); b = std::min(b, NKv - 1.001); int i = (int)a, j = (int)b; real f = a - i, g = b - j; return mix(mix(v[i][j], v[i][j + 1], g), mix(v[i + 1][j], v[i + 1][j + 1], g), f); }
};
enum Mode { FREE = 0, FOLLOW, ATTACK, DEFEND, YIELD_, RECOVER, COOL };
struct Plan { static const int NS = 64; real s0 = 0, h = 3; float n[NS], k[NS], v[NS], t[NS]; real at(const float *a, real ds) const { real q = clampv(ds / h, 0.0, NS - 1.001); int i = (int)q; return a[i] + (a[i + 1] - a[i]) * (q - i); } };
struct Brain {
  Plan pl; Driver d; int mode = FREE, target = -1, chaser = -1; real off = 0, pressure = 0, errV = 1, errS = -1, errLen = 0, errTc = 0, gapA = 99, gapB = 99, boostOn = 0, thr = 0, brk = 0, st = 0, stuck = 0, revT = 0, side = 0, vcap = 200, muE = 1, costBest = 0, cool = 0, defT = 0; int errKind = 0, lastCornerS = -1; Rng rng; int autop = 1; int rec = 0, dir = 1; real recT = 0, dirT = 0, limpT = 0, okT = 0; int limp = 0;
  int turn = 0; int hand = 0; real handN = 0, handK = 0, handLo = -99, handHi = 99; // steering help: a person says how far from the racing line the car should run
};
struct Rival { int id; real ds, n, v; const Plan *pl; bool dead; int lapDiff; };

struct Planner {
  const Track &T; const VTable &V; mutable real n0 = 0, m0 = 0; real keep = 0; /* extra room to the walls */ Planner(const Track &t, const VTable &v) : T(t), V(v) {}
  struct Cand { real tgt; int kind; real D = 1; };
  // kind 0: offset from racing line; 1: absolute fraction of the corridor until the next corner entry; 2: what a person asks for: less of it where the road bends hard, never into a neighbour
  void corridor(real s, real &lo, real &hi) const { real wl = std::min<real>(T.lerpA(T.wl, s) + .15, T.lerpA(T.bl, s) - .28), wr = std::min<real>(T.lerpA(T.wr, s) + .15, T.lerpA(T.br, s) - .28); hi = wl - 1.02 - keep; lo = -wr + 1.02 + keep; }
  void build(const Car &c, const Brain &b, Cand cd, Plan &p, real *rl, real *lo, real *hi, real mu, real bf, real cap, bool boost) const {
    const int N = Plan::NS; const real h = p.h; const real v0 = std::max(c.speed(), 4.0); real d0 = n0 - rl[0], sl0 = m0 - (rl[1] - rl[0]) / h;
    real D = clampv(v0 * (1.05 - .25 * b.d.aggr) * cd.D, 12.0, 170.0); static thread_local real nn[Plan::NS + 2], q[Plan::NS + 2];
    for (int i = 0; i < N; i++) { real tg = cd.kind == 2 ? clampv(cd.tgt * (1 - .88 * smooth(.008, .035, std::fabs(T.lerpA(T.rk, T.wrapS(p.s0 + i * h))))), b.handLo, b.handHi) : cd.kind == 0 ? cd.tgt : (mix(lo[i], hi[i], cd.tgt) - rl[i]); if (cd.kind == 1) { real z = i * h; tg *= 1 - smooth(110, 175, z); } real x = i * h / D, dl; if (x < 1) { real x2 = x * x, x3 = x2 * x, e = 6 * x3 * x2 - 15 * x2 * x2 + 10 * x3, g = x - 6 * x3 + 8 * x2 * x2 - 3 * x3 * x2; dl = d0 * (1 - e) + tg * e + sl0 * D * g; } else dl = tg; nn[i] = clampv(rl[i] + dl, i < 3 ? std::min(lo[i], n0) : lo[i], i < 3 ? std::max(hi[i], n0) : hi[i]); }
    for (int i = 0; i < N; i++) nn[i] -= rl[i]; for (int it = 0; it < 2; it++) { std::memcpy(q, nn, sizeof(real) * N); for (int i = 1; i < N - 1; i++) nn[i] = .22 * q[i - 1] + .56 * q[i] + .22 * q[i + 1]; } for (int i = 0; i < N; i++) nn[i] += rl[i];
    for (int i = 0; i < N; i++) {
      int a = std::max(0, i - 1), e = std::min(N - 1, i + 1); real dl = nn[i] - rl[i], da = nn[a] - rl[a], de = nn[e] - rl[e]; real dd = (i == 0 || i == N - 1) ? 0 : (de - 2 * dl + da) / (h * h); real s = p.s0 + i * h, k0 = T.lerpA(T.rk, T.wrapS(s)), kc = T.lerpA(T.k, T.wrapS(s)); real A = std::max(.3, 1 - dl * k0), m1 = std::max(.4, 1 - rl[i] * kc); p.n[i] = (float)nn[i]; p.k[i] = (float)(k0 / A + dd / (m1 * m1));
    }
    float kk[Plan::NS]; for (int i = 0; i < N; i++) { int a = std::max(0, i - 1), e = std::min(N - 1, i + 1); kk[i] = .25f * p.k[a] + .5f * p.k[i] + .25f * p.k[e]; }
    Limits L; for (int i = 0; i < N; i++) { p.k[i] = kk[i]; real s = T.wrapS(p.s0 + i * h), off = std::fabs(p.n[i] - rl[i]), m = mu * (1 - (cd.kind == 2 ? .10 : .055) * smooth(cd.kind == 2 ? .5 : 1.2, 4, off)); real vert = 0, cm = T.lerpA(T.cam, s); { real y0 = T.baseY(T.wrapS(s - 8), 0), y1 = T.baseY(s, 0), y2 = T.baseY(T.wrapS(s + 8), 0); vert = (y0 + y2 - 2 * y1) / 64; } real v = V.get(m, kk[i]); real adj = (vert * v * v - P::G * (kk[i] > 0 ? cm : -cm) / 1.8) / std::max(9.0, (real)qss::load(v, L, 0)); v *= 1 + .5 * clampv(adj, -.35, .35); p.v[i] = (float)std::min(std::min(v, cap), (real)108); }
    L.mu = mu; L.pow = (boost ? P::PICE + P::PK * .97 : P::PICE + 128e3) * (1 - .4 * (1 - c.powK)); L.cd = P::CDA * (1 - .8 * c.wakeDrag);
    for (int i = N - 2; i >= 0; i--) { real v = p.v[i + 1], la = std::max(4.0, (real)qss::latCap(v, L, 0)), ay = v * v * std::fabs(p.k[i]), u = std::pow(std::max(.02, 1 - std::pow(std::min(1.0, ay / la), 1.65)), .88); real s = T.wrapS(p.s0 + i * h), sl = (T.y[T.wrap((int)(s / T.ds) + 3)] - T.y[T.wrap((int)(s / T.ds))]) / 3; real a = u * qss::brkCap(v, L, 0) * bf + qss::drag(v, L) + P::G * sl; p.v[i] = (float)std::min((real)p.v[i], std::sqrt(v * v + 2 * std::max(2.0, a) * h)); }
    real v = v0; p.t[0] = 0; for (int i = 0; i < N; i++) { if (i == 0) { p.v[0] = (float)std::min((real)p.v[0], v0 + .5); continue; } real la = std::max(4.0, (real)qss::latCap(p.v[i - 1], L, 0)), ay = sq(p.v[i - 1]) * std::fabs(p.k[i - 1]), u = std::sqrt(std::max(.03, 1 - sq(std::min(1.0, ay / la)))); v = p.v[i - 1]; real s = T.wrapS(p.s0 + i * h), sl = (T.y[T.wrap((int)(s / T.ds) + 2)] - T.y[T.wrap((int)(s / T.ds))]) / 2; real a = std::min(u * qss::brkCap(v, L, 0) * .56, qss::accCap(v, L, 0)) - qss::drag(v, L) - P::G * sl; p.v[i] = (float)std::min((real)p.v[i], std::sqrt(std::max(9.0, v * v + 2 * a * h))); real lp = h * std::max(.4, 1 - p.n[i] * T.lerpA(T.k, s)); p.t[i] = (float)(p.t[i - 1] + 2 * lp / (std::max(p.v[i - 1], 3.f) + std::max(p.v[i], 3.f))); }
  }
  // time a rival needs to reach track distance x ahead of its current position
  static real rivalTime(const Rival &r, real x) { if (r.dead || r.v < 1.5) return x <= 0 ? -1 : 1e3; const Plan &p = *r.pl; if (x <= 0) return x / std::max(r.v, 3.0); real q = x / p.h; if (q >= Plan::NS - 1) return p.t[Plan::NS - 1] + (x - (Plan::NS - 1) * p.h) / std::max(p.v[Plan::NS - 1], 5.f); int i = (int)q; return p.t[i] + (p.t[i + 1] - p.t[i]) * (q - i); }
  static real rivalN(const Rival &r, real x) { if (r.dead || r.v < 1.5 || x <= 0) return r.n; return r.pl->at(r.pl->n, x); }
  static real rivalDist(const Rival &r, real t) { if (r.dead) return 0; const Plan &p = *r.pl; int i = 0; while (i < Plan::NS - 2 && p.t[i + 1] < t) i++; real f = clampv((t - p.t[i]) / std::max(1e-4f, p.t[i + 1] - p.t[i]), 0.0, 1.0); return (i + f) * p.h; }
  void plan(Car &c, Brain &b, const Rival *rv, int nr, real now, bool lastLap, bool yellow) {
    const int N = Plan::NS; real rl[Plan::NS], lo[Plan::NS], hi[Plan::NS]; const real h = 3; Plan best, p; best.s0 = p.s0 = c.s; best.h = p.h = h;
    for (int i = 0; i < N; i++) { real s = T.wrapS(c.s + i * h); rl[i] = T.lerpA(T.rn, s); corridor(s, lo[i], hi[i]); if (hi[i] < lo[i]) hi[i] = lo[i] = .5 * (hi[i] + lo[i]); rl[i] = clampv(rl[i], lo[i], hi[i]); }
    // start from the previous plan while the car tracks it, so the path controller keeps its feedback
    { V3 vb = tmul(c.R, c.v); n0 = c.n; m0 = std::tan(clampv(c.psi + std::atan2(vb.x, std::max(3.0, vb.z)), -.6, .6)) * (1 - c.n * T.lerpA(T.k, c.s)); real x = T.dS(c.s, b.pl.s0); if (x > 0 && x < 40 && b.pl.t[Plan::NS - 1] > 0) { real np = b.pl.at(b.pl.n, x), mp = (b.pl.at(b.pl.n, x + 1.5) - np) / 1.5, e = c.n - np; if (std::fabs(e) < .9 && std::fabs(m0 - mp) < .14) n0 = np + .12 * e, m0 = mp + .12 * (m0 - mp); } }
    real mu = b.d.pace * std::min(std::min(c.tyreMu(c.wh[0]), c.tyreMu(c.wh[1])), std::min(c.tyreMu(c.wh[2]), c.tyreMu(c.wh[3]))) * c.muK * (1 - .10 * (c.wing[0] + c.wing[1])) * (1 - .15 * c.rear) * (1 - .10 * c.floorD) * (1 - .30 * std::max(std::max(c.susp[0], c.susp[1]), std::max(c.susp[2], c.susp[3]))) * (1 - .10 * c.wakeF); b.muE = mu;
    real cap = b.mode == COOL ? b.cool : 200; if (yellow) cap = std::min(cap, 52.0), mu *= .93; real bf = b.d.brake;
    // situation
    const Rival *ah = nullptr, *bh = nullptr; for (int i = 0; i < nr; i++) { const Rival &r = rv[i]; if (r.ds > 3.5 && (!ah || r.ds < ah->ds)) ah = &r; if (r.ds < -2.5 && !r.dead && (!bh || r.ds > bh->ds)) bh = &r; }
    real v0 = std::max(c.speed(), 5.0); b.gapA = ah ? ah->ds / v0 : 99; b.gapB = bh ? -bh->ds / std::max(bh->v, 5.0) : 99; b.target = ah ? ah->id : -1; b.chaser = bh ? bh->id : -1;
    // next braking zone on the reference line
    Cand c0{0, 0}; build(c, b, c0, p, rl, lo, hi, mu, bf, cap, false); int iB = -1; real vmx = 0; for (int i = 0; i < N; i++) { vmx = std::max(vmx, (real)p.v[i]); if (p.v[i] < vmx * .78) { iB = i; break; } } int iC = 0; if (iB > 0) { iC = iB; for (int i = iB; i < N; i++) { if (p.v[i] < p.v[iC]) iC = i; if (p.v[i] > p.v[iC] * 1.12) break; } } real inside = iC ? (p.k[iC] > 0 ? 1 : -1) : 0; real tB = iB > 0 ? p.t[iB] : 9;
    bool attacking = ah && !ah->dead && b.gapA < 1.0 && ah->lapDiff == 0; if (attacking) bf = std::min(1.0, bf + (.02 + .045 * b.d.aggr) * (lastLap ? 1.15 : 1));
    real pAtk = (bh && bh->lapDiff == 0) ? smooth(.95, .35, b.gapB) * smooth(3.4, 1.6, tB) * (iB > 0) : 0; b.pressure = clampv(b.pressure + .04 * (bh && b.gapB < .8 ? 1 : -.6) / 6, 0.0, 1.0);
    // pressure-induced mistakes: decided once per corner, physically expressed through a late brake point or early throttle
    if (b.hand) b.errKind = 0, b.errS = -1, b.errV = 1; else if (iC && tB < 1.6 && tB > .5) { int cs = (int)T.wrapS(c.s + iC * h) / 40; if (cs != b.lastCornerS) { b.lastCornerS = cs; real pr = (1 - b.d.steady) * (.10 + .55 * b.pressure * b.pressure + (attacking ? .22 * b.d.risk : 0)) * (lastLap ? 1.3 : 1); if (b.rng.f() < pr) { b.errKind = b.rng.f() < .62 ? 1 : 2; b.errV = b.errKind == 1 ? 1.035 + .05 * b.rng.f() : 1.0; b.errS = T.wrapS(c.s + iC * h + (b.errKind == 1 ? 12 : 40)); b.errLen = iC * h + 60; } } }
    if (b.errS >= 0 && T.dS(b.errS, c.s) < 0) { b.errS = -1; b.errKind = 0; b.errV = 1; } if (b.errKind == 1) mu *= b.errV * b.errV, bf = std::min(1.12, bf * 1.07);
    static const Cand cs[] = {{0, 0, 1}, {0, 0, 1.55}, {0, 0, 2.4}, {0, 0, .62}, {1.1, 0}, {-1.1, 0}, {2.3, 0}, {-2.3, 0}, {3.6, 0}, {-3.6, 0}, {0, 1}, {1, 1}, {.33, 1}, {.67, 1}, {.5, 1}}; real bc = 1e9; int bi = 0; real bd = 0; bool boost = b.boostOn > .5;
    // steering help: a car that is next to us, or that we are about to pass, keeps its width; only a key held towards it lets the wheels touch
    real hn = b.handN; if (b.hand) { real tl = -99, th = 99; for (int r = 0; r < nr; r++) { const Rival &R_ = rv[r]; const bool wreck = R_.dead || (R_.v < 4 && v0 > 9); if (R_.ds < -7 || R_.ds > (wreck ? 75 : 17) || (!wreck && std::fabs(R_.ds) > 6.3 && std::fabs(c.n - R_.n) < 1.75)) continue; const int at = clampv((int)(R_.ds / h), 0, N - 1); const bool left = wreck && R_.ds > 5 ? R_.n - lo[at] > hi[at] - R_.n : R_.n > c.n; const real mg = 2.26 + (R_.dead ? .5 : 0) - .62 * smooth(.35, 1, left ? b.handK : -b.handK) * (std::fabs(R_.ds) < 6 && !R_.dead); for (int i = 0; i < N && p.t[i] < (wreck ? 4 : 2.4); i++) { const real rs = rivalDist(R_, p.t[i]) + R_.ds - i * h; if (std::fabs(rs) > 6.8) continue; const real q = rivalN(R_, rivalDist(R_, p.t[i])) - rl[i]; if (left) th = std::min(th, q - mg); else tl = std::max(tl, q + mg); } } if (tl > th) tl = th = .5 * (tl + th); b.handLo = tl; b.handHi = th; }
    const Cand mine{hn, 2, .80}; for (int q = 0; q < (b.hand ? 1 : 15); q++) {
      if (q > 3 && nr == 0 && std::fabs(c.n - rl[0]) < 1.5) break; build(c, b, b.hand ? mine : cs[q], p, rl, lo, hi, mu, bf, cap, boost); real J = p.t[N - 1] - .010 * (p.v[N - 1]), delay = 0, risk = 0; bool passes = false;
      for (int r = 0; r < nr; r++) { const Rival &R_ = rv[r]; const real LC = 5.55; bool along = std::fabs(R_.ds) < LC + .3; real mg = 2.02 + .28 * (1 - b.d.risk) + (R_.dead ? .5 : 0); if (R_.ds < -(LC + 2) ) continue;
        for (int i = 0; i < N; i += 1) { real x = i * h; real t = p.t[i] + delay; if (R_.ds > 0 || along) { real need = rivalTime(R_, x - R_.ds + LC + .4 + .03 * p.v[i]); real nr_ = rivalN(R_, x - R_.ds + 2), gap = std::fabs(p.n[i] - nr_); if (gap < mg && need > t && !(along && i < 2)) { real rd = rivalDist(R_, t) + R_.ds - x; if (rd > -LC) { real k = smooth(mg, mg - .55, gap); delay += (need - t) * k; if (delay > 6) break; } } else if (gap >= mg && need > t && x > 6) passes = true; }
          // side by side: keep a car's width
          real rs = rivalDist(R_, p.t[i]) + R_.ds - x; if (std::fabs(rs) < LC + .5) { real nr2 = rivalN(R_, rivalDist(R_, p.t[i])), g = std::fabs(p.n[i] - nr2), w = 2.12 + .30 * (1 - b.d.risk) + .004 * p.v[i]; if (g < w) risk += (w - g) * (along ? .22 : .05) * std::exp(-p.t[i] * .9) * (R_.ds < -2 ? .45 : 1); }
        } }
      J += delay * 1.0 + risk; if (passes && delay < .05 && attacking) J -= .05 + .16 * b.d.aggr * (lastLap ? 1.4 : 1);
      if (pAtk > .05 && inside != 0) { real sp = inside > 0 ? hi[std::max(0, iB - 2)] - p.n[std::max(0, iB - 2)] : p.n[std::max(0, iB - 2)] - lo[std::max(0, iB - 2)]; J += pAtk * b.d.defend * .34 * smooth(1.5, 3.6, sp); }
      real tgt = p.n[std::min(N - 1, 14)] - rl[std::min(N - 1, 14)]; J += .010 * std::fabs(tgt - b.off) + .006 * std::fabs(tgt) + (yellow && passes ? .8 : 0); if (q == 0) J -= .004;
      if (J < bc) { bc = J; bi = q; best = p; bd = tgt; }
    }
    b.off += (bd - b.off) * .35; b.costBest = bc; b.pl = best; int m = FREE; if (b.mode == COOL) m = COOL; else if (attacking && bi > 3 && b.gapA < .8) m = ATTACK; else if (pAtk > .25 && bi > 3) m = DEFEND; else if (ah && b.gapA < 1.2) m = FOLLOW; b.mode = m;
    // energy: attack out of corners, defend on straights, empty the store on the last lap
    real soc = c.batt / P::BATT; real rem = lastLap ? .06 : .34 - .12 * b.d.aggr; bool straight = tB > 1.3 && std::fabs(p.k[2]) < .012 && c.speed() > 28; bool want = straight && soc > rem && ((attacking && b.gapA < .9) || (bh && bh->lapDiff == 0 && b.gapB < .75) || (lastLap && soc > .3)); b.boostOn = want ? 1 : 0;
    // following distance is enforced at control rate through vcap
    b.vcap = 200; if (ah) { real gap = ah->ds - 5.55, nA = rivalN(*ah, 3), dn = std::fabs(best.at(best.n, std::max(0.0, (real)ah->ds)) - nA), dn0 = std::fabs(c.n - ah->n); if (std::min(dn, dn0) < 1.95 || (dn < 2.05)) { real des = .6 + v0 * (.035 + .05 * (1 - b.d.aggr)), dec = 34; real vr = ah->dead ? 0 : ah->v; real e = gap - des; b.vcap = e > 0 ? std::sqrt(vr * vr + 2 * dec * e * .62) : std::max(0.0, vr + e * 1.6); if (ah->dead) b.vcap = std::max(b.vcap, 6.0); } }
    for (int i = 0; i < nr; i++) if (rv[i].dead && rv[i].ds > -4 && rv[i].ds < 70) b.vcap = std::min(b.vcap, 16 + rv[i].ds * .55);
    (void)now;
  }
};
// inverse tyre curve: normalised slip needed for a fraction of peak force
inline real invShape(real f) { static const real B = std::tan(1.5707963 / P::TC_); f = clampv(f, -.985, .985); return sgn(f) * std::tan(std::asin(std::fabs(f)) / P::TC_) / B; }
// front slip control: steer so the front axle makes the lateral force the path asks for; self-corrects slides
inline real steerFor(const Track &T, const Car &c, real kCmd, real lead = 0) {
  V3 vb = tmul(c.R, c.v); real v = std::max(3.0, std::fabs(vb.z)), r = dot(c.w, c.R.c1), a = 1.70 - P::CGZ, bR = 1.70 + P::CGZ, bf = std::atan2(vb.x + r * a, v), Fzf = std::max(900.0, c.wh[0].Fz + c.wh[1].Fz); real ay = v * v * kCmd + P::G * T.lerpA(T.cam, c.s), Fy = P::M * (bR / P::WB) * ay + P::IY * 7.5 * (kCmd * v - r) / P::WB; real mu = P::MUY * .5 * (c.tyreMu(c.wh[0]) + c.tyreMu(c.wh[1])) * c.muK * clampv(1 - P::LSF * (Fzf * .5 / P::FZ0 - 1), .74, 1.12); (void)lead; return bf + invShape(Fy / (mu * Fzf)) * P::SAP;
}
inline void drive(const Track &T, Car &c, Brain &b, Input &in, real dt) {
  const Plan &p = b.pl; real v = c.speed(), x = std::max(0.0, T.dS(c.s, p.s0)), kc = T.lerpA(T.k, c.s); V3 vb = tmul(c.R, c.v); real la = v * .055 + .4, e = c.n - p.at(p.n, x), np = (p.at(p.n, x + 1.5) - p.at(p.n, x + .0)) / 1.5, ep = c.psi + std::atan2(vb.x, std::max(3.0, vb.z)) - std::atan(np / std::max(.3, 1 - c.n * kc)); real wn = 3.4 + .8 * smooth(40, 12, v), vv = std::max(v, 7.0);
  real k = p.at(p.k, x + la) - clampv(wn * wn / (vv * vv) * e, -.05, .05) - 1.7 * wn / vv * ep; real st = steerFor(T, c, k) / P::STEER; st = clampv(st, -1.0, 1.0); real rate = 5.5 * dt; b.st += clampv(st - b.st, -rate, rate); in.steer = b.st;
  real vt = p.at(p.v, x + std::max(1.0, v * .035)), v1 = p.at(p.v, x + std::max(3.0, v * .16)), dx = std::max(3.0, v * .16) - std::max(1.0, v * .035) + 1e-3; vt = std::min(vt, b.vcap); v1 = std::min(v1, b.vcap); real ad = clampv((v1 * v1 - vt * vt) / (2 * dx), -58.0, 24.0) + 5.5 * (vt - v); Limits L; real drag = qss::drag(v, L), sl = c.fwd().y * P::G; real th = 0, br = 0;
  if (ad < -drag - sl - .8) br = clampv(-(ad + drag + sl) * P::M / (P::BRK / .354), 0.0, 1.0); else { real cap = std::max(2.0, std::min((P::PICE + 130e3) * .95 / (P::M * std::max(v, 8.0)), 17.0)); th = clampv((ad + drag + sl) / cap, 0.0, 1.0); if (v1 > v + 1.2 && ad > 2) th = std::max(th, clampv((v1 - v) * .5, 0.0, 1.0)); }
  real combo = std::fabs(c.ay) / 3.2; if (v < 45) th = std::min(th, 1.12 - .35 * clampv(combo, 0.0, 1.0)); if (b.errKind == 2) th = std::min(1.0, th * 1.18); { real sl_ = std::fabs(std::atan2(vb.x, std::max(4.0, vb.z))), lim = b.errKind == 2 ? .16 : .11; th *= 1 - .92 * smooth(lim, lim + .20, sl_); br *= 1 - .75 * smooth(.16, .42, sl_); real rs = std::max(c.wh[2].slip, c.wh[3].slip) * .5 + (c.wh[2].slip + c.wh[3].slip) * .25, fs = .5 * (c.wh[0].slip + c.wh[1].slip); rs -= .35 * std::max(0.0, fs - 1); br *= 1 - .72 * smooth(1.02, 1.5, rs); th *= 1 - .5 * smooth(1.08, 1.7, rs); }
  b.thr += clampv(th - b.thr, -14 * dt, (b.errKind == 2 ? 12 : 6.5) * dt); b.brk += clampv(br - b.brk, -11 * dt, 15 * dt); if (br > 0) b.thr = std::min(b.thr, .0 + std::max(0.0, b.thr - 20 * dt)); in.throttle = b.thr; in.brake = b.brk; in.boost = b.boostOn; in.autoGear = 1; in.abs = b.errKind == 1 ? .45 : .92; in.tc = b.errKind == 2 ? .62 : .97;
}
// Getting going again after a spin or a wall: shuffle back and forth on full lock until the nose points down the road.
inline bool recoverDrive(const Track &T, Car &c, Brain &b, Input &in, real dt) {
  if (b.recT <= 0) b.turn = 0; V3 vb = tmul(c.R, c.v); real v = vb.z, bl = T.lerpA(T.bl, c.s), br = T.lerpA(T.br, c.s); if (std::fabs(c.psi) > 1.9 && !b.turn) b.turn = bl - c.n < br + c.n ? -1 : 1; real /* facing backwards the nose swings through the side with more room */ sgnp = std::fabs(c.psi) > 1.9 ? b.turn : c.psi > 0 ? 1 : -1, /* the turn it is making counts: next to a wall it may still swing its nose away from it */ py = c.psi - .2 * sgnp, sp = std::sin(py), cp = std::cos(py); b.recT += dt; b.dirT += dt;
  auto clear = [&](real z) { real n = c.n + sp * z * 1.35; return std::min(bl - n, br + n) - .95 * std::fabs(cp); }; real cf = clear(2.75), cr = clear(-2.65);
  if (std::fabs(c.psi) < .42 && v > -.5) { b.rec = 0; b.recT = 0; b.dir = 1; c.gear = c.gearTo = 1; return false; } if (std::fabs(c.psi) < .42 && b.dir < 0) b.dir = 1, b.dirT = 0; // straight enough: stop reversing and go
  if (b.dir > 0 && ((cf < .55 && b.dirT > .5) || (b.dirT > 1.3 && v < .5))) b.dir = -1, b.dirT = 0; else if (b.dir < 0 && ((cr < .55 && b.dirT > .5) || (b.dirT > 1.3 && v > -.5))) b.dir = 1, b.dirT = 0;
  in.boost = 0; in.tc = .8; in.abs = 1; in.autoGear = 0; b.thr = b.brk = 0; b.st = 0;
  if (b.dir > 0) { if (v < -.6) in.brake = .5, in.throttle = 0; else { if (c.gear != 1) c.gear = c.gearTo = 1; in.brake = v > 6 ? .3 : 0; in.throttle = v < 5.5 ? .62 : 0; } in.steer = -sgnp; } else { if (v > .6) in.brake = .5, in.throttle = 0; else { if (c.gear != -1) c.gear = c.gearTo = -1; in.brake = v < -5 ? .3 : 0; in.throttle = v > -4.4 ? .62 : 0; } in.steer = sgnp; }
  if (std::fabs(c.psi) > .75 && std::fabs(v) < 7 && b.recT > .35) { const real w = dot(c.w, c.R.c1), aim = -sgnp * 1.15 * smooth(.6, 1.4, std::fabs(c.psi)); c.w += c.R.c1 * clampv(aim - w, -5.5 * dt, 5.5 * dt); c.wh[2].w += clampv(38 - c.wh[2].w, 0.0, 120 * dt); c.wh[3].w += clampv(38 - c.wh[3].w, 0.0, 120 * dt); }
  return true;
}
// Terminal damage: crawl to the side with more room and stop there.
inline void limpDrive(const Track &T, Car &c, Brain &b, Input &in, real dt) {
  b.limpT += dt; real wl = T.lerpA(T.bl, c.s), wr = T.lerpA(T.br, c.s), side = (wl - c.n) < (wr + c.n) ? 1 : -1, tn = side > 0 ? wl - 1.45 : -wr + 1.45; V3 vb = tmul(c.R, c.v); real v = std::max(4.0, vb.z), ep = c.psi + std::atan2(vb.x, v), kc = T.lerpA(T.k, c.s); real k = kc - clampv((c.n - tn) * .010, -.02, .02) - 1.9 / v * ep * .6; in.steer = clampv(steerFor(T, c, k) / P::STEER, -1.0, 1.0); real sp = c.speed(), tv = b.limpT < 3 ? 17 : 0; in.throttle = sp < tv ? .12 : 0; in.brake = sp > tv + 1 ? (sp > 25 ? .30 : .14) : 0; in.boost = 0; in.abs = in.tc = 1; in.autoGear = 1; b.thr = b.brk = 0;
}
