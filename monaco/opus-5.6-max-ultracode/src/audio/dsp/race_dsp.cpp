// Monaco race audio core. Compiled to wasm (see build.sh); runs in an AudioWorklet, in OfflineAudioContext and in Node for tests.
#include "engine_voice.h"
#include "spatial.h"
#include "onboard.h"
#include "events.h"
#include "master.h"

constexpr int MAXC = 24, MAXH = 4, HDR = 64, CS = 40, HS = 8, NSNAP = 32, NHIT = 10, NEV = 64;
constexpr int INLEN = HDR + MAXC * CS + MAXH * HS;
struct Snap { double t = 0, a = 0; float d[INLEN]; };
static float inBuf[INLEN]; static Snap snaps[NSNAP]; static int nSnap = 0; // total pushed
static double P = 0, rateEst = 1, lagS = 0.028, audioT = 0, gapEst = 1.0 / 60; static bool started = false; static bool jumped = false;

static Voice voice[MAXC]; static Prop prop[MAXC + MAXH]; static CarCtl ctl[MAXC]; static uint32_t teamOf[MAXC], carOf[MAXC]; static float carFade[MAXC]; static Heli heli[MAXH]; static float heliFade[MAXH]; static V3 heliV[MAXH];
static Onboard onb; static PlayerCtl pc; static Hit hits[NHIT]; static int hitI = 0; static float env0[4], env1[4]; static float wallL_ = 0, wallR_ = 0, timeScale = 1; static float outB[8][BLK]; static float airspeed = 0; static SVF dw1L, dw1R, dw2L, dw2R; static Rng rg; static float diveA = 0; static float insideS = 0; static int nActive = 0;
struct Ev { bool on = false; double t; int type; V3 p; float s; uint32_t seed; bool own; }; static Ev evq[NEV]; static float stats[16];
static int order_[MAXC], rankOf[MAXC]; static bool voiced[MAXC]; static int maxVoices = 14; static bool preOn[MAXC + MAXH]; static int64_t preW[MAXC + MAXH]; static float lastOut[8]; static float declick[8]; // level of detail, amortised history, cut smoothing
static float exhGainAll = 1.f; constexpr float HELI_LEVEL = 0.13f;

