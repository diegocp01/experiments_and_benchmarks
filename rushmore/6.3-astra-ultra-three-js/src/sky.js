import * as THREE from 'three';

// The horizon belongs to both the sky and the terrain. These functions operate
// in linear light, before the framebuffer's sRGB conversion.
const air = /* glsl */ `
vec3 rushAir(vec3 ray, float mu) {
  float y = max(ray.y, 0.0);
  vec3 sky = vec3(.018, .081, .189)
           + vec3(.49, .59, .56) * exp(-y * vec3(6.12, 4.39, 2.73))
           + vec3(.165, .095, .022) * exp(-y * 19.0);
  float phase = 1.0 / (1.08 - mu);
  sky += vec3(.049, .040, .018) * (phase - .5);
  sky += vec3(.145, .066, .011) * max(mu, 0.0) * exp(-6.0*y);
  return sky;
}`;

export const haze = air + /* glsl */ `
vec3 haze(vec3 col, vec3 pos) {
  vec3 delta = pos - cameraPosition;
  float metres = max(.001, length(delta));
  vec3 ray = delta / metres;
  float mu = dot(ray, normalize(vec3(-.764, .338, .591)));
  float km = metres * .001;
  float opacity = 1.0 - exp(-1.24 * km * km / (.58 + km));
  // Near ridges pick up blue skylight. Only the furthest silhouettes
  // merge into the pale horizontal layer.
  ray.y = max(0., ray.y) + .255 * (1. - smoothstep(.0, 3.65, km));
  vec3 tint = rushAir(ray, mu);
  return mix(col, tint, opacity);
}
`;

// Fixed random lattice. Hardware interpolation gives one sample of continuous
// 3D noise per texture read while marching the lower cloud layer.
function randomBytes(size) {
  const data = new Uint8Array(size);
  let s = 84532;
  for (let i=0; i<data.length; ++i) {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    data[i] = s >>> 24;
  }
  return data;
}

