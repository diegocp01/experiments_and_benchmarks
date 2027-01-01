import crewPack from '../assets/light/crew.bin';
import * as T from 'three';
import packed from '../assets/light/skylight.bin';
import { lightingFields } from './sky-key.js';
const maps = new Map();
const apron = { value: null },
  pose = { value: new T.Vector4() },
  strength = { value: 0 };
export function trackContact(air, year, op) {
  if (!lightingFields.size) return;
  const shape = field('ground' + year + op.type + (op.parked ? 'P' : 'F'));
  strength.value = 0;
  if (!shape) return;
  apron.value = shape;
  const jet = air.jet;
  const { x, y, z } = jet.position;
  const a = jet.rotation.y;
  pose.value.set(x, z, Math.cos(a), Math.sin(a));
  if (jet.visible && (!op.inspect || op.parked) && z > -187 && z < 180)
    strength.value = 1 - T.MathUtils.smoothstep(y, 19.61, 23.2);
  air.contact.visible = false;
}
let hullWidth = 6144;
export async function loadLighting(capabilities) {
  if (capabilities.maxTextureSize < 6144) hullWidth = 3072;
  if (!globalThis.DecompressionStream) return;
  await Promise.all([unpack(packed, ''), unpack(crewPack, 'kit:')]);
}
async function unpack(data, prefix) {
  const source = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
  const bytes = new Uint8Array(await new Response(source).arrayBuffer());
  const end = bytes.indexOf(10);
  const index = JSON.parse(new TextDecoder().decode(bytes.subarray(0, end)));
  for (const [key, [offset, size]] of Object.entries(index)) {
    const start = end + 1 + offset;
    const field = bytes.subarray(start, start + size);
    if (key.startsWith('side') && hullWidth === 3072) {
      const scaled = new Uint8Array(size / 2);
      for (let i = 0; i < scaled.length; i++) scaled[i] = (field[2 * i] + field[2 * i + 1] + 1) >> 1;
      lightingFields.set(key, scaled);
    } else lightingFields.set(prefix + key, field);
  }
}
function field(name) {
  if (maps.has(name)) return maps.get(name);
  const data = lightingFields.get(name);
  if (!data) return;
  const tower = name.startsWith('tower');
  const tex = tower
    ? new T.Data3DTexture(data, 176, 272, 176)
    : name.startsWith('deck')
      ? new T.DataTexture(data, 1024, 4096)
      : name.startsWith('side')
        ? new T.DataTexture(data, hullWidth, 768)
        : name.startsWith('ground')
          ? new T.DataTexture(data, 384, 384)
          : new T.DataTexture(data, 512, 512);
  tex.format = T.RedFormat;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = tower ? T.LinearFilter : T.LinearMipmapLinearFilter;
  tex.generateMipmaps = !tower;
  tex.name = name;
  tex.needsUpdate = true;
  maps.set(name, tex);
  return tex;
}
// Retain the stock PBR BRDF, normal maps, directional shadows and
// moving lights. Reduce sky fill and reflections where rays hit steel.
function transfer(material, tex, kind) {
  if (!tex) return;
  if (material.userData.skylight) {
    material.userData.skylight.value = tex;
    return;
  }
  const uniform = (material.userData.skylight = { value: tex });
  const previous = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '_' + kind;
  material.onBeforeCompile = function (shader, renderer) {
    previous.call(this, shader, renderer);
    shader.uniforms.skyTransfer = uniform;
    const tower = kind === 'tower';
    const deck = kind === 'deck';
    if (deck) Object.assign(shader.uniforms, { apron, planePose: pose, groundMix: strength });
    const query = tower
      ? `
     vec3 vWorld=cameraPosition-vViewPosition*mat3(viewMatrix);
     vec3 nWorld=normal*mat3(viewMatrix);
     vec3 probe=(vWorld+0.205*nWorld-vec3(7.8,19.25,38.2))/vec3(30.8,47.6,30.8);
     float ambientLoss=texture(skyTransfer,probe).r*(255./31.);
     ambientLoss=smoothstep(.14,.91,ambientLoss);
   `
      : `
     float ambientLoss=texture2D(skyTransfer,vec2(vMapUv.x,1.-vMapUv.y)).r*(255./127.);
   `;
    const contact = deck
      ? `
     vec2 onDeck=deckP-planePose.xy;
     vec2 delta=mat2(planePose.z,planePose.w,-planePose.w,planePose.z)*onDeck;
     vec2 plan=delta/30.+.5;
     float fade=1.-smoothstep(12.,14.96,max(abs(delta.x),abs(delta.y)));
     float footprintLoss=fade*groundMix*texture2D(apron,plan).r*(255./63.);
     ambientLoss+=footprintLoss*(1.-ambientLoss);
   `
      : '';
    const gain = kind === 'bay' ? '1.18' : tower ? '.83' : '1.09';
    shader.fragmentShader =
      (deck ? 'uniform sampler2D apron;uniform vec4 planePose;uniform float groundMix;' : '') +
      (tower ? 'uniform highp sampler3D skyTransfer;' : 'uniform sampler2D skyTransfer;') +
      '\n' +
      shader.fragmentShader.replace(
        '#include <aomap_fragment>',
        `
        #include <aomap_fragment>
        ${query}
        ${contact}
        float loss=min(.91,ambientLoss*${gain});
        reflectedLight.indirectDiffuse*=1.-loss*vec3(1.,.975,.93);
        reflectedLight.indirectSpecular*=1.-loss*.94;
        ${kind === 'bay' ? 'totalEmissiveRadiance*=1.-loss;' : ''}
     `,
      );
  };
  material.needsUpdate = true;
}
export function lightShip(ship, island, air, year, parade) {
  if (!lightingFields.size) return;
  ship.userData.shellPaint.userData.occlusion = field('side' + year);
  const atlas = field('deck' + (parade ? 'salute' : year));
  transfer(ship.userData.flightDeck.material, atlas, 'deck');
  if (air.parkShadow) air.parkShadow.visible = !atlas;
  const tower = field('tower' + year);
  island.traverse((o) => {
    if (
      o.material?.isMeshStandardMaterial &&
      !o.material.transparent &&
      (o.material.vertexColors || o.material.map)
    )
      transfer(o.material, tower, 'tower');
  });
  for (const o of ship.children) {
    if (!o.name.startsWith('Hangar opening ')) continue;
    const floor = o.children.find((c) => c.geometry?.type === 'PlaneGeometry' && c.rotation.x < -0.9);
    if (!floor) continue;
    if (!floor.material.userData.skylight) floor.material = floor.material.clone();
    transfer(floor.material, field('bay' + year + '_' + (Number(o.name.slice(-1)) - 1)), 'bay');
  }
}
