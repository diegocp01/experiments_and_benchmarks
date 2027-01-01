// Geometry, not flight dynamics. Derive both poses from the very same
// loft stations used for the rigid wing, its hinge covers and its paint.
import * as T from 'three';
const { smoothstep, lerp } = T.MathUtils;
export const frontSeal = 0.142,
  flapSeal = 0.724;
function deflect(position, sections, landing) {
  const result = position.clone();
  const [inner, outer] = sections;
  const [hinge, level] = outer[0];
  const tip = outer.at(-1)[0];
  const start = inner[0][0] + 0.245;
  for (let i = 0; i < position.count; i++) {
    const x = Math.abs(position.getX(i)),
      y = position.getY(i),
      z = position.getZ(i);
    if (x < start || x > tip || Math.abs(y - level) > 0.6) continue;
    const rows = x <= hinge ? inner : outer;
    // Recover the station before the outer panel's slight anhedral.
    const tilt = rows === inner ? 0 : sections.tilt;
    const span = hinge + (x - hinge) * Math.cos(tilt) + (y - level) * Math.sin(tilt);
    let j = 1;
    while (j < rows.length - 1 && rows[j][0] < span) j++;
    const a = rows[j - 1],
      b = rows[j],
      t = (span - a[0]) / (b[0] - a[0]);
    const camber = lerp(a[1], b[1], t) + (span - hinge) * Math.sin(tilt);
    const front = lerp(a[2], b[2], t),
      aft = lerp(a[3], b[3], t);
    const chord = (z - front) / (aft - front);
    if (chord < -0.05 || chord > 1.04) continue;
    const leading = chord < 0.5,
      seal = leading ? frontSeal : flapSeal;
    const weight =
      smoothstep((leading ? -1 : 1) * (chord - seal), -0.012, 0.019) *
      smoothstep(span, start, start + 0.26) *
      (1 - smoothstep(span, tip - 0.19, tip - 0.045));
    if (!weight) continue;
    // Keep the hinge continuous across the fold. The outer aileron
    // droops less than the inboard flap on final.
    const angle = leading ? (landing ? -23 : -12) : landing ? 41 - 12 * smoothstep(span, hinge, hinge + 0.28) : 26;
    const r = (weight * angle * Math.PI) / 180;
    const pivot = lerp(front, aft, seal),
      dz = z - pivot,
      dy = y - camber;
    result.setY(i, camber + dy * Math.cos(r) - dz * Math.sin(r));
    result.setZ(i, pivot + dy * Math.sin(r) + dz * Math.cos(r));
  }
  return result;
}
export function articulate(mesh, sections) {
  const g = mesh.geometry;
  const poses = [false, true].map((landing) => deflect(g.attributes.position, sections, landing));
  g.morphAttributes.position = poses;
  g.morphAttributes.normal = poses.map((p) => {
    const ref = new T.BufferGeometry();
    ref.setAttribute('position', p);
    ref.setIndex(g.index);
    ref.computeVertexNormals();
    return ref.attributes.normal;
  });
  mesh.updateMorphTargets();
  mesh.userData.flaps = true;
  return mesh;
}
