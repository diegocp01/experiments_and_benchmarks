import * as THREE from 'three';

const LEFT = -16, RIGHT = 14, BACK = -.45, EDGE = 3.5;
const LEVEL = 10.12, BED = 8.8;
const bend = x => -.0028 * x * x;
const glsl = String.raw;

// A regular parameter grid lets the coping, glass, spillway and waterline follow
// precisely the same curved edge, even when viewed along its length.
function grid(nx, ny, point) {
  const positions = [], uv = [], index = [];
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const s = i / nx, v = j / ny;
      positions.push(...point(s, v));
      uv.push(s, v);
      if (j === ny || i === nx) continue;
      const a = j * (nx + 1) + i;
      index.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const horizontal = (z0, z1, y, rows = 1) => grid(160, rows, (s, v) => {
  const x = LEFT + (RIGHT - LEFT) * s;
  return [x, y, bend(x) + z0 + v * (z1 - z0)];
});
const vertical = (z, bottom, top) => grid(160, 1, (s, v) => {
  const x = LEFT + (RIGHT - LEFT) * s;
  return [x, bottom + v * (top - bottom), z + bend(x)];
});

// Multidirectional gravity waves carry short, weaker capillary components.
// Phase speeds are discretized in a long loop, as are the swimmer wavelets.
const waves = glsl`
uniform float uTime;
uniform int uSwimmerCount;
uniform vec2 uSwimmers[12];
const float TAU = 6.28318530718;
const float loopPeriod = 120.;
void wave(in vec2 p, in vec2 k, float amplitude, float cycles, float phase, inout vec3 sum) {
  float a = dot(p, k) - uTime * (TAU / loopPeriod * cycles) + phase;
  sum += vec3(amplitude * sin(a), amplitude * k * cos(a));
}
vec3 spectrum(vec2 p) {
  vec3 w = vec3(0.);
  wave(p, vec2(1.35, 2.57), .018, 51., .25, w);
  wave(p, vec2(3.7, -1.33), .013, 62., 2.68, w);
  wave(p, vec2(-2.24, 5.29), .009, 80., 1.18, w);
  wave(p, vec2(4.23, 4.8), .0058, 84., 4.07, w);
  wave(p, vec2(7.58, -2.67), .0044, 95., 1.65, w);
  wave(p, vec2(-3.18, 9.11), .0034, 102., 5.7, w);
  return w;
}
vec3 swimmerWaves(vec2 p) {
  vec3 w = vec3(0.);
  for (int i = 0; i < 12; i++) {
    if (i >= uSwimmerCount) break;
    vec2 d = p - uSwimmers[i];
    float r = max(length(d), .025);
    float falloff = exp(-1.22*r) * smoothstep(.075,.22,r);
    float a = r * 12. - uTime * (TAU / loopPeriod * 85.) + float(i)*2.57;
    float group = .52 + .48*cos(r*3.35 - uTime*(TAU/loopPeriod*27.) + float(i));
    float amplitude = .018 * falloff * group;
    w += vec3(sin(a)*amplitude, d/r * (12.*amplitude*cos(a)));
  }
  return w;
}
`;
const common = glsl`
uniform float uDusk;
uniform vec3 uSun;
varying vec3 vWorld;
varying vec2 vUv;
float sq(float a) { return a*a; }
float offsetZ(float x) { return -.0028 * x*x; }
vec3 skyReflection(vec3 r) {
  float h = max(r.y,0.);
  float bearing = dot(normalize(r.xz+.00001), normalize(uSun.xz));
  float west = smoothstep(-.36,1.,bearing);
  vec3 zenith = mix(vec3(.054,.115,.23),vec3(.026,.067,.15),uDusk);
  vec3 east = mix(vec3(.43,.42,.51),vec3(.22,.29,.45),uDusk);
  vec3 westLight = mix(vec3(1.28,.52,.245),vec3(.70,.255,.19),uDusk);
  vec3 horizon = mix(east,westLight,west);
  vec3 sky = mix(zenith, horizon, exp(-h*3.55));
  float sunDot = max(0.,dot(r,uSun));
  sky += (vec3(.95,.33,.085)*pow(sunDot,14.) + vec3(7.2,2.75,.77)*pow(sunDot,415.))
      * (1.-.60*uDusk);
  return sky;
}
`;
const finish = glsl`
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;
const basicVertex = glsl`
varying vec3 vWorld;
varying vec2 vUv;
void main() {
  vUv = uv;
  vWorld = (modelMatrix*vec4(position,1.)).xyz;
  gl_Position = projectionMatrix*viewMatrix*vec4(vWorld,1.);
}`;

function addMesh(group, geometry, material, name, order = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.renderOrder = order;
  group.add(mesh);
  return mesh;
}

function buildPhotonMap(uniforms) {
  const width = 704, height = 108;
  const target = new THREE.WebGLRenderTarget(width, height, {
    depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter, generateMipmaps: false,
  });
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: waves + glsl`
      uniform vec3 uSun;
      varying vec2 vOld;
      void main() {
        // Populate a margin outside the map to avoid an unlit band at its borders.
        vec2 local = mix(vec2(-16.7,-1.15),vec2(14.7,4.2),position.xy);
        vec2 p = vec2(local.x,local.y-.0028*local.x*local.x);
        vec2 slopes = spectrum(p + vec2(.27,-.12)).yz;
        vec3 n = normalize(vec3(-slopes.x,1.,-slopes.y));
        vec3 ray = refract(-uSun,n,1./1.333);
        vec3 flatRay = refract(-uSun,vec3(0.,1.,0.),1./1.333);
        // A shallow pool's lamps focus the small ripples onto the mosaic.
        vec2 hit = local + (ray.xz/-ray.y - flatRay.xz/-flatRay.y)*3.0;
        vOld = local;
        gl_Position = vec4((hit-vec2(-16.,-.45))/vec2(30.,3.95)*2.-1.,0.,1.);
      }`,
    fragmentShader: glsl`
      varying vec2 vOld;
      void main() {
        vec2 dx = dFdx(vOld), dy = dFdy(vOld);
        float area = abs(dx.x*dy.y - dx.y*dy.x) * (${width}.*${height}./(30.*3.95));
        gl_FragColor = vec4(min(area,5.)*.16,0.,0.,1.);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    forceSinglePass: true, depthTest: false, depthWrite: false, toneMapped: false,
  });
  const mesh = new THREE.Mesh(grid(294, 52, (s, v) => [s,v,0]), material);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return {target, scene, camera};
}