function detailMap() {
  const t = new THREE.DataTexture(randomBytes(256 * 256 * 4), 256, 256);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

function lattice() {
  const t = new THREE.Data3DTexture(randomBytes(128 ** 3), 128, 128, 128);
  t.format = THREE.RedFormat;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

// Bake cloud extinction and direct illumination into a spherical map. Keep
// solar scatter, sky colour and dithering out of this low-precision target.
const cloudShader = /* glsl */ `
precision highp sampler3D;
uniform sampler3D weather;
uniform vec3 sun;
varying vec2 vUv;
float n(vec3 p) {
  return textureLod(weather, p * (1.0/128.0), 0.).r;
}

// High ice filaments in shearing wind. Displace the streaks along their
// short axis at successively smaller scales.
float cirrus(vec3 ray) {
  if (ray.y < .075) return 0.;
  vec2 q = ray.xz / ray.y;
  q = mat2(.91, .415, -.415, .91) * q + vec2(14.7, 5.4);
  float variation = .75*n(vec3(q*.68, 39.5)) + .25*n(vec3(q*2.35, 4.5));
  q.y += .58*n(vec3(q*1.53, 6.5)) + .16*n(vec3(q*4.45, 2.5));
  q.y += .048*n(vec3(q*11.4, 32.5)) + .016*n(vec3(q*26.7, 74.5));
  vec3 p = vec3(q * vec2(2.4, 5.7), 2.5);
  float wind = .39*n(p) + .25*n(p*2.01) + .18*n(p*4.14)
             + .115*n(p*8.36) + .065*n(p*16.97);
  float streaks = .61 * n(p * vec3(.91, 3.65, 1.)) + .39 * n(p * vec3(2.37, 6.2, 1.));
  return .4 * smoothstep(.47, .84, wind*.55 + variation*.26 + streaks*.19)
             * smoothstep(.075, .235, ray.y);
}

float field(vec3 p, float base) {
  vec3 s = mat3(.80, .36, .48, -.60, .48, .64, .0, -.80, .60)
         * (p*vec3(1.3, 1.65, 1.3));
  s += .19*n(s*3.7);
  float shape = .43*n(s) + .25*n(s*2.11) + .16*n(s*4.19)
              + .10*n(s*8.61) + .06*n(s*17.47);
  return shape + .28 * (base - .5) - .582
       - .45 * abs(p.y - 1.19) - .75 * max(0., 1.14 - p.y);
}
vec2 clouds(vec3 ray) {
  if (ray.y < .026 || ray.y > .556) return vec2(0.);
  float attenuation = smoothstep(.026, .134, ray.y)
                    * (1. - smoothstep(.25, .52, ray.y));
  float stride = .0120 + .0055 * n(ray * 17.);
  vec3 stepDir = stride * ray / ray.y;
  float jitter = n(ray*53.5);
  vec3 p = (1.020 / ray.y)*ray + jitter * stepDir;
  float base = n(p * vec3(.53, 0., .53) + 8.5);
  float lit = 0., trans = 1.;
  for (int i=0; i<48; i++) {
    if (p.y > 1.58) break;
    float d = field(p + stepDir*(n(p*12.)-.5)*.5, base);
    if (d > 0.) {
      float local = max(field(p + sun * .083, base), 0.);
      float farSide = max(field(p + sun * .263, base), 0.);
      float illum = exp(-4.*d - 11.*local - 17.*farSide);
      float coverage = 1. - exp(-d * stepDir.y * 44. / ray.y);
      lit += illum * trans * coverage;
      trans *= 1. - coverage;
      if (trans < .01) break;
    }
    p += stepDir;
  }
  return vec2(1. - trans, lit)*attenuation;
}
void main() {
  float a = vUv.x * 6.28318530718;
  float b = (.62+.38*vUv.y)*vUv.y * 1.57079632679;
  vec3 ray = vec3(cos(a)*cos(b), sin(b), sin(a)*cos(b));
  gl_FragColor = vec4(clouds(ray), cirrus(ray), 1.);
}
`;

function bakeClouds(renderer, sun, map) {
  const weather = lattice();
  const material = new THREE.ShaderMaterial({
    uniforms: {weather:{value:weather}, sun:{value:sun}},
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }
    `,
    fragmentShader:cloudShader, depthWrite:false, depthTest:false
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2,2), material);
  quad.frustumCulled = false;
  const previous = renderer.getRenderTarget();
  renderer.setRenderTarget(map);
  renderer.render(quad, new THREE.Camera());
  renderer.setRenderTarget(previous);
  quad.geometry.dispose();
  material.dispose();
  weather.dispose();
}

const skyShader = air + /* glsl */ `
varying vec3 vRay;
uniform vec3 sun;
uniform sampler2D banks;
uniform sampler2D detail;
// The final scales of turbulence change with the pixel footprint. A
// stereographic projection gives consistent angular scale in all directions.
vec4 billows(vec3 ray) {
  vec2 p = .24 * ray.xz / (1. + max(ray.y, 0.0));
  vec4 sample1 = texture2D(detail, p);
  vec4 sample2 = texture2D(detail, p*2.19);
  vec4 sample3 = texture2D(detail, p*4.93);
  vec4 sample4 = texture2D(detail, p*11.43);
  vec4 sample5 = texture2D(detail, p*24.14);
  return (sample1*.34 + sample2*.27 + sample3*.19 + sample4*.12 + sample5*.08 - .5) * 3.5;
}
void main() {
  vec3 ray = normalize(vRay);
  float mu = dot(ray, sun);
  vec2 uv = vec2(atan(ray.z, ray.x)*.15915494309,
                 asin(clamp(ray.y, 0., 1.))*.63661977236);
  uv.y = (sqrt(.3844 + 1.52*uv.y) - .62) / .76;
  vec4 turb = billows(ray);
  vec2 warp = turb.xy * vec2(.001,.0043) * (.6 + .4*smoothstep(.03,.17,ray.y));
  vec3 layers = texture2D(banks, uv + warp).rgb;
  layers.b *= max(.1, 1. + .42*turb.w);
  float rim = 4. * layers.r * (1. - layers.r);
  layers.r = clamp(layers.r + .19*rim*turb.z, 0., 1.);
  layers.g = min(layers.g*(1.+.24*rim*turb.z), layers.r);
  vec3 col = rushAir(ray, mu);
  float halo = 1./(1.0011 - mu);
  col = mix(col, vec3(.98, .823, .681), layers.b);
  col += vec3(.0028, .0015, .00055) * (halo - .5);
  float radius = length(ray - sun);
  col += vec3(1., .9, .78) * (1. - smoothstep(.0035, .0052, radius));
  vec3 cloud = mix(vec3(.311, .363, .435), vec3(.54,.51,.51), max(mu,0.)*.68);
  col = mix(col, cloud, layers.r) + vec3(.893,.594,.358) * layers.g;
  col += vec3(.142,.052,.012) * rim * layers.g;
  gl_FragColor = vec4(col, 1.);
  #include <colorspace_fragment>
  #include <dithering_fragment>
}
`;

export function addSky(scene, { renderer, sun }) {
  const map = new THREE.WebGLRenderTarget(4096, 1024, {
    depthBuffer:false, wrapS:THREE.RepeatWrapping,
    minFilter:THREE.LinearFilter, magFilter:THREE.LinearFilter
  });
  bakeClouds(renderer, sun, map);
  renderer.domElement.addEventListener('webglcontextrestored', () => bakeClouds(renderer, sun, map));
  const mat = new THREE.ShaderMaterial({
    uniforms:{sun:{value:sun}, banks:{value:map.texture}, detail:{value:detailMap()}},
    vertexShader: /* glsl */ `
      varying vec3 vRay;
      void main() {
        vec2 focal = vec2(projectionMatrix[0].x, projectionMatrix[1].y);
        vRay = vec3(position.xy / focal, -1.) * mat3(viewMatrix);
        gl_Position = vec4(position.xy, 1., 1.);
      }
    `,
    fragmentShader: '#include <common>\n#include <dithering_pars_fragment>\n' + skyShader,
    depthWrite:false, dithering:true
  });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  sky.name = 'Afternoon sky';
  sky.frustumCulled = false;
  sky.renderOrder = 1000;
  sky.raycast = () => {};
  scene.add(sky);
  return sky;
}
