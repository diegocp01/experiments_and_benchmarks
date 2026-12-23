// Propagation and binaural rendering. Each source writes what it radiates into delay lines; the listener reads them at the exact retarded time
// |xs(t-D) - xl(t)| = c D (solved per block on the recorded trajectory), so Doppler shift, late arrival and sweep past the ears all come from geometry.
#pragma once
#include "core.h"

constexpr int LINE = 1 << 17, LMASK = LINE - 1, HN = 2048, HMASK = HN - 1; // 2.7 s of sound, 5.4 s of trajectory
constexpr int HR_EL = 10, HR_AZ = 72, HR_T = 64; constexpr int NECHO = 6;
static float CSOUND = 344.f; static int64_t W = 0; static uint32_t blockNo = 0;
static float hrir[HR_EL][HR_AZ][HR_T]; static bool hrirLoaded = false;

struct Listener { V3 pos{0, 0, 0}, vel{0, 0, 0}, f{0, 0, -1}, u{0, 1, 0}, r{1, 0, 0}; float inside = 0; };
static Listener L0, L1; // block start / end

// 4 point, 3rd order Hermite read at absolute fractional position
static inline float rd(const float* L, double p) {
  int64_t i = (int64_t)p; float f = (float)(p - (double)i); int j = (int)(i & LMASK);
  float a = L[(j - 1) & LMASK], b = L[j], c = L[(j + 1) & LMASK], d = L[(j + 2) & LMASK];
  float c1 = 0.5f * (c - a), c2 = a - 2.5f * b + 2.f * c - 0.5f * d, c3 = 0.5f * (d - a) + 1.5f * (b - c); return ((c3 * f + c2) * f + c1) * f + b;
}

static void hrirFor(V3 dl /* unit, head frame: x right, y up, z front */, float* L, float* R) {
  float az = atan2f(dl.x, dl.z) * (180.f / PI), el = asinf(clampf(dl.y, -1.f, 1.f)) * (180.f / PI);
  float e = clampf((el + 45.f) / 15.f, 0.f, HR_EL - 1.001f); int e0 = (int)e; float ef = e - e0;
  for (int ear = 0; ear < 2; ear++) {
    float a = ear ? az : -az; if (a < 0) a += 360.f; a = a / 5.f; int a0 = (int)a; float af = a - a0; a0 %= HR_AZ; int a1 = (a0 + 1) % HR_AZ;
    v128_t w00 = wasm_f32x4_splat((1 - ef) * (1 - af)), w01 = wasm_f32x4_splat((1 - ef) * af), w10 = wasm_f32x4_splat(ef * (1 - af)), w11 = wasm_f32x4_splat(ef * af);
    const float *h00 = hrir[e0][a0], *h01 = hrir[e0][a1], *h10 = hrir[e0 + 1][a0], *h11 = hrir[e0 + 1][a1]; float* o = ear ? R : L;
    for (int i = 0; i < HR_T; i += 4) wasm_v128_store(o + i, wasm_f32x4_add(wasm_f32x4_add(wasm_f32x4_mul(wasm_v128_load(h00 + i), w00), wasm_f32x4_mul(wasm_v128_load(h01 + i), w01)), wasm_f32x4_add(wasm_f32x4_mul(wasm_v128_load(h10 + i), w10), wasm_f32x4_mul(wasm_v128_load(h11 + i), w11))));
  }
}
// interaural delay of each ear relative to the head centre (Woodworth), seconds; always >= 0 thanks to the constant offset
static inline void itdFor(V3 dl, float& l, float& r) { float s = clampf(dl.x, -1.f, 1.f), th = asinf(s), k = 0.0875f / CSOUND, o = 0.0003f; if (s >= 0) { r = o - k * s; l = o + k * th; } else { l = o + k * s; r = o - k * th; } }

