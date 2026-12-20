import * as T from 'three';
import { impression } from './needlework.js';

const images=new Map(),loader=new T.TextureLoader(),pending=[];

// Allocate immediately so a seat and its instanced copies share the same
// object. The cabin preload barrier waits for all local images.
function clothMap(key,srgb=false) {
  if(images.has(key))return images.get(key);
  const map=new T.Texture();
  map.name='Textile · '+key;
  if(srgb)map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=6;
  images.set(key,map);
  pending.push(loader.loadAsync('./cabin/textiles/'+key+'.webp').then(source=>{
    map.image=source.image;
    map.needsUpdate=true;
  }));
  return map;
}

export function textilesReady() {
  clothMap('knit');clothMap('twill');clothMap('drape');
  return Promise.all(pending);
}

// The tiling distance in metres is shared by the mesh UVs and the bake.
// The cloth can wrap from a broad seat face onto a narrow rounded edge
// without squeezing a full seat width of yarn onto the piping.
function upholstered(albedo,relief,metres,roughness,strength,sheen) {
  const material=new T.MeshStandardMaterial({
    map:albedo?clothMap(albedo,albedo==='slate'):null,normalMap:clothMap(relief),
    vertexColors:true,roughness
  });
  material.normalScale.setScalar(strength);
  material.defines.SEAT_FINISH=1;
  material.userData={metres,sheen};
  return material;
}

export function seatFabrics() {
  const crown=upholstered('hide','hide-detail',.179,.457,.63,.086);
  crown.defines.HEAT_STAMP=1;
  return {
    patterned:upholstered('slate','slate-detail',.144,.812,.63,.162),
    leather:upholstered('hide','hide-detail',.179,.48,.52,.086),
    fabric:upholstered(null,'twill',.064,.87,.61,.117),
    crown
  };
}

export function suitCloth(roughness=.825) {
  const cloth=upholstered(null,'twill',.064,roughness,.67,.125);
  cloth.side=T.DoubleSide;
  return cloth;
}

// Atlas density, in metres per unit of the original character UVs. The
// front and rear of the fisherman's sweater were unfolded vertically,
// the sleeves horizontally. Their rows of loops follow their own seams.
const density={ellis:2.195,clare:2.034,mai:2.64,leon:4.59,ines:3.51,alan:3.68,rhea:3.28,tara:2.65};
function dress(shader,material) {
  const name=material.userData.garment;
  const heavy=name==='ellis'||name==='clare';
  shader.uniforms.threadMap={value:clothMap(heavy?'knit':'twill')};
  shader.uniforms.drapeMap={value:clothMap('drape')};
  shader.uniforms.threadProperties={value:new T.Vector3(
    density[name]/(heavy?.0864:.064),heavy?1:0,heavy?.176:.096)};
  shader.fragmentShader='uniform sampler2D threadMap, drapeMap; uniform vec3 threadProperties;\n'+shader.fragmentShader
    .replace('#include <clearcoat_normal_fragment_begin>',`
      #include <clearcoat_normal_fragment_begin>
      float clothEdge=0.;
      #ifdef USE_NORMALMAP_TANGENTSPACE
        bool jacket=vMapUv.x>.5&&vMapUv.y>.5;
        bool denim=vMapUv.x>.75&&vMapUv.x<.875&&vMapUv.y<.125;
        bool ribbed=threadProperties.y>.5;
        bool sleeve=ribbed&&vMapUv.y>.776&&vMapUv.y<.958;
        vec2 course=(sleeve?vMapUv.yx:vMapUv)*threadProperties.x*(denim?9.:1.);
        vec2 gradX=dFdx(course),gradY=dFdy(course);
        vec2 cuttingPattern=(vMapUv-.5)*2.;
        vec2 foldX=dFdx(cuttingPattern),foldY=dFdy(cuttingPattern);
        if(jacket||denim) {
          vec3 stitch=textureGrad(threadMap,course,gradX,gradY).rgb;
          vec2 threadNormal=2.*(sleeve?stitch.gr:stitch.rg)-1.;
          vec2 pile=threadNormal*(ribbed?.63:.43);
          if(jacket&&ribbed) {
            vec3 gather=textureGrad(drapeMap,cuttingPattern,foldX,foldY).rgb-.5;
            pile+=1.43*gather.rg;
            diffuseColor.rgb*=clamp(1.+1.57*gather.b,.42,1.68);
          }
          normal=normalize(tbn*vec3(pile,1.));
          float fibre=stitch.b-(ribbed?.445:.565);
          diffuseColor.rgb*=clamp(1.+(ribbed?1.87:1.38)*fibre,.39,1.86);
          roughnessFactor=clamp(.793+.153*fibre,.62,.92);
          clothEdge=threadProperties.z*(1.+.91*fibre);
        }
      #endif`)
    .replace('#include <opaque_fragment>',`
      if(clothEdge>.0) {
        float fuzz=1.-abs(dot(normal,normalize(vViewPosition)));
        outgoingLight+=clothEdge*fuzz*fuzz*(.81*outgoingLight+vec3(.042,.039,.036));
      }
      #include <opaque_fragment>`);
}

// Applied after the common cabin lighting and portrait shaders have been
// assembled. No additional draws, and the shadow pass uses plain geometry.
export function fabricFinish(shader,material,person) {
  if(person&&material.userData.garment)return dress(shader,material);
  if(!material.defines.SEAT_FINISH)return;
  shader.uniforms.napStrength={value:material.userData.sheen};
  if(material.defines.HEAT_STAMP) {
    shader.uniforms.stampMap={value:impression()};
    shader.vertexShader='varying vec2 stampUV;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        stampUV=(position.xy-vec2(0.,.679))*vec2(-13.88,25.)+.5;
        if(position.z>.097)stampUV.y=2.;`);
    shader.fragmentShader='uniform sampler2D stampMap; varying vec2 stampUV;\n'+shader.fragmentShader;
  }
  shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
    #ifdef USE_INSTANCING
      // Seed from the seat station. Frustum compaction can change an
      // instance index when the passenger turns their head.
      vec2 cut=fract(instanceMatrix[3].xz*mat2(13.67,8.16,14.16,17.32));
      vNormalMapUv+=cut;
      #ifdef USE_MAP
        vMapUv+=cut;
      #endif
    #endif`)
    .replace('#include <color_vertex>',`#include <color_vertex>
    #ifdef USE_INSTANCING
      vColor.rgb*=vec3(.941,.962,.969)+cut.x*vec3(.107,.07,.046)+cut.y*vec3(.033,.034,.076);
    #endif`);
  shader.fragmentShader='uniform float napStrength;\n'+shader.fragmentShader
    .replace('#include <normal_fragment_maps>',`
      vec3 grain=texture2D(normalMap,vNormalMapUv).rgb;
      #ifdef HEAT_STAMP
        vec3 pressure=texture2D(stampMap,stampUV).rgb;
        grain.rg+=pressure.rg-.502;
        grain.b-=1.-pressure.b;
        diffuseColor.rgb*=pressure.b;
      #endif
      normal=normalize(tbn*vec3((2.*grain.rg-1.)*normalScale,1.));
      #ifdef USE_MAP
        roughnessFactor=clamp(roughnessFactor+.283*(grain.b-.5),.3,.94);
      #else
        diffuseColor.rgb*=.79+1.03*(grain.b-.55);
      #endif`)
    .replace('#include <opaque_fragment>',`
      float nap=1.-abs(dot(normal,normalize(vViewPosition)));
      outgoingLight+=napStrength*nap*nap*(outgoingLight+vec3(.058,.054,.06));
      #include <opaque_fragment>`);
}
