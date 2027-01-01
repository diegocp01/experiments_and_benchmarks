import { watchClock, windLoad, flutter } from './detail.js';
// Each sleeve and trouser panel is drawn in the frame of its rigid bone.
// Only the fabric near a joint needs to know how the adjacent bone moved.
// Pass the two relative rotations per worker. A shared pivot and a 50/50
// rotation at a common ring keep the two cut edges together as it bends.
import * as T from 'three';

const code = /* glsl */ `
uniform highp sampler3D flyingCloth;
uniform float clothTime, windLoad;
attribute float slack;
attribute vec4 fold;
attribute vec4 above;
attribute vec4 below;
attribute vec3 centreShift;
vec4 drape() {
  vec4 q=fold.w>0.?above:below;
  return normalize(mix(vec4(0.,0.,0.,1.),q,abs(fold.w)));
}
vec3 twist(vec4 q, vec3 v) {
  return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);
}
`;
export function flexShader(shader) {
  Object.assign(shader.uniforms, { clothTime: watchClock, windLoad, flyingCloth: flutter });
  shader.vertexShader =
    code +
    shader.vertexShader
      .replace(
        '#include <project_vertex>',
        `
      if(slack>.0){
        mat4 world=modelMatrix;
        #ifdef USE_INSTANCING
          world=world*instanceMatrix;
        #endif
        vec3 panel=(world*vec4(transformed,1.)).xyz;
        float closeUp=1.-smoothstep(6.,25.,distance(cameraPosition,panel));
        if(closeUp>0.){
          vec3 air=normalize(vec3(.173,.066,1.));
          vec3 n=twist(drape(),normal);
          float facing=dot(air,normalize(mat3(world)*n));
          float gust=.79+.21*sin(3.77*clothTime+panel.x-.8*panel.z);
          vec3 uvFold=vec3(3.45*position.y+1.7*position.x,2.7*(position.z-position.x),.424*clothTime);
          uvFold.xy+=world[3].xz*.27;
          float wave=textureLod(flyingCloth,uvFold,0.).r-.5;
          transformed+=n*(.011*wave+.0026*facing)*slack*windLoad*gust*closeUp;
        }
      }
      #include <project_vertex>`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        '#include <beginnormal_vertex>\nobjectNormal=twist(drape(),objectNormal);',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed=fold.xyz+twist(drape(),position-fold.xyz);\n    if(fold.z!=0.){\n      vec3 linear=mix(position,fold.xyz+twist(above,position-fold.xyz),fold.w);\n      transformed=mix(transformed,linear,.59)+fold.w*centreShift;\n    }',
      );
}

const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
depth.onBeforeCompile = flexShader;

export function hinge(mesh, evaluate) {
  const geometry = mesh.geometry;
  const p = geometry.getAttribute('position');
  const pivots = new T.BufferAttribute(new Float32Array(4 * p.count), 4);
  for (let i = 0; i < p.count; i++) {
    pivots.setXYZW(i, ...evaluate(p.getX(i), p.getY(i), p.getZ(i), i));
  }
  // Pin shared rings, glove and boot joins and the upper end under the vest.
  const slack = new Float32Array(p.count);
  const sleeve = mesh.name.startsWith('Jersey');
  const hem = sleeve ? -0.214 : -0.346;
  const upper = mesh.name.includes('shoulder') || mesh.name.startsWith('Trousers');
  const smooth = T.MathUtils.smoothstep;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const joint = upper ? (sleeve ? -0.313 : -0.445) : 0;
    slack[i] =
      smooth(Math.abs(y - joint), 0.012, 0.062) *
      (upper ? 1 - smooth(y, -0.125, -0.031) : smooth(y, hem, hem + 0.051)) *
      (sleeve ? 1 : 0.52);
  }
  geometry.setAttribute('slack', new T.BufferAttribute(slack, 1));
  geometry.setAttribute('fold', pivots);
  mesh.customDepthMaterial = depth;
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius += 0.11;
  fitJoints(geometry, 1);
}
export function fitJoints(geometry, capacity) {
  if (!geometry.hasAttribute('fold')) return;
  geometry.setAttribute(
    'centreShift',
    new T.InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(T.DynamicDrawUsage),
  );
  for (const name of ['above', 'below']) {
    const a = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    a.setUsage(T.DynamicDrawUsage);
    for (let i = 0; i < capacity; i++) a.setW(i, 1);
    geometry.setAttribute(name, a);
  }
}
function store(attr, k, q, sign = 1) {
  const f = q.w < 0 ? -1 : 1;
  attr.setXYZW(k, q.x * f * sign, q.y * f * sign, q.z * f * sign, q.w * f);
  attr.needsUpdate = true;
}
const shift = new T.Vector3();
const qa = new T.Quaternion(),
  qb = new T.Quaternion();
// No per-frame geometry changes. All three shader inputs are reused by
// the shadow pass. Instanced groups supply the actual slot for each worker.
export function bendCloth(waist, legs, arms, slot = 0) {
  for (const { upper, lower, side } of legs) {
    const a = upper.geometry.attributes,
      b = lower.geometry.attributes;
    qa.copy(upper.quaternion).invert();
    // The two hip origins are separated by 206 mm. The thigh-local
    // offset to the common centre also changes during lateral rotation.
    const z = -0.103 * side;
    shift.set(0, 0, z).applyQuaternion(qa);
    a.centreShift.setXYZ(slot, shift.x, shift.y, shift.z - z);
    a.centreShift.needsUpdate = true;
    qb.multiplyQuaternions(qa, waist.quaternion);
    store(a.above, slot, qb);
    qb.multiplyQuaternions(qa, lower.quaternion);
    store(a.below, slot, qb);
    store(b.above, slot, qb, -1);
  }
  for (const { shoulder, elbow, top, bottom } of arms) {
    const a = top.geometry.attributes,
      b = bottom.geometry.attributes;
    store(a.above, slot, shoulder.quaternion, -1);
    store(a.below, slot, elbow.quaternion);
    store(b.above, slot, elbow.quaternion, -1);
  }
}

// Reference in local coordinates for physical-clearance and seam checks.
const centre = new T.Vector3(),
  linear = new T.Vector3();
export function garmentPoint(geometry, i, out, slot = 0) {
  const { position, above, below, fold } = geometry.attributes;
  out.fromBufferAttribute(position, i);
  const f = fold?.getW(i);
  if (!f) return out;
  const u = Math.abs(f);
  const q = qa.fromBufferAttribute(f > 0 ? above : below, slot);
  q.set(u * q.x, u * q.y, u * q.z, 1 + u * (q.w - 1)).normalize();
  centre.fromBufferAttribute(fold, i);
  if (fold.getZ(i) !== 0) {
    linear.copy(out).sub(centre).applyQuaternion(qb.fromBufferAttribute(above, slot)).add(centre);
    linear.lerp(out, 1 - f);
    shift.fromBufferAttribute(geometry.attributes.centreShift, slot);
    return out.sub(centre).applyQuaternion(q).add(centre).lerp(linear, 0.59).addScaledVector(shift, f);
  }
  return out.sub(centre).applyQuaternion(q).add(centre);
}
