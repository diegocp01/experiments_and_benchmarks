import * as T from 'three';
import { rand } from './kit.js';
import { screwRadius, advance, bladeCount } from './screws.js';

// The same surface and capillary normals as seen from above. Inside
// Snell's window the camera sees refracted sky. Beyond it reflected
// water dominates, broken by bubbles below the overturning crests.
export const ceiling = /* glsl */ `
  if(cameraPosition.y<-.2){
    float k=clamp(dot(N,-V),0.,1.);
    float transmission=smoothstep(.642,.686,k);
    vec3 direction=refract(-V,-N,1.333);
    vec3 skyThrough=air(direction)*vec3(.52,.87,1.06);
    float daylight=pow(max(0.,dot(direction,sun)),290.);
    vec3 reflectedWater=vec3(.008,.067,.095)*(.37+.62*smoothstep(-.46,.05,R.y));
    vec3 col=mix(reflectedWater,skyThrough,transmission);
    vec4 water=waterState(p);
    float shade=visibility(world,1.);
    vec4 turbulence=texture2D(foam,drift*.14+.082*gradient);
    float foamLine=smoothstep(.35,.87,water.b*.78+turbulence.r*.49+.22*compression);
    col=mix(col,vec3(.34,.56,.63)*(.51+turbulence.b),foamLine*.79);
    col+=vec3(.9,1.2,1.4)*daylight*transmission;
    col*=mix(.38,1.,shade);
    gl_FragColor=vec4(col*mix(1.,.12,night),1.);
    return;
  }
`;

// Wavelength-dependent attenuation in camera space. Depth and the
// directional path to daylight are measured in metres. A short-range
// neutral inspection light keeps the true paint readable in close-ups.
export const waterColumn = /*glsl*/ `
  uniform mat4 eyeToHull;
  uniform float subTime;
  uniform float subTravel;
  uniform sampler2D shafts;
  vec3 diving(vec3 c, vec3 p){
    vec3 hit=(eyeToHull*vec4(p,1.)).xyz;
    float d=length(p);
    vec3 ray=mat3(eyeToHull)*normalize(p);
    float up=.5+.5*ray.y;
    float depth=max(0.,-eyeToHull[3].y);
    float t=subTime;
    float dist=min(d,84.);
    vec2 drift=vec2(0.,subTravel);
    vec2 base=eyeToHull[3].xz-drift+vec2(.55,-.37)*depth;
    vec2 path=ray.xz-vec2(.55,-.37)*ray.y;
    float shaftsSum=0.;
    for(int i=0;i<5;i++){
      float w=(float(i)+.25)*.2;
      vec2 uv=(base+path*w*dist)*.013;
      shaftsSum+=.2*texture2D(shafts,uv+vec2(.007,-.013)*t).a;
    }
    float sunStrength=exp(-.028*depth);
    float rays=clamp(.69+shaftsSum*.71,.67,1.48);
    vec3 radiance=mix(vec3(.002,.008,.023),vec3(.017,.161,.23),pow(up,1.88));
    radiance*=mix(.127,1.,sunStrength)*rays*mix(1.,.103,night);
    vec3 through=exp(-vec3(.068,.034,.027)*d);
    float beam=exp(-dot(st-.5,st-.5)*4.7)*exp(-.105*d);
    vec3 bounce=vec3(.53,.74,.77)*exp(-.031*max(-hit.y,0.));
    vec2 caustic=(hit.xz-drift-vec2(.55,-.37)*hit.y)*.114;
    float ripples=texture2D(shafts,caustic+vec2(.045,-.106)*t).r;
    float lines=texture2D(shafts,caustic*.677-vec2(.061,.085)*t+.052*ripples).a;
    float sunlight=.83+.45*pow(clamp(lines+ripples-.43,0.,1.18),2.36);
    bounce*=mix(1.,sunlight*rays,1.-smoothstep(30.,71.,d));
    vec3 lit=c*(bounce+beam*vec3(1.87,1.02,.78));
    return mix(radiance,lit,through);
  }
`;

