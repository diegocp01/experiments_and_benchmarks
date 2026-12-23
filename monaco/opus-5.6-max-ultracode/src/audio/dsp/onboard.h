// What the driver hears and feels inside the helmet: structure-borne engine, gearbox and motor whine, wind over the visor, each tyre on its own side,
// kerbs, suspension, floor strikes and breathing. Two decorrelated channels; the left cylinder bank sits on the left, the right one on the right.
#pragma once
#include "engine_voice.h"

struct PlayerCtl { V3 acc{0, 0, 0}; float brake = 0, damage = 0, exertion = 0.5f, dirty = 0, wallL = 6, wallR = 6, airspeed = 0, flat = 0; };

struct Onboard {
  Rng r; SVF modeL[6], modeR[6], windL, windR, windHiL, windHiR, buf1, rum, kerbF, kerbR, scrF[5], br[6], tyF[4], tyS[4], rat1, rat2, boom, chest; OP lpL, lpR, exL1, exL2, exR1, exR2, vz, hpv, brLp, thA; Biquad presL, presR;
  float ph[4] = {0.1f, 0.35f, 0.6f, 0.85f}, sq[4] = {0}, lk[4] = {0}, scrp = 0, kerb = 0, pK = 0, pWheel = 0, breath = 0, brRate = 0.3f, brAmp = 0, hold = 0, gust = 0, gustT = 0, thumpEnv = 0, rattle = 0, azP = 0, roughT = 0, bump = 0, flat = 0; float wa = 0, buffet = 0;
  void reset() {
    r.seed(4242); static const float F[6] = {74, 139, 236, 402, 655, 1130}, Q[6] = {2.2f, 2.6f, 2.4f, 2.4f, 2.2f, 1.8f};
    for (int i = 0; i < 6; i++) { modeL[i].set(F[i], Q[i]); modeR[i].set(F[i] * (1.f + 0.035f * ((i & 1) ? 1 : -1)), Q[i]); }
    static const float S[5] = {1720, 2630, 3910, 5480, 7300}; for (int i = 0; i < 5; i++) scrF[i].set(S[i], 9.f);
    static const float B[6] = {1050, 2300, 3700, 480, 1250, 2500}, BQ[6] = {2.0f, 3.0f, 3.0f, 1.5f, 2.6f, 3.2f}; for (int i = 0; i < 6; i++) br[i].set(B[i], BQ[i]);
    buf1.set(14.f, 0.6f); rum.set(52.f, 0.8f); boom.set(88.f, 1.4f); chest.set(41.f, 2.0f); rat1.set(1900.f, 7.f); rat2.set(3150.f, 9.f); presL.peak(2300.f, 0.9f, 3.5f); presR.peak(2300.f, 0.9f, 3.5f);
  }
  // out: stereo, added
  void process(const Voice& V, const CarCtl& c, const PlayerCtl& p, float gain0, float gain1, float* outL, float* outR) {
    const float dtB = BLK * IFS, v = maxf(c.speed, 0.f); const float iB = 1.f / BLK;
    float air = maxf(p.airspeed, v) / 85.f; float w2 = air * air;
    gustT -= dtB; if (gustT <= 0) { gustT = 0.12f + 0.3f * r.uni(); gust = r.gauss() * (0.10f + 0.25f * p.dirty); }
    wa += tauCoef(0.06f, 1 / dtB) * (w2 * (1.f + gust) - wa); windL.set(230.f + 520.f * air, 0.38f); windR.set(245.f + 505.f * air, 0.38f); windHiL.set(2600.f + 1500.f * air, 0.6f); windHiR.set(2750.f + 1450.f * air, 0.6f);
    float kt = tauCoef(0.03f, 1 / dtB), sq0[4], lk0[4]; for (int i = 0; i < 4; i++) { sq0[i] = sq[i]; lk0[i] = lk[i]; sq[i] += kt * (smooth(0.55f, 1.8f, c.slip[i]) * smooth(2.f, 12.f, v) - sq[i]); lk[i] += tauCoef(0.012f, 1 / dtB) * (c.lock[i] * smooth(1.f, 9.f, v) - lk[i]); }
    float fs4[4]; for (int i = 0; i < 4; i++) { bool front = i < 2; float base = front ? 640.f : 430.f; fs4[i] = base * (0.8f + 0.35f * smooth(5.f, 60.f, v)) * (1.f - 0.10f * sat(c.slip[i] - 1.f)) + 18.f * r.bi(); if (lk[i] > 0.05f) fs4[i] = mix(fs4[i], (front ? 1010.f : 830.f) + 330.f * smooth(4.f, 60.f, v), sat(lk[i] * 1.5f)); tyF[i].set(fs4[i] * 1.9f, 1.4f); tyS[i].set(fs4[i] * 0.55f + 90.f, 0.8f); }
    float sc0 = scrp; scrp += tauCoef(0.012f, 1 / dtB) * (c.scrape - scrp); float kb0 = kerb; kerb += tauCoef(0.015f, 1 / dtB) * (c.kerb * smooth(1.f, 8.f, v) - kerb);
    // vertical acceleration spikes are suspension strikes
    float az = p.acc.y, jerk = fabsf(az - azP); azP = az; float hit = maxf(0.f, jerk - 3.0f) * 0.05f; thumpEnv = maxf(thumpEnv * expf(-dtB / 0.035f), minf(hit, 1.5f)); rattle = maxf(rattle * expf(-dtB / 0.09f), minf(hit * 1.3f + scrp * 0.6f + kerb * 0.7f, 1.5f));
    // random road texture: bumps get denser and harder with speed
    roughT -= dtB * (0.25f + v * 0.10f); if (roughT <= 0) { roughT = 0.35f + r.uni() * 1.3f; bump += (0.10f + 0.5f * powf(r.uni(), 4.f)) * smooth(4.f, 70.f, v); } float bumpD = expf(-1.f / (0.010f * FS));
    // breathing: the driver holds his breath under high g and catches up on the straights
    float gload = len(V3{p.acc.x, 0, p.acc.z}) / 9.81f; hold += tauCoef(0.18f, 1 / dtB) * (smooth(2.6f, 4.2f, gload) - hold); brRate += tauCoef(1.5f, 1 / dtB) * (mix(0.27f, 0.72f, sat(p.exertion)) - brRate); breath += brRate * (1.f - 0.93f * hold) * dtB; if (breath >= 1.f) { breath -= 1.f; brAmp = 0.8f + 0.35f * r.uni(); }
    float inh = breath < 0.40f ? sinf(PI * breath / 0.40f) : 0.f, exh = breath > 0.46f && breath < 0.94f ? sinf(PI * (breath - 0.46f) / 0.48f) : 0.f; inh = powf(inh, 1.3f); exh = powf(exh, 0.8f) * (1.f + 0.6f * smooth(0.58f, 0.48f, breath)); float brG = (0.030f + 0.034f * sat(p.exertion)) * brAmp;
    const float dK = v / 0.42f * IFS, dWh = v / (TAU * 0.36f) * IFS; float aLp = opCoef(2600.f); float fl = p.flat;
    for (int n = 0; n < BLK; n++) {
      float u = n * iB, a = V.bankA[n], b = V.bankB[n]; float il = 0.72f * a + 0.28f * b, ir = 0.28f * a + 0.72f * b, dif = a - 0.9f * b;
      // chassis modes driven by both banks
      static const float G[6] = {0.55f, 0.85f, 1.05f, 0.95f, 0.70f, 0.42f}; float sl = 0, sr = 0; for (int i = 0; i < 6; i++) { float dl = i & 1 ? dif : il, dr = i & 1 ? -dif : ir; dl = 0.55f * dl + 0.45f * il; dr = 0.55f * dr + 0.45f * ir; sl += modeL[i].BP(dl) * G[i]; sr += modeR[i].BP(dr) * G[i]; }
      float el = lpL.lp(V.exh[n] * 0.9f + 0.10f * dif, aLp), er = lpR.lp(V.exh[n] * 0.9f - 0.10f * dif, aLp); // airborne, from behind over the engine cover
      float nzL = r.bi(), nzR = r.bi(), nzC = r.bi();
      float eng = 0.f; (void)eng; float mech = V.mech[n] * 0.20f, whine = V.gearSig[n] * 0.060f + V.mguSig[n] * 0.050f + V.turbSig[n] * 0.045f;
      float L = sl * 0.52f + el * 0.42f + mech + whine, R = sr * 0.52f + er * 0.42f + mech * 0.8f + whine * 0.9f; L = presL.run(L); R = presR.run(R);
      // wind over the helmet with low frequency buffeting
      buffet = buf1.LP(nzC) * 3.2f; float wm = maxf(0.25f, 1.f + buffet * (0.45f + 0.5f * p.dirty)); float wl = (windL.BP(0.75f * nzL + 0.45f * nzC) * 0.58f + windHiL.BP(nzL) * 0.10f * air) * wa * wm * 1.7f, wr = (windR.BP(0.75f * nzR + 0.45f * nzC) * 0.58f + windHiR.BP(nzR) * 0.10f * air) * wa * wm * 1.7f; float rumble = rum.LP(nzC) * wa * 0.9f;
      L += wl + rumble; R += wr + rumble;
      // tyres
      float tl = 0, tr = 0; for (int i = 0; i < 4; i++) { float s = mix(sq0[i], sq[i], u), l = mix(lk0[i], lk[i], u); if (s + l < 0.003f) continue; ph[i] += fs4[i] * IFS * (1.f + 0.045f * (i & 1 ? nzL : nzR)); if (ph[i] >= 1) ph[i] -= 1; float saw = 2.f * ph[i] - 1.f; float nz = i & 1 ? nzR : nzL; float o = tyF[i].BP(saw * (0.35f + 0.9f * l) + nz * 0.8f) * (0.16f * s + 0.34f * l) + tyS[i].BP(nz) * 0.26f * s; if (i & 1) { tr += o; tl += o * 0.22f; } else { tl += o; tr += o * 0.22f; } }
      L += tl; R += tr;
      // flat spot / puncture flap once per wheel turn
      if (fl > 0.01f) { pWheel += dWh; if (pWheel >= 1) { pWheel -= 1; bump += 1.1f * fl; } }
      // serrated kerb: one tooth every 0.42 m
      float kb = mix(kb0, kerb, u); if (kb > 0.003f) { pK += dK; if (pK >= 1) { pK -= 1; bump += (0.55f + 0.35f * r.uni()) * kb; } }
      bump *= bumpD; float kick = (bump + thumpEnv * 0.8f); float bm = boom.BP(kick * (0.6f + 0.4f * nzC)) * 1.5f + chest.BP(kick) * 1.6f; float rt = (rat1.BP(nzL * (rattle + 0.25f * bump)) + rat2.BP(nzR * (rattle + 0.25f * bump))) * 0.16f;
      L += bm + rt; R += bm + rt * 0.8f;
      // titanium skids on the road
      float sc = mix(sc0, scrp, u); if (sc > 0.003f) { float x = nzC * (0.4f + 0.6f * fabsf(nzL)), y = 0; for (int i = 0; i < 5; i++) y += scrF[i].BP(x) * (0.42f - 0.05f * i); y = y * sc * 1.3f + rum.bp * sc * 0.6f; L += y; R += y * 0.9f; }
      // breathing inside the helmet
      float nb = nzR; float bri = (br[0].BP(nb) * 0.7f + br[1].BP(nb) * 0.9f + br[2].BP(nb) * 0.55f) * inh, bre = (br[3].BP(nb) * 1.5f + br[4].BP(nb) * 0.8f + br[5].BP(nb) * 0.35f) * exh; float bz = (bri * 0.8f + bre) * brG * 6.f; L += bz; R += bz * 0.96f;
      float g = mix(gain0, gain1, u); outL[n] += L * g; outR[n] += R * g;
    }
    for (int i = 0; i < 6; i++) { modeL[i].flush(); modeR[i].flush(); br[i].flush(); } windL.flush(); windR.flush(); windHiL.flush(); windHiR.flush(); rum.flush(); boom.flush(); chest.flush();
  }
};
