import {cityTexture} from './atmosphere.js';
import * as T from './vendor/three.module.js';

const vert='varying vec2 coord; void main(){coord=uv; gl_Position=vec4(position.xy,0.,1.);}';
export function createPost(renderer){
  const full=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:true});
  full.samples=Math.min(2,renderer.capabilities.maxSamples);
  full.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
  const levels=Array.from({length:4},()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false}));
  const scene=new T.Scene(),cam=new T.Camera(),quad=new T.Mesh(new T.PlaneGeometry(2,2));scene.add(quad);quad.frustumCulled=false;
  const shader=(fragmentShader,uniforms)=>new T.ShaderMaterial({vertexShader:vert,fragmentShader:'varying vec2 coord;\n'+fragmentShader,uniforms,depthTest:false,depthWrite:false});
  const down=shader(`
    uniform sampler2D source; uniform vec2 stepUV;uniform float first;
    vec3 sampleAt(vec2 uv){
      vec3 p=texture2D(source,uv).rgb;
      float v=max(p.r,max(p.g,p.b));return mix(p,p*max(v-.79,0.)/(v+.001),first);
    }
    void main(){
      vec3 col=sampleAt(coord)*.28;
      col+=(sampleAt(coord+stepUV)+sampleAt(coord-stepUV)+sampleAt(coord+stepUV*vec2(1.,-1.))+sampleAt(coord+stepUV*vec2(-1.,1.)))*.18;
      gl_FragColor=vec4(col,1.);
    }`,{source:{},stepUV:{value:new T.Vector2()},first:{value:0}});
  const final=shader(`
    uniform sampler2D sceneMap,depthMap,glowA,glowB,glowC,glowD,cityPan;
    uniform mat4 cameraWorld;
    uniform vec2 sz;uniform float cameraNear,cameraFar,aspect,halfTan,occlusion;
    float zview(float depth){return cameraNear*cameraFar/((cameraFar-cameraNear)*depth-cameraFar);}
    vec3 viewPos(vec2 uv){float z=zview(texture2D(depthMap,uv).r);return vec3((uv*2.-1.)*vec2(aspect,1.)*halfTan*(-z),z);}
    float hash(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
    void main(){
      vec3 col=texture2D(sceneMap,coord).rgb;
      vec3 pos=viewPos(coord);vec3 dx=dFdx(pos),dy=dFdy(pos);vec3 norm=normalize(cross(dx,dy));
      float depth=texture2D(depthMap,coord).r;
      float ao=0.;
      if(depth<.99999 && occlusion>.01){
        float radius=.71;float pixelRadius=radius/(-pos.z*2.*halfTan);
        float phi=6.2831853*hash(floor(gl_FragCoord.xy*.5));
        for(int i=0;i<14;i++){
          float f=(float(i)+.65)/14.;float a=phi+float(i)*2.39996;
          vec2 d=vec2(cos(a)/aspect,sin(a))*pixelRadius*sqrt(f);
          vec3 v=viewPos(coord+d)-pos;float l=length(v);
          ao+=max(dot(norm,v)/(l+.001)-.095,0.)*(1.-smoothstep(.10,.95,l));
        }
        col*=1.-min(ao*.132,.56)*occlusion;
      }
      vec3 glow=texture2D(glowA,coord).rgb*.052+texture2D(glowB,coord).rgb*.063
        +texture2D(glowC,coord).rgb*.075+texture2D(glowD,coord).rgb*.084;
      if(depth>.99999){
        float mist=exp(-3.2*dot((coord-vec2(.55,.58))*vec2(1.3,1.),(coord-vec2(.55,.58))*vec2(1.3,1.)));
        vec3 ray=normalize(mat3(cameraWorld)*vec3((coord*2.-1.)*vec2(aspect,1.)*halfTan,-1.));
        float u=atan(ray.x,ray.z)/6.2831853+.5;
        vec2 bgUV=vec2(u,clamp(.77+ray.y*1.09,.02,.98));
        vec3 farCity=texture2D(cityPan,bgUV).rgb;
        col=mix(vec3(.0020,.0039,.0060),vec3(.014,.026,.035),mist*.55)+farCity*.51;
        if(ray.y<-.002){
          vec3 eye=cameraWorld[3].xyz;
          vec2 ground=eye.xz+ray.xz*(-2.25-eye.y)/ray.y-vec2(0.,1.8);
          float shadow=exp(-1.2*pow(length(ground/vec2(14.9,8.6)),3.));
          col*=1.-shadow*.61;
        }
      }
      col+=glow;
      col*=.97;
      // Luminance preserving highlight roll-off with a small silver-rich toe.
      vec3 mapped=clamp((col*(2.51*col+.03))/(col*(2.43*col+.59)+.14),0.,1.);
      mapped=pow(mapped,vec3(1./2.2));
      vec2 edge=coord-.5;mapped*=1.-.20*dot(edge,edge);
      mapped+=(hash(gl_FragCoord.xy)-.5)*.006;
      gl_FragColor=vec4(mapped,1.);
    }`,{cityPan:{value:cityTexture()},cameraWorld:{value:new T.Matrix4()},sceneMap:{value:full.texture},depthMap:{value:full.depthTexture},glowA:{value:levels[0].texture},glowB:{value:levels[1].texture},glowC:{value:levels[2].texture},glowD:{value:levels[3].texture},sz:{value:new T.Vector2()},cameraNear:{},cameraFar:{},aspect:{},halfTan:{},occlusion:{value:1}});
  return {size(w,h){
    full.setSize(w,h);levels.forEach((rt,i)=>rt.setSize(Math.max(1,w>>(i+1)),Math.max(1,h>>(i+1))));final.uniforms.sz.value.set(w,h);
  },draw(world,camera){
    renderer.setRenderTarget(full);renderer.clear();renderer.render(world,camera);
    quad.material=down;let previous=full;
    levels.forEach((rt,i)=>{down.uniforms.source.value=previous.texture;down.uniforms.stepUV.value.set(1.4/previous.width,1.4/previous.height);
      down.uniforms.first.value=i===0?1:0;renderer.setRenderTarget(rt);renderer.render(scene,cam);previous=rt;});
    quad.material=final;final.uniforms.cameraWorld.value.copy(camera.matrixWorld);Object.assign(final.uniforms.cameraNear,{value:camera.near});final.uniforms.cameraFar.value=camera.far;
    final.uniforms.aspect.value=camera.aspect;final.uniforms.halfTan.value=Math.tan(T.MathUtils.degToRad(camera.fov/2));
    renderer.setRenderTarget(null);renderer.render(scene,cam);
  }};
}
