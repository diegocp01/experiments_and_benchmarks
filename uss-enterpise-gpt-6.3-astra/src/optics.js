import { thermal, heatGLSL } from './motion.js';
import { waterColumn } from './dive.js';
import * as T from 'three';

// On thin, vertex-painted parts (hand rails, tools, helmets), interpolate
// pigment at a covered MSAA sample even if the pixel centre misses the face.
for (const stage of ['color_pars_vertex', 'color_pars_fragment']) {
  T.ShaderChunk[stage] = T.ShaderChunk[stage].replace('varying vec4 vColor', 'centroid varying vec4 vColor');
}

// The only directional emitters in this scene are two co-linear sun
// cameras. The wide camera sees the entire ship. Sampling it beyond the
// focus camera's footprint preserves parked jets' shadows in crew shots.
// Blend visibility instead of adding the two contributions, so a line in
// the overlap cannot double in darkness.
const lighting = T.ShaderChunk.lights_fragment_begin;
const directions = lighting.slice(
  lighting.indexOf('#if ( NUM_DIR_LIGHTS >'),
  lighting.indexOf('#if ( NUM_RECT_AREA_LIGHTS >'),
);
if (!directions.includes('directionalLightShadow')) throw Error('Directional shader chunk changed');
T.ShaderChunk.lights_fragment_begin = lighting.replace(
  directions,
  /* glsl */ `
#if ( NUM_DIR_LIGHTS == 2 ) && defined( RE_Direct ) && defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS == 2 )
  getDirectionalLightInfo( directionalLights[0], directLight );
  if (receiveShadow) {
    vec3 uvz = vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;
    vec3 edge = abs(uvz*2.-1.);
    float wide = smoothstep(.91,.985,max(max(edge.x,edge.y),edge.z));
    float fineVisibility=1., wideVisibility=1.;
    if (wide<1.) {
      DirectionalLightShadow s0=directionalLightShadows[0];
      fineVisibility=getShadow(directionalShadowMap[0],s0.shadowMapSize,s0.shadowIntensity,s0.shadowBias,s0.shadowRadius,vDirectionalShadowCoord[0]);
    }
    if (wide>0.) {
      DirectionalLightShadow s1=directionalLightShadows[1];
      wideVisibility=getShadow(directionalShadowMap[1],s1.shadowMapSize,s1.shadowIntensity,s1.shadowBias,s1.shadowRadius,vDirectionalShadowCoord[1]);
    }
    directLight.color*=mix(fineVisibility,wideVisibility,wide);
  }
  RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
#else
` +
    directions +
    '\n#endif\n',
);

// The linear scene, including sea spray and navigation lamps, is exposed
// once. All changes here are through the camera, never applied to the UI.
const fullscreen = /* glsl */ `
  varying vec2 st;
  void main() {
    st = position.xy * .5 + .5;
    gl_Position = vec4(position.xy, 1., 1.);
  }
`;
const common = /* glsl */ `
  varying vec2 st;
  uniform highp sampler2D sceneColor;
  uniform highp sampler2D sceneDepth;
  uniform vec4 lens;
  uniform vec2 pixel;
  uniform vec2 planes;
  uniform float night;
  float rangeAt(vec2 p) {
    float raw = texture2D(sceneDepth,p).r;
    return planes.x / ((1.-raw) + raw*planes.y);
  }
  vec3 pointAt(vec2 p) {
    return vec3((2.*p-1.+lens.zw)/lens.xy,-1.)*rangeAt(p);
  }
  float luma(vec3 c) { return dot(c,vec3(.2126,.7152,.0722)); }
  float ign(vec2 xy) {
    return fract(52.982*fract(dot(xy,vec2(.06711056,.00583715))));
  }
`;

