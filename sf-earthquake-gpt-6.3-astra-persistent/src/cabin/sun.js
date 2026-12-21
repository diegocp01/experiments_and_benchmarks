import * as T from 'three';
import {V} from './shapes.js';

// The large directional map is excellent for towers but several centimetres
// wide per texel. A second car-local depth pass resolves the moving shadows
// of fingers, vents and pillars without spending that precision on the bay.
export function cabinSun({scene,renderer,car,body,hood,material}) {
  const W=1536,H=896;
  const proxy=new T.Scene(),direction=V(),oldDir=V(5,5,5),center=V(0,1.02,.23);
  const camera=new T.OrthographicCamera(-2.35,2.35,1.38,-1.38,.02,7.4);
  const sun=scene.children.find(m=>m.isDirectionalLight);
  const depth=new T.DepthTexture(W,H,T.UnsignedIntType);
  depth.minFilter=depth.magFilter=T.LinearFilter;
  depth.compareFunction=T.LessEqualCompare;
  const target=new T.WebGLRenderTarget(W,H,{depthTexture:depth,format:T.RedFormat});
  const depthMaterial=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide});
  const sources=[],inverse=new T.Matrix4(),projection=new T.Matrix4();
  function register(object){
    if(!object.isMesh||object.material!==material)return;
    const copy=new T.Mesh(object.geometry,depthMaterial);
    copy.matrixAutoUpdate=false;copy.frustumCulled=false;
    proxy.add(copy);
    sources.push([object,copy]);
  }
  body.traverse(register);
  register(hood);
  const wheel=body.getObjectByName('Steering wheel and hands').parent;
  let last=-100,lastSteer=-1,lastY=0;
  function draw({time,view,quality,paused}){
    if(view!=='driver'&&view!=='hood')return;
    inverse.copy(car.matrixWorld).invert();
    if(sun)direction.copy(sun.position).sub(sun.target.position).transformDirection(inverse);
    else direction.set(1,.237,-.41).normalize();
    const delta=time-last;
    // Include the driver's small corrections, breathing and road vibration.
    // One texel spans about three millimetres in this projection.
    const steer=wheel.rotation.z,y=wheel.position.y;
    const moved=direction.distanceToSquared(oldDir)>.0000013||
      Math.abs(steer-lastSteer)>.004||Math.abs(y-lastY)>.001;
    const minTime=quality===2?.021:quality===1?.048:.094;
    if(delta>=0&&(!paused&&delta<minTime||!moved&&delta<.108))return;
    oldDir.copy(direction);lastSteer=steer;lastY=y;last=time;
    camera.position.copy(center).addScaledVector(direction,3.68);
    camera.lookAt(center);camera.updateMatrixWorld();
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    car.updateWorldMatrix(true,true);
    for(const [object,copy] of sources){
      copy.matrix.multiplyMatrices(inverse,object.matrixWorld);
      copy.matrixWorldNeedsUpdate=true;
    }
    const oldTarget=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate,needs=renderer.shadowMap.needsUpdate,clear=renderer.autoClear;
    try{
      renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;renderer.autoClear=true;
      renderer.setRenderTarget(target);renderer.render(proxy,camera);
    }finally{
      renderer.setRenderTarget(oldTarget);renderer.shadowMap.needsUpdate=needs;renderer.shadowMap.autoUpdate=auto;renderer.autoClear=clear;
    }
  }
  return {draw,uniforms:{cabSunClip:{value:projection},cabSunDepth:{value:depth},cabSunRay:{value:oldDir},cabTexel:{value:new T.Vector2(1/W,1/H)}}};
}

export const sunShader=`
uniform mat4 cabSunClip;
uniform vec3 cabSunRay;
uniform vec2 cabTexel;
uniform highp sampler2DShadow cabSunDepth;
float cabShadow(vec3 pos,vec3 smoothNormal){
  // Bias each tap along the receiver plane. At sunset, a horizontal panel
  // has almost a centimetre of depth change inside a single shadow texel.
  vec3 q=(cabSunClip*vec4(pos,1.)).xyz*.5+.5;
  vec3 dx=dFdx(q),dy=dFdy(q);
  // On flesh, estimate the receiver plane from the continuous normal to
  // avoid tracing the silhouette of each triangle through grazing light.
  if(dot(smoothNormal,smoothNormal)>.01){
    vec3 tangent=cross(smoothNormal,abs(smoothNormal.x)>.7?vec3(0.,1.,0.):vec3(1.,0.,0.));
    dx=mat3(cabSunClip)*tangent;
    dy=mat3(cabSunClip)*cross(smoothNormal,tangent);
  }
  float det=dx.x*dy.y-dx.y*dy.x;
  vec2 slope=vec2(dx.z*dy.y-dx.y*dy.z,dx.x*dy.z-dx.z*dy.x)*sign(det)/max(1.e-13,abs(det));
  slope=clamp(slope,vec2(-9.),vec2(9.));
  q.z -= .000071+min(.006,.799*dot(abs(slope),cabTexel));
  if(q.x<.0||q.x>1.||q.y<.0||q.y>1.)return 1.;
  vec2 v=cabTexel*.53,u=vec2(v.x,-v.y);
  vec3 a=vec3(v,dot(v,slope)),b=vec3(u,dot(u,slope));
  return .25*(
    texture(cabSunDepth,q+a)+texture(cabSunDepth,q+b)+
    texture(cabSunDepth,q-a)+texture(cabSunDepth,q-b));
}
float cabShadow(vec3 pos){return cabShadow(pos,vec3(.0));}
// Approximate optical thickness by looking back towards the sun at three
// depths under the skin. Thin rims transmit red light, a shaded palm stays
// opaque, and a pillar or the wheel in the light path closes all three taps.
float cabTissue(vec3 pos,float direct){
  vec3 q=(cabSunClip*vec4(pos,1.)).xyz*.5+.5;
  return max(0.,.47*texture(cabSunDepth,q-vec3(.0,.0,.00081))
    +.34*texture(cabSunDepth,q-vec3(.0,.0,.00177))
    +.19*texture(cabSunDepth,q-vec3(.0,.0,.00336))-direct);
}
`;
