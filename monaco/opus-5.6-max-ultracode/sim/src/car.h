#pragma once
#include "track.h"
// Formula car, 1 kHz. Body axes: x = left, y = up, z = forward. SI units. Steering angle + = left.
enum { FL = 0, FR = 1, RL = 2, RR = 3 };
namespace P {
const real G = 9.81, M = 774, MU = 21, MS = M - 4 * MU, IX = 880, IY = 960, IZ = 125;  // pitch, yaw, roll inertia
const real CGY = .30, CGZ = -.13, WB = 3.40, RHO = 1.19;
const real HX[4] = {.81, -.81, .7625, -.7625}, HZ[4] = {1.70, 1.70, -1.70, -1.70}, HY[4] = {.3525, .3525, .355, .355};
const real KT = 285000, CT = 420, IWF = 1.05, IWR = 1.35, IENG = .034;
const real KS[2] = {135000, 105000}, KH[2] = {270000, 135000}, KARB[2] = {230000, 95000};  // corner, heave, anti-roll (per wheel)
const real CB[2] = {8200, 7200}, CR[2] = {10500, 9200}, BUMP = .045, DROOP = .035;
const real CLF = 1.64, CLB = 1.62, CLR = 1.44, CDA = 1.30, CDX = .36;  // front wing, floor, rear wing, drag, straight-mode drag saving
const real MUX = 1.93, MUY = 1.86, LSF = .075, FZ0 = 4000, SRP = .105, SAP = .118, TC_ = 1.42;
const real BRK = 14600, STEER = 24 * 3.14159265 / 180;
const real GR[10] = {-15, 0, 16.6, 11.9, 9.35, 7.70, 6.55, 5.66, 5.00, 4.50};  // index gear+1
const real PICE = 400e3, PK = 350e3, BATT = 4e6, RPMMAX = 12600, ETA = .95;
}
struct Input { real steer = 0, throttle = 0, brake = 0, boost = 0; int up = 0, down = 0, autoGear = 1; real abs = 1, tc = 1; };
struct Wheel {
  real x = 0, xd = 0, w = 0, ang = 0, Fz = 0, Fx = 0, Fy = 0, sa = 0, sr = 0, Ts = 98, Tc = 98, Tb = 480, wear = 0, flat = 0, steer = 0, lock = 0, slip = 0, toe = 0, s = 0, n = 0, gy = 0, mu = 1, vsl = 0, Tq = 0, susF = 0;
  V3 c, nrm; int kerb = 0, punct = 0;
};
struct Hit { real j; V3 p; int part; };
struct Car {
  V3 p, v, w, acc, alp; Quat q; M3 R; Wheel wh[4]; real s = 0, n = 0, psi = 0;  // psi: heading relative to track tangent
  int gear = 3, gearTo = 3; real shiftT = 0, rpm = 9000, batt = .62 * P::BATT, deploy = 0, regen = 0, aeroX = 0, thr = 0, brk = 0, boost = 0; int xZone = 0;
  real wakeDrag = 0, wakeF = 0, wakeR = 0, wakeSide = 0;        // from cars ahead
  real wing[2] = {0, 0}, nose = 0, floorD = 0, side[2] = {0, 0}, rear = 0, susp[4] = {0, 0, 0, 0};  // damage 0..1
  real dfF = 0, dfR = 0, drag = 0, ax = 0, ay = 0, az = 0, maxLat = 0, plank = 0, plankZ = 0, scrape = 0, bias = .565, muK = 1, powK = 1, hF = .03, hR = .05, scrubT = 0; int dead = 0, id = 0, limiter = 0; V3 plankP, scrapeP;
  real speed() const { return len(v); }
  V3 fwd() const { return R.c2; }
  V3 worldOf(V3 b) const { return p + mul(R, V3{b.x, b.y - P::CGY, b.z - P::CGZ}); }  // point in hardpoint frame
  V3 velAt(V3 r) const { return v + cross(w, r); }
  void place(const Track &T, real s_, real n_, real spd, real n1 = 0) {  // n1 = dn/ds
    s = T.wrapS(s_); n = n_; Frame f = T.frame(s); real a, b, y = T.baseY(s, n, &a, &b); real kk = 1 - n * f.k; V3 t = norm(V3{f.tx * kk + f.nx * n1, a + b * n1, f.tz * kk + f.nz * n1});
    V3 nn = norm(V3{-(f.tx * a / kk + f.nx * b), 1, -(f.tz * a / kk + f.nz * b)}), l = norm(cross(nn, t)); V3 u = cross(t, l); q = fromBasis(l, u, t); R = toM(q);
    p = V3{f.x + f.nx * n, y, f.z + f.nz * n} + u * P::CGY + t * P::CGZ; v = t * spd; w = V3{0, 1, 0} * (spd * T.lerpA(T.rk, s)); acc = alp = V3();
    for (int i = 0; i < 4; i++) { Wheel &W = wh[i]; W.x = W.xd = 0; W.w = spd / P::HY[i]; W.s = T.wrapS(s + P::HZ[i]); W.n = n + P::HX[i]; W.sa = W.sr = 0; }
    gear = 1; while (gear < 8 && spd / .355 * P::GR[gear + 1] * 9.5493 > 11200) gear++; gearTo = gear; shiftT = 0; thr = brk = 0;
  }
  static real icePow(real rpm) { real x = rpm / 1000; if (x < 4) return .22 * x / 4; if (x < 8) return .22 + (x - 4) * .115; if (x < 10.5) return .68 + (x - 8) * .128; return x < 12.3 ? 1 : std::max(.2, 1 - (x - 12.3) * .5); }
  static real shape(real r) { static const real B = std::tan(1.5707963 / P::TC_); return std::sin(P::TC_ * std::atan(B * r)); }
  static real tyreT(real T) { real d = T - 100; return std::max(.72, 1 - (d < 0 ? 3.2e-5 : 2.6e-5) * d * d); }
  real tyreMu(const Wheel &W) const { real m = tyreT(.65 * W.Ts + .35 * W.Tc) * (1 - .085 * std::pow(W.wear, 1.6)) * (1 - .05 * std::min(1.0, W.flat)); return W.punct ? m * .56 : m; }
  void autoShift(const Input &in, real wr) {
    if (shiftT > 0 || gear < 1) return; auto r = [&](int g) { return wr * P::GR[g + 1] * 9.5493; }; real cur = r(gear);
    if (gear < 8 && cur > (in.throttle > .5 ? 11950 : 12300) && in.brake < .1 && wh[RL].sr < .25) shift(gear + 1);
    else if (gear > 1) { real lo = r(gear - 1); if (lo < (in.brake > .05 ? 11300 : in.throttle > .3 ? 10300 : 9300)) shift(gear - 1); }
  }
  void shift(int g) { if (shiftT > 0) return; g = clampv(g, -1, 8); if (g == gear) return; gearTo = g; shiftT = g > gear ? .030 : .055; }
  void step(const Track &T, const Input &in, real dt) {
    using namespace P; R = toM(q); const V3 L = R.c0, U = R.c1, F = R.c2; V3 vb = tmul(R, v); const real spd = len(v), vf = vb.z; T.project(p.x, p.z, s, n, 1);
    // ---- powertrain
    real wd = .5 * (wh[RL].w + wh[RR].w); thr = clampv(in.throttle, 0.0, 1.0); brk = clampv(in.brake, 0.0, 1.0); boost = in.boost; if (dead) thr = 0, brk = .5;
    if (in.autoGear) autoShift(in, wd); if (in.up && gear < 8) shift(gear + 1); if (in.down && gear > -1 && !(gear <= 1 && spd > 3) && wd * GR[std::max(gear, 1)] * 9.5493 < 13100) shift(gear - 1);
    real cut = 1; if (shiftT > 0) { shiftT -= dt; cut = gearTo > gear ? .25 : .1; if (shiftT <= 0) gear = gearTo; }
    real G_ = GR[gear + 1], we = std::fabs(wd * G_), rNow = we * 9.5493; real idle = 4300 + 3500 * thr * (spd < 14 ? 1 : 0), tgt = std::max(rNow, idle); if (gear == 0) tgt = 4300 + 7500 * thr;
    rpm += (tgt - rpm) * std::min(1.0, dt / (shiftT > 0 ? .016 : .007)); limiter = rNow > RPMMAX; real rp = std::max(rpm, 3000.0), om = rp / 9.5493;
    real taper = clampv((97 - spd) / 17.0, 0.0, 1.0), soc = batt / BATT; real kBase = 135e3 * smooth(.10, .38, soc) * (thr > .75 ? (thr - .75) * 4 : 0);
    real pk = std::max(kBase, in.boost > 0 ? PK * in.boost * smooth(.0, .06, soc) * smooth(.3, .7, thr) : 0.0) * taper; pk = std::min(pk, 470 * om); if (gear < 1 || limiter) pk = 0;
    real pice = PICE * icePow(rp) * std::pow(thr, 1.15) * (limiter ? .05 : 1) * powK * (1 - .35 * smooth(.5, 1, rear)); real Tq = (pice + pk) / om * cut - (1 - thr) * (22 + 52 * rp / 12000); if (dead) Tq = 0, pk = 0;
    deploy += (pk * cut - deploy) * std::min(1.0, dt * 30); batt -= pk * cut * dt / .96;
    real Tin = gear ? Tq * G_ * ETA : 0;
    // traction assistance: trims torque against rear slip
    real rs = std::max(wh[RL].slip * (wh[RL].sr > 0), wh[RR].slip * (wh[RR].sr > 0)); if (in.tc > 0 && Tin > 0) Tin *= mix(1, clampv(1 - (rs - .92) * 3.2, .05, 1.0), in.tc);
    real dw = wh[RL].w - wh[RR].w, lockT = 70 + (Tin > 0 ? .42 : .30) * std::fabs(Tin), Td = clampv(dw * 190, -lockT, lockT); real TdW[4] = {0, 0, .5 * Tin - Td * .5, .5 * Tin + Td * .5};
    // brakes with energy recovery on the rear axle
    real bt = brk * BRK, bF = bt * bias * .5, bR = bt * (1 - bias) * .5; real pr = std::min(PK, bR * 2 * std::fabs(wd) * .86) * (spd > 12 ? 1 : spd > 7 ? (spd - 7) / 5 : 0) * (soc < .995); regen += (pr - regen) * std::min(1.0, dt * 40); batt = clampv(batt + pr * .9 * dt, 0.0, BATT);
    // ---- wheels
    V3 Fin{}, Mo{}; real Fup = 0; const real ackL = in.steer * STEER; const V3 a0 = acc + V3{0, G, 0}; scrape = 0; real heave[2] = {.5 * (wh[0].x + wh[1].x), .5 * (wh[2].x + wh[3].x)}; plank = 0;
    for (int i = 0; i < 4; i++) {
      Wheel &W = wh[i]; const int ax_ = i >> 1; const real R0 = HY[i] + (ax_ ? .0073 : .0061) - (W.punct ? .030 : 0) + (W.flat > .01 ? -.0035 * W.flat * std::max(0.0, std::cos(W.ang) * 4 - 3) : 0);
      V3 rh = mul(R, V3{HX[i], HY[i] + W.x - CGY, HZ[i] - CGZ}), ph = p + rh; T.project(ph.x, ph.z, W.s, W.n, 1); Surf S = T.surface(W.s, W.n); W.nrm = S.nrm; W.kerb = S.kerb; W.gy = S.y; W.mu = S.mu;
      real d = (ph.y - S.y) * S.nrm.y; V3 rc = rh - S.nrm * std::min(d, R0), vc = velAt(rc) + U * W.xd; real comp = R0 - d; W.Fz = comp > 0 ? std::min(46000.0, std::max(0.0, KT * (W.punct ? .55 : 1) * comp - CT * dot(vc, S.nrm))) * clampv(U.y * 3.2 - .9, 0.0, 1.0) : 0; W.c = p + rc;
      // suspension: corner + heave spring, anti-roll bar, digressive damper, stops, side-view geometry
      const int o = i ^ 1; real stat = (ax_ ? (1.70 + CGZ * -1) : (1.70 + CGZ)) / WB * MS * G * .5; real dmp = W.xd > 0 ? CB[ax_] : CR[ax_], vd = std::fabs(W.xd), Fd = dmp * (vd < .12 ? vd : .12 + (vd - .12) * .42) * sgn(W.xd);
      real sk = 1 - .75 * susp[i]; real Fs = stat + sk * (KS[ax_] * W.x + KH[ax_] * heave[ax_] + KARB[ax_] * .5 * (W.x - wh[o].x)) + Fd * sk; if (W.x > BUMP) Fs += 1.1e6 * (W.x - BUMP); if (W.x < -DROOP) Fs += 1.1e6 * (W.x + DROOP);
      Fs += (ax_ ? .065 : -.055) * W.Fx; W.susF = Fs; V3 ap = a0 + cross(alp, rh); real xdd = (W.Fz * dot(S.nrm, U) - Fs) / MU - dot(ap, U); W.xd += xdd * dt; W.x += W.xd * dt;
      // tyre
      real del = ax_ ? W.toe : ackL + W.toe + (ackL > 0) == (i == FL) ? 0 : 0; if (!ax_) { real k = std::tan(clampv(ackL, -.5, .5)) / WB, r = k * (i == FL ? -HX[0] : HX[0]) * .35; del = std::atan(std::tan(ackL) / (1 + r)) + W.toe; } else del = W.toe;
      W.steer = del; real cs = std::cos(del), sn = std::sin(del); V3 fw = F * cs + L * sn, t = norm(fw - S.nrm * dot(fw, S.nrm)), l = cross(S.nrm, t); real vx = dot(vc, t), vy = dot(vc, l), Re = R0 - .4 * std::max(0.0, comp), av = std::max(std::fabs(vx), 3.0);
      real kap = clampv((W.w * Re - vx) / av, -3.0, 3.0), tal = clampv(-vy / av, -3.0, 3.0); real rl = std::fabs(vx) + 2; W.sr += (kap - W.sr) * std::min(1.0, dt * rl / .10); W.sa += (tal - W.sa) * std::min(1.0, dt * rl / .24);
      real lf = W.Fz / FZ0, ls = clampv(1 - LSF * (lf - 1), .74, 1.12), mu = tyreMu(W) * S.mu * muK * ls, sap = SAP * (1 + .06 * (lf - 1)); real sx = W.sr / SRP, sy = W.sa / sap, rho = std::sqrt(sx * sx + sy * sy) + 1e-6, sh = shape(rho) / rho; W.slip = rho;
      W.Fx = MUX * mu * W.Fz * sh * sx; W.Fy = MUY * mu * W.Fz * sh * sy; real rr = (.011 + (W.punct ? .05 : 0)) * W.Fz * vx / (std::fabs(vx) + .5); V3 Ft = t * (W.Fx - rr) + l * W.Fy; Fin += Ft; Mo += cross(rc, Ft); V3 Fsv = U * Fs; Fup += Fs; Mo += cross(rh, Fsv);
      // spin, implicit in slip
      real Iw = ax_ ? IWR + (gear && shiftT <= 0 ? .5 * IENG * G_ * G_ : 0) : IWF, J = MUX * mu * W.Fz * 2.9 / SRP * Re / av * std::min(1.0, dt * rl / .10); real tb = ax_ ? bR : bF; real muB = W.Tb < 250 ? .82 + .18 * W.Tb / 250 : W.Tb > 850 ? std::max(.7, 1 - (W.Tb - 850) * .0007) : 1; tb *= muB;
      if (in.abs > 0 && spd > 4 && W.sr < 0) tb *= mix(1, clampv(1 - (W.slip - .90) * 3.4, .03, 1.0), in.abs); W.Tq = TdW[i] - tb;
      real den = Iw + dt * Re * J, nw = W.w + dt * (TdW[i] - Re * W.Fx) / den, bw = dt * tb / den; nw = std::fabs(nw) <= bw ? 0 : nw - sgn(nw) * bw; if (susp[i] >= 1) nw *= 1 - dt * 6; W.w = nw; W.ang = std::fmod(W.ang + W.w * dt, 6.283185307179586);
      real vs = std::hypot(W.w * Re - vx, vy); W.vsl = vs; W.lock = spd > 6 && std::fabs(W.w * Re) < .35 * std::fabs(vx) ? 1 : 0; if (W.lock) W.flat = std::min(1.5, W.flat + dt * spd * .011);
      // heat and wear
      real Pf = std::hypot(W.Fx, W.Fy) * vs, h = 1 / (1 + 0.0); W.Ts += dt * h * ((.60 * Pf + .0080 * W.Fz * spd) / 2600 - (W.Ts - W.Tc) * .55 - (W.Ts - 38) * (.006 + .00042 * spd)); W.Tc += dt * ((W.Ts - W.Tc) * .10 - (W.Tc - 45) * .0030); W.wear = std::min(1.0, W.wear + dt * Pf * 1.05e-9 * (1 + sq(std::max(0.0, W.Ts - 118) / 28)));
      real qb = tb * std::fabs(W.w) - (ax_ ? pr * .5 : 0); W.Tb += dt * (std::max(0.0, qb) / (ax_ ? 950 : 1150) - (W.Tb - 60) * (.018 + .0013 * spd) - 8.0e-12 * std::pow(W.Tb + 273, 4));
    }
    // ---- aerodynamics: front wing, floor (ground effect), rear wing
    V3 pf = V3{0, .028 - CGY, 1.15 - CGZ}, pr_ = V3{0, .055 - CGY, -1.45 - CGZ}; V3 rf = mul(R, pf), rrp = mul(R, pr_); /* the road under the nose and the tail, for every angle of the car to the road */ const real cp = std::cos(psi), sp = std::sin(psi); real sF = T.wrapS(s + 1.28 * cp), sR = T.wrapS(s - 1.32 * cp); hF = p.y + rf.y - T.baseY(sF, n + sp * 1.28); hR = p.y + rrp.y - T.baseY(sR, n - sp * 1.32);
    Frame fr = T.frame(s); psi = std::atan2(F.x * fr.nx + F.z * fr.nz, F.x * fr.tx + F.z * fr.tz); real qd = .5 * RHO * vf * vf, beta = std::atan2(vb.x, std::max(1.0, std::fabs(vf))), yk = clampv(1 - 1.5 * beta * beta, .1, 1.0) * (vf > 0 ? 1 : .2);
    int wantX = xZone && thr > .9 && brk < .02 && std::fabs(in.steer) < .2 && spd > 45 && !dead; aeroX = clampv(aeroX + (wantX ? 1 : -1) * dt / .28, 0.0, 1.0); real xk = aeroX * aeroX * (3 - 2 * aeroX);
    auto ge = [](real h, real h0) { real d = (h - h0) / h0; return clampv(1.05 - .20 * d * d - (h < .006 ? .12 : 0), .45, 1.05); }; real gf = clampv(1.06 - (hF - .012) * 3.4, .72, 1.08), gb = ge(hF * .45 + hR * .55, .026);
    real cF = CLF * gf * (1 - .52 * xk) * (1 - .46 * wing[0] - .46 * wing[1]) * (1 - .5 * nose) * (1 - wakeF), cB = CLB * gb * (1 - .55 * floorD) * (1 - .10 * (side[0] + side[1])) * (1 - .5 * (wakeF + wakeR)) * (1 - .06 * (wing[0] + wing[1])), cR = CLR * (1 - .58 * xk) * (1 - .9 * rear) * (1 - wakeR);
    real fF = qd * cF * yk, fB = qd * cB * yk, fR = qd * cR * yk; dfF = fF + fB * .47; dfR = fR + fB * .53; real cd = (CDA - CDX * xk + .10 * (wing[0] + wing[1]) + .08 * (side[0] + side[1]) - .22 * rear + 1.4 * sq(std::sin(beta))) * (1 - wakeDrag); drag = .5 * RHO * cd * spd * spd;
    V3 vd = spd > .1 ? v * (1 / spd) : F; V3 Fd = vd * -drag; Fin += Fd; Mo += cross(U * .12 - F * .35, Fd); Fup -= fF + fB + fR; Mo += cross(F * (1.95 - CGZ) + L * (.45 * (wing[1] - wing[0]) * .5), U * -fF) + cross(F * (-.10 - CGZ), U * -fB) + cross(F * (-2.25 - CGZ), U * -fR); Mo += U * (-w.y * std::fabs(vf) * 9.0) ;
    // ---- plank and floor contact with the road
    for (int k = 0; k < 4; k++) { real sx = k & 1 ? -.13 : .13; bool rearP = k > 1; V3 r = mul(R, V3{sx, rearP ? .055 - CGY : .028 - CGY, rearP ? -1.45 - CGZ : 1.15 - CGZ}); real pen = -(rearP ? hR : hF) - (rearP ? T.bump(sR, n) : T.bump(sF, n)) * -1 ; if (pen > 0) { V3 vp = velAt(r); real N = clampv(1.4e6 * pen - 9000 * vp.y, 0.0, 30000.0); V3 f = U * N; Fup += N; Mo += cross(r, f); V3 ff = vd * (-.18 * N); Fin += ff; Mo += cross(r, ff); if (N > plank) { plank = N; plankP = p + r; } } }
    // ---- a car this low and wide falls back onto its wheels: righting moment and damping beyond 24 degrees of tilt, floor and roll hoop on the road
    { V3 g{0, 0, 0}; for (int i = 0; i < 4; i++) g += wh[i].nrm; g = norm(g); real cs_ = clampv(dot(U, g), -1.0, 1.0), tilt = std::acos(cs_); if (tilt > .42) { V3 axis = cross(U, g); real l = len(axis); axis = l > 1e-3 ? axis * (1 / l) : F; V3 wh_ = w - g * dot(w, g); real k = smooth(.42, .75, tilt); Mo += axis * ((tilt - .42) * 21000 + 900) + wh_ * (-2600 * k); real low = p.y - T.baseY(s, n) - .28; if (low < 0) { real N = clampv(-low * 2.2e5 - v.y * 9000, 0.0, 40000.0); Fup += N; Fin += V3{v.x, 0, v.z} * (-.45 * N / std::max(1.0, spd)); } } }
    // ---- integrate (sprung mass vertically, full mass in the road plane)
    V3 a = Fin * (1 / M) + U * (Fup / MS) + V3{0, -G, 0}; { real up = dot(Fin, U); a += U * (up / MS - up / M); } V3 mb = tmul(R, Mo), wb = tmul(R, w), Iw{IX * wb.x, IY * wb.y, IZ * wb.z}, gy = cross(wb, Iw); V3 ab{(mb.x - gy.x) / IX, (mb.y - gy.y) / IY, (mb.z - gy.z) / IZ}; alp = mul(R, ab); acc = a;
    v += a * dt; w += alp * dt; { V3 l = tmul(R, w); l.x = clampv(l.x, -5.5, 5.5); l.z = clampv(l.z, -6.5, 6.5); l.y = clampv(l.y, -13.0, 13.0); w = mul(R, l); V3 g = norm(wh[0].nrm + wh[1].nrm + wh[2].nrm + wh[3].nrm); real vn = dot(v, g); if (vn > 2.0) v += g * (2.0 - vn); } p += v * dt; q = integrate(q, w, dt); if (spd < 1.2 && brk > .3 && gear > 0) { real k = 1 - dt * 8; v.x *= k; v.z *= k; w = w * k; }
    V3 as = tmul(R, a + V3{0, G, 0}); real fk = std::min(1.0, dt * 60); ax += (as.z / G - ax) * fk; ay += (as.x / G - ay) * fk; az += (as.y / G - az) * fk; maxLat = std::max(maxLat, std::fabs(ay));
  }
  real energy() const { V3 l = tmul(R, w); return .5 * P::M * dot(v, v) + .5 * (P::IX * l.x * l.x + P::IY * l.y * l.y + P::IZ * l.z * l.z); }
  void drain(real f) { v = v * f; w = w * f; }
  // in-plane impulse at world point
  void impulse(V3 at, V3 J, real vert = 1) { V3 r = at - p; v += J * (1 / P::M); V3 m = tmul(R, cross(r, J)); w += mul(R, V3{m.x / P::IX * vert, m.y / P::IY, m.z / P::IZ * vert}); }
  real invMass(V3 at, V3 d) const { V3 r = at - p, m = tmul(R, cross(r, d)); return 1 / P::M + m.y * m.y / P::IY; }
};