export function buildPool(scene) {
  const group = new THREE.Group();
  group.name = 'Infinity basin, glazing and overflow trough';
  scene.add(group);
  const optics = new THREE.Group();
  optics.name = 'Transparent pool surfaces';
  group.add(optics);
  const reflection = new THREE.WebGLRenderTarget(448, 272, {
    depthBuffer: true, stencilBuffer: false, minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter, type: THREE.HalfFloatType,
  });
  const uniforms = {
    uTime: {value: 0}, uDusk: {value: .4},
    uSun: {value: new THREE.Vector3(-.51,.19,-.84).normalize()},
    uSwimmers: {value: Array.from({length:12}, () => new THREE.Vector2(100,100))},
    uSwimmerCount: {value: 0},
    uMirror: {value: reflection.texture}, uMirrorVP: {value: new THREE.Matrix4()},
    uMirrorValid: {value: 0}, uCaustics: {value: null}, uCausticsValid: {value: 0},
  };
  const photonMap = buildPhotonMap(uniforms);
  uniforms.uCaustics.value = photonMap.target.texture;
  const tileVertex = basicVertex;
  const tileFragment = common + glsl`
    uniform sampler2D uCaustics;
    uniform float uCausticsValid;
    uniform float uFace;
    ` + waves + glsl`
    float hash21(vec2 p) {
      vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
      q += dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float gridAmount(vec2 uv) {
      vec2 aa = max(fwidth(uv),vec2(.012));
      vec2 edge = .5-abs(fract(uv)-.5);
      vec2 lines = (1.-smoothstep(vec2(.012),vec2(.026)+aa*.64,edge))
                  * (1.-smoothstep(vec2(.27),vec2(.91),aa));
      return max(lines.x,lines.y);
    }
    void main() {
      vec3 eye = normalize(cameraPosition-vWorld);
      vec3 coord = vWorld;
      float layer = max(10.12-vWorld.y,0.);
      float opticalLength = layer/max(eye.y,.25);
      // For rays that enter through the top, intersect the incoming ray with
      // the waterline, bend it there, then project the mosaic onto the floor.
      vec3 entry = vWorld + eye*opticalLength;
      float ez = entry.z-offsetZ(entry.x);
      bool top = eye.y>.03 && ez>-.45 && ez<3.5 && entry.x>-16. && entry.x<14.;
      if (top && uFace<.5) {
        vec2 slope = spectrum(entry.xz).yz + swimmerWaves(entry.xz).yz;
        vec3 bent = refract(-eye,normalize(vec3(-slope.x,1.,-slope.y)),1./1.333);
        coord = entry + bent*layer/max(-bent.y,.1);
        opticalLength = layer/max(-bent.y,.1);
      } else if (!top) {
        float frontDistance = (3.5+offsetZ(vWorld.x)-vWorld.z)/max(.08,eye.z);
        opticalLength = min(opticalLength, max(.0, frontDistance));
      }
      float localZ = coord.z-offsetZ(coord.x);
      vec2 tileCoord = uFace<.5 ? vec2(coord.x,localZ) : (uFace<1.5 ? vec2(coord.x,coord.y) : vec2(localZ,coord.y));
      vec2 cell = tileCoord/.145;
      float grain = hash21(floor(cell));
      float section = .5+.5*sin(coord.x*.78+sin(localZ*1.4));
      vec3 tile = mix(vec3(.064,.232,.244),vec3(.139,.38,.354),grain*.35+section*.29);
      tile *= 1.-.26*gridAmount(cell);
      vec2 causticUV = vec2((coord.x+16.)/30.,(localZ+.45)/3.95);
      if (uFace>.5) causticUV.y = .12+(.96-layer)*.36+fract(coord.x*.023)*.18;
      float focus = mix(1., texture2D(uCaustics,clamp(causticUV,vec2(.006),vec2(.994))).r/.16, uCausticsValid);
      float lampX = mod(coord.x+15.1+1.95,3.9)-1.95;
      float lampDist = sq(lampX*.82)+sq((localZ+.43)*.79)+sq((coord.y-9.48)*1.25);
      float lamp = exp(-lampDist*1.65);
      float longFade = .80+.14*sin(coord.x*.30+.40)+.06*cos(coord.x*.89);
      vec3 illumination = vec3(.49,.79,.88)*longFade;
      illumination *= (1.-.16*uDusk);
      illumination += vec3(.22,.49,.48)*lamp;
      illumination *= .86 + .12*min(focus,3.1);
      tile *= illumination;
      tile += vec3(.010,.050,.068)*max(0.,min(4.,focus)-1.)*(.32+.95*lamp);
      vec3 attenuation = exp(-vec3(.93,.27,.17)*min(opticalLength,4.));
      vec3 body = tile*attenuation + vec3(.004,.091,.124)*(1.-attenuation);
      // The stones are darkened where they meet the rear wall and end walls.
      float wallAO = min(min(coord.x+16.,14.-coord.x),localZ+.45);
      if (uFace<.5) body *= .82+.18*smoothstep(0.,.32,wallAO);
      gl_FragColor = vec4(body,1.);
      ` + finish + '}';
  const tileMaterial = face => new THREE.ShaderMaterial({
    uniforms: {...uniforms, uFace:{value:face}}, vertexShader: tileVertex,
    fragmentShader: tileFragment, side: THREE.DoubleSide,
  });
  const floorMat = tileMaterial(0), rearMat = tileMaterial(1), endMat = tileMaterial(2);
  addMesh(group, horizontal(BACK,EDGE,BED), floorMat, 'Celadon glass mosaic basin');
  addMesh(group, vertical(BACK, BED, 10.19), rearMat, 'Underwater rear wall');
  for (const x of [LEFT, RIGHT]) {
    const z0 = BACK+bend(x);
    const geom = grid(1,1,(s,v)=>[x, BED + (10.18-BED)*v,z0+(EDGE-BACK)*s]);
    addMesh(group,geom,endMat,'Underwater end wall');
  }

  // A recessed lamp illuminates the mosaic locally without adding a scene light
  // (or shadow map) per fixture. Two concentric pieces form the stainless bezel.
  const housing = new THREE.MeshStandardMaterial({color:0x909591,metalness:.69,roughness:.29});
  const lens = new THREE.MeshBasicMaterial({color:new THREE.Color(1.85,2.9,2.75)});
  const fixtureXs = [-15.1,-11.2,-7.3,-3.4,.5,4.4,8.3,12.2];
  for (const [radius,depth,material] of [[.087,.027,housing],[.058,.033,lens]]) {
    const geo = new THREE.CylinderGeometry(radius,radius,depth,16);
    geo.rotateX(Math.PI/2);
    const fixtures = new THREE.InstancedMesh(geo,material,fixtureXs.length);
    const matrix = new THREE.Matrix4();
    fixtureXs.forEach((x,i)=>{
      matrix.makeTranslation(x,9.48,BACK+bend(x)+.022);
      fixtures.setMatrixAt(i,matrix);
    });
    fixtures.name = 'Recessed pool lights';
    group.add(fixtures);
  }

  const waterVertex = waves + glsl`
    varying vec3 vWorld;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      vWorld = (modelMatrix * vec4(position,1.)).xyz;
      float w = spectrum(vWorld.xz).x + swimmerWaves(vWorld.xz).x;
      float bank = smoothstep(0.,.075,vUv.y) * (.2+.8*smoothstep(0.,.13,1.-vUv.y));
      vWorld.y += w*bank;
      gl_Position = projectionMatrix*viewMatrix*vec4(vWorld,1.);
    }`;
  const waterFragment = common + waves + glsl`
    uniform sampler2D uMirror;
    uniform mat4 uMirrorVP;
    uniform float uMirrorValid;
    void main() {
      vec2 p = vWorld.xz;
      vec3 w = spectrum(p) + swimmerWaves(p);
      // Capillaries carry a small, short-crested glint rather than large swell.
      wave(p,vec2(12.14,10.2),.0025,128.,1.19,w);
      wave(p,vec2(19.48,-3.15),.0016,151.,5.27,w);
      wave(p,vec2(-9.75,15.32),.0013,142.,2.22,w);
      vec3 n = normalize(vec3(-w.y,1.,-w.z));
      vec3 view = normalize(cameraPosition-vWorld);
      vec3 r = reflect(-view,n);
      r.y = abs(r.y);
      vec3 reflected = skyReflection(r);
      vec4 projected = uMirrorVP * vec4(vWorld+vec3(n.x*.56,0.,n.z*.56),1.);
      vec2 mirrorUV = projected.xy/projected.w*.5+.5;
      vec4 actual = texture2D(uMirror,clamp(mirrorUV,vec2(.001),vec2(.999)));
      vec2 border = min(mirrorUV,1.-mirrorUV);
      float valid = uMirrorValid * smoothstep(.001,.025,min(border.x,border.y));
      // Against transparent black the target stores premultiplied radiance.
      reflected = reflected*(1.-actual.a*valid)+actual.rgb*valid;
      float facing = clamp(dot(n,view),.0,1.);
      // The unresolved capillary facets contribute a broader specular lobe
      // around the sharply resolved mirror, especially across the grazing view.
      float fresnel = .029+.971*pow(1.-facing,5.);
      fresnel += .105*pow(1.-facing,1.35)*(1.-fresnel);
      float haze = .07+.06*(1.-facing);
      float opacity = fresnel + haze*(1.-fresnel);
      vec3 contribution = reflected*fresnel + vec3(.009,.195,.205)*haze*(1.-fresnel);
      gl_FragColor = vec4(contribution/max(opacity,.001),opacity);
      ` + finish + '}';
  const waterMaterial = new THREE.ShaderMaterial({
    uniforms, vertexShader:waterVertex,fragmentShader:waterFragment,
    transparent:true,side:THREE.DoubleSide,forceSinglePass:true,depthWrite:false,
  });
  addMesh(optics,horizontal(BACK,EDGE+.014,LEVEL,24),waterMaterial,'Refractive infinity water',7);

  const glass = new THREE.ShaderMaterial({
    uniforms,vertexShader:basicVertex,
    fragmentShader:common + glsl`
      void main() {
        vec3 eye = normalize(cameraPosition-vWorld);
        vec3 n = normalize(vec3(.0056*vWorld.x,0.,1.));
        vec3 r = reflect(-eye,n);
        float f = .04+.96*pow(clamp(1.-abs(dot(eye,n)),0.,1.),4.);
        // Laminated low-iron glass takes on a green tint along its thicker edges.
        float panel = (vWorld.x+16.)/2.5;
        float join = 1.-smoothstep(.001,.003+min(.012,fwidth(panel)*.65),min(fract(panel),1.-fract(panel)));
        float height=clamp(vUv.y,0.,1.);
        float perimeter = exp(-(1.-height)*76.) + exp(-height*68.);
        float body = .105 + .09*(1.-vUv.y);
        float alpha = min(.82,body+f*(1.-body)+.18*join+.13*perimeter);
        vec3 transmitted = vec3(.009,.192,.193) * body;
        vec3 sheen = skyReflection(vec3(r.x,abs(r.y),r.z));
        vec3 c = (transmitted + sheen*f*(1.-body)+vec3(.025,.23,.21)*(.18*join+.13*perimeter))/alpha;
        gl_FragColor = vec4(c,alpha);
        `+finish+'}',
    transparent:true,side:THREE.DoubleSide,forceSinglePass:true,depthWrite:false,
  });
  addMesh(optics,vertical(EDGE+.006,BED+.012,LEVEL-.008),glass,'Laminated cross-section panes',5);

  // The crest rounds over the glass and accelerates under gravity. Small streams
  // thicken and thin across the sheet; its transparency leaves the section visible.
  const spillGeometry = grid(320,24,(s,v)=>{
    const x=LEFT+(RIGHT-LEFT)*s;
    const y=LEVEL+.002 - 1.155*v*v;
    const z=bend(x)+EDGE+.016+.15*v;
    return [x,y,z];
  });
  const fallingMaterial = new THREE.ShaderMaterial({
    uniforms, transparent:true,side:THREE.DoubleSide,forceSinglePass:true,depthWrite:false,
    vertexShader: glsl`
      varying vec3 vWorld; varying vec2 vUv; uniform float uTime;
      void main() {
        vUv=uv; vWorld=position;
        float pulse = sin(position.x*2.36+sin(position.x*4.23) - uTime*.6283185);
        vWorld.z += uv.y*(.008*sin(position.x*8.3+uTime*1.256637)+.018*pulse);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(vWorld,1.);
      }`,
    fragmentShader: common+glsl`
      uniform float uTime;
      void main() {
        // With multisampling a subpixel triangle along the rolled crest can
        // cover a sample while its pixel center falls outside the triangle.
        // Clamp the interpolated fall distance before evaluating exponentials.
        float v = clamp(vUv.y,0.,1.);
        float t = uTime*.052359878;
        float swish = sin(v*9.-t*46.+vWorld.x*4.3)+.5*sin(v*17.-t*71.+vWorld.x*5.7);
        float x = vWorld.x + .025*swish*v;
        float coarse = .5+.5*sin(x*3.47+.8*sin(x*1.59+t*10.)+t*7.);
        float density = smoothstep(.16,.91,coarse);
        float threads = .5+.5*cos(x*25.+1.82*sin(x*6.37+t*9.)+.7*cos(x*3.15-t*6.)+v*1.5);
        float band = pow(threads,6.)*density;
        float axial = .5+.5*sin(v*24.-t*83.+x*5.31+2.1*sin(x*8.2-v*7.+t*27.));
        axial = mix(.30+.70*axial, smoothstep(.28,.86,axial), v);
        float film = pow(1.-v,3.);
        float glint = band*(.35+.65*axial);
        vec3 eye = normalize(cameraPosition-vWorld);
        vec3 n=normalize(vec3(.0056*x+.08*sin(x*21.+v*3.+swish*v),.64*exp(-v*18.)+.029*swish*v,1.));
        vec3 r=reflect(-eye,n);
        float rim=sq(max(0.,1.-abs(dot(n,eye))));
        float alpha=.024+.033*film+.042*density+.12*glint+.064*rim+.068*exp(-v*32.);
        vec3 reflectedSky=skyReflection(vec3(r.x,abs(r.y),r.z));
        // At this thickness the two wet interfaces break up the specular streaks.
        reflectedSky = min(reflectedSky, vec3(1.2,.90,.78));
        vec3 c=mix(vec3(.048,.29,.30),reflectedSky,.23+.25*rim);
        c+= vec3(.24,.47,.44)*glint + vec3(.07,.19,.18)*exp(-v*30.);
        float spray = smoothstep(.70, 1., v)*pow(threads, 4.)*axial;
        c += vec3(.14,.26,.26)*spray;
        gl_FragColor=vec4(c,alpha);
        `+finish+'}',
  });
  addMesh(optics,spillGeometry,fallingMaterial,'Spill film rounding the crest',8);

  const curb = new THREE.MeshStandardMaterial({
    color:0x506665,roughness:.34,metalness:.49,side:THREE.DoubleSide,
  });
  const sill = new THREE.MeshStandardMaterial({
    color:0x80a09b,roughness:.20,metalness:.66,side:THREE.DoubleSide,
  });
  addMesh(group,horizontal(EDGE+.01,EDGE+.38,8.89),curb,'Recovery channel floor');
  addMesh(group,vertical(EDGE+.38,8.755,8.968),curb,'Drain channel fascia');
  addMesh(group,horizontal(EDGE+.34,EDGE+.4,8.967),sill,'Wet steel channel lip');
  addMesh(group,vertical(EDGE+.012,8.68,BED+.015),curb,'Laminated glass shoe');
  addMesh(group,horizontal(BACK-.07,BACK+.016,10.195),sill,'Rear coping reveal');
  const channelMaterial=new THREE.ShaderMaterial({
    uniforms,vertexShader:basicVertex,side:THREE.DoubleSide,
    fragmentShader:common+glsl`
      uniform float uTime;
      void main(){
        float t=uTime*.052359878;
        vec2 p=vec2(vWorld.x,vUv.y);
        float hit=.5+.5*sin(p.x*13.3+1.4*sin(p.x*5.1+t*22.)+t*20.);
        float aeration=exp(-sq((p.y-.48-.06*sin(p.x*9.8+t*21.))*4.6))*(.25+.75*hit);
        float ring=pow(.5+.5*sin(p.x*26.8+p.y*18.-t*111.+2.*sin(p.x*8.8+p.y*8.+t*17.)),4.);
        vec3 c=vec3(.023,.138,.156)+vec3(.43,.57,.52)*aeration*(.24+.76*ring);
        gl_FragColor=vec4(c,1.);
        `+finish+'}',
  });
  addMesh(group,horizontal(EDGE+.017,EDGE+.35,8.96),channelMaterial,'Aerated water in overflow trough');
  const mirrorCamera=new THREE.PerspectiveCamera();
  const mirrorPlane=new THREE.Plane(), clipPlane=new THREE.Vector4(), q=new THREE.Vector4();
  const direction=new THREE.Vector3(), targetPoint=new THREE.Vector3();
  const clearColor=new THREE.Color(), size=new THREE.Vector2();
  const lastCameraPos=new THREE.Vector3(1e5,0,0), lastCameraDir=new THREE.Quaternion();
  const personPosition = new THREE.Vector3();
  let swimmerObjects=[], lastCaustic=-Infinity, lastMirror=-Infinity, lastCameraZoom=0;
  function captureMirror(renderer,world,camera) {
    if(camera.position.y<LEVEL+.06) { uniforms.uMirrorValid.value=0; return; }
    renderer.getDrawingBufferSize(size);
    const scale=Math.min(.47,680/Math.max(size.x,size.y));
    const width=Math.max(96,Math.round(size.x*scale)), height=Math.max(96,Math.round(size.y*scale));
    if(reflection.width!==width || reflection.height!==height) reflection.setSize(width,height);
    camera.updateWorldMatrix(true,false);
    mirrorCamera.copy(camera,false);
    camera.getWorldPosition(mirrorCamera.position);
    mirrorCamera.position.y=2*LEVEL-mirrorCamera.position.y;
    camera.getWorldDirection(direction);
    direction.y=-direction.y;
    mirrorCamera.up.setFromMatrixColumn(camera.matrixWorld,1);
    mirrorCamera.up.y=-mirrorCamera.up.y;
    mirrorCamera.lookAt(targetPoint.copy(mirrorCamera.position).add(direction));
    mirrorCamera.updateMatrixWorld();
    uniforms.uMirrorVP.value.multiplyMatrices(mirrorCamera.projectionMatrix,mirrorCamera.matrixWorldInverse);
    // Oblique near plane removes the hotel and city underneath the pool and
    // prevents them from appearing incorrectly as a second reflection.
    mirrorPlane.set(new THREE.Vector3(0,1,0),-LEVEL+.008).applyMatrix4(mirrorCamera.matrixWorldInverse);
    clipPlane.set(mirrorPlane.normal.x,mirrorPlane.normal.y,mirrorPlane.normal.z,mirrorPlane.constant);
    const proj=mirrorCamera.projectionMatrix, e=proj.elements;
    q.set((Math.sign(clipPlane.x)+e[8])/e[0],(Math.sign(clipPlane.y)+e[9])/e[5],-1,(1+e[10])/e[14]);
    clipPlane.multiplyScalar(2/clipPlane.dot(q));
    e[2]=clipPlane.x; e[6]=clipPlane.y; e[10]=clipPlane.z+1; e[14]=clipPlane.w;
    mirrorCamera.projectionMatrixInverse.copy(proj).invert();
    const oldBackground=world.background;
    const oldVisible=group.visible;
    group.visible=false;
    world.background=null;
    try {
      renderer.setRenderTarget(reflection);
      renderer.clear();
      renderer.render(world,mirrorCamera);
      uniforms.uMirrorValid.value=1;
    } finally {
      group.visible=oldVisible;
      world.background=oldBackground;
    }
  }
  return {
    group,
    setSunDirection(direction) { uniforms.uSun.value.copy(direction).normalize(); },
    setSwimmers(objects) { swimmerObjects=objects||[]; },
    update(t,dusk) {
      uniforms.uTime.value=((t%120)+120)%120;
      uniforms.uDusk.value=dusk ?? .4;
      const n=Math.min(swimmerObjects.length,12);
      uniforms.uSwimmerCount.value=n;
      for(let i=0;i<n;i++) {
        swimmerObjects[i].getWorldPosition(personPosition);
        uniforms.uSwimmers.value[i].set(personPosition.x,personPosition.z);
      }
    },
    beforeRender(renderer,world,camera) {
      const t=uniforms.uTime.value;
      const refreshCaustic=Math.abs(t-lastCaustic)>1/18;
      const moved=lastCameraPos.distanceToSquared(camera.position)>.001 || lastCameraDir.angleTo(camera.quaternion)>.001 || lastCameraZoom!==camera.zoom;
      const refreshMirror=Math.abs(t-lastMirror)>(moved? .07:.20) || (moved&&t===lastMirror);
      if(!refreshCaustic && !refreshMirror)return;
      const oldTarget=renderer.getRenderTarget(), oldAutoClear=renderer.autoClear;
      renderer.getClearColor(clearColor);
      const alpha=renderer.getClearAlpha(), shadowAuto=renderer.shadowMap.autoUpdate;
      const shadowPending=renderer.shadowMap.needsUpdate, xr=renderer.xr.enabled;
      renderer.setClearColor(0x000000,0);
      renderer.shadowMap.autoUpdate=false; renderer.shadowMap.needsUpdate=false;
      renderer.xr.enabled=false; renderer.autoClear=false;
      try {
        if(refreshCaustic) {
          renderer.setRenderTarget(photonMap.target);
          renderer.clear();
          renderer.render(photonMap.scene,photonMap.camera);
          uniforms.uCausticsValid.value=1;
          lastCaustic=t;
        }
        if(refreshMirror) {
          // On the first pass a receiving material may already expect a shadow
          // sampler. Populate the depth map before rendering the reflected roof.
          if(lastMirror === -Infinity && renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate=true;
          captureMirror(renderer,world,camera);
          lastMirror=t;
          lastCameraPos.copy(camera.position);
          lastCameraDir.copy(camera.quaternion);
          lastCameraZoom=camera.zoom;
        }
      } finally {
        renderer.setRenderTarget(oldTarget);
        renderer.setClearColor(clearColor,alpha);
        renderer.xr.enabled=xr;renderer.autoClear=oldAutoClear;
        renderer.shadowMap.autoUpdate=shadowAuto; renderer.shadowMap.needsUpdate=shadowPending;
      }
    },
  };
}
