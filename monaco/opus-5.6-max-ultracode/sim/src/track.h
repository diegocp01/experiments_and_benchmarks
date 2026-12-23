#pragma once
#include "math.h"
// Track surface in curvilinear coordinates: s along the centreline, n lateral (+ = left). Stations every ~1 m, periodic.
struct Kerb { real s0, s1, w, h; int side, type; };
struct Frame { real x, z, tx, tz, nx, nz, k; };
struct Surf { real y; V3 nrm; real mu; int kerb; real rough; };
struct Track {
  static const int MAXN = 4096, MAXK = 64, NT = 8192;
  int n = 0, nk = 0; real ds = 1, L = 1; int tun0 = 0, tun1 = 0;
  float x[MAXN], y[MAXN], z[MAXN], nx[MAXN], nz[MAXN], k[MAXN], wl[MAXN], wr[MAXN], cam[MAXN], bl[MAXN], br[MAXN], rn[MAXN], rk[MAXN], dy[MAXN], dcam[MAXN], vmax[MAXN], drn[MAXN];
  float bumpA[NT], bumpB[NT]; real bumpK = .48; Kerb kerb[MAXK]; int8_t kl[MAXN], kr[MAXN];
  inline int wrap(int i) const { i %= n; return i < 0 ? i + n : i; }
  inline real wrapS(real s) const { s = std::fmod(s, L); return s < 0 ? s + L : s; }
  inline real dS(real a, real b) const { real d = a - b; d -= L * std::round(d / L); return d; }  // signed a-b
  void load(const float *d, int cnt, int stride, real spacing) {
    n = cnt; ds = spacing; L = n * ds;
    for (int i = 0; i < n; i++) { const float *r = d + i * stride; x[i] = r[0]; y[i] = r[1]; z[i] = r[2]; nx[i] = r[3]; nz[i] = r[4]; k[i] = r[5]; wl[i] = r[6]; wr[i] = r[7]; cam[i] = r[8]; bl[i] = r[9]; br[i] = r[10]; rn[i] = r[11]; rk[i] = r[12]; kl[i] = kr[i] = -1; }
    finish();
  }
  void finish() {
    for (int i = 0; i < n; i++) { int a = wrap(i - 1), b = wrap(i + 1); dy[i] = (y[b] - y[a]) * .5f; dcam[i] = (cam[b] - cam[a]) * .5f; drn[i] = (rn[b] - rn[a]) * .5f; }
    Rng r; r.s = 77123; static float t[NT];  // periodic road roughness for left/right wheel paths, 0.4 m pitch, several octaves
    for (int side = 0; side < 2; side++) {
      float *o = side ? bumpB : bumpA; std::memset(o, 0, sizeof(float) * NT);
      const int per[6] = {512, 1024, 2048, 4096, 8192, 256}; const real amp[6] = {.0050, .0034, .0019, .0010, .0005, .0060};
      for (int oc = 0; oc < 6; oc++) { int P = per[oc], st = NT / P; for (int i = 0; i < P; i++) t[i] = (float)r.n();
        for (int i = 0; i < NT; i++) { int a = i / st; real f = (i % st) / (real)st; real p0 = t[(a - 1 + P) % P], p1 = t[a % P], p2 = t[(a + 1) % P], p3 = t[(a + 2) % P]; o[i] += (float)(amp[oc] * (p1 + .5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0))))); } }
    }
  }
  void addKerb(real s0, real s1, int side, real w, real h, int type) {
    if (nk >= MAXK) return; kerb[nk] = {s0, s1, w, h, side, type}; int a = (int)s0, b = (int)s1; if (b < a) b += n;
    for (int i = a; i <= b; i++) (side > 0 ? kl : kr)[wrap(i)] = (int8_t)nk; nk++;
  }
  inline real lerpA(const float *a, real s) const { real q = s / ds; int i = (int)std::floor(q); real f = q - i; i = wrap(i); int j = i + 1 == n ? 0 : i + 1; return a[i] + (a[j] - a[i]) * f; }
  inline Frame frame(real s) const {
    real q = s / ds; int i = (int)std::floor(q); real f = q - i; i = wrap(i); int j = i + 1 == n ? 0 : i + 1; Frame r;
    r.x = x[i] + (x[j] - x[i]) * f; r.z = z[i] + (z[j] - z[i]) * f; real a = nx[i] + (nx[j] - nx[i]) * f, b = nz[i] + (nz[j] - nz[i]) * f, l = 1 / std::sqrt(a * a + b * b);
    r.nx = a * l; r.nz = b * l; r.tx = -r.nz; r.tz = r.nx; r.k = k[i] + (k[j] - k[i]) * f; return r;
  }
  inline void project(real px, real pz, real &s, real &nn, int it = 2) const {
    for (int q = 0; q < it; q++) { Frame f = frame(s); real dx = px - f.x, dz = pz - f.z; nn = dx * f.nx + dz * f.nz; real e = dx * f.tx + dz * f.tz; s = wrapS(s + e / std::max(.25, 1 - nn * f.k)); }
  }
  real nearest(real px, real pz) const { int b = 0; real bd = 1e18; for (int i = 0; i < n; i += 2) { real d = sq(px - x[i]) + sq(pz - z[i]); if (d < bd) bd = d, b = i; } return b * ds; }
  inline real bump(real s, real nn) const {
    if (bumpK == 0) return 0; real q = s / L * NT; int i = (int)std::floor(q); real f = q - i; i &= NT - 1; int j = (i + 1) & (NT - 1); real w = clampv(nn * .16 + .5, 0.0, 1.0);
    real a = bumpA[i] + (bumpA[j] - bumpA[i]) * f, b = bumpB[i] + (bumpB[j] - bumpB[i]) * f; return (a + (b - a) * w) * bumpK;
  }
  inline real baseY(real s, real nn, real *slopeS = nullptr, real *slopeN = nullptr) const {
    real q = s / ds; int i = (int)std::floor(q); real f = q - i; i = wrap(i); int j = i + 1 == n ? 0 : i + 1; real f2 = f * f, f3 = f2 * f;
    real h00 = 2 * f3 - 3 * f2 + 1, h10 = f3 - 2 * f2 + f, h01 = -2 * f3 + 3 * f2, h11 = f3 - f2;
    real yc = h00 * y[i] + h10 * dy[i] + h01 * y[j] + h11 * dy[j], cc = h00 * cam[i] + h10 * dcam[i] + h01 * cam[j] + h11 * dcam[j];
    if (slopeS) { real d00 = 6 * f2 - 6 * f, d10 = 3 * f2 - 4 * f + 1, d11 = 3 * f2 - 2 * f; *slopeS = ((d00 * y[i] + d10 * dy[i] - d00 * y[j] + d11 * dy[j]) + nn * (d00 * cam[i] + d10 * dcam[i] - d00 * cam[j] + d11 * dcam[j])) / ds; }
    if (slopeN) *slopeN = cc; return yc + cc * nn;
  }
  inline real kerbY(real s, real nn, int &flag) const {
    int i = wrap((int)std::floor(s / ds)); int id = nn > 0 ? kl[i] : kr[i]; flag = 0; if (id < 0) return 0; const Kerb &K = kerb[id];
    real e = (nn > 0 ? lerpA(wl, s) - nn : lerpA(wr, s) + nn);  // distance inside the road edge
    if (e > K.w) return 0; real along = std::min(dS(s, K.s0 * ds), dS(K.s1 * ds, s)); if (along < 0) return 0; real env = smooth(0, 1.6, along), u = clampv((K.w - e) / K.w, 0.0, 1.35), h;
    if (K.type == 1) h = K.h * (u < .45 ? .35 * smooth(0, .45, u) : .35 + .65 * std::sin(clampv((u - .45) / .75, 0.0, 1.0) * 3.14159265)); else h = K.h * smooth(0, .35, u) * (.8 + .2 * u);
    real rip = std::fabs(std::fmod(s, .5) / .25 - 1); h += .007 * rip * smooth(.05, .3, u); flag = 1; return h * env;
  }
  Surf surface(real s, real nn) const {
    Surf r; real a, b; real y0 = baseY(s, nn, &a, &b); Frame f = frame(s); int fl; real kh = kerbY(s, nn, fl); r.y = y0 + kh + bump(s, nn); r.kerb = fl;
    if (fl) { int g; b += (kerbY(s, nn + .03, g) - kerbY(s, nn - .03, g)) / .06 * .5; }
    a /= std::max(.25, 1 - nn * f.k); r.nrm = norm(V3{-(f.tx * a + f.nx * b), 1, -(f.tz * a + f.nz * b)});
    real off = std::fabs(nn - lerpA(rn, s)); r.mu = (1 - .055 * smooth(1.2, 4.0, off)) * (fl ? .95 : 1); r.rough = fl ? 1 : 0; return r;
  }
};