// Six azimuths with four increasing radii. Reconstruct the tangent from the
// closest side of a depth discontinuity, then ask how far above that plane
// the first visible obstruction appears in each direction. Radius is metric.
const contact =
  common +
  /* glsl */ `
  uniform vec4 seaPlane;
  vec3 tangent(vec3 p,vec2 uv,vec2 stepUV){
    vec3 lo=p-pointAt(uv-stepUV);
    vec3 hi=pointAt(uv+stepUV)-p;
    return abs(hi.z)<abs(lo.z)?hi:lo;
  }
  void main(){
    vec2 uv=(floor(st/pixel)+.5)*pixel;
    vec3 p=pointAt(uv);
    float z=-p.z;
    gl_FragColor=vec4(0.,z,0.,1.);
    if(z>1650. || (seaPlane.w>=0. && dot(seaPlane,vec4(p,1.))<.7)) return;
    vec3 tx=tangent(p,uv,vec2(pixel.x,0.));
    vec3 ty=tangent(p,uv,vec2(0.,pixel.y));
    vec3 N=normalize(cross(tx,ty)+vec3(0.,0.,1.e-14));
    float metre=z*pixel.y*2./lens.y;
    float reach=clamp(.058*z+.055,.09,10.5);
    float r=clamp(reach/metre,6.,72.);
    float angle=ign(gl_FragCoord.xy)*1.047198;
    vec2 dir=vec2(cos(angle),sin(angle));
    float occ=0.;
    for(int i=0; i<6; i++){
      float ridge=0.,acc=0.;
      float delta=ign(gl_FragCoord.yx+float(i)*.3)-.5;
      for (int j=0; j<4; j++){
        float u=(float(j)+.62+delta*.69)*.25;
        float radius=1.12+r*u*u;
        vec2 tapUV=uv+floor(radius*dir+.5)*pixel;
        vec3 d=pointAt(tapUV)-p;
        float d2=max(dot(d,d),.000000000002);
        float above=max(0.,(dot(N,d)-.11*metre)*inversesqrt(d2)-.055);
        float w=above*max(0.,1.-d2/(reach*reach));
        ridge=max(ridge,w);
        acc+=w;
      }
      occ+=.73*ridge+.092*acc;
      dir=mat2(.5,.8660254,-.8660254,.5)*dir;
    }
    gl_FragColor.r=min(.87,occ*.316);
  }
`;

const scatter = /* glsl */ `
  uniform sampler2D inputImage;
  uniform vec2 dx;
  uniform float cutoff;
  varying vec2 st;
  vec3 tap(vec2 d){
    vec3 rgb=clamp(texture2D(inputImage,st+d*dx).rgb,0.,12.);
    if(cutoff<.001) return rgb;
    float hi=max(max(rgb.r,rgb.g),rgb.b);
    return rgb*smoothstep(.11*cutoff,1.33*cutoff,hi);
  }
  void main(){
    vec3 s=tap(vec2(0.))*4.;
    s+=tap(vec2(1.,1.))+tap(vec2(-1.,1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,-1.));
    gl_FragColor=vec4(s*.125,1.);
  }
`;