EXPORT(init) void dsp_init(float fs) {
  FS = fs; IFS = 1.f / fs; initTables(); initPulseTables(); nSnap = 0; started = false; P = 0; rateEst = 1; audioT = 0; W = LINE; blockNo = 0; onb.reset(); rg.seed(99); master.reset();
  for (int i = 0; i < MAXC; i++) { teamOf[i] = i / 2; carOf[i] = i; voice[i].reset(teamOf[i], carOf[i]); carFade[i] = 0; order_[i] = i; rankOf[i] = i; voiced[i] = false; preOn[i] = false; prop[i].hist = false; ctl[i] = CarCtl(); prop[i].init = false; prop[i].D = -1; }
  for (int i = 0; i < MAXH; i++) { heli[i].reset(i); heliFade[i] = 0; prop[MAXC + i].init = false; prop[MAXC + i].hist = false; preOn[MAXC + i] = false; } for (int i = 0; i < 8; i++) lastOut[i] = declick[i] = 0; for (auto& h : hits) h.on = false; for (auto& e : evq) e.on = false; for (int i = 0; i < 4; i++) env0[i] = env1[i] = 0; dw1L.set(420, 0.4f); dw1R.set(440, 0.4f); dw2L.set(1900, 0.5f); dw2R.set(2000, 0.5f);
}
EXPORT(inPtr) float* dsp_in() { return inBuf; }
EXPORT(inLen) int dsp_inlen() { return INLEN; }
EXPORT(hrirPtr) float* dsp_hrir() { return &hrir[0][0][0]; }
EXPORT(outPtr) float* dsp_out() { return &outB[0][0]; }
EXPORT(statPtr) float* dsp_stats() { return stats; }
EXPORT(setCar) void dsp_setcar(int slot, int team, int car) { if (slot >= 0 && slot < MAXC) { teamOf[slot] = team; carOf[slot] = car; voice[slot].reset(team, car); } }
EXPORT(setEcho) void dsp_setecho(int i, float x, float y, float z, float g, float fc) { if (i >= 0 && i < NECHO) { echo[i].p = {x, y, z}; echo[i].g = g; echo[i].lpC = opCoef(fc); echo[i].on = g > 0; } }
EXPORT(event) void dsp_event(double t, int type, float x, float y, float z, float s, int seed, int own) { for (auto& e : evq) if (!e.on) { e = {true, t, type, {x, y, z}, s, (uint32_t)seed, own != 0}; return; } }
EXPORT(push) void dsp_push(double simT, double audT) {
  if (nSnap > 0) {
    const Snap& l = snaps[(nSnap - 1) % NSNAP]; double ds = simT - l.t, da = audT - l.a;
    if (ds < -1e-6 || ds > 0.6) { nSnap = 0; started = false; } // restart, seek or a long stall: resynchronise
    else if (ds < 1e-7) { if (da > 0.03) rateEst += (0 - rateEst) * 0.3; Snap& s = snaps[(nSnap - 1) % NSNAP]; memcpy(s.d, inBuf, sizeof inBuf); return; } // paused
    else if (da > 1e-4) { double r = clampd(ds / da, 0, 4); rateEst += (r - rateEst) * 0.08; if (fabs(rateEst - 1) < 0.06) rateEst += (1 - rateEst) * 0.25; gapEst += (clampd(da, 0.004, 0.06) - gapEst) * 0.05; }
  }
  Snap& s = snaps[nSnap % NSNAP]; s.t = simT; s.a = audT; memcpy(s.d, inBuf, sizeof inBuf); nSnap++;
}
static V3 v3(const float* d) { return {d[0], d[1], d[2]}; }
static V3 herm(V3 p0, V3 v0, V3 p1, V3 v1, float h, float t) {
  if (h > 1e-5f) { V3 m = (p1 - p0) * (1.f / h); float lm = len(m); if (len(v0 - m) > 0.35f * lm + 4.f || len(v1 - m) > 0.35f * lm + 4.f) { v0 = m; v1 = m; } } // velocity disagrees with the motion: trust the motion
  float t2 = t * t, t3 = t2 * t; return p0 * (2 * t3 - 3 * t2 + 1) + v0 * (h * (t3 - 2 * t2 + t)) + p1 * (-2 * t3 + 3 * t2) + v1 * (h * (t3 - t2));
}

