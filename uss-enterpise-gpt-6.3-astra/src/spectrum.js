// Short wind waves. The long, ship-driving swell is evaluated separately
// in wake.js. See J. Tessendorf, Simulating Ocean Water, 2002, §§4–5.
// An inverse Fourier transform evolves three independent, incommensurate
// bands of water at once. All lengths are in metres, time in seconds.
import * as T from 'three';
import { rand } from './kit.js';

const size = 256,
  tau = 2 * Math.PI;
const bands = [
  // width, rms slope, approximate longest wavelength, crest sharpening
  [257.6, 0.119, 24, 1.42],
  [34.3, 0.105, 3.51, 1.33],
  [4.63, 0.093, 0.49, 1.19],
];

function initial() {
  const data = new Float32Array(size * size * bands.length * 4);
  const random = rand(85491);
  for (let band = 0; band < bands.length; band++) {
    const [L, rms, longest] = bands[band],
      k0 = tau / longest,
      dk = tau / L;
    const start = band * size * size * 4;
    let variance = 0;
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const a = x < size / 2 ? x : x - size,
          b = y < size / 2 ? y : y - size;
        const i = start + (y * size + x) * 4;
        const k = Math.hypot(a, b) * dk;
        if (!k || Math.abs(a) === size / 2 || Math.abs(b) === size / 2) continue;
        // A Phillips-type k^-4 tail with a dominant wind direction, a
        // crossing wind-sea and less directional fine ripples. Density is
        // cut at the band limits, before the shortest unresolved waves.
        const along = ((a * 0.792 + b * 0.61) * dk) / k;
        const cross = ((b * 0.865 - a * 0.502) * dk) / k;
        const directional =
          0.032 +
          band * 0.053 +
          Math.max(0, along) ** (4.2 - band) +
          0.253 * Math.max(0, cross) ** 4 +
          0.086 * Math.max(0, -along) ** 3;
        const window = Math.exp(-((k0 / k) ** 4) - (k / (dk * 99)) ** 6);
        const energy = (window * directional) / k ** 4;
        const amp = Math.sqrt(-Math.log(1 - random()) * energy);
        const phase = tau * random();
        data[i] = amp * Math.cos(phase);
        data[i + 1] = amp * Math.sin(phase);
        data[i + 2] = k;
        data[i + 3] = Math.sqrt(9.81 * k + 0.000074 * k ** 3);
        variance += 2 * amp * amp * k * k;
      }
    const scale = rms / Math.sqrt(variance);
    for (let i = start; i < start + size * size * 4; i += 4) {
      data[i] *= scale;
      data[i + 1] *= scale;
    }
  }
  const texture = new T.DataTexture(data, size, size * 3, T.RGBAFormat, T.FloatType);
  texture.name = 'Wind-wave spectrum, initial phase';
  texture.needsUpdate = true;
  return texture;
}

const waveStep = /*glsl*/ `
  uniform highp sampler2D seeds;
  uniform float phase;
  const int N=${size};
  vec2 mult(vec2 a,vec2 b) {return mat2(a.x,a.y,-a.y,a.x)*b;}
  void main(){
    ivec2 ij=ivec2(gl_FragCoord.xy);
    ivec2 local=ij%N;
    ivec2 reflected=(N-local)%N+ij-local;
    vec4 mode=texelFetch(seeds,ij,0);
    vec2 counter=texelFetch(seeds,reflected,0).rg;
    float a=phase*mode.w;
    vec2 cs=vec2(cos(a),-sin(a));
    vec2 H=mult(mode.rg,cs)+mult(counter,cs)*vec2(1.,-1.);
    vec2 k=vec2((local+N/2)%N-N/2);
    vec2 dir=k/max(length(k),1.);
    // Two transforms, four real fields. The imaginary part of the first
    // transform is minus divergence of orbital motion. The second packs
    // both horizontal displacement components toward the crest.
    gl_FragColor=vec4(mult(H,vec2(1.,mode.z)),mult(H,vec2(-dir.y,dir.x)));
  }
`;
const butterfly = /*glsl*/ `
  uniform highp sampler2D prev;
  uniform int width;
  uniform ivec2 axis;
  const int N=${size};
  void main(){
    ivec2 ij=ivec2(gl_FragCoord.xy);
    int j=(ij.x*axis.x+ij.y*axis.y)%N;
    int left=(j/width)*(width/2)+j%(width/2);
    ivec2 base=ij+axis*(left-j);
    vec4 a=texelFetch(prev,base,0), b=texelFetch(prev,base+axis*(N/2),0);
    float angle=6.283185307*float(j%width)/float(width);
    gl_FragColor=a+b*cos(angle)+b.yxwz*vec4(-1.,1.,-1.,1.)*sin(angle);
  }
`;

