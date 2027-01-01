import { pressure } from './detail.js';
import { shaftCenters, advance as screwTravel, bladeCount } from './screws.js';
const [inboard, outboard] = shaftCenters(1963);
import * as T from 'three';
import { frames, noseOffset, waterRow, makeProfile, nx, ny, plateIndex, plateSampling } from './sections.js';

// All XZ positions are in the moving ship frame. Only the longitudinal
// coordinate is divided by the ship's length calibration.
export const boundary = /*glsl*/ `
uniform sampler2D sections;
uniform float lengthScale, speed, travel;
uniform float biasHeight;
${plateSampling}
uniform sampler2D trailHistory;
uniform float trailRemainder;
float pastThrust(float aft) {
  float k=max(0.,aft-trailRemainder)/3.5;
  return textureLod(trailHistory,vec2((k+.5)/512.,.5),0.).r*1.4;
}
float bump(float q){return exp(-q*q);}
vec2 hullSection(float z,float y){
  vec2 uv=(vec2((z/lengthScale+160.)*25.,(y+2.)*10.)+.5)/vec2(${nx}.,${ny}.);
  vec3 p=textureLod(sections,uv,0.).rgb;
  return vec2(dot(p.rg,vec2(256.,1.)*(255./2000.)),(p.b-.5)/lengthScale);
}
float beam(float z){return hullSection(z,0.).x;}
float stem(float y){
  float base=mix(0.,${noseOffset(1.9)},clamp(y/1.9,0.,1.));
  base=mix(base,${noseOffset(4)},clamp((y-1.9)/2.1,0.,1.));
  base=mix(base,${noseOffset(6.4)},clamp((y-4.)/2.4,0.,1.));
  return (-158.-base)*lengthScale;
}
// Rake follows the last station in the shared water-contact strip.
float stern(float y){return (159.+.176*y)*lengthScale;}
float edgeOfHull(vec2 p,float height) {
  float w=hullSection(p.y,height).x;
  float ends=max(stem(height)-p.y,p.y-stern(height));
  if(ends<=0. && abs(abs(p.x)-w)<1.5)w=exactBeam(p.y,height,w);
  return max(abs(p.x)-w,ends);
}
const vec2 fieldSize=vec2(160.,432.);
vec2 wakeUV(vec2 p){return (p+vec2(80.,178.))/fieldSize;}
float fadeField(vec2 p){
  return (1.-smoothstep(60.,79.,abs(p.x)))*smoothstep(-177.,-163.,p.y)*(1.-smoothstep(188.,253.,p.y));
}
`;

// Wavelength in metres. The phase speed follows deep-water dispersion.
// Also used on the CPU to sample the incident sea over the waterplane.
const waves = [
  [0.8, 0.6, 0.03, 94],
  [0.97, -0.24, 0.038, 48],
  [0.49, 0.87, 0.033, 31],
  [-0.71, 0.704, 0.044, 18],
  [0.91, 0.414, 0.029, 12],
  [0.1, -0.995, 0.026, 8.15],
  [-0.29, 0.957, 0.012, 154],
].map(([x, z, s, l]) => {
  const k = (2 * Math.PI) / l,
    d = Math.hypot(x, z);
  return { x: x / d, z: z / d, k, a: s / k, w: Math.sqrt(9.81 * k) };
});
// Given an open-sea point, invert the horizontal orbital displacement and
// sample the same gravity waves used by the water vertices. Here the carrier
// is hundreds of metres astern so the hull response and Kelvin train vanish.
export function openWater(x, z, time, travel, wind, parameter) {
  const targetZ = z - travel;
  let u = x,
    v = targetZ,
    y = 0;
  for (let i = 0; i < 9; i++) {
    let dx = 0,
      dz = 0;
    y = 0;
    for (const wave of waves) {
      const phase = wave.k * (wave.x * u + wave.z * v) - wave.w * time;
      const horizontal = wave.a * Math.cos(phase);
      dx += horizontal * wave.x;
      dz += horizontal * wave.z;
      y += wave.a * Math.sin(phase);
    }
    u = x - dx;
    v = targetZ - dz;
  }
  if (parameter) parameter.set(u, 0, v + travel);
  return y + (wind ? wind.height(u, v, time) : 0);
}
const literal = (n) => n.toFixed(9);
export const incident = /*glsl*/ `
  uniform vec3 response;
  uniform float time;
  void gravityWave(inout vec3 delta,inout vec3 slope,vec2 p,vec2 dir,float k,float amp,float omega){
    float phi=k*dot(p,dir)-omega*time;
    float a=amp*sin(phi),b=amp*cos(phi);
    delta+=vec3(dir.x*b,a,dir.y*b);
    slope+=k*vec3(dir*b,a);
  }
  void incidentSea(vec2 pos,out vec3 delta,out vec3 slope){
    vec2 p=pos-vec2(0.,travel);
    delta=vec3(0.);slope=vec3(0.);
    ${waves.map(({ x, z, k, a, w }) => 'gravityWave(delta,slope,p,vec2(' + literal(x) + ',' + literal(z) + '),' + [k, a, w].map(literal).join(',') + ');').join('\n')}
    float hullFrame=(1.-smoothstep(212.,380.,abs(pos.y)))*(1.-smoothstep(80.,290.,abs(pos.x)));
    delta.y-=dot(response,vec3(1.,pos))*hullFrame;
    slope.xy-=response.yz*hullFrame;
  }
`;

