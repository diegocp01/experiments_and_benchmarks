import * as THREE from 'three'

// A convoy travels past the cut face, then comes back into view from the
// opposite side. Delayed starts create gaps that close again while braking.
const routeLength = 74
const lamps = [-15, -5.4, 5.4, 15]

function distanceAlongRoute(t, delay) {
  const elapsed = (t + 14.6 - delay) % 30
  const runTime = 15.8
  const ramp = 3.2
  const speed = routeLength / (runTime - ramp)
  if (elapsed >= runTime) return 0
  if (elapsed < ramp) return (speed * elapsed ** 2) / (2 * ramp)
  if (elapsed > runTime - ramp) return routeLength - (speed * (runTime - elapsed) ** 2) / (2 * ramp)
  return speed * (elapsed - ramp / 2)
}

function pavement(positions, signalColor) {
  return new THREE.ShaderMaterial({
    uniforms: { cars: { value: positions }, signalColor: { value: signalColor } },
    vertexShader: `
      varying vec3 world;
      void main() {
        world = (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
      }`,
    fragmentShader: `
      varying vec3 world;
      uniform vec4 cars[${positions.length}];
      uniform vec3 signalColor;
      float hash(vec2 p) {
        vec3 h = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        h += dot(h, h.yzx + 33.33);
        return fract((h.x + h.y)*h.z);
      }
      float field(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      float line(float d,float radius) {
        return clamp(.5+(radius-abs(d))/max(.004,fwidth(d)),0.,1.);
      }
      float repeatAt(float x,float period) {
        return abs(mod(x+period*.5,period)-period*.5);
      }
      // Stretch the specular lobe toward the eye, with a granular breakup
      // from the aggregate in the asphalt.
      float glint(vec2 d, vec2 toEye, float width, float falloff) {
        float u = dot(d,toEye), v = dot(d,vec2(-toEye.y,toEye.x));
        float lobe = width / (width + v*v);
        return max(0.,1.-abs(u)*falloff)*smoothstep(-.16,.25,u)*lobe*lobe;
      }
      void main() {
        vec2 p = world.xz;
        float x = p.x, z = p.y;
        bool walk = abs(z)>4.;
        float pixelSize = length(fwidth(p));
        float grit = mix(field(p*52.),.5,smoothstep(.012,.068,pixelSize));
        float ripple = mix(field(p*vec2(7.,18.)),.5,.68*smoothstep(.055,.25,pixelSize));
        float grain = mix(grit,ripple,.4);
        float wet = .25 + smoothstep(.3,.67,field(p*.68)*.66 + .34*field(p*4.3));
        vec3 v = normalize(cameraPosition-world);
        vec2 toEye = normalize(v.xz + .00001);
        vec2 r = p + (grain - .5)*.28;
        vec3 glow = vec3(.36,.52,.76);
        vec3 spec = vec3(0.);
        vec3 amber = vec3(1.,.44,.118);
        for(int i=0;i<4;i++) {
          float lx = i==0 ? -15. : i==1 ? -5.4 : i==2 ? 5.4 : 15.;
          for(int j=0;j<2;j++) {
            vec2 l = vec2(lx, j==0 ? 3.5 : -3.5);
            vec2 d = p-l;
            glow += amber*2.8 / (1. + dot(d,d)*.2);
            spec += amber*1.6*glint(r-l,toEye,.16,.105);
          }
        }
        for(int j=0;j<2;j++) {
          vec2 l = vec2(2.72,2.) * (j==0 ? 1. : -1.);
          spec += signalColor*.64*glint(r-l, toEye,.077,.22);
        }
        // Diffuse reflections from shop windows across the water film.
        float shopX = r.x - (z+7.) * toEye.x / max(.08,toEye.y);
        float pane = field(vec2(shopX*1.3,8.4));
        vec3 shop = mix(amber,vec3(.18,.66,1.),step(.62,hash(vec2(floor(shopX*.32),4.))));
        spec += shop*pane*pane*.55*smoothstep(.12,.76,toEye.y)*step(abs(shopX),24.);
        float occlusion = 1.;
        for(int i=0;i<${positions.length};i++) {
          vec4 car = cars[i];
          // A beam can reach the cut face before its source is visible.
          if(abs(car.x)>32.+car.z) continue;
          vec2 local = p-car.xy;
          float dir = sign(car.y);
          float gap = length(max(vec2(0.),abs(local)-vec2(car.z,car.w)+.12));
          float reach = 1.-smoothstep(3.,8.,gap);
          occlusion *= 1.-.92*reach / (1.+gap*gap*4.);
          float forward = local.x*dir-car.z;
          float behind = -local.x*dir-car.z;
          if(forward>0. && forward<8.) {
            float cone = abs(abs(local.y)-car.w*.72)/(forward*.3+.1);
            glow += vec3(3.8,5.6,7.2) * pow(1.-forward*.125,2.)/(1.+cone*cone);
          }
          if(behind>0.) glow += vec3(3.,.013,.012)*reach / (1.+behind*behind+local.y*local.y);
          for(int j=0;j<2;j++) {
            vec2 light = car.xy + vec2(car.z*dir,car.w*(j==0 ? .75 : -.75));
            spec += vec3(1.3,1.9,2.6)*glint(r-light,toEye,.054,.38);
            light.x -= 2.*car.z*dir;
            spec += vec3(1.6,.024,.015)*glint(r-light,toEye,.062,.36);
          }
        }
        vec3 base;
        if(walk) {
          vec2 tiles = vec2(x,(abs(z)-4.2));
          float tile = hash(floor(tiles/1.5));
          float joint = max(line(repeatAt(tiles.x,1.5),.012),line(repeatAt(tiles.y,1.5),.012));
          base = vec3(.095,.089,.079) * (.82 + .29*tile) * (1.-.77*joint);
          glow += amber*max(0.,-z-4.)*.5*step(-8.,z);
          wet *= .36;
        } else {
          float white = line(x,1.96)*line(repeatAt(z,.82),.235);
          white += line(x+3.22*sign(z),.16)*line(abs(z)-2.,1.8);
          float doubleStripe = line(abs(z)-.105,.058) * step(2.4,abs(x));
          float chipped = smoothstep(.13,.45,grain);
          base = vec3(.027,.03,.035) + chipped * (vec3(.41,.39,.31)*white +
                                                   vec3(.6,.32,.018)*doubleStripe);
          occlusion *= 1.-.72*smoothstep(3.64,4.,abs(z));
        }
        float grazing = clamp(1.12-v.y,.07,1.);
        vec3 color = base * glow * (.8+.4*grain) + spec * wet * grazing * grain*grain*2.4;
        gl_FragColor = vec4(color * occlusion,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
}

function label(ctx, text, bg, ink, aspect, brightness = 1) {
  const map = ctx.canvas(Math.round(96 * aspect), 96, (g, w, h) => {
    g.fillStyle = bg
    g.fillRect(0, 0, w, h)
    g.textAlign = 'center'
    g.fillStyle = ink
    g.font = 'bold 78px Helvetica, Arial'
    g.fillText(text, w / 2, 75, w * 0.93)
  })
  return new THREE.MeshBasicMaterial({ map, color: new THREE.Color(brightness, brightness, brightness) })
}

// Seating, passengers, interior lighting and faint reflected buildings in a
// single atlas. Each side window is mapped to a different section.
function busInterior(ctx) {
  const map = ctx.canvas(1440, 192, (g, w, h) => {
    const gradient = g.createLinearGradient(0, 0, 0, h)
    gradient.addColorStop(0, '#293639')
    gradient.addColorStop(0.24, '#997954')
    gradient.addColorStop(0.38, '#62676a')
    gradient.addColorStop(1, '#21344a')
    g.fillStyle = gradient
    g.fillRect(0, 0, w, h)
    function ellipse(x, y, rx, ry, fill) {
      g.fillStyle = fill
      g.beginPath()
      g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
      g.fill()
    }
    for (let j = 0; j < 9; j++) {
      const x = 160 * j
      g.fillStyle = '#3d424b'
      g.fillRect(x + 71, 68, 11, 81)
      g.fillStyle = '#cf9863'
      g.fillRect(x + 27, 30, 91, 2)
      g.fillStyle = '#dad69a'
      g.fillRect(x, 46, 160, 5)
      g.fillRect(x + 25, 46, 3, h)
      g.fillStyle = '#2b4155'
      g.beginPath()
      g.roundRect(x + 107, 151, 36, 74, 15)
      g.fill()
      if (j !== 1 && j !== 6) {
        const px = x + 74 + Math.sin(j * 4.88) * 33,
          py = 126 + Math.cos(j * 2.91) * 9
        const face = ['#6c4a3b', '#93624b', '#573933', '#503732'][j % 4]
        const jacket = ['#382333', '#172238', '#763722', '#413f4a'][j % 4]
        ellipse(px + 6, py + 51, 26, 34, jacket)
        ellipse(px, py, 18, 22, face)
        ellipse(px - 16, py + 1, 5, 6, face)
        ellipse(px + 4, py - 9, 19, 13, '#261e20')
        ellipse(px + 13, py + 1, 8, j % 2 ? 14 : 29, '#261e20')
      }
      const glaze = g.createLinearGradient(x, 0, x + 160, 8)
      glaze.addColorStop(0, 'rgba(125,178,245,.15)')
      glaze.addColorStop(0.29, 'rgba(46,39,35,.1)')
      glaze.addColorStop(0.32, 'rgba(207,154,93,.2)')
      glaze.addColorStop(1, 'rgba(35,51,71,.25)')
      g.fillStyle = glaze
      g.fillRect(x, 0, 160, h)
    }
  })
  return new THREE.MeshStandardMaterial({
    map,
    roughness: 0.23,
    metalness: 0.26,
    emissive: 0xffffff,
    emissiveMap: map,
    emissiveIntensity: 0.51
  })
}

// Sweep a series of chamfered cross-sections along the vehicle's length.
// Rows contain [x, bottom, top, width at bottom, width at top, chamfer].
function coachwork(rows) {
  const pos = [],
    tris = []
  for (const [x, b, t, w, r, a] of rows) {
    const ring = [
      [b, -w + a],
      [b, w - a],
      [b + a, w],
      [t - a, r],
      [t, r - a],
      [t, -r + a],
      [t - a, -r],
      [b + a, -w]
    ]
    const start = pos.length / 3
    for (const [y, z] of ring) pos.push(x, y, z)
    if (start) {
      for (let j = 0; j < 8; j++) {
        const c = start + j,
          n = start + ((j + 1) % 8)
        tris.push(c - 8, c, n, n, n - 8, c - 8)
      }
    }
  }
  const end = pos.length / 3 - 8
  for (let j = 1; j < 7; j++) tris.push(0, j, j + 1, end, end + j + 1, end + j)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geometry.setIndex(tris)
  geometry.computeVertexNormals()
  return geometry
}

function buildVehicles(ctx) {
  const { box, ball, cylinder, beam, geom, group, mat, scene, plane, updates } = ctx
  const headlights = mat(0xd3efff, 0.24, 0, 6)
  const tail = mat(0xff140c, 0.24, 0, 4)
  const amber = mat(0xff9112, 0.24, 0, 3)
  const chrome = mat(0xbcc9d5, 0.21, 0.65)
  const rubber = mat(0x0c1016, 0.71)
  const glass = mat(0x293748, 0.1, 0.64)
  const topLight = label(ctx, 'TAXI', '#fff0bb', '#20151b', 4.3, 2)
  const emblem = label(ctx, 'Ⓣ   NYC', '#efa70b', '#21171c', 2.4, 0.69)
  const busGlass = busInterior(ctx)
  const plate = label(ctx, 'NYC • 471', '#ddaa33', '#121b2d', 2.7)
  const positions = [],
    rims = []
  const clip = [new THREE.Plane(new THREE.Vector3(1, 0, 0), 24), new THREE.Plane(new THREE.Vector3(-1, 0, 0), 24)]
  const clipped = new Map()

  function addVehicle(direction, stop, delay, color, type) {
    const bus = type === 'bus',
      suv = type === 'suv',
      taxi = type === 'cab'
    const g = group(scene, true)
    const paint = mat(color, 0.23, 0.26)
    const w = bus ? 1.19 : 0.91
    const l = bus ? 4.76 : 2.22
    const wr = bus ? 0.49 : 0.35
    const pos = new THREE.Vector4(0, direction * 1.91, l, w)
    const roof = suv ? 1.7 : 1.45
    const back = suv ? -1.74 : -1.04
    const deck = suv ? 1.03 : 0.92
    const electric = bus && direction === 1
    const route =
      bus &&
      label(
        ctx,
        electric ? 'Electric      7054' : 'City Transit      8432',
        electric ? '#216e78' : '#143466',
        '#f8f6df',
        9
      )

    if (bus) {
      geom(
        coachwork([
          [-l, 0.26, 2.89, 1.08, 1.08, 0.13],
          [-4.63, 0.22, 3, 1.19, 1.19, 0.15],
          [4.54, 0.22, 3, 1.19, 1.19, 0.15],
          [l, 0.3, 2.87, 1.09, 1.09, 0.14]
        ]),
        paint,
        g
      )
      box(0, 1.08, 0, 9.32, 0.36, 2.4, mat(electric ? 0x258892 : 0x1759a8, 0.25, 0.22), g)
      box(0, 0.8, 0, 9.35, 0.1, 2.401, mat(0x6acbe1, 0.26, 0.21), g)
      box(0, 1.99, 0, 9.27, 1.31, 2.4, rubber, g)
      box(l, 1.69, 0, 0.04, 1.35, 2.06, glass, g)
      box(l + 0.026, 1.69, 0, 0.03, 1.33, 0.026, rubber, g)
      box(-l, 1.96, 0, 0.03, 0.91, 1.87, glass, g)
      const busNumber = label(ctx, electric ? 'M6  •  UPTOWN' : 'M6  •  DOWNTOWN', '#100e0e', '#ffb429', 6.1, 2.9)
      plane(l + 0.023, 2.59, 0, 2.06, 0.38, busNumber, g).rotation.y = Math.PI / 2
      box(-0.53, 3.1, 0, 4.6, 0.27, 1.68, mat(0x768398, 0.48, 0.18), g)
      for (let j = 0; j < 3; j++) cylinder(0.48 - j * 1.06, 3.25, 0, 0.43, 0.43, 0.037, rubber, g, 18)
      for (let j = 0; j < 10; j++)
        box(-0.59, 3.277, (j - 4.5) * 0.085, 3.43, 0.013, 0.026, mat(0x555965, 0.56, 0.42), g)
      for (let j = 0; j < 8; j++) box(-l, 0.78 + j * 0.075, 0, 0.042, 0.033, 1.39, rubber, g)
    } else {
      geom(
        coachwork([
          [-l, 0.37, deck - 0.19, 0.71, 0.77, 0.085],
          [-2.15, 0.25, deck - 0.055, 0.83, 0.88, 0.12],
          [-1.73, 0.22, deck, 0.9, 0.92, 0.124],
          [1.27, 0.22, deck - 0.03, 0.91, 0.925, 0.12],
          [2.07, 0.24, deck - 0.15, 0.875, 0.87, 0.096],
          [l, 0.33, deck - 0.25, 0.75, 0.76, 0.08]
        ]),
        paint,
        g
      )
      const tailBase = suv ? -2.06 : -1.69
      geom(
        coachwork([
          [tailBase, deck - 0.09, deck, 0.75, 0.76, 0.032],
          [back, deck - 0.05, roof - 0.09, 0.83, 0.676, 0.052],
          [-0.35, deck - 0.05, roof, 0.848, 0.68, 0.065],
          [0.42, deck - 0.06, roof - 0.068, 0.814, 0.66, 0.056],
          [1.15, deck - 0.11, deck - 0.025, 0.745, 0.76, 0.032]
        ]),
        glass,
        g
      )
      geom(
        coachwork([
          [back - 0.04, roof - 0.16, roof - 0.084, 0.665, 0.66, 0.029],
          [back + 0.2, roof - 0.106, roof - 0.012, 0.685, 0.674, 0.035],
          [-0.35, roof - 0.064, roof + 0.036, 0.687, 0.675, 0.038],
          [0.23, roof - 0.098, roof - 0.014, 0.678, 0.67, 0.034],
          [0.44, roof - 0.134, roof - 0.06, 0.647, 0.652, 0.026]
        ]),
        paint,
        g
      )
      if (taxi) {
        box(-0.3, roof + 0.15, 0, 0.96, 0.24, 0.3, rubber, g)
        box(-0.3, roof + 0.274, 0, 1, 0.026, 0.33, mat(0xffe49b, 0.3, 0, 0.75), g)
      }
    }
    for (const s of [-1, 1]) {
      const ry = s < 0 ? Math.PI : 0
      for (const x of bus ? [-2.93, 2.7] : [-1.41, 1.4]) {
        for (const [radius, width, offset, m] of [
          [wr * 1.16, 0.025, 0.015, rubber],
          [wr, 0.21, -0.045, rubber],
          [wr * 0.64, 0.035, 0.063, chrome],
          [wr * 0.5, 0.028, 0.084, glass],
          [wr * 0.24, 0.035, 0.1, chrome]
        ])
          cylinder(x, wr + 0.01, s * (w + offset), radius, radius, width, m, g, 20).rotation.x = Math.PI / 2
        rims.push({ pos, dx: x * direction, dz: s * (w + 0.1), radius: wr })
      }
      const ly = bus ? 0.77 : deck - 0.33
      box(l - 0.011, ly, s * w * 0.73, 0.092, 0.125, 0.33, headlights, g).rotation.y = s * 0.18
      box(l - 0.066, ly, s * w * 0.927, 0.075, 0.092, 0.057, amber, g)
      box(-l, ly + 0.065, s * w * 0.72, 0.096, bus ? 0.29 : 0.11, 0.32, tail, g).rotation.y = -s * 0.22
      box(s * l, 0.395, 0, 0.044, 0.18, w * 0.88, rubber, g)
      plane(s * (l + 0.026), 0.386, 0, 0.344, 0.127, plate, g).rotation.y = (s * Math.PI) / 2
      if (bus) {
        plane(0.9, 1.08, s * 1.207, 2.63, 0.29, route, g).rotation.y = ry
        beam([4.48, 2.37, s * 1.14], [4.87, 2.26, s * 1.42], 0.046, rubber, g)
        box(4.86, 2.03, s * 1.44, 0.14, 0.54, 0.18, rubber, g)
        for (let j = 0; j < 9; j++) {
          const x = (j - 4) * 1.015
          if (s === 1 && (j === 3 || j === 8)) {
            box(x, 1.48, s * 1.21, 1.01, 2.15, 0.022, glass, g)
            box(x, 1.42, s * 1.229, 0.049, 2.08, 0.024, rubber, g)
            continue
          }
          const pane = new THREE.PlaneGeometry(0.928, 1.12)
          const uv = pane.attributes.uv
          for (let i = 0; i < 4; i++) uv.setX(i, (j + (s === 1 ? 1 - uv.getX(i) : uv.getX(i))) / 9)
          const window = geom(pane, busGlass, g)
          window.position.set(x, 1.99, s * 1.21)
          window.rotation.y = ry
          box(x, 2.411, s * 1.225, 0.804, 0.025, 0.01, mat(0xffeeb5, 0.5, 0, 1), g)
          box(x, 2.17, s * 1.227, 0.9, 0.03, 0.012, rubber, g)
        }
      } else {
        beam([1.11, deck - 0.03, s * 0.75], [0.412, roof - 0.1, s * 0.647], 0.039, paint, g)
        beam([suv ? -2.02 : -1.6, deck, s * 0.77], [back + 0.032, roof - 0.11, s * 0.66], 0.075, paint, g)
        beam([-0.27, deck - 0.01, s * 0.852], [-0.34, roof - 0.052, s * 0.688], 0.047, rubber, g)
        beam([-1.36, deck - 0.018, s * 0.834], [0.82, deck - 0.02, s * 0.81], 0.018, chrome, g)
        ball(0.72, deck + 0.04, s * 0.941, 0.133, 0.065, 0.122, paint, g)
        box(-0.26, 0.59, s * 0.92, 0.009, 0.48, 0.016, glass, g)
        for (const x of [-1.04, -0.08]) box(x, 0.784, s * 0.923, 0.162, 0.029, 0.033, chrome, g)
        if (taxi) {
          plane(-0.3, roof + 0.151, s * 0.156, 0.885, 0.195, topLight, g).rotation.y = ry
          plane(0.29, 0.605, s * 0.936, 0.67, 0.238, emblem, g).rotation.y = ry
        }
        if (suv) beam([-1.51, roof + 0.005, s * 0.54], [0.19, roof + 0.059, s * 0.54], 0.03, chrome, g)
      }
    }
    box(l, 0.613, 0, 0.046, 0.157, 0.84, chrome, g)
    box(l + 0.021, 0.612, 0, 0.023, 0.113, 0.801, rubber, g)
    g.rotation.y = direction === 1 ? 0 : Math.PI
    g.position.z = pos.y
    g.traverse((mesh) => {
      if (!mesh.material) return
      if (!clipped.has(mesh.material)) {
        const material = mesh.material.clone()
        material.clippingPlanes = clip
        clipped.set(mesh.material, material)
      }
      mesh.material = clipped.get(mesh.material)
    })
    positions.push(pos)
    updates.push((time) => {
      const x = stop + distanceAlongRoute(time, delay)
      pos.x = direction * (x > routeLength / 2 ? x - routeLength : x)
      g.position.x = pos.x
      g.visible = Math.abs(pos.x) < 24 + l + 0.25
    })
  }
  addVehicle(1, -6.07, 0, 0xffad08, 'cab')
  addVehicle(1, -11.73, 0.86, 0x8d1821, 'suv')
  addVehicle(1, -17.21, 1.63, 0xd4d3c8, 'sedan')
  addVehicle(1, -22.68, 2.49, 0x243954, 'sedan')
  addVehicle(1, -28.29, 3.42, 0xffae12, 'cab')
  addVehicle(1, -36.43, 3.81, 0x1057a8, 'bus')
  addVehicle(-1, -5.97, 0.17, 0xffae12, 'cab')
  addVehicle(-1, -14.24, 1.22, 0xb6bfcd, 'bus')
  addVehicle(-1, -22.28, 2, 0x374251, 'suv')
  addVehicle(-1, -28.47, 3.04, 0x939698, 'sedan')

  // Only the spoke pattern needs to turn. Keep these slender pieces in
  // one draw call independent of the otherwise rigid vehicle bodies.
  const spokes = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.028, 1.12, 0.02),
    clipped.get(chrome),
    rims.length * 5
  )
  spokes.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  spokes.frustumCulled = false
  scene.add(spokes)
  const matrix = new THREE.Matrix4(),
    scale = new THREE.Vector3()
  updates.push(() => {
    let n = 0
    for (const { pos, dx, dz, radius } of rims) {
      for (let j = 0; j < 5; j++) {
        matrix.makeRotationZ((j * Math.PI) / 5 - pos.x / radius).scale(scale.set(1, radius, 1))
        matrix.setPosition(pos.x + dx, radius + 0.01, pos.y + dz)
        spokes.setMatrixAt(n++, matrix)
      }
    }
    spokes.instanceMatrix.needsUpdate = true
  })
  return positions
}

function buildCrossing(ctx, signalColor) {
  const { box, beam, cylinder, ball, group, plane, mat, updates, glow } = ctx
  const iron = mat(0x31434a, 0.37, 0.57),
    bronze = mat(0xd79129, 0.42, 0.41)
  const streetName = label(ctx, 'Mercer St', '#133f39', '#ffffff', 5)
  const colors = [0xff1306, 0xffa811, 0x09ffa6]
  const lenses = colors.map((color) => mat(color, 0.27, 0.1, 4).clone())
  const lensGlows = []
  const black = mat(0x131a20, 0.4, 0.16)

  // Both sides share the same display and animate at the phase boundary.
  const walkMap = ctx.canvas(128, 144, (g) => {
    g.fillStyle = '#080405'
    g.fillRect(0, 0, 128, 144)
    g.fillStyle = '#d5efff'
    g.beginPath()
    g.arc(74, 21, 11, 0, Math.PI * 2)
    g.fill()
    g.lineCap = 'round'
    g.lineJoin = 'round'
    g.strokeStyle = '#d5efff'
    for (const [width, pts] of [
      [
        18,
        [
          [65, 43],
          [58, 74]
        ]
      ],
      [
        9,
        [
          [65, 39],
          [42, 52],
          [35, 73]
        ]
      ],
      [
        9,
        [
          [68, 41],
          [81, 57],
          [104, 59]
        ]
      ],
      [
        12,
        [
          [59, 68],
          [69, 94],
          [81, 126]
        ]
      ],
      [
        12,
        [
          [59, 70],
          [54, 97],
          [32, 125]
        ]
      ]
    ]) {
      g.lineWidth = width
      g.beginPath()
      pts.forEach(([x, y]) => g.lineTo(x, y))
      g.stroke()
    }
  })
  const waitMap = ctx.canvas(128, 144, (g) => {
    g.fillStyle = '#080405'
    g.fillRect(0, 0, 128, 144)
    g.fillStyle = '#ff4310'
    g.beginPath()
    g.roundRect(25, 61, 60, 62, 18)
    g.fill()
    for (let i = 0; i < 4; i++) {
      g.beginPath()
      g.roundRect(25 + i * 16, 15 + (i - 2) ** 2 * 4, 12, 52, 6)
      g.fill()
    }
    g.translate(82, 87)
    g.rotate(0.58)
    g.beginPath()
    g.roundRect(-8, -47, 17, 75, 7)
    g.fill()
  })
  const display = new THREE.MeshBasicMaterial({ map: waitMap })
  for (const s of [-1, 1]) {
    const x = 2.72 * s,
      z = 4.33 * s
    cylinder(x, 2.71, z, 0.063, 0.098, 5.1, iron)
    cylinder(x, 0.4, z, 0.16, 0.22, 0.48, iron)
    cylinder(x, 0.225, z, 0.24, 0.24, 0.12, iron)
    for (const y of [0.69, 2.26, 3.5, 4.66, 5.23]) cylinder(x, y, z, 0.115, 0.115, 0.084, iron)
    beam([x, 4.7, z], [x, 4.94, s * 2], 0.057, iron)
    beam([x, 5.19, z], [x, 4.94, s * 2], 0.024, iron)
    cylinder(x, 4.77, s * 2, 0.061, 0.061, 0.33, iron)

    const signal = group()
    signal.position.set(x, 4.04, s * 2)
    signal.rotation.y = -s * 1.39
    box(0, 0, 0, 0.43, 1.12, 0.35, bronze, signal)
    box(0, 0, 0.17, 0.399, 1.074, 0.037, black, signal)
    for (let j = 0; j < 3; j++) {
      const y = (1 - j) * 0.348
      cylinder(0, y, 0.205, 0.161, 0.161, 0.057, black, signal, 20).rotation.x = Math.PI / 2
      const lens = ball(0, y, 0.238, 0.135, 0.135, 0.04, lenses[j], signal)
      lens.userData.dynamic = true
      box(0, y + 0.155, 0.279, 0.272, 0.03, 0.19, bronze, signal)
      lensGlows.push([glow(0, y, 0.304, 1.34, colors[j], 0.72, signal), j])
    }
    box(x, 3.44, z, 1.51, 0.303, 0.266, iron)
    for (const side of [-1, 1])
      plane(x, 3.44, z + side * 0.136, 1.47, 0.282, streetName).rotation.y = side === 1 ? 0 : Math.PI
    box(x - s * 0.24, 2.6, z, 0.48, 0.52, 0.26, bronze)
    const indicator = plane(x - s * 0.24, 2.6, z - s * 0.137, 0.435, 0.47, display)
    indicator.rotation.y = s === 1 ? Math.PI : 0
    indicator.userData.dynamic = true
    box(x - s * 0.24, 2.86, z - s * 0.155, 0.5, 0.045, 0.27, iron)
    box(x - s * 0.086, 1.22, z, 0.151, 0.31, 0.13, bronze)
  }
  updates.push((time) => {
    const t = time % 30
    const active = t < 15.4 || t >= 28.35 ? 0 : t >= 25.94 ? 1 : 2
    lenses.forEach((m, i) => {
      m.emissiveIntensity = active === i ? 6 : 0
      m.color.setHex(active === i ? colors[i] : 0x17171b)
    })
    for (const [sprite, i] of lensGlows) sprite.visible = active === i
    signalColor.setHex(colors[active])
    display.map = t >= 3 && t < 10 ? walkMap : waitMap
    display.color.setScalar(t >= 10 && t < 15 && t % 1 >= 0.5 ? 0.03 : 2.8)
  })
}

function buildLampposts(ctx) {
  const { cylinder, beam, ball, mat, glow } = ctx
  const pole = mat(0x455158, 0.32, 0.66),
    gold = mat(0xffc668, 0.2, 0, 5.8)
  for (const x of lamps) {
    for (const side of [-1, 1]) {
      const z = side * 4.32
      cylinder(x, 2.98, z, 0.045, 0.094, 5.64, pole)
      cylinder(x, 0.51, z, 0.134, 0.193, 0.7, pole)
      cylinder(x, 0.21, z, 0.231, 0.231, 0.1, pole)
      for (const y of [0.78, 1.05, 5.18, 5.44, 5.68]) cylinder(x, y, z, 0.114, 0.128, 0.077, pole)
      ball(x, 5.82, z, 0.077, 0.092, 0.077, pole)
      const joint = [x, 5.89, side * 3.87]
      beam([x, 5.67, z], joint, 0.047, pole)
      beam([x, 5.18, z], joint, 0.023, pole)
      beam(joint, [x, 5.83, side * 3.5], 0.048, pole)
      cylinder(x, 5.75, side * 3.5, 0.053, 0.053, 0.198, pole)
      cylinder(x, 5.65, side * 3.5, 0.093, 0.218, 0.115, pole)
      cylinder(x, 5.593, side * 3.5, 0.224, 0.216, 0.059, pole)
      ball(x, 5.54, side * 3.5, 0.176, 0.107, 0.176, gold)
      glow(x, 5.48, side * 3.5, 2.25, 0xffac47, 0.49)
    }
  }
}

function plantTrees(ctx) {
  const { beam, box, cylinder, mat, geom } = ctx
  let seed = 4919
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const bark = mat(0x544140)
  const leaves = [],
    colors = []
  const shade = new THREE.Color()
  const iron = mat(0x433f39, 0.4, 0.52)
  for (const [x, z, h] of [
    [-22.62, 7.81, 4.45],
    [22.45, 7.8, 4.92],
    [-19.7, -4.51, 5.34],
    [-9.25, -4.5, 4.2],
    [10.02, -4.51, 4.87],
    [20.47, -4.51, 5.18]
  ]) {
    box(x, 0.176, z, 1.44, 0.026, 0.84, 0x21211c)
    for (let k = -8; k <= 8; k++) box(x + 0.081 * k, 0.193, z, 0.026, 0.028, 0.83, iron)
    cylinder(x, h * 0.27, z, 0.07, 0.139, h * 0.54, bark)
    for (let b = 0; b < 11; b++) {
      const theta = b * 2.4
      const radius = Math.sqrt(1 - b / 12)
      const root = [x, h * (0.34 + 0.018 * b), z]
      const knee = [x + 0.36 * Math.cos(theta), h * (0.5 + 0.022 * b), z + 0.3 * Math.sin(theta)]
      beam(root, knee, 0.051, bark)
      for (let k = 0; k < 3; k++) {
        const angle = theta + (k - 1) * 0.62
        const px = x + Math.cos(angle) * radius * (0.7 + rand() * 0.44)
        const py = h * (0.61 + b * 0.027 + rand() * 0.1)
        const pz = z + Math.sin(angle) * radius * (0.65 + rand() * 0.29)
        beam(knee, [px, py, pz], 0.024, bark)
        const tint = [0.25, 0.22, 0.186, 0.137][Math.floor(rand() * 4)]
        for (let i = 0; i < 87; i++) {
          const lx = px + (rand() - rand()) * 0.63
          const ly = py + (rand() - rand()) * 0.79
          const lz = pz + (rand() - rand()) * 0.57
          const spin = rand() * Math.PI * 2
          const dx = 0.081 * Math.cos(spin),
            dz = 0.081 * Math.sin(spin)
          const dy = rand() * 0.17
          const tip = [lx + dx * 2, ly - dy, lz + dz * 2]
          leaves.push(
            lx,
            ly,
            lz,
            lx - dz,
            ly - 0.03,
            lz + dx,
            ...tip,
            ...tip,
            lx + dz,
            ly - 0.03,
            lz - dx,
            lx,
            ly,
            lz
          )
          shade.setHSL(tint + rand() * 0.021, 0.64, 0.025 + 0.107 * rand())
          for (let v = 0; v < 6; v++) colors.push(shade.r, shade.g, shade.b)
        }
      }
    }
  }
  const canopy = new THREE.BufferGeometry()
  canopy.setAttribute('position', new THREE.Float32BufferAttribute(leaves, 3))
  canopy.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  canopy.computeVertexNormals()
  const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide })
  geom(canopy, leafMat)
}

function streetFurniture(ctx) {
  const { box, cylinder, beam, ball, plane, mat, geom, group, glow } = ctx
  const black = mat(0x151e20, 0.47, 0.39),
    steel = mat(0x96a7af, 0.31, 0.61)
  const red = mat(0x9f2a1e, 0.44, 0.27)
  for (const side of [-1, 1]) {
    for (const x of [-8.35, 18.1]) {
      const z = side * 4.37
      cylinder(x, 0.57, z, 0.15, 0.15, 0.68, red)
      cylinder(x, 0.244, z, 0.152, 0.212, 0.147, black)
      cylinder(x, 0.855, z, 0.18, 0.18, 0.066, steel)
      ball(x, 0.894, z, 0.158, 0.12, 0.158, red)
      cylinder(x, 0.633, z, 0.071, 0.071, 0.497, red).rotation.z = Math.PI / 2
      cylinder(x, 0.609, z - side * 0.134, 0.108, 0.108, 0.145, steel).rotation.x = Math.PI / 2
    }
    for (const x of [-22, -11, -4, 9, 17.34]) {
      box(x, 0.006, side * 3.79, 0.86, 0.018, 0.39, black)
      for (let i = 0; i < 12; i++) box(x + (i - 5.5) * 0.066, 0.018, side * 3.8, 0.031, 0.016, 0.348, 0x4b4a49)
    }
    const x = side * 7.85,
      z = 0.87 * side
    cylinder(x, 0.009, z, 0.467, 0.467, 0.015, black, undefined, 32)
    for (let k = -5; k <= 5; k++) {
      const width = Math.sqrt(0.405 ** 2 - (k * 0.074) ** 2) * 2
      box(x, 0.02, z + k * 0.074, width, 0.012, 0.023, 0x4b4a49)
      box(x + k * 0.074, 0.02, z, 0.023, 0.012, width, 0x4b4a49)
    }
  }
  for (const [x, z] of [
    [9, 4.41],
    [-17.5, 4.41],
    [6.44, -4.41],
    [-4, 8.7],
    [3.4, 8.99]
  ]) {
    cylinder(x, 0.647, z, 0.284, 0.246, 0.97, black)
    cylinder(x, 1.101, z, 0.306, 0.305, 0.074, steel)
    cylinder(x, 1.141, z, 0.246, 0.246, 0.02, 0x070a0b)
    for (let i = 0; i < 18; i++) {
      const a = (i * Math.PI) / 9
      beam(
        [x + 0.245 * Math.cos(a), 0.243, z + 0.245 * Math.sin(a)],
        [x + 0.286 * Math.cos(a), 1.082, z + 0.286 * Math.sin(a)],
        0.014,
        steel
      )
    }
  }
  for (const i of [-1, 1]) {
    const x = 5.35 + i * 0.83
    box(x, 0.399, 8.99, 0.075, 0.477, 0.49, black)
    box(x, 0.84, 9.23, 0.065, 0.607, 0.047, black)
    box(x, 0.77, 8.99, 0.057, 0.04, 0.53, black)
  }
  for (let k = 0; k < 5; k++) {
    box(5.35, 0.619, 8.762 + k * 0.098, 2.26, 0.05, 0.087, 0x88583b)
    box(5.35, 0.756 + k * 0.087, 9.19, 2.26, 0.073, 0.052, 0x98623f)
  }
  for (const [x, c, news] of [
    [7.35, 0xb12c28, 'POST'],
    [8.04, 0x285a90, 'Daily']
  ]) {
    box(x, 0.77, 8.92, 0.585, 1.18, 0.52, c)
    box(x, 0.27, 8.92, 0.62, 0.21, 0.56, black)
    box(x, 1.32, 8.92, 0.641, 0.16, 0.59, c)
    box(x, 0.915, 9.195, 0.482, 0.564, 0.035, steel)
    plane(x, 1.317, 9.219, 0.53, 0.125, label(ctx, news, '#182530', '#fff2de', 4))
    box(x, 0.91, 9.215, 0.411, 0.498, 0.02, 0xd4d0bc)
    box(x, 0.93, 9.232, 0.325, 0.186, 0.016, 0x303334)
  }
  // A stainless steel sidewalk grill and a striped fabric parasol.
  const cart = group()
  cart.position.set(-6.3, 0.16, 8.05)
  for (const s of [-1, 1]) {
    cylinder(-0.55, 0.258, s * 0.407, 0.254, 0.254, 0.071, black, cart, 16).rotation.x = Math.PI / 2
    cylinder(-0.55, 0.258, s * 0.442, 0.192, 0.192, 0.041, steel, cart, 16).rotation.x = Math.PI / 2
    cylinder(0.66, 0.155, s * 0.335, 0.033, 0.033, 0.31, steel, cart)
  }
  box(0, 0.69, 0, 1.88, 0.785, 0.78, steel, cart)
  box(0, 1.108, 0, 2.057, 0.074, 0.95, steel, cart)
  plane(0, 0.758, 0.399, 1.73, 0.363, label(ctx, '★ HOT DOGS ★', '#b52708', '#ffec95', 5, 1.42), cart)
  box(0.43, 1.24, 0, 0.79, 0.21, 0.63, steel, cart)
  for (let i = 0; i < 6; i++)
    cylinder(0.48, 1.366, (i - 2.5) * 0.078, 0.031, 0.031, 0.278, 0xaa4e27, cart).rotation.z = Math.PI / 2
  for (let i = 0; i < 2; i++) {
    const c = i === 0 ? 0xecbb04 : 0xed2805
    cylinder(i * 0.16 - 0.619, 1.254, 0.206, 0.049, 0.049, 0.239, c, cart)
    cylinder(i * 0.16 - 0.619, 1.396, 0.206, 0.009, 0.036, 0.058, c, cart)
  }
  cylinder(-0.144, 1.772, 0, 0.024, 0.024, 1.49, steel, cart)
  for (let j = 0; j < 8; j++) {
    const angle = (j * Math.PI) / 4
    const stripe = mat(j % 2 ? 0xffca14 : 0x1463ae, 0.58, 0, 0.14)
    for (const [r1, r2, h, y] of [
      [0.02, 0.746, 0.168, 2.516],
      [0.746, 1.301, 0.295, 2.2845],
      [1.301, 1.302, 0.121, 2.0765]
    ]) {
      geom(new THREE.CylinderGeometry(r1, r2, h, 4, 1, true, angle, Math.PI / 4), stripe, cart).position.set(
        -0.144,
        y,
        0
      )
    }
  }
  ball(-0.144, 2.044, 0, 0.1, 0.107, 0.1, mat(0xffcf6c, 0.2, 0, 6), cart)
  glow(-0.144, 1.939, 0, 1.21, 0xffcc67, 0.45, cart)
}

export function buildStreet(ctx) {
  const { box, plane } = ctx
  const signalColor = new THREE.Color()
  const surface = pavement(buildVehicles(ctx), signalColor)
  function slab(x1, x2, z1, z2, y = 0.16) {
    const x = (x1 + x2) * 0.5,
      z = (z1 + z2) * 0.5
    box(x, (y - 0.212) * 0.5, z, x2 - x1, y + 0.188, z2 - z1, 0x464140)
    plane(x, y, z, x2 - x1, z2 - z1, surface).rotation.x = -Math.PI / 2
  }
  slab(-24, 24, -4, 4, 0)
  slab(-24, 24, -7, -4)
  slab(-24, 24, -18, -17)
  slab(-24, 24, 4, 6)
  slab(-24, -19, 6, 9.6)
  slab(-10, 10, 6, 9.6)
  slab(19, 24, 6, 9.6)
  slab(-24, 24, 9.6, 10)
  for (const s of [-1, 1]) {
    for (let k = 0; k < 32; k++) box(-23.25 + k * 1.5, 0.081, s * 4.082, 1.486, 0.178, 0.175, 0x878078)
  }
  buildCrossing(ctx, signalColor)
  buildLampposts(ctx)
  streetFurniture(ctx)
  plantTrees(ctx)
}