// Invert each displaced tangent frame to get the true surface gradient.
// Small horizontal Jacobian indicates convergence. Store it for whitecaps.
const assemble = /*glsl*/ `
  uniform highp sampler2D prev;
  uniform int band;
  uniform float inverseStep, chop;
  const int N=${size};
  vec4 tap(ivec2 at) {
    return texelFetch(prev,(at+N)%N+ivec2(0,band*N),0);
  }
  void main(){
    ivec2 ij=ivec2(gl_FragCoord.xy);
    vec4 p=tap(ij);
    vec4 u=(tap(ij+ivec2(1,0))-tap(ij-ivec2(1,0)))*inverseStep;
    vec4 v=(tap(ij+ivec2(0,1))-tap(ij-ivec2(0,1)))*inverseStep;
    vec2 tx=vec2(1.,0.)+u.zw*chop,tz=vec2(0.,1.)+v.zw*chop;
    float J=tx.x*tz.y-tx.y*tz.x;
    vec2 deriv=vec2(u.x*tz.y-v.x*tx.y,v.x*tx.x-u.x*tz.x)/max(.28,J);
    gl_FragColor=vec4(deriv,p.x,mix(1.-J,p.y*chop,.28));
  }
`;

// Foam moves with water parcels after a breaking crest has passed. Keep a
// fast, bright component and a dissipating patch of entrained air behind it.
const whiteWater = /*glsl*/ `
  uniform highp sampler2D prev, previousWhite;
  uniform float dt;
  void main(){
    vec2 uv=gl_FragCoord.xy/${size * 2}.;
    vec4 wave=texture2D(prev,uv);
    vec2 velocity=vec2(.63,.34) + vec2(.77,.57)*wave.b*1.59 + wave.xy*.21;
    vec2 old=texture2D(previousWhite,uv-velocity*dt/${bands[0][0]}).rg;
    float squeeze=smoothstep(.245,.485,wave.w);
    float injection=1.-exp(-10.2*dt*squeeze);
    float white=1.-(1.-old.r*exp(-dt*1.6))*(1.-injection);
    float air=max(white,old.g*exp(-dt*.51));
    gl_FragColor=vec4(white,air,0.,1.);
  }
`;

