// Shared math, noise and filters for the race DSP. Everything runs at the context sample rate FS.
#pragma once
#include <math.h>
#include <stdint.h>
#include <string.h>
#include <wasm_simd128.h>

#define EXPORT(name) extern "C" __attribute__((export_name(#name)))

static float FS = 48000.f, IFS = 1.f / 48000.f;
constexpr int BLK = 128;
constexpr float PI = 3.14159265358979f, TAU = 6.28318530717959f;

static inline float clampf(float x, float a, float b) { return x < a ? a : (x > b ? b : x); }
static inline double clampd(double x, double a, double b) { return x < a ? a : (x > b ? b : x); }
static inline float sat(float x) { return clampf(x, 0.f, 1.f); }
static inline float mix(float a, float b, float t) { return a + (b - a) * t; }
static inline float smooth(float a, float b, float x) { float t = sat((x - a) / (b - a)); return t * t * (3.f - 2.f * t); }
static inline float db(float d) { return expf(d * 0.115129255f); }
static inline float maxf(float a, float b) { return a > b ? a : b; }
static inline float minf(float a, float b) { return a < b ? a : b; }
static inline float softclip(float x) { return x / (1.f + fabsf(x)); }
static inline float tanhish(float x) { float x2 = x * x; return x * (27.f + x2) / (27.f + 9.f * x2); } // good to |x|<3
static inline float limitTanh(float x) { return tanhish(clampf(x, -3.f, 3.f)); }

struct V3 { float x, y, z; };
static inline V3 operator+(V3 a, V3 b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V3 operator-(V3 a, V3 b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V3 operator*(V3 a, float s) { return {a.x * s, a.y * s, a.z * s}; }
static inline float dot(V3 a, V3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V3 cross(V3 a, V3 b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static inline float len(V3 a) { return sqrtf(dot(a, a)); }
static inline V3 norm(V3 a) { float l = len(a); return l > 1e-6f ? a * (1.f / l) : V3{0, 0, 1}; }
static inline V3 lerp(V3 a, V3 b, float t) { return a + (b - a) * t; }

// ---- deterministic noise -------------------------------------------------------------------------------------
struct Rng {
  uint32_t s = 0x9E3779B9u;
  void seed(uint32_t v) { s = v * 2654435761u ^ 0xA5F1523Du; if (!s) s = 1; for (int i = 0; i < 6; i++) u(); }
  inline uint32_t u() { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return s; }
  inline float uni() { return (float)(u() >> 8) * (1.f / 16777216.f); }
  inline float bi() { return (float)(int32_t)u() * (1.f / 2147483648.f); }
  inline float gauss() { return (bi() + bi() + bi() + bi()) * 0.866f; } // unit variance-ish, bounded
};

// ---- sine table ----------------------------------------------------------------------------------------------
constexpr int SIN_N = 4096;
static float sinTab[SIN_N + 2];
static inline float sinp(float ph) { // ph in cycles, any value >= 0
  float u = (ph - (float)(int)ph) * SIN_N; int i = (int)u; float f = u - (float)i; return sinTab[i] + f * (sinTab[i + 1] - sinTab[i]);
}

// ---- filters -------------------------------------------------------------------------------------------------
static inline float opCoef(float fc) { return 1.f - expf(-TAU * minf(fc, FS * 0.49f) * IFS); }
static inline float tauCoef(float seconds, float rate) { return 1.f - expf(-1.f / maxf(1e-6f, seconds * rate)); } // one-pole smoothing at `rate` Hz

struct OP { float y = 0; inline float lp(float x, float a) { y += a * (x - y); return y; } inline float hp(float x, float a) { y += a * (x - y); return x - y; } };

struct SVF { // Zavalishin TPT state variable filter
  float s1 = 0, s2 = 0, g = 0.1f, k = 1.f, a1 = 0, a2 = 0, a3 = 0, lp = 0, bp = 0, hp = 0;
  void set(float fc, float q) { g = tanf(PI * clampf(fc, 5.f, FS * 0.46f) * IFS); k = 1.f / q; a1 = 1.f / (1.f + g * (g + k)); a2 = g * a1; a3 = g * a2; }
  inline void run(float x) { float v3 = x - s2; bp = a1 * s1 + a2 * v3; lp = s2 + a2 * s1 + a3 * v3; s1 = 2.f * bp - s1; s2 = 2.f * lp - s2; hp = x - k * bp - lp; }
  inline float LP(float x) { run(x); return lp; }
  inline float HP(float x) { run(x); return hp; }
  inline float BP(float x) { run(x); return bp * k; } // unity gain at the centre
  void flush() { if (fabsf(s1) < 1e-15f) s1 = 0; if (fabsf(s2) < 1e-15f) s2 = 0; }
};

struct Biquad { // RBJ cookbook, transposed direct form II
  float b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, z1 = 0, z2 = 0;
  inline float run(float x) { float y = b0 * x + z1; z1 = b1 * x - a1 * y + z2; z2 = b2 * x - a2 * y; return y; }
  void peak(float f, float q, float gdb) { float A = powf(10.f, gdb / 40.f), w = TAU * f * IFS, al = sinf(w) / (2 * q), c = cosf(w), n = 1.f / (1 + al / A); b0 = (1 + al * A) * n; b1 = -2 * c * n; b2 = (1 - al * A) * n; a1 = b1; a2 = (1 - al / A) * n; }
  void hshelf(float f, float gdb) { float A = powf(10.f, gdb / 40.f), w = TAU * f * IFS, c = cosf(w), s = sinf(w) * sqrtf(2.f * A); float n = 1.f / ((A + 1) - (A - 1) * c + s); b0 = A * ((A + 1) + (A - 1) * c + s) * n; b1 = -2 * A * ((A - 1) + (A + 1) * c) * n; b2 = A * ((A + 1) + (A - 1) * c - s) * n; a1 = 2 * ((A - 1) - (A + 1) * c) * n; a2 = ((A + 1) - (A - 1) * c - s) * n; }
  void lshelf(float f, float gdb) { float A = powf(10.f, gdb / 40.f), w = TAU * f * IFS, c = cosf(w), s = sinf(w) * sqrtf(2.f * A); float n = 1.f / ((A + 1) + (A - 1) * c + s); b0 = A * ((A + 1) - (A - 1) * c + s) * n; b1 = 2 * A * ((A - 1) - (A + 1) * c) * n; b2 = A * ((A + 1) - (A - 1) * c - s) * n; a1 = -2 * ((A - 1) + (A + 1) * c) * n; a2 = ((A + 1) + (A - 1) * c - s) * n; }
  void hpass(float f, float q) { float w = TAU * f * IFS, al = sinf(w) / (2 * q), c = cosf(w), n = 1.f / (1 + al); b0 = (1 + c) * 0.5f * n; b1 = -(1 + c) * n; b2 = b0; a1 = -2 * c * n; a2 = (1 - al) * n; }
  void lpass(float f, float q) { f = minf(f, FS * 0.46f); float w = TAU * f * IFS, al = sinf(w) / (2 * q), c = cosf(w), n = 1.f / (1 + al); b0 = (1 - c) * 0.5f * n; b1 = (1 - c) * n; b2 = b0; a1 = -2 * c * n; a2 = (1 - al) * n; }
};

// linear ramp of a gain across a block: g.start(target) then g.v += g.d per sample
struct Ramp { float v = 0, d = 0; inline void to(float t) { d = (t - v) * (1.f / BLK); } inline float next() { v += d; return v; } };

static void initTables() { for (int i = 0; i < SIN_N + 2; i++) sinTab[i] = sinf(TAU * i / SIN_N); }
