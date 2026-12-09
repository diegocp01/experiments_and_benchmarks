import * as THREE from 'three';

// The bikes circle the forecourt and cross from the sidewalk onto the crowned
// lane. Their half-metre lookup cells hold only the upward-facing pavement
// triangles below them, including the narrow faces on the curb's rounded rim.
const bikePavement = { x0: -18, x1: 6, z0: -24, z1: 12, cellsPerMetre: 2 };
const pavementColumns = (bikePavement.x1 - bikePavement.x0) * bikePavement.cellsPerMetre;
const pavementRows = (bikePavement.z1 - bikePavement.z0) * bikePavement.cellsPerMetre;
const pavementColumn = x => Math.floor((x - bikePavement.x0) * bikePavement.cellsPerMetre);
const pavementRow = z => Math.floor((z - bikePavement.z0) * bikePavement.cellsPerMetre);
let pavementCells, flatHeights, pavementVisit = 0;
const flatTolerance = 1e-8;

// Four clips of a triangle against a square yield at most seven vertices.
// Scratch arrays are shared by indexing and shadow placement, both synchronous.
const clipped = new Float64Array(24), clipWork = new Float64Array(24);
function clipSide(input, count, output, axis, edge, sign) {
  if (!count) return 0;
  let size = 0, previous = 3 * (count - 1);
  for (let next = 0; next < count * 3; next += 3) {
    const from = sign * (input[previous + axis] - edge), to = sign * (input[next + axis] - edge);
    if ((from < 0 && to > 0) || (from > 0 && to < 0)) {
      const t = from / (from - to);
      for (let j = 0; j < 3; j++) output[size++] = input[previous + j] + (input[next + j] - input[previous + j]) * t;
    }
    if (to >= 0) for (let j = 0; j < 3; j++) output[size++] = input[next + j];
    previous = next;
  }
  return size / 3;
}
function clipRectangle(x0, x1, z0, z1) {
  let n = clipSide(clipped, 3, clipWork, 0, x0, 1);
  n = clipSide(clipWork, n, clipped, 0, x1, -1);
  n = clipSide(clipped, n, clipWork, 2, z0, 1);
  return clipSide(clipWork, n, clipped, 2, z1, -1);
}
function setVertex(i, x, y, z) {
  clipped[i] = x; clipped[i + 1] = y; clipped[i + 2] = z;
}


export function indexBikePavement(group) {
  pavementCells = Array.from({ length: pavementColumns * pavementRows }, () => []);
  const cells = pavementCells.length, cellWidth = 1 / bikePavement.cellsPerMetre;
  const covered = new Uint8Array(cells), meshCoverage = new Float64Array(cells);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  group.updateWorldMatrix(true, true);
  group.traverse(mesh => {
    if (!mesh.isMesh) return;
    const positions = mesh.geometry.attributes.position, indices = mesh.geometry.index;
    const vertex = (out, i) => out.fromBufferAttribute(positions, indices ? indices.getX(i) : i).applyMatrix4(mesh.matrixWorld);
    meshCoverage.fill(0);
    const count = indices ? indices.count : positions.count;
    for (let i = 0; i < count; i += 3) {
      vertex(a, i); vertex(b, i + 1); vertex(c, i + 2);
      const bx = b.x - a.x, bz = b.z - a.z, cx = c.x - a.x, cz = c.z - a.z;
      const determinant = bx * cz - bz * cx;
      if (determinant >= -1e-12) continue;
      const left = Math.max(0, pavementColumn(Math.min(a.x, b.x, c.x)));
      const right = Math.min(pavementColumns - 1, pavementColumn(Math.max(a.x, b.x, c.x)));
      const first = Math.max(0, pavementRow(Math.min(a.z, b.z, c.z)));
      const last = Math.min(pavementRows - 1, pavementRow(Math.max(a.z, b.z, c.z)));
      if (left > right || first > last) continue;
      const triangle = {
        x: a.x, z: a.z, y: a.y, bx, bz, cx, cz, by: b.y - a.y, cy: c.y - a.y, visited: 0,
        minX: Math.min(a.x, b.x, c.x), maxX: Math.max(a.x, b.x, c.x),
        minZ: Math.min(a.z, b.z, c.z), maxZ: Math.max(a.z, b.z, c.z),
        ux: cz / determinant, uz: -cx / determinant, vx: -bz / determinant, vz: bx / determinant,
      };
      for (let row = first; row <= last; row++) {
        for (let col = left; col <= right; col++) {
          const x0 = bikePavement.x0 + cellWidth * col, z0 = bikePavement.z0 + cellWidth * row;
          setVertex(0, a.x, a.y, a.z); setVertex(3, b.x, b.y, b.z); setVertex(6, c.x, c.y, c.z);
          const n = clipRectangle(x0, x0 + cellWidth, z0, z0 + cellWidth);
          if (!n) continue;
          const cell = row * pavementColumns + col;
          pavementCells[cell].push(triangle);
          for (let j = 3; j + 3 < n * 3; j += 3) {
            const abx = clipped[j] - clipped[0], abz = clipped[j + 2] - clipped[2];
            const acx = clipped[j + 3] - clipped[0], acz = clipped[j + 5] - clipped[2];
            meshCoverage[cell] += (abz * acx - abx * acz) * 0.5;
          }
        }
      }
    }
    // Each paving mesh is a single-valued height field over its footprint.
    // Require full coverage by one mesh so overlapping slabs cannot mask a gap.
    for (let i = 0; i < cells; i++) if (meshCoverage[i] >= cellWidth * cellWidth - 1e-12) covered[i] = 1;
  });
  flatHeights = new Float64Array(cells).fill(NaN);
  for (let i = 0; i < cells; i++) {
    const faces = pavementCells[i];
    if (!covered[i] || !faces.length) continue;
    const height = faces[0].y;
    if (faces.every(f => Math.abs(f.y - height) <= flatTolerance && Math.abs(f.by) <= flatTolerance && Math.abs(f.cy) <= flatTolerance)) flatHeights[i] = height;
  }
}