export function windOcean(renderer) {
  if (
    !renderer.extensions.has('EXT_color_buffer_float') &&
    !renderer.extensions.has('EXT_color_buffer_half_float')
  )
    return;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const tri = new T.BufferGeometry();
  tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const quad = new T.Mesh(tri);
  quad.frustumCulled = false;
  scene.add(quad);
  // Sixteen butterfly passes can compound half-precision rounding to
  // several millimetres. The final filtered maps remain half float.
  const wide = renderer.extensions.has('EXT_color_buffer_float');
  const state = () =>
    new T.WebGLRenderTarget(size, size * 3, {
      type: wide ? T.FloatType : T.HalfFloatType,
      depthBuffer: false,
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
    });
  const pair = [state(), state()];
  const residual = [0, 1].map(
    () =>
      new T.WebGLRenderTarget(size * 2, size * 2, {
        format: T.RGFormat,
        type: T.HalfFloatType,
        depthBuffer: false,
        minFilter: T.LinearMipmapLinearFilter,
        generateMipmaps: true,
        wrapS: T.RepeatWrapping,
        wrapT: T.RepeatWrapping,
      }),
  );
  const white = { value: residual[0].texture };
  let back = 0;
  const output = bands.map(
    () =>
      new T.WebGLRenderTarget(size, size, {
        type: T.HalfFloatType,
        depthBuffer: false,
        minFilter: T.LinearMipmapLinearFilter,
        generateMipmaps: true,
        wrapS: T.RepeatWrapping,
        wrapT: T.RepeatWrapping,
      }),
  );
  const uniforms = {
    seeds: { value: initial() },
    phase: { value: 0 },
    prev: { value: null },
    width: { value: 2 },
    axis: { value: new T.Vector2() },
    band: { value: 0 },
    inverseStep: { value: 1 },
    chop: { value: 1 },
    previousWhite: white,
    dt: { value: 0 },
  };
  const material = (fragmentShader) =>
    new T.ShaderMaterial({
      uniforms,
      vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    });
  const begin = material(waveStep),
    combine = material(butterfly),
    finish = material(assemble),
    bubbles = material(whiteWater);
  function pass(mat, target) {
    quad.material = mat;
    mat.uniformsNeedUpdate = true;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    uniforms.prev.value = target.texture;
  }
  let last = -1;
  function update(t) {
    if (t === last) return;
    uniforms.dt.value = last < 0 ? 0.31 : Math.min(0.1, t - last);
    last = t;
    const saved = renderer.getRenderTarget();
    uniforms.phase.value = t;
    pass(begin, pair[0]);
    let src = 0;
    // Stockham autosort, first along rows, then down columns, for all bands.
    for (let axis = 0; axis < 2; axis++) {
      uniforms.axis.value.set(1 - axis, axis);
      for (let span = 2; span <= size; span *= 2) {
        uniforms.width.value = span;
        src = 1 - src;
        pass(combine, pair[src]);
      }
    }
    for (let band = 0; band < 3; band++) {
      uniforms.band.value = band;
      uniforms.chop.value = bands[band][3];
      uniforms.inverseStep.value = (0.5 * size) / bands[band][0];
      uniforms.prev.value = pair[src].texture;
      pass(finish, output[band]);
    }
    uniforms.prev.value = output[0].texture;
    back = 1 - back;
    if (t === 0) {
      renderer.setRenderTarget(residual[1 - back]);
      renderer.clear();
    }
    pass(bubbles, residual[back]);
    white.value = residual[back].texture;
    renderer.setRenderTarget(saved);
  }
  // Evaluate only the point of a future water contact. Contract each
  // dimension of the same spectrum against the two neighbouring Fourier
  // grid points, which also reproduces the GPU's bilinear filtering. No
  // readback, render-target swap or time jump in either foam history.
  const basis = new Float64Array(size * 4);
  function axis(p, start) {
    const grid = (p * size) / bands[0][0],
      i = Math.floor(grid),
      blend = grid - i;
    for (let j = 0; j < size; j++) {
      const k = (tau * (j < size / 2 ? j : j - size)) / size,
        a = k * (i % size);
      basis[start + 2 * j] = (1 - blend) * Math.cos(a) + blend * Math.cos(a + k);
      basis[start + 2 * j + 1] = (1 - blend) * Math.sin(a) + blend * Math.sin(a + k);
    }
  }
  function height(x, z, at) {
    axis(x, 0);
    axis(z, 2 * size);
    const data = uniforms.seeds.value.image.data;
    let h = 0;
    for (let j = 0; j < size; j++) {
      const u = basis[2 * (size + j)],
        v = basis[2 * (size + j) + 1];
      let a = 0,
        b = 0;
      for (let i = 0; i < size; i++) {
        const n = 4 * (i + j * size),
          t = at * data[n + 3];
        const c = Math.cos(t),
          s = Math.sin(t);
        const re = data[n] * c + data[n + 1] * s,
          im = data[n + 1] * c - data[n] * s;
        a += re * basis[2 * i] - im * basis[2 * i + 1];
        b += im * basis[2 * i] + re * basis[2 * i + 1];
      }
      h += u * a - v * b;
    }
    return 2 * h;
  }
  return { update, output, white, height };
}
export const spectralCoordinates = /*glsl*/ `
  uniform highp sampler2D swellBand, chopBand, rippleBand;
  const vec3 kWind=1./vec3(${bands.map((a) => a[0]).join(',')});
  // Samples are centred, with a half-texel offset for the inverse FFT origin.
  vec2 windUV(vec2 p,float k) {return p*k+.5/${size}.;}
  vec4 surfaceWave(vec2 xz){return textureLod(swellBand,windUV(xz,kWind.x),0.);}
`;
