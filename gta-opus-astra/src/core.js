// Renderer, camera, sky, sun (cascaded shadow maps), exponential height fog, image-based lighting and the street
// reflection probe used by car paint, chrome and window glass.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { CSM } from 'three/addons/csm/CSM.js';
import { settings } from './util.js';
import { CAM } from './city.js';

// ---- exponential height fog (denser near the ground, thins with altitude; replaces three's distance fog chunks)
export const fullQuality = new URLSearchParams(location.search).get('quality') === '4k';
export const FOG = { density: 0.0029, fall: 0.011, start: 54 };
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n\tvarying vec3 vFogDir;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n\tvFogDir = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\n\tuniform vec3 fogColor;\n\tvarying vec3 vFogDir;\n\tuniform float fogDensity;\n\tuniform float fogNear;\n\tuniform float fogFar;\n#endif';
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
	float fogDist = length( vFogDir );
	float fogK = ${FOG.fall.toFixed(5)} * vFogDir.y;
	float fogI = fogDensity * exp( - ${FOG.fall.toFixed(5)} * max( cameraPosition.y, 0.0 ) ) * max( fogDist - ${FOG.start.toFixed(1)}, 0.0 ) * ( abs( fogK ) > 1e-4 ? ( 1.0 - exp( - fogK ) ) / fogK : 1.0 );
	float fogFactor = clamp( 1.0 - exp( - fogI ), 0.0, 0.92 );
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`;

// An orthographic sun has a penumbra proportional to the distance from blocker to receiver.
// The packed depth maps already exist for all three cascades. Look up nearby blockers before
// filtering the sun disk so tires keep their contact edge and overhead girders cast softer shade.
const sunFilter = `
  vec2 stepUV = 1.0 / shadowMapSize;
  float blocker = 0.0, blockers = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    vec2 disk = sqrt(fi / 7.0) * vec2(cos(fi * 2.39996), sin(fi * 2.39996));
    float depth = unpackRGBAToDepth(texture2D(shadowMap, shadowCoord.xy + disk * stepUV * 4.5));
    if (depth + 0.000006 < shadowCoord.z) { blocker += depth; blockers += 1.0; }
  }
  float radius = 0.94;
  if (blockers > 0.0) radius = clamp((shadowCoord.z - blocker / blockers) * shadowRadius, 0.94, 11.0);
  shadow = 0.0;
  for (int i = 0; i < 16; i++) {
    float fi = float(i) + 0.5;
    vec2 disk = sqrt(fi / 16.0) * vec2(cos(fi * 2.39996), sin(fi * 2.39996));
    shadow += texture2DCompare(shadowMap, shadowCoord.xy + disk * radius * stepUV, shadowCoord.z);
  }
  shadow *= 0.0625;
`;
if (fullQuality) THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
  /(#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \))[^]*?(?=#elif defined\( SHADOWMAP_TYPE_VSM \))/,
  (_, branch) => branch + '\n' + sunFilter + '\n'
);

// First diffuse bounce from sunlit concrete. Approximate each half of the
// forecourt and the near lane with a finite Lambertian disk of the same area.
// The source flux follows the live directional light as the sun is moved.
THREE.ShaderChunk.lights_physical_pars_fragment += `
  #if defined(STANDARD) && defined(USE_FOG)
    float groundFormFactor(vec3 surface, vec3 normalW, vec3 centre, float radius2) {
      vec3 delta = centre - surface;
      float dist2 = max(dot(delta, delta), 0.01);
      vec3 lightDir = delta * inversesqrt(dist2);
      return radius2 / (dist2 + radius2) * max(0.0, -lightDir.y) * max(0.0, dot(normalW, lightDir));
    }
  #endif`;
THREE.ShaderChunk.lights_fragment_maps += `
  #if defined(RE_IndirectDiffuse) && defined(STANDARD) && defined(USE_FOG) && NUM_DIR_LIGHTS > 0
    vec3 streetP = cameraPosition + vFogDir;
    vec3 streetN = inverseTransformDirection(geometryNormal, viewMatrix);
    vec3 sunW = inverseTransformDirection(directionalLights[0].direction, viewMatrix);
    float apron = groundFormFactor(streetP, streetN, vec3(-11.4,0.15,-15.5), 30.5)
               + groundFormFactor(streetP, streetN, vec3(-11.4,0.15,-5.8), 28.0);
    float lane = groundFormFactor(streetP, streetN, vec3(-1.6,0.01,-9.6), 35.0);
    irradiance += directionalLights[0].color * max(sunW.y, 0.0)
      * (apron * vec3(0.36,0.32,0.25) + lane * vec3(0.24,0.22,0.19));
  #endif`;