struct Binaural { // two-ear FIR with a linear cross-fade between the previous and the current direction
  float xL[BLK + HR_T], xR[BLK + HR_T], hL[2][HR_T], hR[2][HR_T]; int cur = 0; bool init = false; float quiet = 0;
  Binaural() { memset(this, 0, sizeof *this); }
  void clear() { memset(xL, 0, sizeof xL); memset(xR, 0, sizeof xR); init = false; }
  void run(const float* inL, const float* inR, V3 dir, float* outL, float* outR) {
    int nx = cur ^ 1; hrirFor(dir, hL[nx], hR[nx]); if (!init) { memcpy(hL[cur], hL[nx], sizeof hL[0]); memcpy(hR[cur], hR[nx], sizeof hR[0]); init = true; }
    memcpy(xL + HR_T, inL, BLK * 4); memcpy(xR + HR_T, inR, BLK * 4);
    conv(xL, hL[cur], hL[nx], outL); conv(xR, hR[cur], hR[nx], outR); memcpy(xL, xL + BLK, HR_T * 4); memcpy(xR, xR + BLK, HR_T * 4); cur = nx;
  }
  static void conv(const float* x, const float* ha, const float* hb, float* out) {
    const v128_t inc = wasm_f32x4_splat(4.f / BLK); v128_t t = wasm_f32x4_make(1.f / BLK, 2.f / BLK, 3.f / BLK, 4.f / BLK);
    for (int n = 0; n < BLK; n += 4) {
      v128_t a = wasm_f32x4_splat(0), b = a; const float* p = x + HR_T + n;
      for (int k = 0; k < HR_T; k++) { v128_t s = wasm_v128_load(p - k); a = wasm_f32x4_add(a, wasm_f32x4_mul(s, wasm_v128_load32_splat(ha + k))); b = wasm_f32x4_add(b, wasm_f32x4_mul(s, wasm_v128_load32_splat(hb + k))); }
      v128_t y = wasm_f32x4_add(a, wasm_f32x4_mul(wasm_f32x4_sub(b, a), t)); wasm_v128_store(out + n, wasm_f32x4_add(wasm_v128_load(out + n), y)); t = wasm_f32x4_add(t, inc);
    }
  }
};

struct Track { // recorded trajectory of one source, one point per block
  float x[HN], y[HN], z[HN];
  void fill(V3 p, V3 v, float dtB) { for (int i = 0; i < HN; i++) { float age = minf(((blockNo - i) & HMASK) * dtB, 0.6f); x[i] = p.x - v.x * age; y[i] = p.y - v.y * age; z[i] = p.z - v.z * age; } }
  void put(V3 p) { int i = blockNo & HMASK; x[i] = p.x; y[i] = p.y; z[i] = p.z; }
  inline V3 at(double ageBlocks) const { if (ageBlocks < 0) ageBlocks = 0; if (ageBlocks > HN - 3) ageBlocks = HN - 3; int k = (int)ageBlocks; float f = (float)(ageBlocks - k); int a = (blockNo - k) & HMASK, b = (a - 1) & HMASK; return {x[a] + (x[b] - x[a]) * f, y[a] + (y[b] - y[a]) * f, z[a] + (z[b] - z[a]) * f}; }
};

struct Echo { V3 p{0, 0, 0}; float g = 0; float lpC = 0.3f; bool on = false; float bus[BLK]; Binaural bin; OP f1; };
static Echo echo[NECHO];

struct Prop {
  float A[LINE], B[LINE]; Track tr; Binaural bin; double D = -1, De[NECHO], Dw[2]; bool init = false; float fade = 0; V3 lastPos{0, 0, 0}, dir{0, 0, 1}, dirH{0, 0, 1};
  OP lpA1, lpA2, lpB1, lpS, lpW[2]; float cA = 0.5f, gA = 0, gE[NECHO], gS[4], gW[2]; float combBuf[1024]; float combD = 40; float r = 10, energy = 0; int hold = 0; bool audible = false; float shE = 0, shB = 0; int eF = 0;
  OP dirLp; float gRear = 1, gFront = 1, aDir = 0.5f; int64_t cut = 0; float pastA = 1, pastB = 1; bool hist = false; // factors for sound emitted before the last discontinuity
  static inline void past(double q0, double q1, int64_t cut, float f, float& a, float& b) { a = q0 < (double)cut ? f : 1.f; b = q1 < (double)cut ? f : 1.f; }

  void teleport(V3 p, V3 v, float dtB) { tr.fill(p, v, dtB); init = false; }

  // retarded path length (in samples) from the trajectory to a fixed point plus an extra constant leg
  double solve(double D0, V3 q, float extra) const {
    double c = CSOUND, d = D0; const double perBlock = 1.0 / BLK; float dtB = BLK * IFS;
    for (int it = 0; it < 4; it++) { V3 p = tr.at(d * perBlock), p2 = tr.at(d * perBlock + 1.0); V3 e = p - q; float R = len(e) + 1e-4f; V3 vs = (p - p2) * (1.f / dtB); double fval = (R + extra) - c * d * IFS, fp = -(double)dot(e, vs) / R * IFS - c * IFS; double nd = d - fval / fp; if (nd < 4) nd = 4; if (nd > LINE - 4 * BLK) nd = LINE - 4 * BLK; if (fabs(nd - d) < 1e-3) { d = nd; break; } d = nd; }
    return d;
  }
};