// Highest solid pavement in world metres. buildGround initializes the index.
// The route and its wheel footprints lie inside x [-18, 6), z [-24, 12).
export function bikeSurfaceHeight(x, z) {
  const col = pavementColumn(x), row = pavementRow(z);
  if (!pavementCells || !(col >= 0 && col < pavementColumns && row >= 0 && row < pavementRows)) return NaN;
  const candidates = pavementCells[row * pavementColumns + col];
  let height = -Infinity;
  for (const face of candidates) {
    const dx = x - face.x, dz = z - face.z;
    const u = face.ux * dx + face.uz * dz, v = face.vx * dx + face.vz * dz;
    if (u >= -1e-8 && v >= -1e-8 && u + v <= 1 + 1e-8) {
      // Treat shared edges as closed so a tread reaching the lip can support weight.
      height = Math.max(height, face.y + u * face.by + v * face.cy);
    }
  }
  return height === -Infinity ? NaN : height;
}


// Unique candidate faces whose XZ bounds intersect the wheel footprint. The
// caller owns the output array, so repeated tyre solves produce no allocations.
export function bikePavementFaces(x, z, radius, out) {
  out.length = 0;
  if (!pavementCells || !(radius >= 0)) return out;
  const x0 = x - radius, x1 = x + radius, z0 = z - radius, z1 = z + radius;
  const left = Math.max(0, pavementColumn(x0)), right = Math.min(pavementColumns - 1, pavementColumn(x1));
  const first = Math.max(0, pavementRow(z0)), last = Math.min(pavementRows - 1, pavementRow(z1));
  const visit = ++pavementVisit;
  for (let row = first; row <= last; row++) for (let col = left; col <= right; col++) {
    for (const f of pavementCells[row * pavementColumns + col]) {
      if (f.visited === visit) continue;
      f.visited = visit;
      if (f.minX <= x1 && f.maxX >= x0 && f.minZ <= z1 && f.maxZ >= z0) out.push(f);
    }
  }
  return out;
}

// Conservative fast path for a disk of any radius. Its enclosing square has
// to fit entirely in cells whose complete pavement is level at the same height.
export function bikeFlatHeight(x, z, radius) {
  if (!flatHeights || !(radius >= 0)) return NaN;
  const left = pavementColumn(x - radius), right = pavementColumn(x + radius);
  const first = pavementRow(z - radius), last = pavementRow(z + radius);
  if (!(left >= 0 && right < pavementColumns && first >= 0 && last < pavementRows)) return NaN;
  const height = flatHeights[first * pavementColumns + left];
  if (!Number.isFinite(height)) return NaN;
  for (let row = first; row <= last; row++) for (let col = left; col <= right; col++) {
    if (!(Math.abs(flatHeights[row * pavementColumns + col] - height) <= flatTolerance)) return NaN;
  }
  return height;
}

