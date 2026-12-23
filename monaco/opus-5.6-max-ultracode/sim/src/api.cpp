// C interface shared by the WebAssembly build and the native test harness.
#include "race.h"
#ifdef __wasm__
#define EX(n) extern "C" __attribute__((export_name(#n)))
#else
#define EX(n) extern "C"
#endif
static Race R; static State snap[4]; static float trackBuf[Track::MAXN * 13]; const int CS = 124; static float out[NC * CS + 256]; static double acc = 0; static std::vector<real> gTT, gVV; static real gRef = 0;
EX(sim_track_buf) float *sim_track_buf() { return trackBuf; }
EX(sim_load_track) void sim_load_track(int n, double ds, double tun0, double tun1, double s1, double s2) { R.T.nk = 0; R.T.load(trackBuf, n, 13, ds); R.T.tun0 = (int)tun0; R.T.tun1 = (int)tun1; R.sec1 = s1; R.sec2 = s2; R.V.build(); }
EX(sim_kerb) void sim_kerb(double s0, double s1, int side, double w, double h, int type) { R.T.addKerb(s0, s1, side, w, h, type); }
EX(sim_reset) void sim_reset(int laps) { R.reset(laps); acc = 0; }
EX(sim_battery) void sim_battery(int i, double x) { R.S.c[i].batt = clampv((real)x, (real)0, (real)1) * P::BATT; }
EX(sim_seed) void sim_seed(uint32_t s) { auto mix = [&]() { s += 0x9e3779b9u; uint32_t z = s; z = (z ^ (z >> 16)) * 0x85ebca6bu; z = (z ^ (z >> 13)) * 0xc2b2ae35u; return (z ^ (z >> 16)) | 1u; }; R.S.rng.s = mix(); for (int i = 0; i < NC; i++) R.S.b[i].rng.s = mix(); }
EX(sim_driver) void sim_driver(int i, double pace, double brake, double aggr, double defend, double risk, double react, double steady, double wear) { R.setDriver(i, pace, brake, aggr, defend, risk, react, steady, wear); }
EX(sim_ref) double sim_ref(double pace) { R.refLap(pace, gTT, gVV); gRef = gTT.back(); return gRef; }
// place a car so that it is `gap` seconds behind reference position s0 on a lap at the reference pace
EX(sim_place_gap) void sim_place_gap(int i, double s0, double gap, int lap) { int n = R.T.n; double t0; { double q = R.T.wrapS(s0) / R.T.ds; int a = (int)q; t0 = gTT[a] + (gTT[std::min(a + 1, n)] - gTT[a]) * (q - a); } double t = t0 - gap; int l = lap; while (t < 0) { t += gRef; l--; } while (t >= gRef) { t -= gRef; l++; } int a = (int)(std::upper_bound(gTT.begin(), gTT.end(), t) - gTT.begin()) - 1; a = clampv(a, 0, n - 1); double f = (t - gTT[a]) / (gTT[a + 1] - gTT[a]); R.placeAt(i, (a + f) * R.T.ds, l, gVV[a]); }
EX(sim_place) void sim_place(int i, double s, int lap, double v) { R.placeAt(i, s, lap, v); }
/* tests: point a car away from the road, standing or at v m/s along its nose */ EX(sim_turn) void sim_turn(int i, double psi, double v) { Car &c = R.S.c[i]; c.place(R.T, c.s, c.n, v > .2 ? v : .2, 0); const real k = std::cos(psi), z = std::sin(psi); V3 l = c.R.c0, u = c.R.c1, f = c.R.c2; c.q = fromBasis(l * k - f * z, u, f * k + l * z); c.R = toM(c.q); c.psi = psi; c.v = c.R.c2 * (v > .2 ? v : 0.0); c.id = i; }
EX(sim_place_n) void sim_place_n(int i, double s, double n, int lap, double v) { R.placeAt(i, s, lap, v); Car &c = R.S.c[i]; c.place(R.T, s, n, v, 0); c.id = i; }
EX(sim_begin) void sim_begin() { for (int q = 0; q < NC; q++) for (int i = 0; i < NC; i++) R.S.order[i] = i; for (int a = 0; a < NC; a++) for (int b = a + 1; b < NC; b++) if (R.prog(R.S.order[b]) > R.prog(R.S.order[a])) std::swap(R.S.order[a], R.S.order[b]); for (int k = 0; k < NC; k++) R.S.pos[R.S.order[k]] = k + 1; R.field(); for (int q = 0; q < 2; q++) for (int i = 0; i < NC; i++) if (!R.S.gone[i]) R.think(i); R.S.evN = 0; }
EX(sim_gone) void sim_gone(int i, int g) { R.S.gone[i] = g; R.S.retired[i] = g; }
EX(sim_step) int sim_step(double dt) { acc += dt; int n = 0; while (acc >= .001 - 1e-9) { R.step(.001); acc -= .001; n++; } if (acc < 0) acc = 0; return n; }
EX(sim_steps) void sim_steps(int n) { for (int i = 0; i < n; i++) R.step(.001); acc = 0; }
EX(sim_time) double sim_time() { return R.S.time + acc; }
EX(sim_set_time) void sim_set_time(double t) { double d = t - R.S.time; R.S.time = t; for (int i = 0; i < NC; i++) { if (R.S.lapT0[i] >= 0) R.S.lapT0[i] += d; if (R.S.secT0[i] >= 0) R.S.secT0[i] += d; R.S.finT[i] += d; for (int k = 0; k < NST; k++) if (R.S.stT[i][k] > -1e8f && R.S.stT[i][k] != -1) R.S.stT[i][k] += (float)d; for (int k = 0; k < 6; k++) R.S.evCool[i][k] += d; for (int k = 0; k < NC; k++) R.S.tchT[i][k] += d; } }
EX(sim_save) void sim_save(int k) { std::memcpy(&snap[k & 3], &R.S, sizeof(State)); }
EX(sim_restore) void sim_restore(int k) { std::memcpy(&R.S, &snap[k & 3], sizeof(State)); acc = 0; }
EX(sim_state_ptr) void *sim_state_ptr() { return &R.S; }
EX(sim_state_size) int sim_state_size() { return sizeof(State); }
EX(sim_input) void sim_input(double st, double th, double br, double boost, int analog) { Player &p = R.S.pl; if (Race::bad(st) || Race::bad(th) || Race::bad(br)) return; p.steer = st; p.thr = th; p.brk = br; p.boost = boost; p.analog = analog; }
EX(sim_gear) void sim_gear(int up, int down) { if (up) R.S.pl.up = 1; if (down) R.S.pl.down = 1; }
EX(sim_assist) void sim_assist(int autoGear, double abs, double tc, double steer, double brake, double line) { Player &p = R.S.pl; p.autoGear = autoGear; p.abs = abs; p.tc = tc; p.steerAid = steer; p.brakeAid = brake; p.lineAid = line; }
EX(sim_control) void sim_control(int on) { Player &p = R.S.pl; int i = R.S.player; if (on && !p.control) { Car &c = R.S.c[i]; V3 vb = tmul(c.R, c.v); real yr = dot(c.w, c.R.c1), bf = std::atan2(vb.x + yr * 1.83, std::max(3.0, std::fabs(vb.z))); p.st = clampv((R.S.in[i].steer * P::STEER - bf) / P::SAP, -1.0, 1.0); p.th = R.S.in[i].throttle; p.br = R.S.in[i].brake; } if (!on && p.control) { R.S.b[i].st = R.S.in[i].steer; R.S.b[i].thr = R.S.in[i].throttle; R.S.b[i].brk = R.S.in[i].brake; } p.control = on; }
EX(sim_player) void sim_player(int i) { R.S.player = i; }
EX(sim_cool) void sim_cool(int i, double v) { R.S.b[i].mode = COOL; R.S.b[i].cool = v; }
EX(sim_hit) void sim_hit(int i, int part, double dv) { R.hurt(i, part, dv, 20, R.S.c[i].worldOf(V3{Race::HXZ[part][0], .3, Race::HXZ[part][1]}), -1); }
EX(sim_kick) void sim_kick(int i, double lat, double yaw) { Car &c = R.S.c[i]; c.v += c.R.c0 * lat; c.w += c.R.c1 * yaw; }
EX(sim_mistake) void sim_mistake(int i, int kind) { Brain &b = R.S.b[i]; b.errKind = kind; b.errV = kind == 1 ? 1.07 : 1; b.errS = R.T.wrapS(R.S.c[i].s + 160); }
EX(sim_batt) void sim_batt(int i, double f) { R.S.c[i].batt = f * P::BATT; }
EX(sim_clear_stats) void sim_clear_stats() { R.S.st = Stats(); }
EX(sim_ev_ptr) float *sim_ev_ptr() { return (float *)R.S.ev; }
EX(sim_ev_count) uint32_t sim_ev_count() { return R.S.evN; }
EX(sim_stride) int sim_stride() { return CS; }
EX(sim_ground) double sim_ground(double x, double z, double hint) { real s = hint < 0 ? R.T.nearest(x, z) : hint, n; R.T.project(x, z, s, n, 4); return R.T.baseY(s, n); }
EX(sim_nearest) double sim_nearest(double x, double z) { real s = R.T.nearest(x, z), n; R.T.project(x, z, s, n, 4); return s; }
EX(sim_plan) float *sim_plan(int i) { return R.S.b[i].pl.n; }
EX(sim_plan_s) double sim_plan_s(int i) { return R.S.b[i].pl.s0; }
EX(sim_vref) double sim_vref(int s) { return gVV.empty() ? 0 : gVV[R.T.wrap(s)]; }
EX(sim_export) float *sim_export() {
  for (int i = 0; i < NC; i++) {
    const Car &c = R.S.c[i]; const Brain &b = R.S.b[i]; float *o = out + i * CS; const real e = acc; Quat q = e > 0 ? integrate(c.q, c.w, e) : c.q; M3 M = toM(q); V3 p = c.p + c.v * e + mul(M, V3{0, -P::CGY, -P::CGZ});
    o[0] = p.x; o[1] = p.y; o[2] = p.z; o[3] = q.x; o[4] = q.y; o[5] = q.z; o[6] = q.w; o[7] = c.v.x; o[8] = c.v.y; o[9] = c.v.z; o[10] = c.w.x; o[11] = c.w.y; o[12] = c.w.z; o[13] = c.speed(); o[14] = c.rpm; o[15] = c.gear; o[16] = c.thr; o[17] = c.brk; o[18] = R.S.in[i].steer; o[19] = c.batt / P::BATT; o[20] = c.deploy; o[21] = c.regen; o[22] = c.aeroX; o[23] = c.s + dot(c.v, c.fwd()) * e; o[24] = c.n; o[25] = c.psi; o[26] = R.S.laps[i]; o[27] = R.S.pos[i];
    o[28] = c.ax; o[29] = c.ay; o[30] = c.az; o[31] = c.wing[0]; o[32] = c.wing[1]; o[33] = c.nose; o[34] = c.floorD; o[35] = c.side[0]; o[36] = c.side[1]; o[37] = c.rear; for (int k = 0; k < 4; k++) o[38 + k] = c.susp[k]; o[42] = c.dead; o[43] = c.plank; o[44] = c.scrape; o[45] = c.wakeDrag; o[46] = b.mode; o[47] = R.S.gapA[i]; o[48] = R.S.gapB[i]; o[49] = c.boost; o[50] = c.limiter; o[51] = c.dfF; o[52] = c.dfR; o[53] = c.drag; o[54] = c.hF; o[55] = c.hR; o[56] = R.S.gone[i]; o[57] = R.S.fin[i]; o[58] = R.S.finT[i]; o[59] = R.S.lastLap[i];
    for (int k = 0; k < 4; k++) { const Wheel &w = c.wh[k]; float *u = o + 60 + k * 16; u[0] = w.x + w.xd * e; u[1] = w.steer; u[2] = w.ang + w.w * e; u[3] = w.w; u[4] = w.Fz; u[5] = w.Fx; u[6] = w.Fy; u[7] = w.sa; u[8] = w.sr; u[9] = w.Ts; u[10] = w.Tb; u[11] = w.wear; u[12] = w.flat; u[13] = w.lock; u[14] = w.vsl; u[15] = w.kerb + 2 * w.punct; }
  }
  float *g = out + NC * CS; const State &S = R.S; const int pi = S.player; g[0] = S.time + acc; g[1] = S.pl.control; g[2] = S.total; g[3] = S.flagOut; g[4] = S.nFin; g[5] = S.lapT0[pi] >= 0 ? S.time + acc - S.lapT0[pi] : -1; g[6] = S.lastLap[pi]; g[7] = S.bestLap[pi]; for (int k = 0; k < 3; k++) g[8 + k] = S.secT[pi][k]; g[11] = S.st.vmax; g[12] = S.st.latmax; g[13] = S.st.minGap; g[14] = S.st.passes; g[15] = S.st.lost; g[16] = S.st.wallHits; g[17] = S.st.carHits; g[18] = S.st.dmg; g[19] = S.st.brakeG; g[20] = S.gapL[pi]; g[21] = pi; g[22] = R.yellowAt(pi); g[23] = S.sec[pi]; for (int k = 0; k < NC; k++) g[32 + k] = S.order[k], g[64 + k] = S.gapL[k], g[96 + k] = S.bestLap[k], g[128 + k] = S.lastLap[k]; return out;
}
EX(sim_out_ptr) float *sim_out_ptr() { return out; }
Race &nativeRace() { return R; }
