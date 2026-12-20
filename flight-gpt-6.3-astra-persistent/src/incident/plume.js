import * as T from 'three';
import {sunDir,smooth} from '../util.js';
import {coldTrail,field,gather} from './exhaust.js';
import {reaction} from './reaction.js';

// Trace a bounded near field in engine space. The depth attachment from
// the opaque render clips the volume to the passenger window, fan, cowl,
// wing and moving fragments. Optical thickness is measured in metres.
const fragment=field+gather+reaction+/* glsl */`
void main(){
  vec3 v=vec3((coord*2.-1.+offset)*frustum,-1.);
  float rayLength=length(v);
  vec3 dir=(basis*v)/rayLength;
  float z=metres(texture2D(depth,coord).x);
  float obstruction=z*rayLength;
  vec2 duct=span(vec3(-1.63,-1.66,-3.16),vec3(1.63,1.64,.887),observer,dir);
  vec2 jet=span(vec3(.011,-1.697,.809),vec3(3.137,1.69,5.82),observer,dir);
  vec2 tail=span(vec3(-1.14,-1.14,3.98),vec3(1.14,1.14,6.21),observer,dir);
  float start=obstruction,stop=0.;
  if(duct.y>max(.0,duct.x)&&t<.48){start=duct.x;stop=duct.y;}
  if(jet.y>max(.0,jet.x)){start=min(start,jet.x);stop=max(stop,jet.y);}
  if(tail.y>max(.0,tail.x)&&pulse.y>.01){start=min(start,tail.x);stop=max(stop,tail.y);}
  start=max(0.,start);
  stop=min(obstruction,stop);
  if(stop<=start){
    gl_FragColor=vec4(background(coord,z),1.);
    return;
  }

  float trans=1.;
  vec3 integrated=vec3(0.);
  vec2 refraction=vec2(0.);
  float reach=min(82.,1.6+t*72.);
  float random=jitter(gl_FragCoord.xy+vec2(frame,17.));
  float stepLength=max(.021,(stop-start)/61.);
  float distance=start+random*stepLength;
  vec3 stepVec=dir*stepLength;
  vec3 p=observer+dir*distance;
  for(int i=0;i<61;i++){
    if(distance>=stop||trans<.009)break;
    float aerosol=0.;
    vec2 deflect=vec2(0.);
    vec2 burn=vec2(0.);
    vec4 fumes=vec4(0.);
    if(t<.48&&p.z<.887&&p.z> -3.16)burn=inlet(p,deflect,aerosol);
    if(p.z>.809&&p.z<5.82&&p.x>.0&&p.x<3.137&&abs(p.y)<1.69){
      float age=t-.0154*max(.0,p.z-1.106);
      float cadence=fade*(1.-smoothstep(3.41,5.81,p.z))*smoothstep(.027,.139,age);
      if(cadence>.001)fumes=smoke(p,dir,reach,cadence);
      if(pulse.z+pulse.w>.001){
        vec2 escape=leak(p,deflect,aerosol);
        burn=max(burn,escape);
      }
    }
    if(p.z>=3.98&&pulse.y>.01)burn=max(burn,tailFlash(p,deflect));
    // The cooling boundary bends the sightline most at the folds of the
    // emerging gas. Deflection remains small compared with the duct.
    refraction+=trans*deflect*(stepLength/(1.+2.*burn.y));
    float soot=fumes.a+aerosol;
    float density=burn.y+soot;
    if(density>.001){
      float extinction=1.-exp(-density*stepLength);
      vec3 scatter=vec3(.009,.008,.01)+vec3(.219,.196,.177)*fumes.r;
      float nearFire=pulse.z*max(0.,1.-.374*abs(p.z-1.47))*smoothstep(.37,1.65,p.x);
      float glow=nearFire*.181+pulse.y*.21*(1.-smoothstep(.23,1.56,abs(p.z)));
      scatter+=vec3(1.,.119,.009)*glow*exp(-.873*soot);
      vec3 source=mix(scatter,emission(burn.x),burn.y/density);
      integrated+=trans*extinction*source;
      trans*=1.-extinction;
    }
    p+=stepVec;
    distance+=stepLength;
  }
  vec2 uv=coord;
  if(dot(refraction,refraction)>1.e-7){
    // Reject offsets that would drag the edge of a foreground seat or
    // the cowling into the hot air. Projection uses the lens's real zoom.
    vec2 delta=clamp(.014*refraction/frustum,vec2(-.0034),vec2(.0034));
    vec2 shifted=clamp(uv+delta,vec2(0.),vec2(1.));
    float before=metres(texture2D(depth,shifted).x);
    if(before*rayLength>start+.012){uv=shifted;z=before;}
  }
  gl_FragColor=vec4(background(uv,z)*trans+integrated,1.);
}`;

export function combustion(sky,pulse){
  const result=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false});
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const u={color:{value:null},depth:{value:null},field:{value:null},t:{value:0},logFar:{value:0},frame:{value:0},
    speed:{value:0},strength:{value:1},observer:{value:new T.Vector3()},basis:{value:new T.Matrix3()},
    flow:{value:new T.Vector3()},pulse:{value:pulse},fade:{value:0},offset:{value:new T.Vector2()},
    frustum:{value:new T.Vector2()},light:{value:new T.Vector3()}};
  const mat=new T.ShaderMaterial({
    uniforms:u,depthWrite:false,depthTest:false,
    vertexShader:'varying vec2 coord; void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:fragment
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat);quad.frustumCulled=false;scene.add(quad);
  const trail=coldTrail(u,mat.vertexShader);
  const inv=new T.Matrix4(),basis=new T.Matrix4();
  return function(renderer,source,camera,s,view,engine){
    if(!s.failed||view==='cockpit'||s.impactMode==='water'||s.groundSpeed<8.5)return source;
    const t=Math.max(0,s.t-18);
    engine.updateWorldMatrix(true,false);
    inv.copy(engine.matrixWorld).invert();
    u.observer.value.copy(camera.position).applyMatrix4(inv);
    u.basis.value.setFromMatrix4(basis.multiplyMatrices(inv,camera.matrixWorld));
    u.light.value.copy(sunDir).transformDirection(inv);
    u.t.value=t;u.frame.value=Math.floor(t*50)%100;
    u.speed.value=s.groundSpeed;u.fade.value=1-smooth(3.35,3.68,t);
    u.strength.value=smooth(8.5,34,s.speed)*(.339+2.174*(1-smooth(2.42,7.31,t)));
    // Anchor advection to distance flown. Changing speed no longer jumps
    // every billow to a different point in the field during rollout.
    const cross=-Math.max(-.044,Math.min(.061,s.beta));
    const lift=Math.max(-.042,Math.min(.043,.34*s.alpha-.031));
    u.flow.value.set(.483*(s.z-8182),cross,lift);
    u.color.value=source.texture;u.depth.value=source.depthTexture;
    u.field.value=sky.u.furrows.value;
    const projection=camera.projectionMatrix.elements;
    u.frustum.value.set(1/projection[0],1/projection[5]);
    u.offset.value.set(projection[8],projection[9]);
    u.logFar.value=Math.log2(camera.far+1);
    result.setSize(source.width,source.height);
    const hot=u.fade.value>.001;
    trail(renderer,result,hot);
    if(hot){renderer.setRenderTarget(result);renderer.render(scene,cam);}
    return result;
  };
}
