// Final mix: side-chained ducking, helmet filter, radio intelligibility dip, slow ear adaptation and a look-ahead true-peak style limiter.
#pragma once
#include "core.h"

struct Master {
  static constexpr int LA = 96, NB = 5;
  float in[NB * 2][BLK], out[2][BLK]; // world, ambience, voices, radio, onboard (stereo pairs)
  float tInside = 0, tVol = 1, tAmb = 1, tVoice = 1, tRadio = 1, tWorld = 1, tOnb = 1, tAdapt = 1; float inside = 0, vol = 0, gAmb = 1, gVoice = 1, gRadio = 1, gWorld = 1, gOnb = 1;
  SVF hl[2][2], leak[2], dipA[2], dipB[2]; Biquad res[2]; OP kA[2], kB[2]; SVF hpK[2]; float envW = 0, envWs = 0, envR = 0, dVoice = 1, dAmb = 1, loud = 0, agc = 1, dip = 0;
  float dl[2][256]; float gq[256]; int wi = 0; float hold = 1, boxSum = LA, rel = 1; float dq[256]; int64_t dqi[256]; int dh = 0, dt = 0; int64_t cnt = 0; float pL[4] = {0}, pR[4] = {0};
  float mWorld = 0, mAmb = 0, mVoice = 0, mRadio = 0, mOnb = 0, mOut = 0, mPeak = 0, mGR = 1; bool init = false;
  void reset() { memset(this, 0, sizeof *this); tVol = tAmb = tVoice = tRadio = tWorld = tOnb = tAdapt = 1; gAmb = gVoice = gRadio = gWorld = gOnb = 1; dVoice = dAmb = agc = hold = rel = mGR = 1; boxSum = LA; for (float& g : gq) g = 1; for (int c = 0; c < 2; c++) { hl[c][0].set(1250, 0.62f); hl[c][1].set(1900, 0.8f); leak[c].set(2900, 0.7f); res[c].peak(230, 1.1f, 4.0f); dipA[c].set(1050, 0.55f); dipB[c].set(2500, 0.6f); hpK[c].set(70, 0.6f); } init = true; }
  static inline float rms2(const float* a, const float* b) { float s = 0; for (int i = 0; i < BLK; i++) s += a[i] * a[i] + b[i] * b[i]; return s / (2 * BLK); }
  void process() {
    if (!init) reset(); const float rb = FS / BLK, iB = 1.f / BLK;
    float w2 = rms2(in[0], in[1]), a2 = rms2(in[2], in[3]), v2 = rms2(in[4], in[5]), r2 = rms2(in[6], in[7]), o2 = rms2(in[8], in[9]); const float km = tauCoef(0.05f, rb); mWorld += km * (w2 - mWorld); mAmb += km * (a2 - mAmb); mVoice += km * (v2 - mVoice); mRadio += km * (r2 - mRadio); mOnb += km * (o2 - mOnb);
    envW += tauCoef(w2 > envW ? 0.05f : 0.45f, rb) * (w2 - envW); envR += tauCoef(r2 > envR ? 0.02f : 0.28f, rb) * (r2 - envR);
    float lw = 10.f * log10f(envW + 1e-9f); // approaching engines take over from conversation, then from the ambience bed
    float dV = db(-12.f * smooth(-20.f, -8.f, lw + 20.f * log10f(maxf(gWorld, .05f)))), dA = db(-8.f * smooth(-28.f, -11.f, lw)); float dv0 = dVoice, da0 = dAmb; dVoice += tauCoef(0.10f, rb) * (dV - dVoice); dAmb += tauCoef(0.14f, rb) * (dA - dAmb);
    float dip0 = dip; dip += tauCoef(0.05f, rb) * (smooth(-44.f, -28.f, 10.f * log10f(envR + 1e-9f)) - dip);
    const float ks = tauCoef(0.02f, rb); float in0 = inside, vo0 = vol, gA0 = gAmb, gV0 = gVoice, gR0 = gRadio, gW0 = gWorld, gO0 = gOnb; inside += tauCoef(0.012f, rb) * (tInside - inside); vol += tauCoef(0.03f, rb) * (tVol - vol); gAmb += ks * (tAmb - gAmb); gVoice += ks * (tVoice - gVoice); gRadio += ks * (tRadio - gRadio); gWorld += ks * (tWorld - gWorld); gOnb += ks * (tOnb - gOnb);
    float mixb[2][BLK]; float k2 = 0;
    for (int c = 0; c < 2; c++) for (int n = 0; n < BLK; n++) {
      float u = n * iB, ins = mix(in0, inside, u), x = in[c][n] * mix(gW0, gWorld, u) + in[2 + c][n] * mix(gA0, gAmb, u) * mix(da0, dAmb, u) + in[4 + c][n] * mix(gV0, gVoice, u) * mix(dv0, dVoice, u);
      float h = hl[c][1].LP(hl[c][0].LP(x)); h = res[c].run(h) * 0.62f + leak[c].HP(x) * 0.035f; // helmet shell: low-pass, a boomy cavity mode, a little high frequency leakage
      float e = x + (h - x) * ins + in[8 + c][n] * mix(gO0, gOnb, u);
      float dp = mix(dip0, dip, u); e -= (dipA[c].BP(e) * 0.52f + dipB[c].BP(e) * 0.50f) * dp; e *= 1.f - 0.22f * dp;
      float y = e + in[6 + c][n] * mix(gR0, gRadio, u); mixb[c][n] = y; float kx = hpK[c].HP(y); float sh = kB[c].hp(kx, 0.18f); kx = kx + sh * 0.55f; k2 += kx * kx;
    }
    k2 /= BLK; loud += tauCoef(k2 > loud ? 0.35f : 1.1f, rb) * (k2 - loud); float L = -0.7f + 10.f * log10f(loud + 1e-9f); // about LUFS over half a second
    float over = L + 15.5f, tg = over > 0 ? db(-over * 0.55f * tAdapt) : 1.f; float ag0 = agc; agc += tauCoef(tg < agc ? 0.30f : 2.2f, rb) * (tg - agc);
    const float ceil = 0.84f; const float relC = tauCoef(0.11f, FS); float pk = 0, gmin = 1;
    for (int n = 0; n < BLK; n++) {
      float g = mix(ag0, agc, n * iB) * mix(vo0, vol, n * iB), l = mixb[0][n] * g, r = mixb[1][n] * g;
      auto sc = [](float x) { float a = fabsf(x); if (a < 0.55f) return x; float o = a - 0.55f; float y = 0.55f + o / (1.f + o * 0.75f); return x < 0 ? -y : y; }; l = sc(l); r = sc(r);
      pL[0] = pL[1]; pL[1] = pL[2]; pL[2] = pL[3]; pL[3] = l; pR[0] = pR[1]; pR[1] = pR[2]; pR[2] = pR[3]; pR[3] = r;
      float ml = -0.0625f * (pL[0] + pL[3]) + 0.5625f * (pL[1] + pL[2]), mr = -0.0625f * (pR[0] + pR[3]) + 0.5625f * (pR[1] + pR[2]);
      float p = maxf(maxf(fabsf(l), fabsf(r)), 1.04f * maxf(fabsf(ml), fabsf(mr))); float req = p > ceil ? ceil / p : 1.f;
      while (dt > dh && dq[(dt - 1) & 255] >= req) dt--; dq[dt & 255] = req; dqi[dt & 255] = cnt; dt++; while (dqi[dh & 255] <= cnt - LA) dh++; float mn = dq[dh & 255]; // sliding minimum over the look-ahead
      rel = mn < rel ? mn : rel + relC * (mn - rel); boxSum += rel - gq[(wi - LA) & 255]; gq[wi & 255] = rel; float gg = minf(boxSum / LA, 1.f);
      dl[0][wi & 255] = l; dl[1][wi & 255] = r; float ol = dl[0][(wi - LA) & 255] * gg, orr = dl[1][(wi - LA) & 255] * gg; out[0][n] = clampf(ol, -0.98f, 0.98f); out[1][n] = clampf(orr, -0.98f, 0.98f); wi++; cnt++; pk = maxf(pk, maxf(fabsf(ol), fabsf(orr))); gmin = minf(gmin, gg);
    }
    if ((cnt & 0xFFFF) < BLK) { boxSum = 0; for (int i = 1; i <= LA; i++) boxSum += gq[(wi - i) & 255]; } // cancel rounding drift of the running sum
    mPeak = maxf(mPeak * 0.995f, pk); mGR = gmin < mGR ? gmin : mGR + 0.02f * (gmin - mGR); mOut += km * (rms2(out[0], out[1]) - mOut);
  }
};
static Master master;