static void sampleState(double t) { // interpolate all controls at simulation time t
  int n = nSnap < NSNAP ? nSnap : NSNAP; const Snap *a = &snaps[(nSnap - 1) % NSNAP], *b = a; float u = 0, h = 0, ex = 0;
  if (t >= a->t) ex = (float)clampd(t - a->t, 0, 0.12);
  else { bool f = false; for (int k = 1; k < n; k++) { const Snap* s = &snaps[(nSnap - 1 - k + NSNAP * 4) % NSNAP]; if (s->t <= t) { a = s; b = &snaps[(nSnap - k + NSNAP * 4) % NSNAP]; f = true; break; } } if (f) { h = (float)(b->t - a->t); u = h > 0 ? (float)((t - a->t) / h) : 0; } else { a = b = &snaps[(nSnap - n + NSNAP * 4) % NSNAP]; ex = (float)clampd(t - a->t, -0.5, 0); } }
  const float *x = a->d, *y = b->d; auto lf = [&](int i) { return mix(x[i], y[i], u); };
  L0 = L1; V3 lp = h > 0 ? herm(v3(x + 4), v3(x + 7), v3(y + 4), v3(y + 7), h, u) : v3(x + 4) + v3(x + 7) * ex; if (len(lp - L0.pos) > 14.f) jumped = true; L1.pos = lp; L1.vel = lerp(v3(x + 7), v3(y + 7), u); L1.f = norm(lerp(v3(x + 10), v3(y + 10), u)); V3 up = lerp(v3(x + 13), v3(y + 13), u); L1.r = norm(cross(L1.f, up)); L1.u = cross(L1.r, L1.f); L1.inside = sat(lf(16)); timeScale = lf(3);
  for (int i = 0; i < 4; i++) { env0[i] = env1[i]; env1[i] = lf(17 + i); } wallL_ = lf(21); wallR_ = lf(22); pc.acc = {lf(24), lf(25), lf(26)}; pc.brake = lf(27); pc.damage = lf(28); pc.exertion = lf(29); pc.dirty = lf(30); pc.flat = lf(31); pc.wallL = wallL_; pc.wallR = wallR_;
  for (int c = 0; c < MAXC; c++) {
    const float *p = x + HDR + c * CS, *q = y + HDR + c * CS; CarCtl& k = ctl[c]; bool act = (((int)p[1]) & 4) && (((int)q[1]) & 4); if (!act) { k.active = false; continue; }
    V3 np = h > 0 ? herm(v3(p + 2), v3(p + 5), v3(q + 2), v3(q + 5), h, u) : v3(p + 2) + v3(p + 5) * ex; bool tele = !k.active || len(np - k.pos) > 3.f + 2.5f * len(v3(p + 5)) * BLK * IFS * 4.f; k.pos = np; k.vel = lerp(v3(p + 5), v3(q + 5), u); k.player = ((int)p[1]) & 1; auto l = [&](int i) { return mix(p[i], q[i], u); };
    k.rpm = l(8); k.thr = l(9); k.gear = u < 0.5f ? p[10] : q[10]; k.load = l(11); k.speed = l(12); k.deploy = l(13); for (int i = 0; i < 4; i++) { k.slip[i] = l(14 + i); k.lock[i] = l(18 + i); } k.scrape = l(22); k.occl = sat(l(23)); k.fwd = norm(lerp(v3(p + 24), v3(q + 24), u)); k.brake = l(27); k.kerb = l(28); k.puncture = l(29); k.damage = l(30);
    if (tele) { prop[c].init = false; } k.active = true;
  }
  for (int i = 0; i < MAXH; i++) { const float *p = x + HDR + MAXC * CS + i * HS, *q = y + HDR + MAXC * CS + i * HS; bool act = p[6] > 0 && q[6] > 0; V3 np = h > 0 ? herm(v3(p), v3(p + 3), v3(q), v3(q + 3), h, u) : v3(p) + v3(p + 3) * ex; if (!act) { heliFade[i] = 0; prop[MAXC + i].init = false; continue; } if (len(np - prop[MAXC + i].lastPos) > 25.f) prop[MAXC + i].init = false; prop[MAXC + i].lastPos = np; heliV[i] = v3(p + 3); heliFade[i] = 1; }
}

