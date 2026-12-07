// Repeated architectural components share geometry, shader programs and draw calls.
export function construction(T, scene) {
  const unitBox = new T.BoxGeometry(1, 1, 1);
  const round = new T.CylinderGeometry(0.5, 0.5, 1, 10);
  const parts = new Map();
  const dummy = new T.Object3D(),
    up = new T.Vector3(0, 1, 0);
  const v = new T.Vector3(),
    end = new T.Vector3();
  const matte = new T.MeshStandardMaterial({ roughness: 0.82 });
  const steel = new T.MeshStandardMaterial({ roughness: 0.52, metalness: 0.46 });
  function add(geo, mat, color, position, scale, rotation) {
    dummy.position.fromArray(position);
    dummy.quaternion.identity();
    if (rotation?.isQuaternion) dummy.quaternion.copy(rotation);
    else if (rotation) dummy.rotation.set(...rotation);
    dummy.scale.fromArray(scale);
    dummy.updateMatrix();
    if (!parts.has(mat)) parts.set(mat, new Map());
    const meshes = parts.get(mat);
    if (!meshes.has(geo)) meshes.set(geo, []);
    meshes.get(geo).push([dummy.matrix.clone(), new T.Color(color)]);
  }
  function box(p, s, c, m = matte, r) {
    add(unitBox, m, c, p, s, r);
  }
  function beam(a, b, d, c, m = steel) {
    v.fromArray(a);
    end.fromArray(b);
    const length = v.distanceTo(end);
    const q = new T.Quaternion().setFromUnitVectors(up, end.sub(v).normalize());
    add(round, m, c, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [d, length, d], q);
  }
  function finish() {
    for (const [mat, groups] of parts)
      for (const [geo, items] of groups) {
        const mesh = new T.InstancedMesh(geo, mat, items.length);
        items.forEach(([matrix, color], i) => {
          mesh.setMatrixAt(i, matrix);
          mesh.setColorAt(i, color);
        });
        mesh.castShadow = mat.isMeshStandardMaterial && !mat.userData.unshadowed;
        mesh.receiveShadow = mat.isMeshStandardMaterial;
        scene.add(mesh);
      }
    parts.clear();
  }
  return { box, beam, add, finish, matte, steel, round, unitBox };
}

export function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function graphic(T, width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
