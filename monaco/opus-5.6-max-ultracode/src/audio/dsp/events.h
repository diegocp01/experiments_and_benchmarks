// Collisions: Armco modal ring, carbon cracking, body thump, scattering debris, puncture hiss. Strength 0..1 (1 = race ending impact).
#pragma once
#include "spatial.h"

struct Hit {
  bool on = false; int type = 0; float t = 0, dur = 2, st = 0; V3 pos{0, 0, 0}; bool own = false; Rng r; float delay = 0; int nm = 0; float y1[18], y2[18], c1[18], c2[18], am[18]; float exc = 0, excD = 0.9f, thA = 0, thP = 0, thF = 60; float crk = 0, crkT = 0, crkRate = 0; SVF n1, n2, n3; float debT = 0; struct Shard { float a = 0, f1 = 0, f2 = 0, d = 0, p1 = 0, p2 = 0; } sh[8]; int shi = 0; Binaural bin; OP air;
  void start(int ty, V3 p, float s, uint32_t seed, bool isOwn) {
    on = true; type = ty; pos = p; st = clampf(s, 0.02f, 1.5f); own = isOwn; t = 0; r.seed(seed * 31 + 7); bin.clear(); exc = 0; crk = 0; crkT = 0; debT = 0.05f; for (auto& q : sh) q.a = 0;
    static const float F[18] = {83, 131, 197, 262, 344, 431, 556, 688, 842, 1033, 1270, 1545, 1890, 2310, 2820, 3400, 4150, 5050}; nm = type == 0 ? 18 : 0;
    for (int i = 0; i < nm; i++) { float f = F[i] * (1.f + 0.05f * r.bi()), T60 = mix(0.85f, 0.10f, i / 17.f) * (0.8f + 0.4f * r.uni()) * mix(0.7f, 1.25f, sat(st)); float R = expf(-6.9f / (T60 * FS)); c1[i] = 2.f * R * cosf(TAU * f * IFS); c2[i] = -R * R; am[i] = (0.35f + 0.65f * r.uni()) * mix(1.f, 0.35f, i / 17.f) * sinf(TAU * f * IFS) * 0.5f; y1[i] = y2[i] = 0; }
    float dur0 = type == 1 ? 0.0016f : mix(0.0032f, 0.0008f, sat(st)); excD = expf(-1.f / (dur0 * FS)); exc = type == 3 ? 0.f : 1.f; thA = (type == 0 || type == 1 || type == 4) ? 1.f : 0.f; thF = type == 1 ? 96.f : (type == 4 ? 58.f : mix(84.f, 52.f, sat(st))); thP = 0;
    crkRate = type == 0 ? 420.f * st : (type == 1 ? 190.f * st : (type == 5 ? 260.f * st : 0.f)); dur = type == 2 ? 3.0f : (type == 3 ? 2.6f : (type == 0 ? 1.2f + 2.2f * sat(st) : 0.9f));
    n1.set(2400.f + 900.f * r.bi(), 1.2f); n2.set(5200.f + 900.f * r.bi(), 1.6f); n3.set(type == 3 ? 3000.f : 420.f, 0.7f);
  }
  void process(float* outL, float* outR, float* sendMono, float insideOwn) {
    if (!on) return; float x[BLK]; const float dt = IFS; float g = powf(sat(st), 0.75f) * (st > 1 ? st : 1.f); float dbR = (type == 0 || type == 2 || type == 5) ? 1.f : 0.f;
    for (int n = 0; n < BLK; n++) {
      float nz = r.bi(); float o = 0; t += dt;
      if (exc > 1e-5f) exc *= excD; float e = exc * (0.6f + 0.8f * nz);
      for (int i = 0; i < nm; i++) { float y = c1[i] * y1[i] + c2[i] * y2[i] + e * am[i]; y2[i] = y1[i]; y1[i] = y; o += y; } o *= 0.55f;
      if (thA > 1e-4f) { thP += thF * (1.f + 1.3f * thA * thA) * dt; if (thP > 1) thP -= 1; thA *= 1.f - dt / (type == 4 ? 0.030f : 0.052f); o += sinp(thP) * thA * (type == 4 ? 0.8f : 1.35f) + exc * nz * 0.9f; }
      if (crkRate > 0) { crkT -= dt * crkRate * expf(-t / (0.05f + 0.10f * st)); if (crkT <= 0) { crkT = -logf(maxf(1e-4f, r.uni())); crk = maxf(crk, 0.25f + 0.9f * r.uni() * r.uni()); } crk *= 1.f - dt / 0.0021f; float cn = nz * crk; o += n1.BP(cn) * 1.1f + n2.BP(cn) * 0.8f; }
      if (dbR > 0 && t > 0.06f) { debT -= dt * (type == 2 ? 26.f : 34.f) * st * expf(-t / 0.75f); if (debT <= 0) { debT = -logf(maxf(1e-4f, r.uni())); Shard& q = sh[shi++ & 7]; q.a = (0.06f + 0.22f * r.uni() * r.uni()); q.f1 = 1500.f + 3600.f * r.uni(); q.f2 = q.f1 * (1.5f + 0.7f * r.uni()); q.d = 1.f - dt / (0.006f + 0.018f * r.uni()); q.p1 = q.p2 = 0; } for (auto& q : sh) if (q.a > 1e-4f) { q.p1 += q.f1 * dt; if (q.p1 > 1) q.p1 -= 1; q.p2 += q.f2 * dt; if (q.p2 > 1) q.p2 -= 1; o += (sinp(q.p1) + 0.6f * sinp(q.p2) + 0.4f * nz) * q.a; q.a *= q.d; } }
      if (type == 3) { float a = expf(-t / 0.55f) * smooth(0.f, 0.004f, t); o += n3.BP(nz) * a * 0.9f + (t < 0.02f ? nz * (1.f - t / 0.02f) * 1.2f : 0.f); }
      x[n] = o * g;
    }
    V3 d = pos - L1.pos; float R = len(d); float gd = own ? mix(minf(1.6f, 6.f / maxf(R, 2.5f)), 1.15f, insideOwn) : minf(1.8f, 14.f / maxf(R, 3.f)); V3 dn = norm(d); V3 h = {dot(dn, L1.r), dot(dn, L1.u), dot(dn, L1.f)}; float ac = opCoef(clampf(4300.f * powf(100.f / maxf(R, 1.f), 0.62f), 400.f, 19000.f));
    for (int n = 0; n < BLK; n++) { x[n] = air.lp(x[n] * gd, ac); sendMono[n] += x[n] * 0.5f; }
    bin.run(x, x, h, outL, outR); if (t > dur) on = false;
  }
};

