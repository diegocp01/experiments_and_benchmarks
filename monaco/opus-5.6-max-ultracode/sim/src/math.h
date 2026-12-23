#pragma once
#include <cmath>
#include <cstdint>
#include <cstring>
#include <algorithm>
typedef double real;
struct V3 { real x = 0, y = 0, z = 0; };
inline V3 operator+(V3 a, V3 b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
inline V3 operator-(V3 a, V3 b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
inline V3 operator*(V3 a, real k) { return {a.x * k, a.y * k, a.z * k}; }
inline V3 &operator+=(V3 &a, V3 b) { a.x += b.x; a.y += b.y; a.z += b.z; return a; }
inline real dot(V3 a, V3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline V3 cross(V3 a, V3 b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
inline real len(V3 a) { return std::sqrt(dot(a, a)); }
inline V3 norm(V3 a) { real l = len(a); return l > 1e-12 ? a * (1 / l) : V3{0, 1, 0}; }
struct Quat { real x = 0, y = 0, z = 0, w = 1; };
struct M3 { V3 c0, c1, c2; };  // columns = body axes in world: left, up, forward
inline M3 toM(const Quat &q) {
  real xx = q.x * q.x, yy = q.y * q.y, zz = q.z * q.z, xy = q.x * q.y, xz = q.x * q.z, yz = q.y * q.z, wx = q.w * q.x, wy = q.w * q.y, wz = q.w * q.z;
  return {{1 - 2 * (yy + zz), 2 * (xy + wz), 2 * (xz - wy)}, {2 * (xy - wz), 1 - 2 * (xx + zz), 2 * (yz + wx)}, {2 * (xz + wy), 2 * (yz - wx), 1 - 2 * (xx + yy)}};
}
inline V3 mul(const M3 &m, V3 v) { return m.c0 * v.x + m.c1 * v.y + m.c2 * v.z; }
inline V3 tmul(const M3 &m, V3 v) { return {dot(m.c0, v), dot(m.c1, v), dot(m.c2, v)}; }
inline Quat integrate(Quat q, V3 w, real dt) {  // w in world frame
  Quat d{w.x * dt * .5, w.y * dt * .5, w.z * dt * .5, 0};
  Quat r{q.x + d.w * q.x + d.x * q.w + d.y * q.z - d.z * q.y, q.y + d.y * q.w + d.z * q.x - d.x * q.z, q.z + d.z * q.w + d.x * q.y - d.y * q.x, q.w - d.x * q.x - d.y * q.y - d.z * q.z};
  real n = 1 / std::sqrt(r.x * r.x + r.y * r.y + r.z * r.z + r.w * r.w);
  return {r.x * n, r.y * n, r.z * n, r.w * n};
}
inline Quat fromBasis(V3 l, V3 u, V3 f) {
  real m00 = l.x, m10 = l.y, m20 = l.z, m01 = u.x, m11 = u.y, m21 = u.z, m02 = f.x, m12 = f.y, m22 = f.z, t = m00 + m11 + m22;
  Quat q;
  if (t > 0) { real s = .5 / std::sqrt(t + 1); q = {(m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, .25 / s}; }
  else if (m00 > m11 && m00 > m22) { real s = 2 * std::sqrt(1 + m00 - m11 - m22); q = {.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s}; }
  else if (m11 > m22) { real s = 2 * std::sqrt(1 + m11 - m00 - m22); q = {(m01 + m10) / s, .25 * s, (m12 + m21) / s, (m02 - m20) / s}; }
  else { real s = 2 * std::sqrt(1 + m22 - m00 - m11); q = {(m02 + m20) / s, (m12 + m21) / s, .25 * s, (m10 - m01) / s}; }
  return q;
}
template <class T> inline T clampv(T v, T a, T b) { return v < a ? a : (v > b ? b : v); }
inline real mix(real a, real b, real t) { return a + (b - a) * t; }
inline real smooth(real a, real b, real x) { real t = clampv((x - a) / (b - a), 0.0, 1.0); return t * t * (3 - 2 * t); }
inline real sgn(real x) { return x < 0 ? -1 : 1; }
inline real sq(real x) { return x * x; }
struct Rng { uint32_t s = 2463534242u; uint32_t u() { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return s; } real f() { return u() * (1.0 / 4294967296.0); } real n() { return (f() + f() + f() + f() - 2) * 1.732; } };