// write one block into the source's lines and read it back at the listener's ears
static void propagate(Prop& p, const float* near, const float* rear, const float* omni, V3 pos, V3 vel, V3 fwd, float refDist, float srcH, float occl, float own /*0..1 suppress direct*/, float level, bool isCar, int rank) {
  const float dtB = BLK * IFS, iB = 1.f / BLK; V3 d = pos - L1.pos; float R = maxf(len(d), 0.3f); V3 toL = d * (-1.f / R);
  if (!p.init) { p.teleport(pos, vel, dtB); p.D = -1; p.fade = 0; } p.tr.put(pos);
  // directivity: the tailpipe points backwards, intake / motors / tyres radiate forwards and sideways
  float cf = dot(toL, fwd), gR = 0.34f + 0.66f * powf(0.5f - 0.5f * cf, 0.85f), gF = 0.55f + 0.45f * (0.5f + 0.5f * cf), aD = opCoef(mix(1700.f, 15000.f, smooth(0.75f, -0.55f, cf)));
  float gd = R > refDist ? refDist / R : powf(refDist / maxf(R, 2.2f), 0.78f); gd *= mix(1.f, 0.26f, occl) * level;
  float fAir = 6600.f * powf(100.f / R, 0.62f), fOc = expf(mix(9.95f, 5.95f, occl)), cA = opCoef(clampf(1.f / (1.f / fAir + 1.f / fOc), 120.f, 20000.f));
  float hl = maxf(L1.pos.y - pos.y, 0.3f), dh2 = d.x * d.x + d.z * d.z, dG = (sqrtf(dh2 + (hl + srcH) * (hl + srcH)) - sqrtf(dh2 + (hl - srcH) * (hl - srcH))) / CSOUND * FS; dG = clampf(dG, 1.f, 1000.f);
  if (!p.init) { p.pastA = p.hist ? clampf(gd / maxf(p.gA, 1e-5f), 0.f, 40.f) : 0.f; p.pastB = p.hist ? 1.f : 0.f; p.cut = W; p.hist = true; p.gRear = gR; p.gFront = gF; p.aDir = aD; p.gA = gd; p.cA = cA; p.combD = dG; }
  float g0R = p.gRear, g0F = p.gFront, g0 = p.gA, cd0 = p.combD, ca0 = p.cA, ad0 = p.aDir; p.gRear = gR; p.gFront = gF; p.gA = gd; p.combD = dG; p.cA = cA; p.aDir = aD; float en = 0;
  float grd = 0.62f; for (int n = 0; n < BLK; n++) {
    float u = (n + 1) * iB; float x = p.dirLp.lp(rear[n], mix(ad0, aD, u)) * mix(g0R, gR, u) + near[n] * mix(g0F, gF, u); int wi = (int)((W + n) & 1023); p.combBuf[wi] = x; float cd = mix(cd0, dG, u); int ci = (int)cd; float cf2 = cd - ci; float gx = p.combBuf[(wi - ci) & 1023]; gx += cf2 * (p.combBuf[(wi - ci - 1) & 1023] - gx); x += grd * gx;
    float ca = mix(ca0, cA, u); x = p.lpA2.lp(p.lpA1.lp(x, ca), ca) * mix(g0, gd, u); int k = (int)((W + n) & LMASK); p.A[k] = x; p.B[k] = omni[n] * level; en += x * x;
  }
  p.energy = en * iB; p.r = R;
  // direct path
  double D0 = p.D, D1 = p.solve(D0 < 0 ? R / CSOUND * FS : D0, L1.pos, 0.f); if (D0 < 0) D0 = D1; p.D = D1; V3 ap = p.tr.at(D1 / BLK) - L1.pos; V3 dn = norm(ap); V3 h = {dot(dn, L1.r), dot(dn, L1.u), dot(dn, L1.f)}; float il0, ir0, il1, ir1; itdFor(p.init ? p.dirH : h, il0, ir0); itdFor(h, il1, ir1); p.dirH = h;
  float fd0 = p.fade, fd1 = minf(1.f, fd0 + dtB / 0.02f); p.fade = fd1; float ow0 = p.shE, ow1 = 1.f - own; p.shE = ow1; bool loudEnough = p.energy > 3e-13f || p.audible; p.audible = p.energy > 1e-13f; static float tl[BLK], trr[BLK]; const double dD = (D1 - D0) * iB; const double base = (double)W - D0;
  float pa0, pa1; Prop::past(base, base + BLK * (1 - dD), p.cut, p.pastA, pa0, pa1);
  if (loudEnough && (ow0 > 0.001f || ow1 > 0.001f)) {
    for (int n = 0; n < BLK; n++) { float u = (n + 1) * iB, g = mix(fd0, fd1, u) * mix(ow0, ow1, u) * mix(pa0, pa1, u); double q = base + n - dD * (n + 1); tl[n] = rd(p.A, q - mix(il0, il1, u) * FS) * g; trr[n] = rd(p.A, q - mix(ir0, ir1, u) * FS) * g; }
    p.bin.run(tl, trr, h, outB[0], outB[1]);
  }
  // reverberant field: falls off more slowly than the direct sound; mostly insensitive to occlusion
  static const float ES[4] = {0.40f, 0.17f, 1.25f, 0.30f}; float rv = minf(1.5f, powf(refDist / maxf(R, 2.5f), 0.62f)); float cS = opCoef(clampf(5200.f * powf(100.f / maxf(R, 5.f), 0.45f), 500.f, 14000.f)); float gs1[4]; for (int e = 0; e < 4; e++) { gs1[e] = env1[e] * ES[e] * rv; if (!p.init) p.gS[e] = gs1[e]; }
  float pb0, pb1; Prop::past(base, base + BLK * (1 - dD), p.cut, p.pastB, pb0, pb1);
  float sg0[4]; for (int e = 0; e < 4; e++) { sg0[e] = p.gS[e]; p.gS[e] = gs1[e]; }
  for (int n = 0; n < BLK; n++) { float u = (n + 1) * iB; double q = base + n - dD * (n + 1); float s = p.lpS.lp(rd(p.B, q), cS) * mix(fd0, fd1, u) * mix(pb0, pb1, u); for (int e = 0; e < 4; e++) outB[2 + e][n] += s * mix(sg0[e], gs1[e], u); }
  // discrete echoes from distant facades and rock faces, each with its own path and Doppler shift; quieter cars feed fewer reflectors at equal total energy
  int nE = 0, used = 0; for (int k = 0; k < NECHO; k++) nE += echo[k].on; int want = L1.inside > 0.6f ? (rank == 0 ? 3 : 1) : rank < 4 ? nE : rank < 8 ? 2 : 1; if (want > nE) want = nE; const float ek = want ? sqrtf((float)nE / want) : 0.f; int idx = -1; (void)used; if (!p.init) p.eF = nE ? (int)((&p - prop) * 2 % nE) : 0; if (nE) p.eF %= nE;
  for (int k = 0; k < NECHO; k++) if (echo[k].on) {
    idx++; bool sel = want >= nE || ((idx - p.eF + nE) % nE) < want; V3 el = echo[k].p - L1.pos; float leg2 = len(el), leg1 = len(pos - echo[k].p), tot = leg1 + leg2; float ge = sel ? ek * echo[k].g * (1.f - 0.75f * L1.inside) * smooth(900.f, 640.f, tot) * refDist * 0.75f / maxf(tot, 40.f) : 0.f; if (!p.init) { p.De[k] = -1; p.gE[k] = ge; }
    float ge0 = p.gE[k]; ge = ge0 + 0.09f * (ge - ge0); p.gE[k] = ge; if (ge < 2e-4f && ge0 < 2e-4f) { p.De[k] = -1; continue; }
    double e0 = p.De[k], e1 = p.solve(e0 < 0 ? tot / CSOUND * FS : e0, echo[k].p, leg2); if (e0 < 0) e0 = e1; p.De[k] = e1; const double de = (e1 - e0) * iB, b2 = (double)W - e0; float q0, q1; Prop::past(b2, b2 + BLK * (1 - de), p.cut, p.pastB, q0, q1); const float g0 = ge0 * fd0 * q0, g1 = ge * fd1 * q1;
    float* bus = echo[k].bus; for (int n = 0; n < BLK; n++) { float u = (n + 1) * iB; bus[n] += rd(p.B, b2 + n - de * (n + 1)) * mix(g0, g1, u); }
  }
  // own engine thrown back by the barriers on either side
  if (isCar && own > 0.001f) for (int s = 0; s < 2; s++) {
    float wd = s ? wallR_ : wallL_; float path = wd > 0.2f ? sqrtf(3.2f * 3.2f + 4.f * wd * wd) : 30.f; double dw1 = path / CSOUND * FS; float gw = wd > 0.2f ? own * minf(0.55f, 1.5f / path) : 0.f; if (!p.init || p.Dw[s] <= 0) { p.Dw[s] = dw1; p.gW[s] = gw; } double dw0 = p.Dw[s]; dw1 = dw0 + clampd(dw1 - dw0, -40, 40); p.Dw[s] = dw1; float g00 = p.gW[s]; p.gW[s] = gw; const double dd = (dw1 - dw0) * iB; int nearE = s ? 1 : 0; float cl = opCoef(2600.f);
    for (int n = 0; n < BLK; n++) { float u = (n + 1) * iB; double q = (double)W + n - dw0 - dd * (n + 1); float x = rd(p.B, q) * mix(g00, gw, u), y = rd(p.B, q - 0.00055 * FS) * mix(g00, gw, u); outB[nearE][n] += x; outB[nearE ^ 1][n] += p.lpW[s].lp(y, cl) * 0.5f; }
  }
  p.init = true;
}

