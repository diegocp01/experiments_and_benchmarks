import { epoxy, touchdown } from './detail.js';
import * as T from 'three';
import { Batch, V, rand } from './kit.js';
import { H, slope, lane, landingHalf } from './plan.js';
import { anchors, pixels, cols, rows } from './tie-points.js';
export { anchors };
import aggregateURL from '../assets/materials/aggregate.jpg';

// Carrier paint and the large markings live in deck.js. The right-sized
// aggregate is an independent material detail. Its normal and brightness
// come from Dimitrios Savva's CC0 Asphalt Track scan (Poly Haven). The
// scale, roller relief, wear masks and colour describe naval non-skid.
const aggregate = new T.Texture();
aggregate.colorSpace = T.NoColorSpace;
aggregate.name = 'Rolled aggregate · normal XY, grain';
aggregate.wrapS = aggregate.wrapT = T.RepeatWrapping;
aggregate.anisotropy = 8;
export const gritReady = new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => {
    aggregate.image = image;
    aggregate.needsUpdate = true;
    resolve();
  };
  image.onerror = reject;
  image.src = aggregateURL;
});

function roller() {
  const n = 512,
    r = rand(6618);
  const values = new Uint8Array(n * n * 4);
  const gaussian = new Float32Array(n * n);
  for (let i = 0; i < gaussian.length; i++) gaussian[i] = r() + r() + r() - 1.5;
  function sample(x, y, s, t) {
    const u = x / s,
      v = y / t,
      a = Math.floor(u),
      b = Math.floor(v);
    const noise = (i, j) => gaussian[((((j + b) % (n / t)) * 173) & 511) * n + ((((i + a) % (n / s)) * 67) & 511)];
    const f = u - a,
      g = v - b;
    const s1 = f * f * (3 - 2 * f),
      s2 = g * g * (3 - 2 * g);
    return (
      (noise(0, 0) * (1 - s1) + noise(1, 0) * s1) * (1 - s2) + (noise(0, 1) * (1 - s1) + noise(1, 1) * s1) * s2
    );
  }
  const encode = (v) => Math.min(255, Math.max(0, 128 + v * 127));
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const a = (y * n + x) * 4;
      const dust =
        sample(x, y, 64, 64) * 0.41 +
        sample(x, y, 16, 32) * 0.39 +
        sample(x, y, 8, 8) * 0.22 +
        sample(x, y, 2, 4) * 0.13;
      const rough =
        sample(x, y, 32, 16) * 0.2 +
        sample(x, y, 8, 4) * 0.26 +
        sample(x, y, 4, 2) * 0.39 +
        sample(x, y, 2, 1) * 0.26;
      // Overlapping swaths left by a roller with a heavy nap.
      const pull = sample(x, y, 4, 64) * 0.29 + sample(x, y, 1, 32) * 0.33 + sample(x, y, 2, 16) * 0.31;
      const flakes = sample(x, y, 16, 8) * 0.32 + sample(x, y, 4, 8) * 0.43 + gaussian[a / 4] * 0.41;
      values[a] = encode(dust);
      values[a + 1] = encode(rough);
      values[a + 2] = encode(pull);
      values[a + 3] = encode(flakes);
    }
  const t = new T.DataTexture(values, n, n);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
let swatch;

