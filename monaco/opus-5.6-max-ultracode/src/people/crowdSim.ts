/** WGSL for the crowd: draw-argument reset, and per-person behaviour + culling + LOD + pose palette. Layout constants must match crowd.ts and crowdBake.ts. */
const helpers = /* wgsl */ `
struct CM { a: vec4<f32>, b: vec4<f32>, c: vec4<f32> }
fn cmMul(x: CM, y: CM) -> CM { return CM(x.a.x*y.a + x.a.y*y.b + x.a.z*y.c + vec4<f32>(0.0,0.0,0.0,x.a.w), x.b.x*y.a + x.b.y*y.b + x.b.z*y.c + vec4<f32>(0.0,0.0,0.0,x.b.w), x.c.x*y.a + x.c.y*y.b + x.c.z*y.c + vec4<f32>(0.0,0.0,0.0,x.c.w)); }
fn cmMix(x: CM, y: CM, w: f32) -> CM { return CM(mix(x.a,y.a,w), mix(x.b,y.b,w), mix(x.c,y.c,w)); }
fn cmPt(m: CM, p: vec3<f32>) -> vec3<f32> { let q = vec4<f32>(p,1.0); return vec3<f32>(dot(m.a,q), dot(m.b,q), dot(m.c,q)); }
fn cmInv(m: CM) -> CM { let t = vec3<f32>(m.a.w,m.b.w,m.c.w); let x = vec3<f32>(m.a.x,m.b.x,m.c.x); let y = vec3<f32>(m.a.y,m.b.y,m.c.y); let z = vec3<f32>(m.a.z,m.b.z,m.c.z); return CM(vec4<f32>(x,-dot(x,t)), vec4<f32>(y,-dot(y,t)), vec4<f32>(z,-dot(z,t))); }
fn cmRot(ax: vec3<f32>, an: f32, p: vec3<f32>) -> CM { let s = sin(an); let c = cos(an); let k = 1.0-c; let r0 = vec3<f32>(c+ax.x*ax.x*k, ax.x*ax.y*k-ax.z*s, ax.x*ax.z*k+ax.y*s); let r1 = vec3<f32>(ax.y*ax.x*k+ax.z*s, c+ax.y*ax.y*k, ax.y*ax.z*k-ax.x*s); let r2 = vec3<f32>(ax.z*ax.x*k-ax.y*s, ax.z*ax.y*k+ax.x*s, c+ax.z*ax.z*k); return CM(vec4<f32>(r0,p.x-dot(r0,p)), vec4<f32>(r1,p.y-dot(r1,p)), vec4<f32>(r2,p.z-dot(r2,p))); }
fn chash(x: u32) -> f32 { var v = x*747796405u + 2891336453u; let w = ((v >> ((v >> 28u) + 4u)) ^ v) * 277803737u; return f32((w >> 22u) ^ w) / 4294967296.0; }
fn csmp(anim: ptr<storage, array<vec4<f32>>, read>, row: vec4<f32>, t: f32, b: u32, fine: bool) -> CM {
  let n = row.y; let f = fract(t*row.z/n)*n; let i0 = min(u32(f), u32(n)-1u); let o = u32(row.x) + (i0*20u + b)*3u; let m = CM((*anim)[o], (*anim)[o+1u], (*anim)[o+2u]); if (!fine) { return m; }
  let i1 = select(i0+1u, 0u, i0+1u >= u32(n)); let q = u32(row.x) + (i1*20u + b)*3u; return cmMix(m, CM((*anim)[q], (*anim)[q+1u], (*anim)[q+2u]), fract(f)); }
`;
const reset = /* wgsl */ `
fn crowdReset(draw: ptr<storage, array<atomic<u32>>, read_write>, i: u32) -> void { atomicStore(&(*draw)[i*5u+1u], 0u); }
`;
const sim = /* wgsl */ `
fn crowdSim(inst: ptr<storage, array<vec4<f32>>, read>, state: ptr<storage, array<vec4<f32>>, read_write>, pal: ptr<storage, array<vec4<f32>>, read_write>, anim: ptr<storage, array<vec4<f32>>, read>, vis: ptr<storage, array<u32>, read_write>, draw: ptr<storage, array<atomic<u32>>, read_write>, ctx: ptr<storage, array<vec4<f32>>, read>, i: u32) -> void {
  let A = (*inst)[i*6u]; let B = (*inst)[i*6u+1u]; let propMask = u32((*inst)[i*6u+4u].w); let ty = u32(B.y+0.5); let arch = u32(B.z+0.5); let scale = B.w; let seed = B.x; let hs = u32(seed*1048576.0) + i*31u; let g = u32((*ctx)[110u+arch].x);
  let time = (*ctx)[0].x; let dt = (*ctx)[0].y; let exc = (*ctx)[0].z; let par = u32((*ctx)[0].w); let frame = (*ctx)[8].z; let seat = ty == 0u;
  var s0 = (*state)[i*3u]; var s1 = (*state)[i*3u+1u]; var s2 = (*state)[i*3u+2u];
  // ---- perception
  let head = A.xyz + vec3<f32>(0.0, select(1.6, 1.15 + 0.45*s0.x, seat)*scale, 0.0); var stim = exc*0.3; var bw = 0.0; var bp = vec3<f32>(0.0); let nc = u32((*ctx)[8].x); let nh = u32((*ctx)[8].y);
  for (var k = 0u; k < nc; k++) { let c = (*ctx)[10u+k]; let d = c.xyz-head; let w = smoothstep(4.0, 26.0, c.w)*(1.0+0.3*sin(f32(k)*7.0+seed*40.0))/(1.0 + dot(d,d)/2600.0); if (w > bw) { bw = w; bp = c.xyz; } }
  stim = max(stim, bw*0.95); for (var k = 0u; k < nh; k++) { let h = (*ctx)[26u+k]; let d = h.xyz-head; stim = max(stim, 1.5*h.w*exp(-dot(d,d)/7000.0)); }
  let temper = 0.55 + 0.9*chash(hs+1u); let target_ = min(stim*temper, 1.6); let rate = select(0.28, 1.6+2.5*chash(hs+2u), target_ > s1.z); s1.z += (target_-s1.z)*(1.0-exp(-dt*rate));
  // ---- gaze: a car if one is interesting, otherwise a slowly changing point
  let gk = time*(0.16+0.12*chash(hs+3u)) + seed*50.0; let gi = u32(floor(gk)); var yaw = (chash(hs+gi*17u)-0.5)*1.5; yaw = yaw*abs(yaw)*1.2; var pitch = (chash(hs+gi*19u+5u)-0.62)*0.35;
  if (bw > 0.012 + 0.05*chash(hs+gi*23u)) { let d = bp-head; var a = atan2(d.x,d.z)-A.w; a = a - 6.2831853*round(a/6.2831853); if (abs(a) < 2.35) { yaw = clamp(a,-1.75,1.75); pitch = clamp(atan2(d.y, length(d.xz)), -0.75, 0.35); } }
  let gr = 1.0-exp(-dt*(3.5+4.5*chash(hs+4u))); s1.x += (yaw-s1.x)*gr; s1.y += (pitch-s1.y)*gr;
  // ---- gestures. s0: standing, overlay weight, overlay clip, overlay time; s1.w: seconds until the next decision
  s1.w -= dt; s0.w += dt*(0.88+0.24*chash(hs+6u)); let hot = s1.z > 0.42+0.35*chash(hs+7u); let calm = s0.z < 0.0 || s0.z > 9.5; if (hot && calm && s1.w > 0.9) { s1.w = 0.1 + 0.8*chash(hs+u32(time*2.0)); }
  if (s1.w <= 0.0) { s0.y = max(0.0, s0.y - dt*1.9); if (s0.y <= 0.0) { let q = chash(hs*3u + u32(time*60.0)*7919u); let r = chash(hs*5u + u32(time*60.0)*104729u); var c = -1.0; var len = 3.0 + 7.0*r;
      if (ty == 5u) { c = 5.0; len = 6.0+6.0*r; if (!hot && q < 0.35) { c = 12.0; } } else if (ty == 3u) { c = select(9.0, 8.0, q < 0.6); len = 8.0; if (!hot && q < 0.25) { c = -1.0; } }
      else if (ty == 4u) { c = select(-1.0, 14.0, q < 0.3); } else if (ty == 6u) { if (hot) { c = select(8.0, 6.0, q < 0.55); } else if (q < 0.25) { c = 11.0; } else if (q < 0.4) { c = 14.0; } }
      else if (hot) { let e = s1.z; if (q < 0.42-0.12*e) { c = 5.0; len += 3.0; } else if (q < 0.62) { c = 6.0; } else if (q < 0.62+0.16*e) { c = 8.0; } else if (q < 0.70+0.18*e) { c = 9.0; } else if (q < 0.76+0.18*e) { c = 7.0; } }
      else { if (q < 0.17) { c = 11.0; } else if (q < 0.27) { c = 14.0; } else if (q < 0.37) { c = 10.0; len += 3.0; } else if (q < 0.46) { c = 12.0; len += 4.0; } else if (q < 0.53) { c = 5.0; } else if (q < 0.55) { c = 6.0; } else if (q < 0.565) { c = 7.0; } }
      s0.z = c; s0.w = r*9.0; s1.w = len; } }
  else if (s0.z >= 0.0) { s0.y = min(1.0, s0.y + dt*(1.5+1.2*chash(hs+8u))); }
  let up = select(1.0, select(0.0, 1.0, s1.z > 0.62+0.75*chash(hs+9u) || (s0.x > 0.5 && s1.z > 0.4)), seat); s0.x = clamp(s0.x + sign(up-s0.x)*min(abs(up-s0.x), dt*1.15), 0.0, 1.0);
  let was = s2.x; s2.x = frame-1000000.0; // overwritten below when visible
  // ---- cull and pick a level of detail
  let cen = A.xyz + vec3<f32>(0.0, 0.95*scale, 0.0); var inside = true; for (var k = 0u; k < 6u; k++) { let p = (*ctx)[2u+k]; if (dot(p.xyz,cen)+p.w < -1.35*scale) { inside = false; } } let cam = (*ctx)[1]; let dist = max(0.3, distance(cam.xyz, cen)); let Lp = (*ctx)[9]; if (dist > Lp.w) { inside = false; }
  if (inside) { s2.x = frame; let px = 1.8*scale*cam.w/dist*(0.9+0.2*chash(hs+11u)); var lod = 3u; if (px > Lp.x) { lod = 0u; } else if (px > Lp.y) { lod = 1u; } else if (px > Lp.z) { lod = 2u; } let fine = lod < 2u;
    var props = propMask & 62u; let oc = i32(s0.z); if (s0.y > 0.35 && (oc == 5 || oc == 12) && ty != 5u) { props |= 1u; } if (s0.y > 0.2 && oc == 10) { props |= 8u; }
    let bin = (arch*4u+lod)*5u; let slot = atomicAdd(&(*draw)[bin+1u], 1u); (*vis)[atomicLoad(&(*draw)[bin+4u]) + slot] = i | (props << 20u);
    // ---- pose
    let row = 34u + g*16u; let bt = time*(0.85+0.3*chash(hs+12u)) + seed*83.0; let sv = u32(chash(hs+13u)*2.0); let tv = 2u+u32(chash(hs+14u)*3.0); let cs = (*ctx)[row+sv]; let ct = (*ctx)[row+tv]; let sw = smoothstep(0.0,1.0,s0.x); var ow = smoothstep(0.0,1.0,s0.y); var oi = select(0u, u32(max(0,oc)), oc >= 0); var ot = s0.w; let rail = ty == 2u; var lean = 0.0;
    if (rail) { lean = 0.30*(1.0-0.6*ow)*(1.0-0.5*smoothstep(0.5,1.2,s1.z)); if (oc < 0 || s0.y < 0.02) { ow = 1.0; oi = 13u; ot = bt; } }
    let co = (*ctx)[row+oi]; let R = 66u + g*20u; var ts = 0.30; if (oi == 5u && ow > 0.0) { ts = mix(0.30, 0.86, ow); } else if (oi == 6u || oi == 8u) { ts = 0.5; } if (rail) { ts = min(ts, 0.5); }
    let cy = cos(A.w); let sy = sin(A.w); var hop = 0.0; if (s0.x > 0.9 && s1.z > 0.8 && (oi == 8u || oi == 9u) && ow > 0.5) { hop = 0.13*max(0.0, sin(time*(9.0+2.0*chash(hs+15u))+seed*20.0))*smoothstep(0.8,1.2,s1.z)*step(0.4, chash(hs+16u)); }
    let W = CM(vec4<f32>(cy*scale,0.0,sy*scale,A.x), vec4<f32>(0.0,scale,0.0,A.y+hop), vec4<f32>(-sy*scale,0.0,cy*scale,A.z)); let fwd = select(0.0, 0.34*sw, seat);
    var X = CM(vec4<f32>(1.0,0.0,0.0,0.0),vec4<f32>(0.0,1.0,0.0,0.0),vec4<f32>(0.0,0.0,1.0,0.0)); var LE = X; var T1 = X; var T2 = X; var T3 = X; let lat = vec3<f32>(cos(s1.x),0.0,-sin(s1.x)); let Y = vec3<f32>(0.0,1.0,0.0);
    let o = (i*2u+par)*60u; let op = (i*2u+(1u-par))*60u; let fresh = was != frame-1.0;
    for (var b = 0u; b < 20u; b++) { var M: CM; if (seat && sw < 0.999) { M = csmp(anim, cs, bt, b, fine); if (sw > 0.001) { M = cmMix(M, csmp(anim, ct, bt, b, fine), sw); } } else { M = csmp(anim, ct, bt, b, fine); }
      if (b == 1u && ow > 0.0) { X = cmMul(M, cmInv(csmp(anim, co, ot, 1u, fine))); }
      if (b >= 2u && b < 14u && ow > 0.0) { M = cmMix(M, cmMul(X, csmp(anim, co, ot, b, fine)), ow); }
      if (lean > 0.0) { if (b == 0u) { LE = cmRot(vec3<f32>(1.0,0.0,0.0), lean, cmPt(M, (*ctx)[R].xyz)); } else if (b < 14u) { M = cmMul(LE, M); } }
      if (b == 2u) { T1 = cmRot(Y, s1.x*ts, cmPt(M, (*ctx)[R+2u].xyz)); } if (b >= 2u && b < 14u) { M = cmMul(T1, M); }
      if (b == 4u) { T2 = cmRot(Y, s1.x*(1.0-ts)*0.42, cmPt(M, (*ctx)[R+4u].xyz)); M = cmMul(T2, M); }
      if (b == 5u) { M = cmMul(T2, M); let hp = cmPt(M, (*ctx)[R+5u].xyz); M = cmMul(cmMul(cmRot(lat, -(s1.y+lean*0.8), hp), cmRot(Y, s1.x*(1.0-ts)*0.52, hp)), M); }
      M.c.w += fwd; let F = cmMul(W, M); let q = o+b*3u; (*pal)[q] = F.a; (*pal)[q+1u] = F.b; (*pal)[q+2u] = F.c; if (fresh) { let p = op+b*3u; (*pal)[p] = F.a; (*pal)[p+1u] = F.b; (*pal)[p+2u] = F.c; } }
  }
  (*state)[i*3u] = s0; (*state)[i*3u+1u] = s1; (*state)[i*3u+2u] = s2;
}
`;
export const crowdWGSL = { helpers, reset, sim };