// When a scene opens, sound that left the cars up to 2.7 s ago is still travelling: synthesise it so distant engines are audible from the start.
// The history is produced faster than real time but spread over many blocks (nearest cars first), so a restart never causes a drop-out.
static void beginHistory() { for (int c = 0; c < MAXC + MAXH; c++) { bool act = c < MAXC ? ctl[c].active : heliFade[c - MAXC] > 0; preOn[c] = act; preW[c] = W - (int64_t)((LINE - 8 * BLK) / BLK) * BLK; prop[c].init = false; prop[c].hist = false; if (c < MAXC) carFade[c] = 0; } }
static void history(int c, float pitch, int& budget) {
  static float om[BLK]; const float dtB = BLK * IFS; Prop& p = prop[c]; const bool car = c < MAXC;
  while (budget > 0 && preW[c] < W) {
    budget -= car ? 1 : 0; const int64_t w0 = preW[c]; const float age = (float)((W - w0) / BLK) * dtB;
    if (car) { CarCtl& k = ctl[c]; voice[c].process(k, pitch); float R = maxf(len(k.pos - k.vel * age - L1.pos), 2.2f), g = (R > 25.f ? 25.f / R : powf(25.f / R, 0.78f)) * mix(1.f, 0.26f, k.occl), cA = opCoef(2600.f); for (int n = 0; n < BLK; n++) { float e = voice[c].exh[n], bd = voice[c].body[n]; int i = (int)((w0 + n) & LMASK); float x = p.lpA1.lp(e * 0.6f + bd * 0.8f, cA); p.A[i] = p.lpA2.lp(x, cA) * g; p.B[i] = e * 0.62f * exhGainAll + bd * 0.7f; } p.gA = g; }
    else { int i = c - MAXC; heli[i].process(om, 0.3f, len(heliV[i])); float R = maxf(len(p.lastPos - heliV[i] * age - L1.pos), 10.f), g = 60.f / R; for (int n = 0; n < BLK; n++) { int k = (int)((w0 + n) & LMASK); p.A[k] = om[n] * HELI_LEVEL * 1.2f * g; p.B[k] = om[n] * HELI_LEVEL * 0.25f; } p.gA = g; budget -= (w0 / BLK) & 1; }
    preW[c] += BLK;
  }
  if (preW[c] >= W) { preOn[c] = false; p.hist = true; p.init = false; if (car) carFade[c] = 1.f; }
}
static void rankCars() { // loudest first; the player always leads; hysteresis avoids voices flickering at the limit
  float sc[MAXC]; int n = 0; for (int c = 0; c < MAXC; c++) if (ctl[c].active) { float R = maxf(len(ctl[c].pos - L1.pos), 2.f); sc[c] = ctl[c].player ? 1e9f : mix(1.f, 0.26f, ctl[c].occl) / R * (voiced[c] ? 1.2f : 1.f); int i = n++; while (i > 0 && sc[order_[i - 1]] < sc[c]) { order_[i] = order_[i - 1]; i--; } order_[i] = c; } else { voiced[c] = false; }
  for (int i = 0; i < n; i++) { rankOf[order_[i]] = i; bool v = i < maxVoices; if (v && !voiced[order_[i]] && carFade[order_[i]] <= 0) { prop[order_[i]].init = false; prop[order_[i]].hist = false; } voiced[order_[i]] = v; }
}