// Project incident wave elevations onto heave, roll slope and pitch slope.
// The viewer is bolted to the deck, so subtract the response from the water.
// These damped response periods are visual estimates for this hull.
function buoyancy(scale) {
  const sample = [];
  // Quadrature weights from the actual widths of the hull waterplane.
  let area = 0,
    cz = 0;
  for (let i = 0; i < frames.length - 1; i += 22) {
    const end = Math.min(i + 22, frames.length - 1);
    const a = frames[i][waterRow],
      b = frames[end][waterRow];
    const [halfWidth, , station] = frames[Math.round((i + end) * 0.5)][waterRow];
    const z = station * scale,
      w = halfWidth * (b[2] - a[2]) * scale;
    for (const x of [-0.8, -0.4, 0, 0.4, 0.8]) {
      sample.push([x * halfWidth, z, w]);
      area += w;
      cz += w * z;
    }
  }
  cz /= area;
  const inertia = [area, 0, 0];
  for (const [x, z, w] of sample) {
    inertia[1] += x * x * w;
    inertia[2] += (z - cz) ** 2 * w;
  }
  const state = [0, 0, 0],
    rate = [0, 0, 0];
  return (dt, t, travel, out) => {
    const f = [0, 0, 0];
    for (const [x, z, weight] of sample) {
      let h = 0;
      for (const wave of waves) h += wave.a * Math.sin(wave.k * (wave.x * x + wave.z * (z - travel)) - wave.w * t);
      h *= weight;
      f[0] += h;
      f[1] += x * h;
      f[2] += (z - cz) * h;
    }
    for (let i = 0; i < 3; i++) {
      const frequency = [0.73, 0.34, 0.52][i];
      rate[i] += dt * (frequency ** 2 * (f[i] / inertia[i] - state[i]) - 1.28 * frequency * rate[i]);
      state[i] += rate[i] * dt;
    }
    out.set(state[0] - cz * state[2], state[1], state[2]);
  };
}

