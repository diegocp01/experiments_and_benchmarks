// Physically inspired 1.6 l V6 turbo-hybrid.
//   90 deg V6 with three shared crankpins -> firing at 0, 90, 240, 330, 480, 570 deg of the 720 deg cycle: each bank fires evenly every 240 deg,
//   the two banks are 90 deg apart, so the orders 1.5 / 3 / 4.5 / 7.5 / 9 / 12 carry the energy while 6 nearly cancels at the turbine.
//   valve blow-down pulse -> primary pipe (comb waveguide) -> 3-into-1 collector -> turbine (low-pass, wastegate bypass) -> tailpipe with
//   amplitude dependent propagation speed (wave steepening = rasp) -> open end reflection and radiation (dU/dt), plus turbulent jet noise.
#pragma once
#include "core.h"

constexpr int PT_N = 1024, PT_S = 8; constexpr float PT_DEG = 320.f;
static float pulseTab[PT_S][PT_N + 2];
static const float FIRE[6] = {0.f, 90.f / 720, 240.f / 720, 330.f / 720, 480.f / 720, 570.f / 720};

static void initPulseTables() {
  for (int s = 0; s < PT_S; s++) {
    float sh = s / float(PT_S - 1), a = mix(30.f, 8.f, sh), tau = mix(54.f, 34.f, sh), d = mix(0.45f, 0.24f, sh);
    for (int i = 0; i < PT_N + 2; i++) {
      float x = i * PT_DEG / PT_N, rise = x < a ? 0.5f - 0.5f * cosf(PI * x / a) : 1.f;
      float blow = rise * expf(-maxf(0.f, x - a) / tau), disp = x < 250.f ? sinf(PI * x / 250.f) : 0.f; disp *= disp;
      float end = x > 270.f ? 0.5f + 0.5f * cosf(PI * minf(1.f, (x - 270.f) / 49.f)) : 1.f;
      pulseTab[s][i] = (blow * (1 - d) + disp * d) * end;
    }
  }
}

struct Timbre { // per supplier / per car character
  float prim[6], spread[6]; float tail = 1.f, coll = 0.32f, steep = 1.f, jet = 1.f, crackle = 1.f, whistle = 1.f, gear = 1.f, body = 1.f, wg = 1.f;
  int teeth[9]; float finalTeeth = 47.f, mguRatio = 5.f;
  void make(uint32_t team, uint32_t car) {
    Rng r; r.seed(1000 + team * 77); static const int T[9] = {13, 13, 17, 20, 23, 26, 29, 32, 35};
    tail = mix(0.86f, 1.14f, r.uni()); coll = mix(0.27f, 0.36f, r.uni()); steep = mix(0.85f, 1.2f, r.uni()); jet = mix(0.8f, 1.15f, r.uni()); crackle = mix(0.5f, 1.3f, r.uni());
    whistle = mix(0.7f, 1.3f, r.uni()); gear = mix(0.8f, 1.2f, r.uni()); body = mix(0.92f, 1.1f, r.uni()); wg = mix(0.8f, 1.15f, r.uni()); finalTeeth = 43.f + (float)(r.u() % 9); mguRatio = mix(4.7f, 5.2f, r.uni());
    for (int i = 0; i < 9; i++) teeth[i] = T[i] + (int)(team & 1);
    float L = mix(0.37f, 0.45f, r.uni()); r.seed(5000 + car * 131);
    for (int i = 0; i < 6; i++) { prim[i] = L * (1.f + 0.075f * r.bi()); spread[i] = 0.055f * r.bi(); }
  }
};

struct CarCtl { // interpolated controls for one block (value at block end; the voice remembers the previous end)
  bool active = false, player = false; V3 pos{0, 0, 0}, vel{0, 0, 0}, fwd{0, 0, 1};
  float rpm = 5000, thr = 0, gear = 1, load = 0, speed = 0, deploy = 0, slip[4] = {0, 0, 0, 0}, lock[4] = {0, 0, 0, 0}, scrape = 0, occl = 0, brake = 0, kerb = 0, puncture = 0, damage = 0;
};

