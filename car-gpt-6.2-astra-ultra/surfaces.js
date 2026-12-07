import * as T from './vendor/three.module.min.js';
import {rng} from './modeling.js';

// Tileable fine abrasion, wipe marks and oily mottling for the static industrial surfaces.
export function weatherSurfaces(scene) {
  const n=384,noise=rng(40153),image=new Uint8Array(n*n*4);
  const grids=[8,24,64].map(size=>({size,data:Float32Array.from({length:size*size},noise)}));
  function field(grid,x,y){
    const a=x*grid.size/n,b=y*grid.size/n,i=Math.floor(a),j=Math.floor(b);
    const sx=a-i,sy=b-j, at=(u,v)=>grid.data[((v+grid.size)%grid.size)*grid.size+(u+grid.size)%grid.size];
    return (at(i,j)*(1-sx)+at(i+1,j)*sx)*(1-sy)+(at(i,j+1)*(1-sx)+at(i+1,j+1)*sx)*sy;
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const k=(x+y*n)*4;
    image[k]=255*(field(grids[0],x,y)*.46+field(grids[1],x,y)*.32+field(grids[2],x,y)*.22);
    image[k+1]=255*(noise()*.50+field(grids[2],x,y)*.32+field(grids[0],x,y)*.18);
    image[k+2]=255*(.76+.24*noise());image[k+3]=255;
  }
  for(let j=0;j<900;j++){
    const x=Math.floor(noise()*n),y=Math.floor(noise()*n),len=1+Math.floor(noise()**3*48),slope=(noise()-.5)*.23;
    for(let k=0;k<len;k++){const offset=(((y+Math.floor(slope*k)+n)%n)*n+(x+k)%n)*4;image[offset+2]=Math.floor(noise()*125);}
  }
  const tex=new T.DataTexture(image,n,n);tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.generateMipmaps=true;tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter;tex.anisotropy=4;tex.needsUpdate=true;
  const materials=new Set();
  scene.traverse(m=>{
    if(!m.isMesh)return;
    const mats=Array.isArray(m.material)?m.material:[m.material];
    for(const material of mats){
      if(material.isMeshStandardMaterial&&!material.transparent&&!material.map
        &&material.emissive.getHex()===0&&material.roughness>=.35)materials.add(material);
    }
  });
  for(const mat of materials){
    const previous=mat.onBeforeCompile, cache=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>cache+'|shop-patina';
    mat.onBeforeCompile=function(shader,renderer){
      previous.call(this,shader,renderer);shader.uniforms.wearField={value:tex};
      shader.vertexShader='varying vec3 vWearPos;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        vec4 wearPosition=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wearPosition=instanceMatrix*wearPosition;
        #endif
        vWearPos=(modelMatrix*wearPosition).xyz;
        #include <project_vertex>`);
      shader.fragmentShader='varying vec3 vWearPos;uniform sampler2D wearField;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 surfN=abs(cross(dFdx(vWearPos),dFdy(vWearPos)));
        vec2 wp=surfN.y>max(surfN.x,surfN.z)?vWearPos.xz:(surfN.x>surfN.z?vWearPos.zy:vWearPos.xy);
        vec3 wear=texture2D(wearField,wp*vec2(.51,.73)).rgb;
        float surfaceVariation=(wear.r-.5)*.39+(wear.g-.5)*.074;
        diffuseColor.rgb*=1.+surfaceVariation;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.216,.177),.031*(1.-wear.b));
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+(wear.r-.5)*.27+(wear.g-.5)*.08,.14,.98);`);
    };
  }
}