// R = signed elevation in metres, G = entrained air, B = surface foam,
// A = advected shear. Backtrace the local velocity, then inject fresh
// air where inflow strikes the flare, where the crest breaks, and aft.
const transport =
  boundary +
  /*glsl*/ `
varying vec2 uv0;
uniform sampler2D older, turbulent, responseAtlas;
// Positive half-plane, 0.5 m samples. Interpolate decoded signed
// elevations in metres, keeping both lookups inside their speed tile.
float trial(vec2 p, float k){
  vec2 offset=vec2(mod(k,4.),floor(k*.25));
  vec2 local=clamp(vec2(abs(p.x),p.y/lengthScale+178.)*2.,vec2(.5),vec2(159.5,863.5));
  vec2 uv=(offset+local/vec2(160.,864.))*.25;
  float signedRoot=(texture2D(responseAtlas,uv).r*255.-128.)/127.;
  return 2.*signedRoot*abs(signedRoot);
}
uniform float dt, clock, initial;
void main(){
  vec2 p=uv0*fieldSize-vec2(80.,178.);
  float start=stem(0.),end=stern(0.);
  float run=p.y-start, aft=p.y-end;
  if(run< -18.){gl_FragColor=vec4(biasHeight,0.,0.,0.);return;}
  float z=p.y,x=abs(p.x),v=speed/12.346;
  vec2 sec=hullSection(z,0.);
  float dx=x-sec.x;
  float wall=max(0.,dx);
  float r=max(0.,run),a=max(0.,aft);
  float entry=smoothstep(-4.9,1.85,run), exitRamp=smoothstep(-6.,3.5,aft);
  float skin=entry*(1.-exitRamp);
  vec2 dr=p-vec2(0.,travel);
  vec4 cloud=texture2D(turbulent,dr/33.+vec2(.012*clock,0.));
  vec2 twist=cloud.xy-.5;
  vec4 fine=texture2D(turbulent,dr/7.3+twist*.19+vec2(-clock*.026,0.));
  vec2 eddy=twist*1.52+(fine.xy-.5)*.59;
  float surge=(cloud.a-.5)*1.9+(fine.a-.5)*.82;
  // At the first frame the stored tangent straddles the cut-off end.
  // Extend its one-sided value over the small upstream pressure cushion.
  float incidence=max(hullSection(max(start+1.18,z),0.).y,0.);
  float normal=speed*incidence*inversesqrt(1.+incidence*incidence);
  float head=normal*normal/19.62;
  // Pressure head and a dispersing ridge. The crest shifts laterally as
  // the flared sections broaden above the undisturbed waterline.
  float build=entry*exp(-.019*r);
  float stagnation=(1.35*head+.86*v*v*exp(-.046*r))*build;
  float flare=hullSection(z,min(stagnation,4.)).x;
  float gap=max(0.,x-flare);
  float lip=bump(gap/(1.45+.62*v+.009*r));
  float line=x-.35355339*r-1.24*v;
  float width=1.87+.021*r+.68*v;
  float foil=bump((line+1.02*eddy.x)/width);
  float ridge=foil*entry*exp(-.012*r);
  float draw=bump((line-1.9*width)/(1.07*width))*entry*exp(-.012*r);
  float suction=skin*bump((r-104.)/66.)*exp(-.124*gap);
  float band=clamp(speed*(1.8/1.852),0.,15.);
  float elevation=mix(trial(p,floor(band)),trial(p,min(15.,floor(band)+1.)),fract(band));
  float pressureWave=elevation*mix(.86,.38,smoothstep(70.,170.,z))*smoothstep(-17.,-7.,run);
  // Resolve the thin breaking lip independently of the dispersive field.
  // Use derivatives before divergent branches for a local steepness estimate.
  vec2 slope=vec2(dFdx(pressureWave),dFdy(pressureWave))*4.;
  float steep=smoothstep(.052,.158,length(slope))*smoothstep(.015,.37,elevation);
  float H=pressureWave+stagnation*lip*(.78+.53*surge)+
     v*v*((.53+.37*surge)*ridge-.27*draw-.13*suction);
  H+=.128*steep*surge;
  // Four merging wash streams behind the transom.
  // Keep four discrete cores as they accelerate under the transom. The
  // inner and outer streams meander at different rates as their shear
  // layers spread. Downstream this leaves alternating churn and troughs.
  vec2 propCoord=vec2(p.x*.073,(p.y-travel*1.18)*.038);
  vec4 washMap=texture2D(turbulent,propCoord*.306+twist*.081);
  float y=x+eddy.x*(1.14+.023*a);
  float bladeWidth=1.62+.038*a;
  float innerRotor=y-${inboard.x}-.012*a+(washMap.r-.5)*(1.58+.035*a);
  float outerRotor=y-${outboard.x}-.046*a+(washMap.g-.5)*(2.12+.07*a);
  float wash=bump(innerRotor/bladeWidth)+bump(outerRotor/(bladeWidth*1.06));
  float rollup=bump((y-11.-.353553*a)/(1.44+.047*a));
  float sternFlow=exitRamp*exp(-a*.022);
  float pulse=clamp(.93+1.57*(washMap.a-.5)+.55*surge,.26,1.56);
  float churn=(wash*pulse+.76*rollup)*sternFlow;
  // Convect the five blade passages behind each shaft.
  float ageZ=mix(z-${inboard.z},z-${outboard.z},step(9.5,x));
  float turns=fract((travel-ageZ/1.28)/${screwTravel});
  float boil=washMap.a-.5+.23*sin(a*1.15-6.76*clock+1.17*p.x+5.*eddy.y)
      +.088*sin(turns*${bladeCount * 2 * Math.PI}+eddy.y*2.);
  H+=v*sternFlow*(.62*rollup+.45*wash+(.55*surge+.71*boil)*wash);
  H-=v*v*(.48*bump((aft-.2)/2.55)+.27*bump((aft-5.)/5.8))*bump(x/11.);
  H-=.35*v*v*bump((y-6.54-.02*a)/2.2)*sternFlow;

  float turbulence=clamp(1.8*build*exp(-.13*wall)+.76*skin*exp(-.20*wall)+churn,0.,1.);
  float q=exp(-.14*wall)*skin;
  float vz=speed*(1.-.22*q+.36*churn);
  float vx=sign(p.x)*speed*(max(sec.y,-.086)*q+.20*build*bump(wall/8.)+.082*churn);
  // Paired eddies entrain the darker water between adjacent propellers.
  vx+=sign(p.x)*speed*sternFlow*.136*wash*sin((a-travel*1.26)*.41+outerRotor*.76);
  vec2 velocity=vec2(vx,vz)+v*turbulence*(eddy*5.1+vec2(.69*sin(z*.72-clock*4.+x),0.));
  // Slow over the positive pressure head. Accelerate down the lateral
  // slope into the trough. The half-step estimate stabilizes transport
  // through the sharp turn at the bow.
  velocity-=vec2(3.24*slope.x,9.81*pressureWave/max(2.,speed));
  float behind=.5*dt*velocity.y;
  float halfSlope=hullSection(z-behind,0.).y;
  velocity.x+=sign(p.x)*.5*speed*(max(-.086,halfSlope)-max(-.086,sec.y))*q;
  vec2 src=wakeUV(p-dt*velocity);
  vec3 old=texture2D(older,src).gba*smoothstep(0.,.013,src.y);
  float contact=exp(-gap*1.43)*skin;
  float breaking=(1.75*lip*build+.96*ridge+.96*churn+.34*contact+.91*steep);
  float flecks=clamp(.79+.81*surge+.62*eddy.x,.09,1.35);
  float drive=clamp(v*v*breaking*flecks,0.,2.);
  float white=1.-(1.-old.y*exp(-dt*(.54+.31*exitRamp)))*exp(-dt*drive*(3.8+5.*fine.a));
  float gas=1.-(1.-old.x*exp(-dt*.227))*exp(-dt*drive*5.2);
  float shear=mix(old.z,clamp(v*turbulence*flecks,0.,1.),1.-exp(-dt*2.4));
  if(initial>.5){
    white=clamp(v*(.83*steep+1.34*ridge+lip*build+.38*contact+.96*churn+.28*exitRamp*bump(x/14.))*flecks,0.,1.);
    gas=clamp(v*(.6*contact+.66*ridge+build*exp(-.135*gap)+.7*churn+.69*exitRamp*bump(x/17.)),0.,1.);
    shear=turbulence*flecks;
  }
  if(biasHeight>0.)H=H/12.+biasHeight;
  gl_FragColor=vec4(H,gas,white,shear);
}
`;
export const sampling = /*glsl*/ `
uniform sampler2D wakeNow,wakePrev;
uniform float fraction;
vec4 waterState(vec2 p){
  vec2 uv=wakeUV(p);
  vec4 result=mix(textureLod(wakePrev,uv,0.),textureLod(wakeNow,uv,0.),fraction);
  if(biasHeight>0.)result.r=(result.r-biasHeight)*12.;
  return result*fadeField(p);
}
`;