struct Voice {
  Rng r; Timbre T; bool init = false;
  float ph = 0, rpm = 5000, thr = 0, load = 0, dep = 0, spd = 0; int gear = 1; float tShift = 9, tDown = 9, tLift = 9, hot = 0, thrPrev = 0; int limCnt = 0;
  float cylA[6] = {0}, cylOff[6] = {0}; int cylT[6] = {0}; bool prep[6] = {false};
  float prim[6][256]; float plp[6] = {0}; float coll[2][256]; float clp[2] = {0}; float tailF[1024], tailB[1024]; int w = 0;
  float turb1 = 0, turb2 = 0, lastY = 0, rl = 0, U1 = 0, lastEnv = 0; SVF jet1, jet2, int1, int2, aero, hiss, squeal1, squeal2, flutter, tick, scr1, scr2, scr3; OP hpE, body1;
  float popA[2] = {0, 0}, popE[2] = {0, 0}; float me = 0; float Nt = 45000; float boost = 0, flutterT = 9;
  float pMesh = 0, pFin = 0, pMgu = 0, pTurb = 0, pMod = 0, pSq = 0, pSq2 = 0, pKerb = 0, pLim = 0, pBlade = 0; float aGear = 0, aMgu = 0, aTurb = 0, aSq = 0, aLock = 0, aScr = 0; float drift = 0, driftT = 0;
  // block outputs
  float bankA[BLK], bankB[BLK], exh[BLK], body[BLK], gearSig[BLK], mguSig[BLK], turbSig[BLK], mech[BLK];

  void reset(uint32_t team, uint32_t car) {
    r.seed(car * 7919 + 13); T.make(team, car); memset(prim, 0, sizeof prim); memset(coll, 0, sizeof coll); memset(tailF, 0, sizeof tailF); memset(tailB, 0, sizeof tailB);
    ph = r.uni(); for (int i = 0; i < 6; i++) { cylA[i] = 0.2f; cylOff[i] = FIRE[i]; cylT[i] = 3; prep[i] = false; }
    pMesh = r.uni(); pFin = r.uni(); pMgu = r.uni(); pTurb = r.uni(); scr1.set(2350.f, 7.f); scr2.set(3780.f, 8.f); scr3.set(5650.f, 9.f); init = true;
  }

  // amount of combustion for a load demand
  static inline float combust(float l) { return 0.085f + 0.915f * powf(sat(l), 0.75f); }