const develop =
  common +
  /* glsl */ `
  uniform sampler2D obscurance;
  uniform sampler2D halo1;
  uniform sampler2D halo2;
  uniform sampler2D halo3;

  uniform vec2 noiseShift;
  uniform float exposure;
  uniform vec4 seaPlane;
  uniform bool silverPrint;
  ${waterColumn}
  ${heatGLSL}


  float contactShade(vec2 uv,float d) {
    if(d>1640.)return 0.;
    float sum=0.,tot=.001;
    vec2 res=vec2(textureSize(obscurance,0));
    vec2 ctr=floor(uv*res);
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) {
      vec2 tap=ctr+vec2(float(x),float(y))+.5;
      vec2 sampleRG=texture2D(obscurance,tap/res).rg;
      vec2 disp=tap-uv*res;
      float dz=(sampleRG.y-d)*200./(d+.08);
      float w=1./(1.+dot(disp,disp)*1.9+dz*dz);
      sum+=sampleRG.x*w;
      tot+=w;
    }
    return sum/tot;
  }

  // The inspection camera must resolve the near skin and the far wing together.
  vec3 glow(sampler2D source,vec2 uv,float span) {
    vec2 d=pixel*span;
    vec3 c=texture2D(source,uv).rgb*4.;
    c+=texture2D(source,uv+vec2(d.x,0.)).rgb;
    c+=texture2D(source,uv-vec2(d.x,0.)).rgb;
    c+=texture2D(source,uv+vec2(0.,d.y)).rgb;
    c+=texture2D(source,uv-vec2(0.,d.y)).rgb;
    return .125*c;
  }
  void main() {
    vec2 uv=refracted(st,rangeAt(st));
    float d=rangeAt(uv);
    vec3 c=clamp(texture2D(sceneColor,uv).rgb,0.,32.);
    // Restore local contrast on close panels and threads after MSAA.
    // Bound the correction around highlights and silhouette edges.
    if(d<30.){
      vec3 avg=.25*(texture2D(sceneColor,uv+vec2(pixel.x,0.)).rgb+
                    texture2D(sceneColor,uv-vec2(pixel.x,0.)).rgb+
                    texture2D(sceneColor,uv+vec2(0.,pixel.y)).rgb+
                    texture2D(sceneColor,uv-vec2(0.,pixel.y)).rgb);
      vec3 lim=.124*c+.00085;
      c+=clamp((c-avg)*.48,-lim,lim)*(1.-smoothstep(12.,30.,d));
    }
    float occlusion=contactShade(uv,d);

    c*=1.-occlusion*mix(1.,.52,smoothstep(.1,.7,luma(c)));
    vec3 bloom=glow(halo1,uv,4.)*.48+glow(halo2,uv,10.)*.31+glow(halo3,uv,27.)*.21;
    c+=mix(.074,.28,night)*bloom;
    if(subTime>=0.)c=diving(c,pointAt(st));
    // Natural falloff towards the corners, without a hard crop at the
    // edge of the sensor. Keep sky haze and sunlight neutral.
    vec2 corner=st-.5;
    c*=exposure*(1.-dot(corner,corner)*.38);
    vec3 balance=mix(vec3(1.06,1.009,.936),vec3(1.,1.012,1.025),night);
    c*=balance;
    c=mix(vec3(luma(c)),c,mix(1.05,.97,night));
    vec3 aces=ACESFilmicToneMapping(c);
    vec3 agx=AgXToneMapping(c*1.32);
    c=mix(aces,agx,.21);
    c=mix(c,c*(.92+.15*smoothstep(.035,.54,c)),1.-night);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    float grain=ign(gl_FragCoord.xy+noiseShift)-ign(gl_FragCoord.yx+17.-noiseShift);
    if(silverPrint){
      // Warm yellow lens filter darkens the sea and lifts white clothing.
      // Fine emulsion noise lives in screen pixels, keeping rivets sharp.
      float film=dot(gl_FragColor.rgb,vec3(.46,.49,.05));
      float sea=1.-smoothstep(1.4,5.,dot(seaPlane,vec4(pointAt(uv),1.)));
      float viewDown=clamp(-dot(seaPlane.xyz,normalize(pointAt(uv))),0.,1.);
      film*=mix(1.,.93-.365*viewDown,sea);
      film=mix(film,smoothstep(.11,.805,film),.73);
      film=(film+.009+grain*.032)*(1.023-dot(corner,corner)*.34);
      gl_FragColor.rgb=vec3(film);
    }else gl_FragColor.rgb+=grain*mix(.009,.013,night);
  }
`;