function snow(seed, count, wake = false) {
  const g = new T.BufferGeometry(),
    attr = new Float32Array(count * 3);
  for (let j = 0; j < attr.length; j++) attr[j] = seed();
  g.setAttribute('position', new T.BufferAttribute(attr, 3));
  g.setDrawRange(0, count);
  const m = new T.ShaderMaterial({
    uniforms: {
      clock: { value: 0 },
      dist: { value: 0 },
      rate: { value: 0 },
      darkness: { value: 0 },
      height: { value: 0 },
      hub: { value: new T.Vector3() },
      hand: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    defines: wake ? { TRAIL: 1 } : {},
    vertexShader: /*glsl*/ `
      uniform float clock,dist,rate,darkness,height,hand;
      uniform vec3 hub;
      varying float weight;
      void main(){
        const float tau=6.2831853;
        float s=position.x;
        float r=position.y;
        float a=position.z;
        float tint=fract(s*37.+r*18.);
        float sharp=fract(37.*a+17.*s+13.*r);
        vec3 p;
        float size;
        #ifdef TRAIL
          // Emission phase follows the same turn count as the five blades.
          // The trail opens up downstream and rises as bubbles decelerate.
          float speed=1.28+.11*(tint-.5);
          float f=fract(s+dist*speed/41.);
          float age=f*41.;
          float n=floor(a*${bladeCount}.);
          float angle=tau*(n/${bladeCount}.+(dist-age/speed)/${advance})+hand;
          angle+=age*.134+(2.*fract(a*${bladeCount}.)-1.)*(.041+.032*age);
          float radius=${screwRadius}*(.945+.104*r)+(.057+.021*r)*age+sin(15.*s+clock+age)*f*.714;
          radius*=.966+.033*smoothstep(0.,.31,f)+(.055+.29*f)*(sharp-.5);
          angle=-sign(hand)*angle;
          p=hub+vec3(radius*cos(angle),radius*sin(angle)+f*f*3.5,age+.34);
          size=(.018+.076*sharp*sharp)*(1.+f*1.35);
          weight=.724*rate*rate*(.17+tint)*smoothstep(.0,.04,f)*(1.-smoothstep(.32,1.,f))*(1.-smoothstep(-2.,-.37,p.y));
        #else
          vec3 l=vec3(s,r,a)*29.+vec3(.16*sin(clock*.32+r*51.),clock*(.02+sharp*.045),dist);
          vec3 delta=mod(l-cameraPosition+14.5,29.)-14.5;
          p=cameraPosition+delta;
          size=.0017+.012*sharp*sharp;
          weight=.32*(.09+.76*tint)*(1.-smoothstep(7.,14.,length(delta)))*smoothstep(.24,1.5,length(delta));
        #endif
        vec4 eye=viewMatrix*vec4(p,1.);
        float projected=size*height*projectionMatrix[1][1]*.5/max(-eye.z,.12);
        weight*=clamp(projected,.07,1.)*mix(1.,.52,darkness);
        gl_PointSize=clamp(projected,1.1,15.);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: /*glsl*/ `
      varying float weight;
      void main(){
        vec2 u=2.*gl_PointCoord-1.;
        float r=dot(u,u);
        float glint=(1.-smoothstep(.01,.23,dot(u+vec2(.24),u+vec2(.24))));
        gl_FragColor=vec4(vec3(.54,.86,1.02),weight*(.57+.62*glint)*(1.-smoothstep(.14,1.,r)));
      }`,
  });
  const o = new T.Points(g, m);
  o.frustumCulled = false;
  o.renderOrder = 9;
  return o;
}

export function submersible(scene, sea) {
  const rng = rand(651985),
    particles = new T.Group();
  const clouds = [snow(rng, 9400), ...Array.from({ length: 4 }, () => snow(rng, 20700, true))];
  particles.add(...clouds);
  particles.visible = false;
  scene.add(particles);
  const beam = new T.PointLight(0xfff3de, 0, 35, 1.45);
  scene.add(beam);
  const backdrop = new T.Mesh(
    new T.SphereGeometry(16000, 40, 24),
    new T.ShaderMaterial({
      depthWrite: false,
      side: T.BackSide,
      uniforms: { night: { value: 0 } },
      vertexShader:
        'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}',
      fragmentShader: `varying vec3 dir;uniform float night;
      void main(){float k=normalize(dir).y;
      gl_FragColor=vec4(mix(vec3(.067,.097,.131),vec3(.49,.59,.69),.51+.46*sin(k*1.85))*mix(1.,.094,night),1.);}`,
    }),
  );
  backdrop.visible = false;
  scene.add(backdrop);
  const subColor = new T.Color(0.004, 0.025, 0.048);
  function update(view, ship, camera, air, time, night, speed, height) {
    const dive = view === 15,
      profile = view === 16;
    const travel = sea.wake.params.travel.value;
    const drive = ship.userData.runningGear;
    drive.group.visible = profile || dive;
    drive.update(travel);
    sea.ocean.visible = !profile;
    sea.ocean.material.uniforms.modelOnly.value = profile;
    sea.dome.visible = sea.spray.visible = !profile && !dive;
    if (air.guard && (profile || dive)) air.guard.group.visible = false;
    backdrop.visible = profile;
    backdrop.material.uniforms.night.value = night;
    beam.intensity = 0;

    particles.visible = dive;
    scene.background = dive ? subColor : null;
    scene.fog.near = profile ? 18000 : 360;
    scene.fog.far = profile ? 21000 : 5100;
    if (profile) {
      sea.fill.intensity += 0.47 - 0.17 * night;
      scene.environmentIntensity += 0.28;
      sea.fill.groundColor.setHex(0xecddcd);
      beam.position.copy(camera.position);
      beam.intensity = 1.12;
    }
    if (!dive) return;
    sea.fill.intensity += 1.8 - 0.96 * night;
    scene.environmentIntensity += 0.49 - 0.12 * night;
    beam.position.copy(camera.position);
    const distance = camera.position.distanceTo(drive.screws[0].position);
    beam.intensity = Math.min(32, 1.8 * distance ** 1.14);
    for (let i = 0; i < clouds.length; i++) {
      const o = clouds[i],
        u = o.material.uniforms;
      u.clock.value = time;
      u.dist.value = travel;
      u.height.value = height;
      u.darkness.value = night;
      u.rate.value = speed / 15.433;
      if (i) {
        const a = drive.shafts[i - 1];
        u.hub.value.set(a.x, a.y, a.z * ship.scale.z);
        u.hand.value = a.side * (a.inner ? 0.274 : (2 * Math.PI) / bladeCount - 0.15);
        o.visible = speed > 0.26 && camera.position.z > 21;
      }
    }
  }
  return { update };
}
