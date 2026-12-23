#pragma once
#include "car.h"
// Quasi-steady-state limits used for the racing line, AI speed planning and assists.
struct Limits { real mu = 1, wake = 0, aero = 1, pow = 520e3, brake = 1, cd = P::CDA; };
namespace qss {
inline real load(real v, const Limits &l, real vert) { return std::max(2.0, P::G + vert * v * v + .5 * P::RHO * (P::CLF + P::CLB + P::CLR) * .985 * l.aero * (1 - l.wake) * v * v / P::M); }  // N/m
inline real muAt(real N, real base) { real lf = N * P::M / 4 / P::FZ0; return base * clampv(1 - P::LSF * (lf * 1.18 - 1), .72, 1.1); }
inline real latCap(real v, const Limits &l, real vert) { real N = load(v, l, vert); return .935 * l.mu * muAt(N, P::MUY) * N; }
inline real brkCap(real v, const Limits &l, real vert) { real N = load(v, l, vert); return .93 * l.mu * l.brake * muAt(N, P::MUX) * N; }
inline real drag(real v, const Limits &l) { return .5 * P::RHO * l.cd * v * v / P::M; }
inline real accCap(real v, const Limits &l, real vert) { real N = load(v, l, vert), tr = .575 * .95 * l.mu * muAt(N, P::MUX) * N + .02 * v; real f = v < 24 ? .80 + .2 * v / 24 : 1; return std::min(tr, l.pow * f * .95 / (P::M * std::max(v, 5.0))); }
// highest speed with lateral demand k v^2 + g*cam within the cap
inline real vCorner(real k, real cam, real vert, const Limits &l) {
  real ak = std::fabs(k); if (ak < 2e-4) return 110; real c = k > 0 ? cam : -cam, lo = 5, hi = 110; for (int i = 0; i < 22; i++) { real m = .5 * (lo + hi); if (ak * m * m + P::G * c < latCap(m, l, vert)) lo = m; else hi = m; } return lo;
}
}