  void process(const CarCtl& c, float pitch /* time scale */) {
    const float dtB = BLK * IFS;
    // ---- controls ------------------------------------------------------------------------------------------
    float rpm0 = rpm, tgt = clampf(c.rpm, 2500.f, 14000.f);
    float maxStep = 150000.f * dtB; rpm = rpm + clampf(tgt - rpm, -maxStep, maxStep);
    int g = (int)(c.gear + 0.5f); tShift += dtB; tDown += dtB; flutterT += dtB;
    if (g != gear) { if (g > gear && gear > 0 && c.thr > 0.25f) tShift = 0; else if (g < gear && g > 0) tDown = 0; gear = g; }
    float kc = tauCoef(0.012f, 1 / dtB); thr += kc * (c.thr - thr); load += tauCoef(0.018f, 1 / dtB) * (c.load - load); dep += kc * (c.deploy - dep); spd += tauCoef(0.02f, 1 / dtB) * (c.speed - spd);
    // ignition cut during the seamless upshift: 6 ms in, 28 ms cut, then torque refill with a small overshoot
    float cut = 1.f, over = 0.f;
    if (tShift < 0.16f) { cut = tShift < 0.006f ? 1.f - tShift / 0.006f : (tShift < 0.032f ? 0.f : smooth(0.032f, 0.050f, tShift)); over = tShift > 0.032f ? expf(-(tShift - 0.032f) / 0.022f) : 0.f; }
    float blip = tDown < 0.2f ? expf(-(tDown - 0.030f) * (tDown - 0.030f) / (2.f * 0.020f * 0.020f)) : 0.f;
    float eff = maxf(0.30f * thr + 0.70f * maxf(load, 0.f), 0.75f * blip) * (0.04f + 0.96f * cut) * (1.f + 0.35f * over);
    // energy recovery keeps the engine partly loaded while the driver is off the throttle
    float harvest = maxf(-dep, 0.f); eff = maxf(eff, 0.16f * harvest);
    if (thr < 0.25f && thrPrev >= 0.25f) { tLift = 0; if (boost > 0.45f) flutterT = 0; } thrPrev = thr; tLift += dtB; hot = maxf(hot * expf(-dtB / 1.4f), sat(eff) * smooth(6500, 10500, rpm));
    float lim = smooth(12350.f, 12480.f, rpm); pLim += 27.f * dtB; if (pLim > 1) pLim -= 1; bool limCut = lim > 0.02f && pLim < 0.55f;
    float comb = combust(eff);
    // turbo spool
    float bT = sat(eff) * smooth(3500, 10000, rpm); boost += tauCoef(bT > boost ? 0.28f : 0.45f, 1 / dtB) * (bT - boost); float NtT = 42000.f + 83000.f * powf(sat(bT), 0.7f); Nt += tauCoef(NtT > Nt ? 0.38f : 0.75f, 1 / dtB) * (NtT - Nt);
    // slow combustion drift keeps a steady rpm alive
    driftT -= dtB; if (driftT <= 0) { driftT = 0.05f + 0.07f * r.uni(); drift = 0.0011f * r.gauss(); }

    const float cg = 540.f + 150.f * sat(eff), sps = FS / cg; // hot gas sound speed
    float kr = PT_N / PT_DEG * 720.f * sqrtf(clampf(10000.f / rpm, 0.75f, 2.2f));
    int Np[6]; float fNp[6]; for (int i = 0; i < 6; i++) { float n = 2.f * T.prim[i] * sps; Np[i] = (int)n; fNp[i] = n - Np[i]; }
    float nc = 2.f * T.coll * sps; int Nc = (int)nc; float fNc = nc - Nc; float nt = T.tail * sps; int NtB = (int)nt;
    float sh = clampf(0.10f + 0.95f * eff, 0.f, 0.999f) * (PT_S - 1);
    float aT = opCoef(850.f + 3000.f * sat(eff)), aR = opCoef(1700.f + 900.f * sat(eff)), aMe = expf(-1.f / (0.0011f * FS)), aPopD = expf(-1.f / (0.00055f * FS)), aPopR = 1.f - expf(-1.f / (0.00012f * FS));
    float wg = T.wg * (0.15f + 0.55f * smooth(0.35f, 1.f, eff) * smooth(7500.f, 11000.f, rpm)), steep = T.steep * 9.0f * sat(eff) * (FS / 48000.f);
    float jetF = 1500.f + 1500.f * sat(eff); jet1.set(jetF, 0.55f); jet2.set(4300.f, 0.7f); int1.set(255.f * T.body, 1.1f); int2.set(720.f * T.body, 1.4f);
    float jg = T.jet * (0.02f + powf(sat(eff), 1.4f)) * 0.95f;
    float crackP = T.crackle * hot * smooth(0.30f, 0.05f, eff) * smooth(5200.f, 9000.f, rpm) * (tLift < 2.5f || blip > 0.05f ? 1.f : 0.35f) * 0.065f + (tShift < 0.045f ? 0.45f : 0.f) * T.crackle;
    // tonal parts
    float v = maxf(spd, 0.f), rps = rpm / 60.f; int gi = gear < 1 ? 1 : (gear > 8 ? 8 : gear); float absL = fabsf(load);
    float fMesh = rps * T.teeth[gi] * pitch, fFin = v / (TAU * 0.36f) * T.finalTeeth * pitch, fMgu = rps * T.mguRatio * 3.f * pitch, fTurb = Nt / 60.f * pitch;
    float gA = T.gear * smooth(6.f, 45.f, v) * (0.35f + 0.65f * maxf(absL, harvest * 0.8f)) * (0.3f + 0.7f * cut), mA = smooth(0.03f, 0.5f, fabsf(dep)) * (dep < 0 ? 1.25f : 0.9f), tA = T.whistle * powf(sat((Nt - 40000.f) / 85000.f), 1.5f);
    float sG = tauCoef(0.008f, 1 / dtB), gA0 = aGear, mA0 = aMgu, tA0 = aTurb; aGear += sG * (gA - aGear); aMgu += tauCoef(0.02f, 1 / dtB) * (mA - aMgu); aTurb += sG * (tA - aTurb);
    float flA = flutterT < 0.5f ? expf(-flutterT / 0.16f) * boost * T.whistle : 0.f; flutter.set(2600.f - 1200.f * minf(flutterT / 0.4f, 1.f), 2.2f); tick.set(5200.f, 0.9f);
    // rolling / aerodynamic / friction noise (exterior)
    float vn = v / 80.f, aeroA = powf(vn, 2.6f), hissA = powf(vn, 1.5f); aero.set(260.f + 7.5f * v, 0.42f); hiss.set(1150.f, 0.55f);
    float sl = 0, lk = 0; for (int i = 0; i < 4; i++) { sl = maxf(sl, c.slip[i]); lk = maxf(lk, c.lock[i]); }
    float sqT = smooth(0.85f, 1.9f, sl) * smooth(3.f, 14.f, v), lkT = lk * smooth(2.f, 12.f, v); float sq0 = aSq, lk0 = aLock, sc0 = aScr; aSq += tauCoef(0.045f, 1 / dtB) * (sqT - aSq); aLock += tauCoef(0.02f, 1 / dtB) * (lkT - aLock); aScr += tauCoef(0.02f, 1 / dtB) * (c.scrape - aScr);
    float fSq = (560.f + 260.f * smooth(8.f, 45.f, v) + 40.f * r.bi()) * pitch, fLk = (980.f + 420.f * smooth(4.f, 60.f, v) + 30.f * r.bi()) * pitch; squeal1.set(fSq * 2.1f, 1.6f); squeal2.set(fLk * 1.5f, 1.3f);

    const float dph0 = rpm0 * (1.f / 120.f) * IFS * pitch * (1.f + drift), dph1 = rpm * (1.f / 120.f) * IFS * pitch * (1.f + drift), ddph = (dph1 - dph0) * (1.f / BLK); float dph = dph0;
    const float dMesh = fMesh * IFS, dFin = fFin * IFS, dMgu = fMgu * IFS, dTurb = fTurb * IFS, dSq = fSq * IFS, dLk = fLk * IFS, iB = 1.f / BLK, dFl = 23.f * IFS * pitch;
    const float dgain = FS / (TAU * 620.f);

    for (int n = 0; n < BLK; n++) {
      const float u = n * iB; dph += ddph; ph += dph; if (ph >= 1.f) ph -= 1.f;
      float bk[2] = {0, 0}; float ev = 0;
      for (int k = 0; k < 6; k++) {
        float x = ph - cylOff[k]; if (x < 0.f) x += 1.f; if (x < 0.f) x += 1.f;
        if (x < dph) { // exhaust valve k opens now
          float A = comb * (1.f + T.spread[k] + (0.045f + 0.10f * (1.f - sat(eff))) * r.gauss()); if (limCut) A *= 0.10f;
          if (over > 0.25f) A *= 1.f + 0.5f * over; cylA[k] = A; float s2 = sh + 0.8f * r.bi(); cylT[k] = (int)clampf(s2, 0.f, PT_S - 1.f); ev = 1.f; prep[k] = false;
          if (r.uni() < crackP || (limCut && r.uni() < 0.35f)) popA[k & 1] += (0.25f + 1.9f * r.uni() * r.uni() * r.uni()) * (r.uni() < 0.5f ? 1.f : 0.6f);
        }
        float idx = x * kr, p = 0.f;
        if (idx < (float)PT_N) { int iu = (int)idx; float fr = idx - iu; const float* t = pulseTab[cylT[k]]; p = (t[iu] + fr * (t[iu + 1] - t[iu])) * cylA[k]; }
        else if (!prep[k]) { prep[k] = true; float j = FIRE[k] + (0.0011f + 0.0030f * (1.f - sat(eff))) * r.gauss(); cylOff[k] = j < 0 ? j + 1.f : j; }
        // primary pipe: closed at the valve, open at the collector -> negative feedback comb with wall losses
        float* P = prim[k]; int i0 = (w - Np[k]) & 255; float d = P[i0] + fNp[k] * (P[(i0 - 1) & 255] - P[i0]); plp[k] += 0.55f * (d - plp[k]); float y = p - 0.40f * plp[k] + 1e-18f; P[w & 255] = y; bk[k & 1] += y;
      }
      for (int b = 0; b < 2; b++) {
        popE[b] += aPopR * (popA[b] - popE[b]); popA[b] *= aPopD; float in = bk[b] + popE[b] * (1.6f + 0.9f * r.bi());
        float* C = coll[b]; int i0 = (w - Nc) & 255; float d = C[i0] + fNc * (C[(i0 - 1) & 255] - C[i0]); clp[b] += 0.5f * (d - clp[b]); float y = in - 0.28f * clp[b]; C[w & 255] = y; bk[b] = y;
      }
      bankA[n] = bk[0]; bankB[n] = bk[1];
      // turbine smears the pulses; the wastegate pipe lets raw collector pressure through at full boost
      float s = 0.52f * bk[0] + 0.48f * bk[1]; turb1 += aT * (s - turb1); turb2 += aT * (turb1 - turb2); float m = mix(turb2 * 0.35f + turb1 * 0.65f, s, wg);
      // tailpipe with amplitude dependent delay
      float back = tailB[(w - NtB) & 1023]; float f = m + 0.33f * back; tailF[w & 1023] = f; float dl = clampf(nt - steep * lastY, 3.f, nt + 12.f); int di = (int)dl; float df = dl - di; int j0 = (w - di) & 1023;
      float y = tailF[j0] + df * (tailF[(j0 - 1) & 1023] - tailF[j0]); lastY += 0.7f * (y - lastY); rl += aR * (y - rl); tailB[w & 1023] = -0.72f * rl;
      float U = y + 0.72f * rl, rad = (U - U1) * dgain + 0.10f * U; U1 = U;
      float env = fabsf(y); lastEnv += 0.08f * (env - lastEnv); float nz = r.bi(); float jn = (jet1.BP(nz) * 1.1f + jet2.BP(nz) * 0.55f) * jg * (0.10f + 1.35f * lastEnv * lastEnv + 0.35f * lastEnv);
      float e = rad + jn; e = hpE.hp(e, 0.004f); exh[n] = e; w++;
      // intake / casing: the difference of the banks carries the complementary orders (1.5 and 6)
      float df2 = bk[0] - 0.92f * bk[1]; float in1 = int1.BP(df2), in2 = int2.BP(df2); me = me * aMe + ev * 0.8f; float mc = tick.BP(nz) * me; mech[n] = mc;
      // whines
      pMesh += dMesh; if (pMesh >= 1) pMesh -= 1; pFin += dFin; if (pFin >= 1) pFin -= 1; pMgu += dMgu; if (pMgu >= 1) pMgu -= 1; pTurb += dTurb; if (pTurb >= 1) pTurb -= 1;
      float am = 1.f + 0.16f * sinp(ph * 2.f) + 0.10f * nz; float gs = (sinp(pMesh) * 0.8f + 0.42f * sinp(pMesh * 2.f) + 0.7f * sinp(pFin + 0.02f * sinp(pMesh)) + 0.35f * sinp(pFin * 2.f)) * am * mix(gA0, aGear, u);
      float ms = (0.75f * sinp(pMgu * 2.f) + 0.45f * sinp(pMgu) + 0.22f * sinp(pMgu * 4.f)) * mix(mA0, aMgu, u);
      pBlade += dFl; if (pBlade >= 1) pBlade -= 1; float fl = 0.f; if (flA > 0.002f) { float q = sinp(pBlade); fl = flutter.BP(nz) * flA * (0.15f + 0.85f * q * q) * 3.f; }
      float ts = (0.55f * sinp(pTurb) + 0.35f * sinp(pTurb * 2.f + 0.03f * nz) + 0.18f * sinp(pTurb * 3.f)) * mix(tA0, aTurb, u) + fl;
      gearSig[n] = gs; mguSig[n] = ms; turbSig[n] = ts;
      // tyres and air
      float nz2 = r.bi(); float ae = aero.BP(nz2) * aeroA * 0.62f + hiss.BP(nz2) * hissA * 0.24f; float sq = mix(sq0, aSq, u), lq = mix(lk0, aLock, u), fr = 0.f;
      if (sq > 0.002f) { pSq += dSq * (1.f + 0.05f * nz2); if (pSq >= 1) pSq -= 1; float saw = 2.f * pSq - 1.f; fr += (squeal1.BP(saw * 0.9f + nz2 * 0.9f)) * sq * 0.55f; }
      if (lq > 0.002f) { pSq2 += dLk * (1.f + 0.03f * nz2); if (pSq2 >= 1) pSq2 -= 1; float saw = pSq2 < 0.3f ? 1.f : -0.43f; fr += (squeal2.BP(saw * 1.1f + nz2 * 0.55f)) * lq * 0.75f; }
      body[n] = (0.85f * in1 + 0.6f * in2) * (0.22f + 0.5f * thr) * 0.55f + mc * 0.10f + gs * 0.040f + ms * 0.045f + ts * 0.050f + ae * 0.50f + fr * 0.55f;
      float scr = mix(sc0, aScr, u); if (scr > 0.002f) { float x = nz2 * (0.3f + fabsf(nz)); body[n] += (scr1.BP(x) * 0.5f + scr2.BP(x) * 0.42f + scr3.BP(x) * 0.3f) * scr * 1.5f; }
    }
    jet1.flush(); jet2.flush(); int1.flush(); int2.flush(); aero.flush(); hiss.flush(); squeal1.flush(); squeal2.flush();
  }
};