// Transverse and diverging stationary-phase branches in deep water.
// The two branches meet where 1 - 8 (x/z)^2 vanishes.
export const kelvin = /*glsl*/ `
vec3 train(float x,float z,float u){
  if(z<1.||u<.8)return vec3(0.);
  float k=9.81/(u*u);
  float t=abs(x)/z;
  float envelope=(1.-smoothstep(.327,.416,t))*smoothstep(4.,44.,z)*exp(-z*.0023);
  float disc=sqrt(max(0.,1.-8.*t*t));
  vec2 m=vec2(4.*t/(1.+disc),min(2.8,(1.+disc)/max(.001,4.*t)));
  vec2 scale=sqrt(1.+m*m)*k;
  vec2 phi=scale*(z-m*abs(x))+vec2(.785,-.785);
  vec2 weight=vec2(.14,.215*smoothstep(.07,.23,t))*(.54+.94*smoothstep(.16,.358,t));
  weight*=envelope*min(1.5,u*u/152.4);
  vec2 d=-weight*scale*sin(phi);
  return vec3(dot(weight,cos(phi)),-sign(x)*dot(d,m),d.x+d.y);
}
`;

export function createWake(renderer, noise) {
  const half =
    renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  // A line of distance samples retains the wash from earlier throttle
  // settings. It follows the water even when the ship comes to a halt.
  const past = new Float32Array(512),
    bytes = new Uint8Array(512);
  const history = new T.DataTexture(bytes, 512, 1, T.RedFormat);
  history.minFilter = history.magFilter = T.LinearFilter;
  let remainder = 0;
  function record(dt, distance, speed, reset) {
    const load = speed / 12.346;
    if (reset) {
      past.fill(load);
      remainder = 0;
    }
    remainder += distance;
    while (remainder >= 3.5) {
      past.copyWithin(1, 0, -1);
      remainder -= 3.5;
    }
    const decay = Math.exp(-Math.max(0, 1 - speed / 12.346) * dt * 0.085);
    past[0] = load;
    for (let i = 0; i < past.length; i++) {
      if (i) past[i] *= decay;
      bytes[i] = Math.round((past[i] * 255) / 1.4);
    }
    history.needsUpdate = true;
    params.trailRemainder.value = remainder;
  }
  const { cells, plates } = plateIndex();
  const params = {
    plateCells: { value: cells },
    plateData: { value: plates },
    biasHeight: { value: half ? 0 : 64 / 255 },
    trailHistory: { value: history },
    trailRemainder: { value: 0 },
    sections: { value: makeProfile() },
    lengthScale: { value: 1 },
    speed: { value: 12.346 },
    travel: { value: 0 },
    response: { value: new T.Vector3() },
    wakeNow: { value: null },
    wakePrev: { value: null },
    fraction: { value: 1 },
  };
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const simulation = {
    ...params,
    turbulent: { value: noise },
    responseAtlas: pressure,
    dt: { value: 1 / 30 },
    clock: { value: 0 },
    older: { value: null },
    initial: { value: 1 },
  };
  const quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: simulation,
      vertexShader: 'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: transport,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    }),
  );
  scene.add(quad);
  const targets = [0, 1].map(
    () =>
      new T.WebGLRenderTarget(640, 1728, {
        type: half ? T.HalfFloatType : T.UnsignedByteType,
        depthBuffer: false,
        minFilter: T.LinearFilter,
        magFilter: T.LinearFilter,
      }),
  );
  let current = 0,
    acc = 0,
    last = 0,
    travel = 0,
    prior = 12.346;
  const step = 1 / 30;
  let response;
  function advance(t) {
    const dst = 1 - current,
      old = renderer.getRenderTarget();
    simulation.older.value = targets[current].texture;
    simulation.clock.value = t;
    renderer.setRenderTarget(targets[dst]);
    renderer.render(scene, camera);
    renderer.setRenderTarget(old);
    params.wakePrev.value = targets[current].texture;
    params.wakeNow.value = targets[dst].texture;
    current = dst;
  }
  function update(t, speed, scale) {
    const dt = Math.max(0, t - last);
    params.speed.value = speed;
    const reset = params.lengthScale.value !== scale || simulation.initial.value === 1;
    params.lengthScale.value = scale;
    if (reset) {
      response = buoyancy(scale);
      simulation.initial.value = 1;
      advance(t);
      advance(t);
      simulation.initial.value = 0;
      acc = 0;
    }
    acc += dt;
    const distance = ((prior + speed) * dt) / 2;
    if (dt || reset) record(dt, distance, speed, reset);
    while (acc >= step) {
      acc -= step;
      params.travel.value = travel + distance - speed * acc;
      response(step, t - acc, params.travel.value, params.response.value);
      advance(t - acc);
    }
    travel += distance;
    params.travel.value = travel;
    params.fraction.value = acc / step;
    last = t;
    prior = speed;
  }
  function sampleBowLevel() {
    // Use the same wave phases as the surface to modulate the wash sound.
    const z = -158 * params.lengthScale.value;
    let level = -params.response.value.x - z * params.response.value.z;
    for (const wave of waves) level += wave.a * Math.sin(wave.k * wave.z * (z - travel) - wave.w * last);
    return level;
  }
  return {
    params,
    update,
    get bowLevel() {
      return sampleBowLevel();
    },
  };
}