export function optics(renderer) {
  const ready = renderer.extensions.has('EXT_color_buffer_float');
  const capture = new T.WebGLRenderTarget(1, 1, {
    samples: Math.min(4, renderer.capabilities.maxSamples),
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    type: T.HalfFloatType,
  });
  capture.texture.name = 'Linear exposure';
  const ao = new T.WebGLRenderTarget(1, 1, { format: T.RGFormat, type: T.HalfFloatType, depthBuffer: false });
  const pyramid = [4, 10, 26].map(
    () => new T.WebGLRenderTarget(1, 1, { depthBuffer: false, type: T.HalfFloatType }),
  );
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const scene = new T.Scene();
  const triangle = new T.BufferGeometry();
  triangle.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const quad = new T.Mesh(triangle);
  quad.frustumCulled = false;
  scene.add(quad);
  const v = (value) => ({ value });
  const shared = {
    ...thermal,
    sceneColor: v(capture.texture),
    sceneDepth: v(capture.depthTexture),
    pixel: v(new T.Vector2()),
    lens: v(new T.Vector4()),
    planes: v(new T.Vector2()),
    seaPlane: v(new T.Vector4()),
    night: v(0),
    silverPrint: v(false),
    eyeToHull: v(new T.Matrix4()),
    subTime: v(-1),
    subTravel: v(0),
    shafts: v(null),

    exposure: v(1),
    noiseShift: v(new T.Vector2()),

    obscurance: v(ao.texture),
    halo1: v(pyramid[0].texture),
    halo2: v(pyramid[1].texture),
    halo3: v(pyramid[2].texture),
  };
  const material = (fragmentShader, uniforms = shared, toneMapped = false) =>
    new T.ShaderMaterial({
      vertexShader: fullscreen,
      fragmentShader,
      uniforms,
      toneMapped,
      depthWrite: false,
      depthTest: false,
    });
  const shadows = material(contact);
  const gather = pyramid.map((_, i) =>
    material(scatter, {
      inputImage: v(i === 0 ? capture.texture : pyramid[i - 1].texture),
      dx: v(new T.Vector2()),
      cutoff: v(0),
    }),
  );
  const finish = material(develop, shared, true);
  function pass(material, target) {
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
  }
  const dims = new T.Vector2();
  const stats = { triangles: 0, calls: 0, post: ready };
  function render(world, eye, time, night, silverPrint = false, sub = null) {
    const [w, h] = renderer.getDrawingBufferSize(dims);
    if (ready && (w !== capture.width || h !== capture.height)) {
      capture.setSize(w, h);
      ao.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
      pyramid.forEach((t, i) => {
        const s = [4, 10, 26][i];
        t.setSize(Math.ceil(w / s), Math.ceil(h / s));
        gather[i].uniforms.dx.value.set(0.5 / t.width, 0.5 / t.height);
      });
      shared.pixel.value.set(1 / w, 1 / h);
    }
    if (ready) renderer.setRenderTarget(capture);
    renderer.render(world, eye);
    stats.triangles = renderer.info.render.triangles;
    stats.calls = renderer.info.render.calls;
    if (!ready) return;
    const m = eye.projectionMatrix.elements,
      a = eye.matrixWorld.elements;
    shared.seaPlane.value.set(a[1], a[5], a[9], a[13]);
    shared.lens.value.set(m[0], m[5], m[8], m[9]);
    shared.planes.value.set(eye.near, eye.near / eye.far);
    shared.night.value = night;
    shared.silverPrint.value = silverPrint;
    shared.eyeToHull.value.copy(eye.matrixWorld);
    shared.subTime.value = sub ? time : -1;
    shared.subTravel.value = sub?.travel.value || 0;
    shared.shafts.value = sub?.foam.value || null;

    shared.noiseShift.value.set(Math.floor(time * 24) % 49, Math.floor(time * 23) % 43);
    shared.exposure.value = 1.04 + night * 0.19;
    gather[0].uniforms.cutoff.value = 0.97 - 0.68 * night;
    pass(shadows, ao);
    gather.forEach((material, i) => pass(material, pyramid[i]));
    pass(finish, null);
  }
  return { render, stats, ready };
}
