import * as T from 'three'

export function kit(scene) {
  const palette = new Map(),
    tubes = new Map()
  const cube = new T.BoxGeometry(),
    quad = new T.PlaneGeometry()
  const sphere = new T.SphereGeometry(1, 9, 6),
    up = new T.Vector3(0, 1, 0)
  function mat(color, roughness = 0.64, metalness = 0, emissiveIntensity = 0) {
    const key = [color?.isColor ? color.getHex() : color, roughness, metalness, emissiveIntensity].join()
    if (!palette.has(key)) {
      const m = new T.MeshStandardMaterial({ color, roughness, metalness, emissive: color, emissiveIntensity })
      palette.set(key, m)
    }
    return palette.get(key)
  }
  function geom(g, material, parent = scene) {
    const mesh = new T.Mesh(g, material?.isMaterial || Array.isArray(material) ? material : mat(material))
    parent.add(mesh)
    return mesh
  }
  function shape(g, x, y, z, w, h, d, m, p) {
    const mesh = geom(g, m, p)
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, d)
    return mesh
  }
  function cylinder(x, y, z, rt, rb, h, m, p, n = 12) {
    const r = Math.max(rt, rb, 0.00001)
    const key = [(rt / r).toFixed(4), (rb / r).toFixed(4), n].join()
    if (!tubes.has(key)) tubes.set(key, new T.CylinderGeometry(rt / r, rb / r, 1, n))
    return shape(tubes.get(key), x, y, z, r, h, r, m, p)
  }
  function beam(a, b, r, m, p, n = 8) {
    const dir = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const ob = cylinder((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r, r, dir.length(), m, p, n)
    ob.quaternion.setFromUnitVectors(up, dir.normalize())
    return ob
  }
  function canvas(w, h, paint) {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    paint(c.getContext('2d'), w, h)
    const tex = new T.CanvasTexture(c)
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = 4
    return tex
  }
  const fuzzy = canvas(96, 96, (g) => {
    const gradient = g.createRadialGradient(48, 48, 0, 48, 48, 48)
    for (let i = 0; i <= 16; i++) gradient.addColorStop(i / 16, 'rgba(255,255,255,' + Math.pow(1 - i / 16, 4) + ')')
    g.fillStyle = gradient
    g.fillRect(0, 0, 96, 96)
  })
  function glow(x, y, z, size, color, opacity = 0.35, parent = scene) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({ map: fuzzy, color, opacity, blending: T.AdditiveBlending, depthWrite: false })
    )
    sprite.scale.setScalar(size)
    sprite.position.set(x, y, z)
    parent.add(sprite)
    return sprite
  }
  function group(parent = scene, dynamic = false) {
    const g = new T.Group()
    g.userData.dynamic = dynamic
    parent.add(g)
    return g
  }
  return {
    scene,
    mat,
    geom,
    cylinder,
    beam,
    group,
    canvas,
    glow,
    updates: [],
    box: (...args) => shape(cube, ...args),
    plane: (x, y, z, w, h, m, p) => shape(quad, x, y, z, w, h, 1, m, p),
    ball: (...args) => shape(sphere, ...args)
  }
}

// Bake rigid pieces in the space of their nearest moving parent. A vertex
// stores its finish so paint, chrome and light bulbs share a draw call.
export function batch(scene) {
  scene.updateMatrixWorld()
  const cache = new Map()
  function combine(root) {
    const batches = new Map(),
      inv = root.matrixWorld.clone().invert()
    function collect(o) {
      if (o !== root && o.userData.dynamic) {
        if (o.children.length) combine(o)
        return
      }
      const m = o.material
      if (
        o !== root &&
        o.isMesh &&
        !o.isInstancedMesh &&
        o.visible &&
        m?.isMaterial &&
        !m.transparent &&
        !m.isShaderMaterial &&
        !o.children.length
      ) {
        let material = m
        if (
          m.type === 'MeshStandardMaterial' &&
          !m.map &&
          !m.bumpMap &&
          !m.normalMap &&
          !m.emissiveMap &&
          !m.alphaMap &&
          !m.polygonOffset &&
          m.onBeforeCompile === T.Material.prototype.onBeforeCompile &&
          !m.userData.finish
        ) {
          const key = m.clippingPlanes ?? m.side
          if (!cache.has(key)) {
            const shared = new T.MeshStandardMaterial({ vertexColors: true, side: m.side })
            shared.userData.packed = true
            shared.clippingPlanes = m.clippingPlanes
            cache.set(key, shared)
          }
          material = cache.get(key)
        }
        if (!batches.has(material)) batches.set(material, [])
        batches.get(material).push(o)
      }
      for (const c of [...o.children]) collect(c)
    }
    collect(root)
    for (const [material, pieces] of batches) {
      const packed = material.userData.packed
      if (pieces.length === 1 && !packed) continue
      let nv = 0,
        ni = 0
      for (const o of pieces) {
        nv += o.geometry.attributes.position.count
        ni += o.geometry.index?.count ?? o.geometry.attributes.position.count
      }
      const g = new T.BufferGeometry()
      function attribute(name, n) {
        const a = new T.BufferAttribute(new Float32Array(nv * n), n)
        g.setAttribute(name, a)
        return a
      }
      const pos = attribute('position', 3),
        norm = attribute('normal', 3),
        uv = attribute('uv', 2)
      const color = material.vertexColors && attribute('color', 3),
        em = packed && attribute('radiance', 3),
        rm = packed && attribute('finish', 2)
      const index = new T.BufferAttribute(nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), 1)
      const p = new T.Vector3(),
        matrix = new T.Matrix4(),
        normalMatrix = new T.Matrix3()
      const tint = new T.Color(),
        white = new T.Color(0xffffff)
      let v = 0,
        k = 0
      for (const o of pieces) {
        const m = o.material,
          a = o.geometry.attributes,
          ix = o.geometry.index
        matrix.multiplyMatrices(inv, o.matrixWorld)
        normalMatrix.getNormalMatrix(matrix)
        const reverse = matrix.determinant() < 0
        for (let j = 0; j < (ix?.count ?? a.position.count); j++) {
          const id = reverse ? j + 1 - (j % 3 === 2 ? 1 : (j % 3) * 2) : j
          index.setX(k++, v + (ix ? ix.getX(id) : id))
        }
        for (let j = 0; j < a.position.count; j++, v++) {
          p.fromBufferAttribute(a.position, j).applyMatrix4(matrix)
          pos.setXYZ(v, p.x, p.y, p.z)
          if (a.normal) {
            p.fromBufferAttribute(a.normal, j).applyNormalMatrix(normalMatrix)
            norm.setXYZ(v, p.x, p.y, p.z)
          }
          if (a.uv) uv.setXY(v, a.uv.getX(j), a.uv.getY(j))
          if (color) {
            tint.copy(packed ? m.color : white)
            if (a.color && m.vertexColors) {
              tint.r *= a.color.getX(j)
              tint.g *= a.color.getY(j)
              tint.b *= a.color.getZ(j)
            }
            color.setXYZ(v, tint.r, tint.g, tint.b)
          }
          if (packed) {
            const scale = m.emissiveIntensity
            em.setXYZ(v, m.emissive.r * scale, m.emissive.g * scale, m.emissive.b * scale)
            rm.setXY(v, m.roughness, m.metalness)
          }
        }
        o.removeFromParent()
      }
      g.setIndex(index)
      root.add(new T.Mesh(g, material))
    }
  }
  combine(scene)
}
