import { lacquer, coat, wear, surfaceGLSL } from './detail.js';
// Navy aircraft paint at two separate scales. Colour atlases carry the large
// markings and primer patches. Joint lines stay mathematical down to the
// inspection distance. The lookup stores segment IDs, never a raster line.
import * as T from 'three';
import { legends } from './stencils.js';
import { rand } from './kit.js';
let guides, grain;
const N = 512;
function table(data, w, h, format, type, name) {
  const tex = new T.DataTexture(data, w, h, format, type);
  tex.name = name;
  tex.needsUpdate = true;
  return tex;
}
// Four nearest segments to each 4x4 cell. Each segment is stored once, with
// full float endpoints. The small table is shared by the entire air wing.
function indexLines(borders) {
  const ids = new Uint16Array(4 * N * N);
  const weights = new Float32Array(ids.length).fill(Infinity);
  const curves = [0, 0, 0, 0];
  for (const points of borders)
    for (let i = 2; i < points.length; i += 2) {
      const ax = points[i - 2],
        ay = points[i - 1],
        bx = points[i],
        by = points[i + 1];
      const ux = bx - ax,
        uy = by - ay,
        ll = ux * ux + uy * uy;
      if (ll < 1e-4) continue;
      const tag = curves.length / 4;
      curves.push(ax, ay, bx, by);
      for (
        let y = Math.max(0, Math.floor((Math.min(ay, by) - 7) / 4));
        y <= Math.min(N - 1, Math.floor((Math.max(ay, by) + 7) / 4));
        y++
      )
        for (
          let x = Math.max(0, Math.floor((Math.min(ax, bx) - 7) / 4));
          x <= Math.min(N - 1, Math.floor((Math.max(ax, bx) + 7) / 4));
          x++
        ) {
          const dx = 4 * x + 2 - ax,
            dy = 4 * y + 2 - ay;
          const along = Math.max(0, Math.min(1, (dx * ux + dy * uy) / ll));
          const d = (dx - ux * along) ** 2 + (dy - uy * along) ** 2;
          if (d > 50) continue;
          const k = (x + N * y) * 4;
          if (d >= weights[k + 3]) continue;
          let a = k + 3;
          while (a > k && weights[a - 1] > d) {
            weights[a] = weights[a - 1];
            ids[a] = ids[a - 1];
            a--;
          }
          weights[a] = d;
          ids[a] = tag;
        }
    }
  const h = Math.ceil(curves.length / (256 * 4));
  const positions = new Float32Array(256 * 4 * h);
  positions.set(curves);
  return {
    seamIndex: table(ids, N, N, T.RGBAIntegerFormat, T.UnsignedShortType, 'Airframe · joint index'),
    seamGuide: table(positions, 256, h, T.RGBAFormat, T.FloatType, 'Airframe · joint vectors'),
  };
}
// Tileable orange peel, sanding lines, chips and local gloss. Project into
// aircraft space, so patches do not slide when the wings or gear move.
function stipple() {
  const n = 512,
    r = rand(4918);
  const noise = Float32Array.from({ length: n * n }, () => r() - 0.5);
  const i = (x, y) => (x & 511) + (y & 511) * n;
  const amt = (x, y, t, k = t) => {
    const a = Math.floor(x / t) * t,
      b = Math.floor(y / k) * k;
    const f = (x - a) / t,
      g = (y - b) / k;
    const u = f * f * (3 - 2 * f),
      v = g * g * (3 - 2 * g);
    return (
      (1 - v) * ((1 - u) * noise[i(a, b)] + u * noise[i(a + t, b)]) +
      v * ((1 - u) * noise[i(a, b + k)] + u * noise[i(a + t, b + k)])
    );
  };
  const ink = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const k = i(x, y),
        spot = amt(x, y, 8) * 0.47 + amt(x, y, 32) * 0.39 + amt(x, y, 64) * 0.22;
      const scratch = 0.46 * amt(x, y, 2, 32) + 0.35 * amt(x, y, 8, 128);
      ink[k * 4] = 127 + 245 * (spot + 0.23 * scratch + 0.34 * noise[k]);
      ink[k * 4 + 1] = 127 + 216 * (noise[k] * 0.67 + 0.28 * amt(x, y, 2) + 0.21 * scratch);
      ink[k * 4 + 2] = 127 + 195 * (0.56 * scratch + spot * 0.38 + amt(x, y, 128) * 0.48 + 0.11 * noise[k]);
      ink[k * 4 + 3] = noise[k] > 0.492 ? 37 : 0;
    }
  for (let j = 0; j < 134; j++) {
    const x = r() * 512,
      y = r() * 512,
      a = r() * 6.28,
      length = 2 + Math.floor(87 * r() ** 3);
    const v = 36 + 219 * r();
    for (let k = 0; k < length; k++)
      if (r() > 0.22)
        ink[4 * i(Math.round(x + Math.cos(a) * k), Math.round(y + Math.sin(a) * k)) + 3] =
          v * (0.33 + 0.67 * Math.sin((k / length) * Math.PI));
  }
  const tile = table(
    new Uint8Array(ink.buffer),
    n,
    n,
    T.RGBAFormat,
    T.UnsignedByteType,
    'Topcoat · stipple and abrasion',
  );
  tile.wrapS = tile.wrapT = T.RepeatWrapping;
  tile.generateMipmaps = true;
  tile.minFilter = T.LinearMipmapLinearFilter;
  tile.magFilter = T.LinearFilter;
  tile.anisotropy = 4;
  return tile;
}
const inputs = /* glsl */ `
  uniform highp usampler2D seamIndex;
  uniform highp sampler2D seamGuide;
  uniform sampler2D depositedSalt;
  uniform sampler2D primer;
  uniform sampler2D outlines;
  centroid varying vec3 aircraftP;
  centroid varying vec3 aircraftN;
  float lineCoverage(float d,float radius,float pixel){
    // Integrate a narrow line over the fragment's projected width.
    float w=max(pixel,.001);
    return clamp((radius+.5*w-d)/w,0.,1.)-clamp((-radius+.5*w-d)/w,0.,1.);
  }
  vec4 surfaceSample(vec3 p,vec3 weights) {
    return weights.x*texture2D(primer,p.yz)+weights.y*texture2D(primer,p.xz)+weights.z*texture2D(primer,p.xy);
  }
`;
const finish = /* glsl */ `
  vec3 wt=abs(aircraftN);
  wt=wt*wt;wt*=wt;wt/=max(.00001,dot(wt,vec3(1.)));
  vec3 baseP=aircraftP;
  vec2 atlas=vec2(vMapUv.x,1.-vMapUv.y)*2048.;
  bool coated=atlas.y<1430. || (atlas.x>1830. && atlas.y>1790. && atlas.y<1940.);
  float focus=1.-smoothstep(18.,67.,vViewPosition.z);
  vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
  vec2 ax=dFdx(atlas),ay=dFdy(atlas);
  float dUV=ax.x*ay.y-ax.y*ay.x;
  vec3 mmU=(ay.y*dx-ax.y*dy)*(1000./max(1.e-9,abs(dUV)));
  vec3 mmV=(ax.x*dy-ay.x*dx)*(1000./max(1.e-9,abs(dUV)));
  float mmScreen=max(.04,500.*(length(dx)+length(dy)));
  float footprint=clamp(.5*(length(ax)+length(ay)),.006,30.);
  // Physical wavelengths. The fine layer is sampled about twice per mm.
  vec4 grit=surfaceSample(baseP*3.89,wt);
  vec4 fade=surfaceSample(baseP*.407+vec3(.23,.1,.72),wt);
  vec4 dirt=surfaceSample(baseP*vec3(1.18,1.51,.23)+.4,wt);
  float abrasion=grit.a;
  float paint=(grit.r-.5)*.29+(fade.r-.5)*.245+(dirt.b-.5)*.39+(grit.g-.5)*.137;
  float micro=(grit.g-.5)*.000069+(grit.r-.5)*.000083+(fade.r-.5)*.00022-abrasion*.000056;
  float patina=0.,gap=0.,ring=0.,bore=0.,crown=0.,blade=0.;
  float relief=0.,wakeDirt=0.;
  float hide=0.;
  vec3 lacquerField=vec3(.5,.46,0.);
  if(focus>.001){
    // A layer fixed in metres continues across the atlas seams. Stretch
    // dirt downstream along the aircraft's local longitudinal axis.
    vec3 point=vec3(abs(baseP.x),baseP.yz);
    float salt=wear3(point*.461+.11,wt);
    float scuff=wear3(point*1.205+.45,wt);
    float streaks=wear3(point*vec3(1.2,1.39,.137)+.1,wt);
    float heel=smoothstep(.61,.87,scuff*.7+.3*salt);
    wakeDirt=clamp(.33+.91*(streaks-.42)+.55*(salt-.5),0.,1.);
    // Aircraft motion pulls residue aft. Break symmetry in the grime
    // while retaining exact symmetry of the manufactured hardware.
    vec3 streak=wt.x*texture2D(depositedSalt,baseP.yz*vec2(.58,.14)).rgb+
                wt.y*texture2D(depositedSalt,baseP.xz*vec2(.53,.11)).rgb+
                wt.z*texture2D(depositedSalt,baseP.xy*.51).rgb;
    // Travel is toward -Z, leaving narrow trails aft of the panel lips.
    // Keep the streaks attached to the aircraft rather than its UV islands.
    lacquerField=wt.x*texture2D(lacquer,baseP.yz*vec2(.94,.36)).rgb+
                 wt.y*texture2D(lacquer,baseP.xz*vec2(.94,.36)).rgb+
                 wt.z*texture2D(lacquer,baseP.xy*.86).rgb;
    float scar=streak.b*(.51+.78*wakeDirt);
    hide=heel+.53*scar;
    paint+=focus*(.21*(streak.r-.49)-.34*(streak.g-.5)-.21*scar);
    micro+=focus*(.00015*(streak.r-.49)-.00012*scar);
    paint+=focus*.76*((salt-.493)*.445+(streaks-.494)*.37+(scuff-.49)*.29-.205*heel);
    micro+=focus*((salt-.48)*.00022+(scuff-.47)*.000183+.00013*heel);
  }
  if(coated&&footprint<6.0){
    ivec2 cell=clamp(ivec2(atlas*.25),ivec2(0),ivec2(511));
    uvec4 ids=texelFetch(seamIndex,cell,0);
    for(int k=0;k<4;k++){
      int id=int(ids[k]);
      if(id==0)break;
      vec4 path=texelFetch(seamGuide,ivec2(id%256,id/256),0);
      vec2 axis=path.zw-path.xy;
      float len=max(length(axis),.0001);
      axis/=len;
      vec2 v=atlas-path.xy;
      float run=dot(v,axis);
      vec2 across=vec2(-axis.y,axis.x);
      float side=dot(v,across);
      float d=length(vec2(run-clamp(run,0.,len),side));
      float pixel=max(.012,abs(dot(across,ax))+abs(dot(across,ay)));
      float line=lineCoverage(d,.153,pixel);
      float nearD=1.-smoothstep(.08,1.4,d);
      gap=max(gap,line);
      relief=max(relief,.00038*nearD+.00029*line);
      patina=max(patina,(1.-smoothstep(.13,4.4,d))*.124);
      if(len<5.)continue;
      float repeatCount=max(1.,floor(len/8.4+.5));
      float interval=len/repeatCount;
      vec2 q=vec2(run-(clamp(floor(run/interval),0.,repeatCount-1.)+.5)*interval,side-1.72);
      // Convert the fragment back through the UV Jacobian into skin
      // millimetres. A countersunk fastener stays circular on tapered panels.
      vec2 off=q.x*axis+q.y*across;
      vec3 physical=off.x*mmU+off.y*mmV;
      float rt=length(physical);
      vec3 tang=normalize(mmU*axis.x+mmV*axis.y+vec3(1.e-9));
      float qx=dot(physical,tang);
      float qy=sign(q.y)*sqrt(max(0.,rt*rt-qx*qx));
      float aa=mmScreen;
      float radius=min(len>107.?3.25:4.1,1.14*min(length(mmU),length(mmV)));
      if(radius<1.)continue;
      float rim=lineCoverage(abs(rt-radius),.32,aa);
      ring=max(ring,rim);
      float top=1.-smoothstep(radius-.12-aa*.5,radius+.15+aa*.5,rt);
      crown=max(crown,top);
      float slot=max(abs(qx-.33*qy)-radius*.49,abs(qy+.33*qx)-.42);
      blade=max(blade,(1.-smoothstep(-aa*.5,aa*.5,slot))*(1.-smoothstep(1.,3.,aa))*step(6.,len)*step(len,107.));
      bore=max(bore,1.-smoothstep(.32,.92+aa*.4,rt));
    }
    // Primer and dirt pile up unevenly against the lips of access covers.
    patina*=.72+2.6*wakeDirt;
    float fine=1.-smoothstep(2.5,8.6,mmScreen);
    float readLine=1.-smoothstep(2.,6.,footprint);
    // Hand-rubbed edges beside the access panels catch a cooler reflection
    // than the flatter, discoloured paint immediately downstream.
    float primerEdge=clamp((patina-.04)*3.35,0.,1.)*(1.-gap)*fine;
    float rawEdge=primerEdge*smoothstep(.49,.78,.65*lacquerField.g+.35*lacquerField.r);
    diffuseColor.rgb*=1.+.4*rawEdge;
    micro+=.000184*rawEdge;
    hide+=.92*rawEdge;
    gap*=readLine;patina*=readLine;
    crown*=fine;ring*=fine;bore*=fine;
    micro+=(-relief+.00017*crown-.000154*ring-.000217*blade)*fine;
  }
  diffuseColor.rgb=clamp(diffuseColor.rgb,vec3(.001),vec3(1.));
  float gain=coated?1.:.54;
  diffuseColor.rgb*=1.+(paint*gain+.16*abrasion)*(.36+.64*focus);
  diffuseColor.rgb*=1.-min(.79,gap*.61+patina+ring*.51+blade*.67+crown*.106+bore*.31);
  diffuseColor.rgb*=1.-.075*fade.a;
  roughnessFactor=clamp(.595+(.44*(fade.b-.5)+.21*(dirt.b-.5)+.12*(grit.b-.5))*gain-.18*crown-.17*abrasion,.28,.89);
  metalnessFactor=clamp(metalnessFactor+(.41*crown+.4*abrasion)*gain,0.,.76);
  diffuseColor.rgb*=1.-focus*patina*vec3(.21,.27,.34);
  roughnessFactor=clamp(roughnessFactor+focus*(.156*(wakeDirt-.4)-.16*hide),.21,.93);
  if(coated){
    float microScratch=focus*(lacquerField.r-.496);
    float patchTone=focus*(lacquerField.g-.461);
    float buildUp=max(0.,lacquerField.b-.055)*focus;
    float scoured=buildUp*clamp(.28+patina*4.1+crown*.94+ring+hide*.56,0.,1.);
    float tarnish=clamp(.31*buildUp+scoured*.35,0.,.58);
    diffuseColor.rgb*=max(.41,1.+.69*patchTone+.345*microScratch-.58*scoured);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.114,.103,.083),tarnish*(.57+.38*wakeDirt));
    roughnessFactor=clamp(roughnessFactor+.39*patchTone+.22*microScratch-.22*scoured,.22,.92);
    metalnessFactor=min(.8,metalnessFactor+.27*scoured);
    micro+=.00019*microScratch-.000285*scoured+.00017*patchTone;
  }
  if(!coated&&atlas.y>1950.&&abs(atlas.x-1870.)<.3){
    // Visible metal on hot exhaust liners. Heat oxide and soot interrupt
    // the reflection around the petals, with fine streaks running aft.
    float burn=1.-smoothstep(.081,.31,diffuseColor.r);
    roughnessFactor=mix(roughnessFactor,.405+.165*wakeDirt,burn);
    metalnessFactor=mix(metalnessFactor,.56,burn);
    diffuseColor.rgb*=1.+burn*vec3(.14,.087,.245)*(grit.r-.18);
  }
  if(!coated&&diffuseColor.r<.051&&vMapUv.x<1.5){
    float grime=clamp((dirt.r-.5)*2.61+(fade.g-.5)*1.56+(grit.r-.5)*.73,0.,1.);
    diffuseColor.rgb+=vec3(.024,.021,.019)*grime*focus;
    roughnessFactor=mix(roughnessFactor,.83,.78*focus);
    micro+=grit.g*.00014*focus;
  }
  vec3 a=cross(dy,normal),b=cross(normal,dx);
  float determinantP=dot(a,dx);
  vec3 grad=(dFdx(micro)*a+dFdy(micro)*b)*sign(determinantP)/max(abs(determinantP),1.e-10);
  normal=normalize(normal-clamp(grad,vec3(-.244),vec3(.244))*gain*focus);
`;
export function finishAircraft(shader, lines) {
  guides ??= indexLines(lines);
  grain ??= stipple();
  shader.uniforms.serviceWear = wear;
  shader.uniforms.lacquer = lacquer;
  shader.uniforms.depositedSalt = coat;
  shader.uniforms.outlines = { value: legends() };
  shader.uniforms.primer = { value: grain };
  shader.uniforms.seamIndex = { value: guides.seamIndex };
  shader.uniforms.seamGuide = { value: guides.seamGuide };
  shader.vertexShader =
    'centroid varying vec3 aircraftP; centroid varying vec3 aircraftN;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n aircraftP=position; aircraftN=normal;',
    );
  shader.fragmentShader =
    surfaceGLSL +
    'uniform sampler2D lacquer;\n' +
    inputs +
    shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
    if(vMapUv.x>1.5){
      vec2 st=vec2(vMapUv.x-2.,-vMapUv.y);
      float field=texture2D(outlines,st).r;
      // Reconstruct the contour at the pixel footprint. Widen only the
      // subpixel marks to keep thin legends legible from the flight deck.
      float threshold=.5-.068*smoothstep(.002,.017,length(fwidth(st)));
      if(field<threshold)discard;
    }else{
      #include <map_fragment>
    }
    `,
      )
      .replace('#include <normal_fragment_maps>', finish);
}

// Reuse the same paint tile for deck vehicles and small metal fittings.
// Work in local coordinates so moving parts retain their own wear patterns.
function hardwareShader(shader) {
  shader.uniforms.primer = { value: (grain ??= stipple()) };
  const attributes = 'centroid varying vec3 enamelP; centroid varying vec3 enamelN;\n';
  shader.vertexShader =
    attributes +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
    #include <begin_vertex>
    enamelP=position;
    enamelN=normal;
  `,
    );
  shader.fragmentShader =
    attributes +
    `
  uniform sampler2D primer;
  vec4 millScale(vec3 p,vec3 w){
    return w.x*texture2D(primer,p.yz)+w.y*texture2D(primer,p.xz)+w.z*texture2D(primer,p.xy);
  }
  ` +
    shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `
    #include <normal_fragment_maps>
    vec3 weights=enamelN*enamelN;
    weights*=weights;
    weights/=max(.00001,dot(vec3(1.),weights));
    vec4 grain=millScale(enamelP*4.62,weights),salt=millScale(enamelP*vec3(.89,1.15,.44)+.45,weights);
    vec4 haze=millScale(enamelP*vec3(.337,.139,.172),weights);
    float peel=max(grain.a,salt.a*.83);
    float nearPaint=1.-smoothstep(6.,36.,vViewPosition.z);
    float grease=smoothstep(.62,1.,salt.b*.52+grain.b*.15+haze.r*.51);
    float burnish=(.082*(grain.g-.5)+.124*(grain.r-.5)+.248*(salt.b-.5)+.252*(haze.r-.5));
    diffuseColor.rgb*=1.+(burnish-.28*grease)*(.33+.67*nearPaint);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.194,.19,.163)*(.74+.61*salt.r),peel*nearPaint);
    metalnessFactor=min(1.,metalnessFactor+peel*.61*nearPaint);
    roughnessFactor=clamp(roughnessFactor+(.21*(salt.r-.5)+burnish*.48-peel*.21)*nearPaint,.228,.96);
    float grit=.000098*(grain.g-.5)+.000127*(salt.r-.5)+.00019*(haze.r-.5)-.00011*peel;
    vec3 xx=dFdx(-vViewPosition),yy=dFdy(-vViewPosition);
    vec3 up=cross(yy,normal),rt=cross(normal,xx);
    float det=dot(up,xx);
    vec3 relief=sign(det)*(dFdx(grit)*up+dFdy(grit)*rt)/max(1.e-11,abs(det));
    normal=normalize(normal-clamp(relief,-.20,.20)*nearPaint);
  `,
    );
}
export function wornEnamel(mat) {
  mat.onBeforeCompile = hardwareShader;
  return mat;
}