EXPORT(render) void dsp_render() { // 128 frames: dry L R, sends street open tunnel interior, onboard L R
  memset(outB, 0, sizeof outB); const double dtA = BLK * (double)IFS; audioT += 0; if (nSnap == 0) { W += BLK; blockNo++; return; }
  const Snap& last = snaps[(nSnap - 1) % NSNAP]; double aNow = stats[15]; (void)aNow;
  // playback clock: follows the simulation a little late, absorbing frame jitter without wobbling the pitch
  double lagT = clampd(gapEst * 1.35 + 0.004, 0.012, 0.075); lagS += (lagT - lagS) * 0.01; double target = last.t + (audioT - last.a) * rateEst - lagS * (rateEst > 0.02 ? 1 : 0); jumped = false;
  if (!started) { P = target; started = true; sampleState(P); L0 = L1; for (int i = 0; i < 4; i++) env0[i] = env1[i]; insideS = L1.inside; for (int i = 0; i < MAXC; i++) voiced[i] = false; beginHistory(); rankCars(); jumped = true; }
  double err = target - P; if (fabs(err) > 0.35) { P = target; } else P += dtA * clampd(rateEst + clampd(err * 5.0, -0.05, 0.05), 0, 4); sampleState(P); audioT += dtA;
  const bool cutNow = jumped; if (jumped) { for (int i = 0; i < MAXC + MAXH; i++) prop[i].init = false; } if (jumped || (blockNo & 7) == 0) rankCars(); // camera cut
  float pitch = clampf(powf(maxf(timeScale, 0.02f), 0.8f), 0.05f, 1.5f); for (int k = 0; k < NECHO; k++) memset(echo[k].bus, 0, sizeof echo[k].bus); float in0 = insideS; insideS = L1.inside; nActive = 0; airspeed = len(L1.vel);
  static float omni[BLK], rear[BLK], nearS[BLK]; int budget = 88; for (int r = 0; r < MAXC; r++) for (int c = 0; c < MAXC && budget > 0; c++) if (preOn[c] && voiced[c] && rankOf[c] == r) { if (!ctl[c].active) preOn[c] = false; else history(c, pitch, budget); } for (int i = 0; i < MAXH && budget > 0; i++) if (preOn[MAXC + i]) history(MAXC + i, pitch, budget);
  for (int c = 0; c < MAXC; c++) {
    CarCtl& k = ctl[c]; if (preOn[c]) { if (voiced[c]) continue; preOn[c] = false; } float f0 = carFade[c], f1 = clampf(f0 + (k.active && voiced[c] ? 1.f : -1.f) * (float)dtA / 0.05f, 0.f, 1.f); carFade[c] = f1; if (f0 <= 0 && f1 <= 0) continue; nActive++;
    Voice& v = voice[c]; v.process(k, pitch); float ig = 1.f / BLK; for (int n = 0; n < BLK; n++) { float g = mix(f0, f1, n * ig); rear[n] = v.exh[n] * g * exhGainAll; nearS[n] = v.body[n] * g; omni[n] = rear[n] * 0.62f + nearS[n] * 0.7f; }
    propagate(prop[c], nearS, rear, omni, k.pos + V3{0, 0.6f, 0} - k.fwd * 1.6f, k.vel, k.fwd, 25.f, 0.55f, k.occl, k.player ? L1.inside : 0.f, 1.f, true, rankOf[c]);
    if (k.player && (in0 > 0.0005f || insideS > 0.0005f)) { pc.airspeed = maxf(k.speed, 0.f); onb.process(v, k, pc, in0 * f0, insideS * f1, outB[6], outB[7]); }
  }
  for (int i = 0; i < MAXH; i++) if (heliFade[i] > 0 && !preOn[MAXC + i]) { Prop& p = prop[MAXC + i]; V3 pos = p.lastPos, d = norm(L1.pos - pos), fw = norm(V3{heliV[i].x, 0, heliV[i].z}); if (len(heliV[i]) < 0.5f) fw = {0, 0, 1}; heli[i].process(omni, dot(d, fw), len(heliV[i])); for (int n = 0; n < BLK; n++) { omni[n] *= HELI_LEVEL; rear[n] = 0; } for (int n = 0; n < BLK; n++) nearS[n] = omni[n] * 1.2f; for (int n = 0; n < BLK; n++) omni[n] *= 0.25f; propagate(p, nearS, rear, omni, pos, heliV[i], fw, 60.f, 3.f, 0.f, 0.f, 1.f, false, 9); }
  for (int k = 0; k < NECHO; k++) if (echo[k].on) { Echo& e = echo[k]; V3 dn = norm(e.p - L1.pos); V3 h = {dot(dn, L1.r), dot(dn, L1.u), dot(dn, L1.f)}; for (int n = 0; n < BLK; n++) e.bus[n] = e.f1.lp(e.bus[n], e.lpC); e.bin.run(e.bus, e.bus, h, outB[0], outB[1]); for (int n = 0; n < BLK; n++) { float s = e.bus[n] * 0.5f; outB[2][n] += s * env1[0] * 0.5f; outB[3][n] += s * env1[1] * 0.4f; } }
  // events whose time has come
  for (auto& e : evq) if (e.on && P >= e.t) { e.on = false; hits[hitI++ % NHIT].start(e.type, e.p, e.s, e.seed, e.own); }
  static float hs[BLK]; memset(hs, 0, sizeof hs); for (auto& h : hits) if (h.on) h.process(outB[h.own && L1.inside > 0.5f ? 6 : 0], outB[h.own && L1.inside > 0.5f ? 7 : 1], hs, L1.inside); for (int e = 0; e < 4; e++) for (int n = 0; n < BLK; n++) outB[2 + e][n] += hs[n] * env1[e] * 0.35f;
  // rushing air when the camera itself flies through the city
  float dv0 = diveA; float dt2 = powf(minf(airspeed, 110.f) / 80.f, 2.2f) * (1.f - L1.inside); diveA += tauCoef(0.05f, FS / BLK) * (dt2 - diveA); if (diveA > 1e-4f) { float f = 260.f + 6.f * airspeed; dw1L.set(f, 0.42f); dw1R.set(f * 1.06f, 0.42f); for (int n = 0; n < BLK; n++) { float a = mix(dv0, diveA, n * (1.f / BLK)), c = rg.bi(), l = rg.bi() * 0.8f + c * 0.4f, r = rg.bi() * 0.8f + c * 0.4f; outB[0][n] += (dw1L.BP(l) * 0.42f + dw2L.BP(l) * 0.12f) * a; outB[1][n] += (dw1R.BP(r) * 0.42f + dw2R.BP(r) * 0.12f) * a; } }
  if (cutNow) for (int i = 0; i < 8; i++) declick[i] = lastOut[i] - outB[i][0]; // remove the step a camera cut or restart would leave in the waveform
  for (int i = 0; i < 8; i++) { if (fabsf(declick[i]) > 1e-5f) for (int n = 0; n < BLK; n++) { outB[i][n] += declick[i]; declick[i] *= 0.984f; } else declick[i] = 0; lastOut[i] = outB[i][BLK - 1]; }
  W += BLK; blockNo++; stats[0] = (float)nActive; stats[1] = (float)(P - last.t); stats[2] = (float)rateEst; stats[3] = (float)lagS;
}
EXPORT(setVoices) void dsp_voices(int n) { maxVoices = n < 1 ? 1 : n > MAXC ? MAXC : n; }
EXPORT(setClock) void dsp_clock(double a) { audioT = a; }
EXPORT(masterIn) float* m_in() { return &master.in[0][0]; }
EXPORT(masterOut) float* m_out() { return &master.out[0][0]; }
EXPORT(masterSet) void m_set(int k, float v) { float* t[8] = {&master.tInside, &master.tVol, &master.tAmb, &master.tVoice, &master.tRadio, &master.tWorld, &master.tOnb, &master.tAdapt}; if (k >= 0 && k < 8) *t[k] = v; }
EXPORT(masterRender) void m_render() { master.process(); }
EXPORT(masterStats) float* m_stats() { stats[0] = master.mWorld; stats[1] = master.mAmb; stats[2] = master.mVoice; stats[3] = master.mRadio; stats[4] = master.mOnb; stats[5] = master.mOut; stats[6] = master.mPeak; stats[7] = master.mGR; stats[8] = master.agc; stats[9] = master.dVoice; return stats; }
// debugging taps: raw voice signals without any propagation
EXPORT(voiceSolo) float* v_solo(int slot, float rpm, float thr, float load, float gear, float speed, float deploy) { static CarCtl c; c.active = true; c.rpm = rpm; c.thr = thr; c.load = load; c.gear = gear; c.speed = speed; c.deploy = deploy; voice[slot].process(c, 1.f); return voice[slot].exh; }
EXPORT(voiceBody) float* v_body(int slot) { return voice[slot].body; }