export function createCore(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'default', stencil: false });
  const viewport = new THREE.Vector2();
  const resizeRenderer = (scale = 1) => {
    const width = Math.min(innerWidth, innerHeight * 16 / 9);
    viewport.set(width, width * 9 / 16);
    // Use the display's native density up to the cost of a UHD frame.
    const budget = fullQuality ? 3840 * 2160 : 1600 * 900;
    const pixelRatio = scale * Math.min(devicePixelRatio, fullQuality ? Infinity : 1.25, Math.sqrt(budget / (viewport.x * viewport.y)));
    renderer.setDrawingBufferSize(viewport.x, viewport.y, pixelRatio);
    renderer.domElement.style.width = viewport.x + 'px';
    renderer.domElement.style.height = viewport.y + 'px';
  };
  resizeRenderer();
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.24;
  container.appendChild(renderer.domElement);
  settings.live = !fullQuality;
  settings.maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  const fogColor = new THREE.Color(0xbccbd6);
  scene.fog = new THREE.FogExp2(fogColor, FOG.density);
  const camera = new THREE.PerspectiveCamera(42, viewport.x / viewport.y, 0.1, 5000);
  camera.position.copy(CAM);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0.4, 3.6, -10); controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.53; controls.minDistance = 1.5; controls.maxDistance = 120;

  // sky dome + a copy for the environment map
  const sky = new Sky(); sky.scale.setScalar(4500);
  const su = sky.material.uniforms; su.turbidity.value = 1.7; su.rayleigh.value = 2.4; su.mieCoefficient.value = 0.0025; su.mieDirectionalG.value = 0.82;
  // the visible dome is drawn a little dimmer than the copy that lights the scene: at full strength ACES rolls the
  // daytime sky off to near white, dimmed it keeps the pale Miami blue (the environment copy stays at full strength)
  su.uSkyGain = { value: new THREE.Vector3(0.51, 0.73, 1.11) };
  sky.material.fragmentShader = 'uniform vec3 uSkyGain;\n' + sky.material.fragmentShader.replace('gl_FragColor = vec4( retColor, 1.0 );', 'gl_FragColor = vec4( retColor * uSkyGain, 1.0 );');
  if (!sky.material.fragmentShader.includes('retColor * uSkyGain')) console.warn('sky gain not applied');
  scene.add(sky);

  const sunDir = new THREE.Vector3();
  const csm = new CSM({ camera, parent: scene, cascades: fullQuality ? 3 : 2, maxFar: fullQuality ? 240 : 145, mode: 'custom', customSplitsCallback: (n, near, far, t) => { if (n === 3) t.push(16 / far, 64 / far, 1); else t.push(32 / far, 1); },
    shadowMapSize: fullQuality ? 2048 : 1536, lightDirection: new THREE.Vector3(0.5, -0.6, -0.6).normalize(), lightIntensity: 6, lightNear: 1, lightFar: 3000, lightMargin: 260, shadowBias: -0.00025 });
  csm.fade = true; csm.updateFrustums();
  function updateSunSize() {
    for (const light of csm.lights) {
      const shadow = light.shadow, ortho = shadow.camera;
      shadow.normalBias = 0.014;
      shadow.radius = 0.0071 * (ortho.far - ortho.near) * shadow.mapSize.x / (ortho.right - ortho.left);
    }
  }
  updateSunSize();
  const hemi = new THREE.HemisphereLight(0xc1d2e4, 0xaa9881, 0.35); scene.add(hemi);   // neutral sky fill, warm bounce off the pavement: kept low so the shade stays deep against the hard sun

  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null;
  const state = { elev: 46, azim: 50 };
  function setSun(elev = state.elev, azim = state.azim) {
    state.elev = elev; state.azim = azim;
    sunDir.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elev), THREE.MathUtils.degToRad(azim));
    su.sunPosition.value.copy(sunDir);
    csm.lightDirection.copy(sunDir).negate();
    const warm = THREE.MathUtils.smoothstep(elev, 8, 45);
    const col = new THREE.Color(1, 0.74 + 0.2 * warm, 0.5 + 0.38 * warm), I = 3.0 + 4.0 * warm;
    for (const l of csm.lights) { l.color.copy(col); l.intensity = I; }
    fogColor.setRGB(0.78 + 0.05 * (1 - warm), 0.83 - 0.04 * (1 - warm), 0.88 - 0.14 * (1 - warm)).convertSRGBToLinear();   // warm pale haze
    if (scene.fog) scene.fog.color.copy(fogColor);
    const envScene = new THREE.Scene(), s2 = new Sky(); s2.scale.setScalar(100);
    for (const k in su) if (s2.material.uniforms[k]) s2.material.uniforms[k].value = su[k].value;   // (not the visible dome's gain)
    envScene.add(s2);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(90, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x3a3734).multiplyScalar(0.6 + 0.6 * warm) })); ground.rotation.x = -Math.PI / 2; ground.position.y = -2; envScene.add(ground);
    if (envRT) envRT.dispose();
    envRT = pmrem.fromScene(envScene, 0.02);
    scene.environment = envRT.texture;
    s2.geometry.dispose(); s2.material.dispose();
    ground.geometry.dispose(); ground.material.dispose();
  }
  scene.environmentIntensity = 0.20;
  setSun();

  // set up every lit material for CSM (keeps any custom onBeforeCompile; distinct program keys per base shader)
  const done = new WeakSet();
  function prepare(root) {
    root.traverse(o => {
      if (!o.material) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (done.has(m) || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial)) continue;
        done.add(m);
        const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
        csm.setupMaterial(m);
        const mine = m.onBeforeCompile;
        if (prev !== THREE.Material.prototype.onBeforeCompile) m.onBeforeCompile = function (sh, r) { prev.call(this, sh, r); mine.call(this, sh, r); };
        m.customProgramCacheKey = () => 'csm|' + key;
        m.needsUpdate = true;
      }
    });
  }

  // street reflection probe (cube capture of the built street, prefiltered) for paint/chrome/glass
  const cubeRT = new THREE.WebGLCubeRenderTarget(fullQuality ? 512 : 256, { type: THREE.HalfFloatType, generateMipmaps: false });
  const cubeCam = new THREE.CubeCamera(0.3, 2000, cubeRT); cubeCam.position.set(1.0, 1.3, 2.0); scene.add(cubeCam);
  // Reproject a reflection from the actual point on the bodywork to the road, the
  // shop frontage or the opposite block. The open sky remains at optical infinity.
  const streetRadiance = THREE.ShaderChunk.envmap_physical_pars_fragment.replace(
    'envMapRotation * reflectVec, roughness',
    'envMapRotation * streetReflection(reflectVec, roughness), roughness'
  );
  function prepareProbe(materials) {
    for (const material of materials) {
      const previous = material.onBeforeCompile, key = material.customProgramCacheKey();
      material.onBeforeCompile = function (shader, renderer) {
        previous.call(this, shader, renderer);
        shader.uniforms.streetProbe = { value: cubeCam.position };
        shader.vertexShader = 'varying vec3 vStreetPoint;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
          vStreetPoint = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz + cameraPosition;`);
        shader.fragmentShader = `varying vec3 vStreetPoint;
          uniform vec3 streetProbe;
          vec3 streetReflection(vec3 dir, float roughness) {
            vec3 toPoint = vStreetPoint - streetProbe;
            float local = 1.0 - smoothstep(4.0, 11.0, length(toPoint.xz));
            vec3 lo = vec3(-14.0, 0.04, -38.0), hi = vec3(24.0, 14.0, 25.0);
            vec3 face = mix(lo, hi, step(vec3(0.0), dir));
            vec3 t = (face - vStreetPoint) / (mix(vec3(-1.0), vec3(1.0), step(vec3(0.0), dir)) * max(abs(dir), vec3(0.0001)));
            float travel = max(0.0, min(t.x, min(t.y, t.z)));
            float sky = smoothstep(0.1, 0.7, dir.y) + smoothstep(0.72, 1.0, abs(dir.z));
            float weight = local * (1.0 - clamp(sky, 0.0, 1.0)) * (1.0 - roughness * roughness);
            return normalize(mix(dir, normalize(toPoint + travel * dir), weight));
          }\n` + shader.fragmentShader.replace('#include <envmap_physical_pars_fragment>', streetRadiance);
      };
      material.customProgramCacheKey = () => 'street-reflection|' + key;
    }
  }
  let probeRT = null;
  function captureProbe(targets, hide = [], position) {
    if (position) cubeCam.position.set(position.x, position.y + 1.15, position.z);
    const vis = hide.map(o => o.visible); hide.forEach(o => (o.visible = false));
    try {
      csm.update(); renderer.shadowMap.needsUpdate = true;
      cubeCam.update(renderer, scene);
    } finally {
      hide.forEach((o, i) => (o.visible = vis[i]));
      renderer.shadowMap.needsUpdate = true;
    }
    const old = probeRT;
    probeRT = pmrem.fromCubemap(cubeRT.texture);
    for (const m of targets) { m.envMap = probeRT.texture; m.needsUpdate = true; }
    old?.dispose();
    return probeRT.texture;
  }

  return { renderer, viewport, resizeRenderer, scene, camera, controls, sky, csm, hemi, sunDir, setSun, state, prepare, prepareProbe, captureProbe, updateSunSize, fogColor };
}
