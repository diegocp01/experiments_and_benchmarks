import {bagSpot,standSpot,drinkSpot,bottleMotion} from './turnout.js';
// A small ground-space shadow atlas follows the moving poses even after
// the aircraft shadow camera has travelled kilometres down the runway.
import * as T from 'three';
import {sunDir} from './sky.js';
import {v3} from './math.js';
export function contact(scene,people){
 const target=new T.WebGLRenderTarget(1536,1024,{type:T.UnsignedByteType,format:T.RGFormat,depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
 const ortho=new T.OrthographicCamera(-500,500,500,-500,.1,450);
 ortho.position.set(24,180,15);ortho.up.set(0,0,1);ortho.lookAt(24,0,15);ortho.layers.set(2);
 // Red stores projected coverage. Green stores the height of the
 // highest obstruction on the *same* solar ray, including arms, the
 // blown hat and the tripod. MAX blending works without a depth buffer.
 const mask=new T.MeshBasicMaterial({side:T.DoubleSide,depthTest:false,depthWrite:false,fog:false,
   blending:T.CustomBlending,blendEquation:T.MaxEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor});
 const source=new T.Vector2(sunDir.x,sunDir.z).multiplyScalar(-1/sunDir.y);
 mask.onBeforeCompile=s=>{
   s.uniforms.shadowXZ={value:source};
   s.vertexShader='uniform vec2 shadowXZ; varying float heightAboveGround;\n'+s.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    vec3 wp=(modelMatrix*vec4(transformed,1.)).xyz;
    heightAboveGround=wp.y;
    vec2 p=wp.xz+wp.y*shadowXZ;
    vec2 clip=wp.x>65.?vec2((p.x-101.)/13.,.5+p.y/42.):vec2(p.x/23.,-.5+(p.y-40.)/27.);
    gl_Position=vec4(clip,0.,1.);
   `);
   s.fragmentShader='varying float heightAboveGround;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
     gl_FragColor=vec4(1.,max(0.,heightAboveGround)/4.,0.,1.);
   `);
 };
 // Bake fixed contacts and move the others with each landing foot.
 const steps=Array.from({length:4},()=>new T.Vector4(1e3,1e3,0,0)),track=[];
 const w=1536,h=1024,data=new Uint8Array(w*h);
 const ao=new T.DataTexture(data,w,h,T.RedFormat);ao.magFilter=T.LinearFilter;ao.minFilter=T.LinearMipmapLinearFilter;ao.generateMipmaps=true;
 function darken(x,z,a,rad,len,shade) {
   const end=x>65,unitX=(end?26:46)/w,unitZ=(end?84:54)/h;
   const u=(end?x-101:x)/unitX+w/2,v=(end?z:z-40)/unitZ+(end?.75:.25)*h;
   const radius=Math.max(rad,len)*2.7,s=Math.sin(a),c=Math.cos(a);
   for(let i=Math.max(0,Math.floor(u-radius/unitX));i<Math.min(w,u+radius/unitX);i++){
     const dx=(i+.5-u)*unitX;
     for(let j=Math.max(0,Math.floor(v-radius/unitZ));j<Math.min(h,v+radius/unitZ);j++){
       const dz=(j+.5-v)*unitZ,r2=((dx*c-dz*s)/rad)**2+((dx*s+dz*c)/len)**2;
       const k=j*w+i;
       data[k]+=(255-data[k])*Math.exp(-r2)*shade;
     }
   }
 }
 people.forEach(({body,frame,limbs,footwork,bones})=>{
   body.layers.enable(2);
   const {x,z}=frame.position;
   darken(x,z,frame.rotation.y,.36,.413,.48);
   for(const {s,c,footIndex} of limbs.legs){
     if(footwork?.stepLeg.footIndex===footIndex){
       track.push({frame,bone:bones[footIndex],p:v3(c[0]+.009*s,c[1],c[2]-.063),angle:frame.rotation.y-.155*s});
       continue;
     }
     const foot=v3(c[0]+.009*s,c[1],c[2]-.063).multiply(frame.scale).applyQuaternion(frame.quaternion).add(frame.position);
     darken(foot.x,foot.z,frame.rotation.y-.155*s,.069,.163,.99);
     darken(foot.x,foot.z,frame.rotation.y-.155*s,.11,.22,.71);
   }
 });
 darken(...bagSpot,0,.195,.243,.98);darken(...bagSpot,0,.331,.364,.56);
 darken(...standSpot,0,.46,.46,.23);
 for(let x=-22;x<=22;x+=2)darken(x,33,0,.228,.195,.66);
 for(let s of [-1,1])for(let j=0;j<6;j++)darken(96.5,(3.2+j*3.084)*s,0,.17,.176,.81);
 ao.needsUpdate=true;
 const world=v3();
 const bottle=bottleMotion(),s={},contactBottle=new T.Vector4();
 let latest=-5;
 return {texture:target.texture,ao,steps,contactBottle,draw(renderer,t,cam){
    bottle.sampleState(t,s);
    const factor=Math.sin(s.angle);
    contactBottle.set(s.x+factor*bottle.dx*.095,s.z+factor*bottle.dz*.095,.068+factor*.081,.058);
    const range=Math.hypot(Math.min(Math.abs(cam.position.x),Math.abs(cam.position.x-101)),cam.position.y);
    // In distant moving views the entire shadow lies inside a few pixels.
    if(range>147 && Math.abs(t-latest)<.123)return;
    latest=t;
    track.forEach(({frame,bone,p,angle},i)=>{
      world.copy(p).applyQuaternion(bone.quaternion).add(bone.position);
      const factor=Math.exp(-Math.abs(world.y-p.y)*22.);
      world.multiply(frame.scale).applyQuaternion(frame.quaternion).add(frame.position);
      steps[i].set(world.x,world.z,angle+bone.rotation.y,factor);
    });
    const before=renderer.shadowMap.needsUpdate;
    renderer.shadowMap.needsUpdate=false;
    scene.overrideMaterial=mask;
    renderer.setRenderTarget(target);
    renderer.render(scene,ortho);
    scene.overrideMaterial=null;
    renderer.shadowMap.needsUpdate=before;
 }};
}