// Helicopter: three-blade main rotor (blade-pass about 20 Hz with slap), shrouded tail rotor, turbine
struct Heli {
  Rng r; float ph = 0, ph2 = 0, ph3 = 0; SVF n1, n2, slapF, hp; float slap = 0; bool init = false; float rpm = 394;
  void reset(int i) { r.seed(900 + i * 17); ph = r.uni(); rpm = 386.f + 14.f * r.uni(); n1.set(210.f, 0.5f); n2.set(900.f, 0.6f); slapF.set(170.f, 0.9f); hp.set(48.f, 0.7f); init = true; }
  void process(float* o, float front /* -1 behind .. 1 in front */, float speed) {
    if (!init) reset(0); float bpf = rpm / 60.f * 3.f; float sl = 0.25f + 0.55f * smooth(-0.3f, 0.9f, front) * smooth(5.f, 45.f, speed);
    for (int n = 0; n < BLK; n++) {
      ph += bpf * IFS; if (ph >= 1) { ph -= 1; slap = 0.85f + 0.3f * r.uni(); } ph2 += bpf * 5.13f * IFS; if (ph2 >= 1) ph2 -= 1; ph3 += 7350.f * IFS; if (ph3 >= 1) ph3 -= 1;
      float x = ph; float thick = -(x < 0.16f ? sinf(PI * x / 0.16f) : 0.f) + (x > 0.16f && x < 0.42f ? 0.55f * sinf(PI * (x - 0.16f) / 0.26f) : 0.f); // loading + thickness pulse
      float s = x < 0.055f ? sinf(TAU * x / 0.055f) * slap : 0.f; float nz = r.bi(); float mod = 0.45f + 0.55f * (0.5f + 0.5f * sinp(ph + 0.75f));
      o[n] = hp.HP(thick * 0.55f) + slapF.BP(s) * 1.7f * sl + n1.BP(nz) * 0.55f * mod + n2.BP(nz) * 0.20f * mod * mod + sinp(ph2) * 0.075f + sinp(ph2 * 2.f) * 0.04f + sinp(ph3) * 0.006f;
    }
  }
};