const mask = new T.DataTexture(pixels, cols, rows, T.RedFormat);
mask.needsUpdate = true;
const detail = /*glsl*/ `
    uniform sampler2D grit, swatch, sockets, resin, tread; uniform float deckAge;
    vec2 deckXY(vec2 uv) {
      return vec2((uv.x-.5)*84.-6.,(.5-uv.y)*336.-4.);
    }
    float nearestSocket(vec2 p) {
      float row=floor((p.y+170.2)/3.05+.5);
      vec2 st=vec2((p.x+45.)/3.05-.5*mod(row,2.),(p.y+170.2)/3.05);
      ivec2 ij=ivec2(floor(st+.5));
      if (ij.x<0 || ij.y<0 || ij.x>=26 || ij.y>=${rows}) return 8.;
      if(texelFetch(sockets,ij,0).r<.5)return 8.;
      return length((st-vec2(ij))*3.05);
    }
`;
export function deckFinish(art, year) {
  swatch ??= roller();
  const mat = new T.MeshStandardMaterial({ map: art, roughness: 0.81, metalness: 0.055 });
  mat.name = 'Coarse non-skid, rubber and worn traffic paint';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      resin: epoxy,
      tread: touchdown,
      deckAge: { value: year === 1963 ? 0.54 : year === 1986 ? 0.92 : 1 },
      grit: { value: aggregate },
      swatch: { value: swatch },
      sockets: { value: mask },
    });
    shader.fragmentShader =
      detail +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          /*glsl*/ `
        vec2 deckP=deckXY(vMapUv);
        float eyeDistance=length(vViewPosition);
        float anchor=nearestSocket(deckP);
        // Top of the deck is zero. The sockets open to a dished metal
        // bottom above the structural steel at -40 mm.
        if(anchor<.111 && eyeDistance<48.)discard;
        vec2 xy=deckP*vec2(1.,-1.);
        vec4 strip=texture2D(swatch,xy*vec2(.051,.033))-.5;
        vec4 wear=texture2D(swatch,mat2(.89,.46,-.46,.89)*xy*.017)-.5;
        vec4 fines=texture2D(swatch,xy/3.61+strip.rr*.027)-.5;
        vec4 sand=texture2D(grit,xy*.61+strip.rg*.039)-.5;
        vec4 grit2=texture2D(grit,mat2(.867,.5,-.5,.867)*xy*.172+wear.rg*.18)-.5;
        vec2 jitter=(fines.ba+strip.rg*.61+sand.rg*.38)*vec2(.00053,.000132);
        vec4 coat=texture2D(map,vMapUv+jitter);
        // Reconstruct the long painted edges analytically when a deck
        // texel is wider than the footprint. Keep cable and crossbar wear.
        float across=deckP.x-(deckP.y*${slope}+(${lane(0)}));
        float distLine=abs(across);
        float dxMark=clamp(fwidth(across)*.6,.0009,.055);
        float scab=.012*(fines.a+strip.b)+.009*sand.b;
        float centerEdge=distLine-.365;
        float lineEdge=abs(distLine-${landingHalf})-mix(.213,.269,step(.8,deckAge));
        if(deckAge>.8)lineEdge=min(lineEdge,min(abs(distLine-.58)-.076,abs(distLine-${landingHalf * 0.943})-.061));
        float extent=smoothstep(9.,18.,deckP.y)*(1.-smoothstep(149.,155.,deckP.y));
        float edgeInk=extent*(1.-smoothstep(.013,.054,dxMark));
        float coverage=1.-smoothstep(-dxMark,dxMark,min(centerEdge,lineEdge)+scab);
        float nearMark=1.-smoothstep(.03,.099,min(abs(centerEdge),abs(lineEdge)));
        float bars=abs(mod(deckP.y+52.+.166*across+7.,14.)-7.);
        float cableDist=abs(mod(deckP.y-85.+.162*across+6.,12.)-6.);
        float gapMask=min(smoothstep(.105,.21,bars),smoothstep(.25,.35,cableDist));
        vec3 targetInk=(centerEdge<0.02&&deckAge>.8)?vec3(.64,.405,.087):vec3(.66,.661,.615);
        vec3 edgeColor=mix(vec3(.038,.041,.044),targetInk,coverage);
        float erosion=clamp(.43*strip.r+.52*wear.r+.55*fines.a,0.,1.);
        coat.rgb=mix(coat.rgb,edgeColor*(1.-erosion),.81*gapMask*nearMark*edgeInk);
        float paint=smoothstep(.15,.44,max(coat.r,max(coat.g,coat.b)));
        float soot=1.-smoothstep(.016,.055,coat.g);
        float spots=fines.r*.4+strip.r*.35+wear.r*.25;
        float scratches=strip.b*.45+fines.b*.75+fines.a*.52+grit2.b*.58;
        float chips=smoothstep(.12,.3,scratches+.43*spots+.32*sand.b);
        float streaks=strip.b*.26+wear.b*.14+wear.r*.36;
        float bare=.064+wear.r*.024;
        vec3 faded=vec3(bare*.94,bare,bare*1.07);
        coat.rgb=mix(coat.rgb,faded,paint*(.085+.885*chips));
        float rust=1.-smoothstep(.135,.229+strip.r*.09,anchor);
        float rim=1.-smoothstep(.139,.151+fines.g*.046,anchor);
        coat.rgb*=mix(vec3(1.),vec3(.72,.563,.46),rust*(.65+.69*strip.g));
        coat.rgb*=1.-.25*rim;
        // Keep the rubber field registered to the angled centreline and
        // arresting wires. Its own texel pitch is independent of the paint.
        vec2 tireCoord=vec2(.5+across/24.,1.-(deckP.y+24.)/160.);
        float transfer=texture2D(tread,tireCoord).r*deckAge*
          (1.-smoothstep(8.3,10.,abs(across)))*(1.-smoothstep(75.,79.9,abs(deckP.y-56.)));
        vec3 gritField=texture2D(resin,xy/1.28+strip.rg*.026).rgb;
        vec3 rollerLift=texture2D(resin,xy*vec2(.139,.063)+.086*wear.rg).rgb;
        float closeDeck=1.-smoothstep(12.,61.,eyeDistance);
        float split=clamp(gritField.g*.85+rollerLift.g*.47,0.,1.);
        float rubber=transfer*clamp(.94+(rollerLift.b-.5)*.88+(gritField.r-.5)*.64,.28,1.36);
        coat.rgb=mix(coat.rgb,faded*.73,clamp(paint*split*(.66+.6*transfer)*closeDeck,0.,.91));
        coat.rgb*=1.-min(.75,rubber*mix(.55,.69,paint));
        float pigment=.94+spots*.61+streaks*.62+fines.b*.13+fines.g*.19+sand.b*1.62+grit2.b*.68;
        float roughGrit=gritField.r-.52;
        pigment+=closeDeck*(roughGrit*.69+.26*(gritField.b-.5)-.25*split)
          +.41*(rollerLift.b-.5)-.159*(rollerLift.g-.13);
        float buildUp=(roughGrit*.00121-.00084*split+.00029*paint)*closeDeck;
        diffuseColor.rgb*=coat.rgb*clamp(pigment,.25,1.88);
        float scuff=clamp(soot*.52+paint*.38+rim*.53+wear.r*.62+strip.r*.32,.0,1.);
      `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          /*glsl*/ `
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(.857-scuff*.26-rubber*.214+.17*roughGrit+.11*split+fines.g*.29+sand.b*.16+grit2.b*.13,.35,.98);
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          /*glsl*/ `
        #include <normal_fragment_maps>
        vec2 relief=(sand.rg*1.14+mat2(.867,-.5,.5,.867)*grit2.rg*.65);
        relief+=vec2(fines.b*(.233+.36*strip.b),fines.g*.21);
        relief*=1.-.43*scuff;
        vec3 deckDx=dFdx(-vViewPosition),deckDy=dFdy(-vViewPosition);
        vec3 deckU=cross(deckDy,normal),deckV=cross(normal,deckDx);
        float area=dot(deckDx,deckU);
        vec3 sharp=sign(area)*(deckU*dFdx(buildUp)+deckV*dFdy(buildUp))/max(abs(area),1.e-10);
        normal=normalize(normal+mat3(viewMatrix)*vec3(relief.x,0.,-relief.y)-clamp(sharp,-.32,.32));
      `,
        );
  };
  return mat;
}

// Five radiused bars, central boss, machined lip and inner well. The
// casting is gently discoloured in the protected corners of its recess.
let casting;
function padeye() {
  const b = new Batch(),
    profile = [
      [0, -0.037, 0.09],
      [0.086, -0.037, 0.12],
      [0.097, -0.031, 0.21],
      [0.103, -0.021, 0.37],
      [0.104, -0.006, 0.56],
      [0.106, -0.002, 0.74],
      [0.11, 0.0009, 0.94],
      [0.114, 0.0014, 1],
      [0.118, 0.0011, 0.77],
      [0.126, 0.0007, 0.76],
      [0.13, 0.0001, 0.43],
      [0.132, -0.001, 0.35],
    ];
  const wall = new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    40,
  );
  const tint = [];
  for (let j = 0; j < wall.attributes.position.count; j++) {
    const light = profile[j % profile.length][2];
    const fade = 0.84 + 0.16 * Math.cos(j * 0.31);
    tint.push(light * fade, light * fade, light * fade);
  }
  wall.setAttribute('color', new T.Float32BufferAttribute(tint, 3));
  b.add(wall, 0x97958c, new T.Matrix4());
  for (let j = 0; j < 5; j++) {
    const a = (Math.PI * 2 * j) / 5,
      x = Math.sin(a),
      z = Math.cos(a);
    b.rod(0xb0aca0, 0.012, [x * 0.006, -0.009, z * 0.006], [x * 0.105, -0.009, z * 0.105]);
    b.rod(0x6d6556, 0.013, [x * 0.093, -0.01, z * 0.093], [x * 0.106, -0.01, z * 0.106]);
  }
  b.cyl(0x878377, 0, -0.012, 0, 0.023, 0.027);
  b.flush();
  return b.chunks[0];
}

export function sockets(parent) {
  casting ??= padeye();
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.48,
    metalness: 0.56,
    side: T.DoubleSide,
  });
  const all = new T.InstancedMesh(casting, mat, anchors.length);
  all.name = 'Recessed deck tie-downs';
  all.frustumCulled = false;
  all.receiveShadow = true;
  all.count = 0;
  all.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const prev = new V(0, -100, 0),
    pose = new T.Matrix4();
  // Only submit castings that can be resolved. The outer part of the deck
  // retains their baked footprint and does not cut a hole in the plating.
  const update = (camera) => {
    const eye = camera.position;
    if (prev.distanceToSquared(eye) < 0.29) return;
    prev.copy(eye);
    let count = 0;
    const scale = all.matrixWorld.elements[10];
    for (const [x, z] of anchors) {
      if ((x - eye.x) ** 2 + (H - eye.y) ** 2 + (z * scale - eye.z) ** 2 > 51 * 51) continue;
      all.setMatrixAt(count++, pose.makeTranslation(x, H, z));
    }
    all.count = count;
    all.instanceMatrix.needsUpdate = true;
  };
  parent.add(all);
  return update;
}