const shadowBuffers = new WeakMap();
const shadowOffset = 0.00065;
function shadowGeometry(mesh) {
  let state = shadowBuffers.get(mesh);
  if (!state) {
    const geometry = new THREE.BufferGeometry();
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
    state = { plane: mesh.geometry, geometry, capacity: 0, count: 0 };
    shadowBuffers.set(mesh, state);
  }
  state.count = 0;
  return state;
}
function reserveVertices(state, extra) {
  if (state.count + extra <= state.capacity) return;
  const capacity = Math.max(96, state.capacity * 2, state.count + extra);
  const previous = state.geometry.attributes;
  const positions = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const uv = new THREE.BufferAttribute(new Float32Array(capacity * 2), 2).setUsage(THREE.DynamicDrawUsage);
  if (state.capacity) {
    positions.array.set(previous.position.array); uv.array.set(previous.uv.array);
    state.geometry.dispose();
  }
  state.geometry.setAttribute('position', positions); state.geometry.setAttribute('uv', uv);
  state.capacity = capacity;
}

// The shared flat quad suffices on level pavement. At a curb, project its
// footprint onto the receiver triangles, preserving separate levels and rims.
// The owning contact group uses world coordinates and a unit-height scale.
export function placeBikeShadow(mesh, x, z, yaw) {
  const length = mesh.scale.x, width = mesh.scale.z, radius = Math.hypot(length, width) * 0.5;
  const level = bikeFlatHeight(x, z, radius);
  mesh.rotation.y = yaw;
  if (Number.isFinite(level)) {
    const state = shadowBuffers.get(mesh);
    if (state) mesh.geometry = state.plane;
    mesh.position.set(x, level + shadowOffset, z);
    return;
  }
  const state = shadowGeometry(mesh);
  const center = bikeSurfaceHeight(x, z);
  mesh.geometry = state.geometry;
  mesh.position.set(x, (Number.isFinite(center) ? center : 0) + shadowOffset, z);
  if (!pavementCells || !(length > 0 && width > 0 && Number.isFinite(center))) {
    state.geometry.setDrawRange(0, 0); return;
  }
  const cosine = Math.cos(yaw), sine = Math.sin(yaw);
  const extentX = 0.5 * (Math.abs(cosine) * length + Math.abs(sine) * width);
  const extentZ = 0.5 * (Math.abs(sine) * length + Math.abs(cosine) * width);
  const left = Math.max(0, pavementColumn(x - extentX)), right = Math.min(pavementColumns - 1, pavementColumn(x + extentX));
  const first = Math.max(0, pavementRow(z - extentZ)), last = Math.min(pavementRows - 1, pavementRow(z + extentZ));
  const visit = ++pavementVisit;
  const vertex = (offset, dx, y, dz) => setVertex(offset, (cosine * dx - sine * dz) / length, y - center, (sine * dx + cosine * dz) / width);
  for (let row = first; row <= last; row++) for (let col = left; col <= right; col++) {
    for (const face of pavementCells[row * pavementColumns + col]) {
      if (face.visited === visit) continue;
      face.visited = visit;
      const dx = face.x - x, dz = face.z - z;
      vertex(0, dx, face.y, dz);
      vertex(3, dx + face.bx, face.y + face.by, dz + face.bz);
      vertex(6, dx + face.cx, face.y + face.cy, dz + face.cz);
      const n = clipRectangle(-0.5, 0.5, -0.5, 0.5);
      if (n < 3) continue;
      reserveVertices(state, (n - 2) * 3);
      const { position, uv } = state.geometry.attributes;
      for (let j = 1; j < n - 1; j++) for (let corner = 0; corner < 3; corner++) {
        const k = corner === 0 ? 0 : (j + corner - 1) * 3;
        position.setXYZ(state.count, clipped[k], clipped[k + 1], clipped[k + 2]);
        uv.setXY(state.count++, clipped[k] + 0.5, 0.5 - clipped[k + 2]);
      }
    }
  }
  if (state.capacity) {
    for (const [name, size] of [['position', 3], ['uv', 2]]) {
      const attribute = state.geometry.attributes[name];
      attribute.clearUpdateRanges(); attribute.addUpdateRange(0, state.count * size); attribute.needsUpdate = true;
    }
  }
  state.geometry.setDrawRange(0, state.count);
}
