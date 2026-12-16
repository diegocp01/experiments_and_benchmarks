import * as T from 'three';
import {getState} from './flight.js';
import {smooth} from './math.js';

// Capture incident light from the actual set along the path. The contribution
// of each cube is smoothly interpolated in time. The artist's sky remains the
// broad, low-frequency environment used by the rougher paint and rubber.
const moments=[0,2.57,4.29,5.69,6.72,8.63,11.13,14.94];
export function localLight(){
 const probes=[],uniforms={setA:{value:null},setB:{value:null},setFade:{value:0}};
 function capture(scene,renderer,ignore,native){
   const hidden=[];
   for(const obj of scene.children) {
      if(obj.visible&&(ignore.includes(obj)||obj.userData.noProbe)){
         hidden.push(obj);obj.visible=false;
      }
   }
   const size=native?320:192;
   for(const t of moments){
      const target=new T.WebGLCubeRenderTarget(size,{
         type:T.HalfFloatType,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true,depthBuffer:true
      });
      const cam=new T.CubeCamera(.37,6600,target);
      const a=getState(t);
      cam.position.set(a.x+4.68,a.y+3.84,a.z);
      cam.update(renderer,scene);
      probes.push(target.texture);
   }
   for(const obj of hidden)obj.visible=true;
 }
 function update(t) {
   let i=1;
   while(i<moments.length-1&&moments[i]<t)i++;
   uniforms.setA.value=probes[i-1]??null;
   uniforms.setB.value=probes[i]??null;
   uniforms.setFade.value=smooth(moments[i-1],moments[i],t);
 }
 return {uniforms,capture,update};
}
export const surroundings=`
 uniform samplerCube setA,setB;
 uniform float setFade;
 vec3 incident(vec3 r,float level){
    vec3 a=textureLod(setA,r,level).rgb;
    vec3 b=textureLod(setB,r,level).rgb;
    return mix(a,b,setFade);
 }`;
