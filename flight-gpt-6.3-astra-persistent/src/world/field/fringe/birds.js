import * as T from 'three';
import {origin,ShapeBatch} from '../../airport/geometry.js';
import {sunDir,shaderEnd} from '../../../util.js';
import {aerial} from '../../terrain.js';

// One winged mesh, with a distinct gliding/wingbeat phase per bird. The wing
// sections run from the shoulder out to the tips of the outer primaries.
const vertexShader=`
#include <common>
#include <logdepthbuf_pars_vertex>
uniform float time;
attribute vec4 coating;
attribute float phase;
varying vec3 pigment,world,N;
void main(){
  vec3 p=position,n=normal;
  if(coating.a>.5){
    float signX=sign(p.x),span=abs(p.x)-.049;
    float beat=time*(16.23+.96*sin(phase*2.))+phase;
    float work=smoothstep(.06,.69,sin(time*1.68+phase*4.)+.26*cos(time*.91-phase));
    float arm=.198+work*(.13+.54*cos(beat))+.044*sin(time*3.9+phase);
    float wrist=-.273+work*(.57*cos(beat-.86)-.093);
    float inner=min(.313,span),outer=max(0.,span-.313);
    float lift=arm-wrist;
    float angle=arm-lift*smoothstep(.277,.36,span);
    float twist=.14*outer*work*sin(beat);
    p.x=signX*(.049+inner*cos(arm)+outer*cos(wrist));
    p.y+=inner*sin(arm)+outer*sin(wrist)+twist*(p.z+.02);
    n.xy=mat2(cos(angle),signX*sin(angle),-signX*sin(angle),cos(angle))*n.xy;
    n.z-=twist;
  }
  N=normalize(mat3(instanceMatrix)*n);
  world=(instanceMatrix*vec4(p,1.)).xyz;
  pigment=coating.rgb;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  #include <logdepthbuf_vertex>
}`;
const fragmentShader=`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 lightDir;
varying vec3 pigment,world,N;
${aerial}
void main(){
  #include <logdepthbuf_fragment>
  vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
  float warm=max(0.,dot(n,lightDir));
  vec3 sky=vec3(.29,.325,.37)*(.91+.33*n.y);
  vec3 c=pigment*(sky+vec3(1.27,.76,.427)*(.061+warm));
  gl_FragColor=vec4(aerial(c,world),1.);
  ${shaderEnd}
}`;
function gull(){
  const b=new ShapeBatch(),f=origin;
  const white=0xf3efea,back=0x87909a,tip=0x23262d;
  b.pod(f,[[-.248,.015,.056],[-.231,.046,.063],[-.201,.054,.065],
    [-.148,.048,.038],[-.091,.072,.009],[-.019,.083,0],[.06,.075,-.006],
    [.148,.047,-.002],[.211,.027,.009],[.262,.009,.011]],white,0,9);
  b.pod(f,[[-.329,.002,.044],[-.311,.012,.061],[-.244,.014,.06],
    [-.222,.019,.063]],0xde922c,0,6);
  for(const side of [-1,1]){
    b.pod(f.sub(.046*side,.077,-.212),[[-.009,.002],[0,.009],[.012,.001]],tip,0,5);
    for(let i=0;i<5;i++){
      const x0=i*.0133,x1=(i+1)*.0133;
      const point=(x,z)=>[side*x,.013+.37*(z-.29)**2,z];
      b.quad(point(x0*.52,.16),point(x1*.52,.16),point(x1,.303-i*.002),
        point(x0,.302-i*.002),i>2?white:0xccccce);
    }
    const ribs=[
      [.049,-.071,.117,.041],[.138,-.077,.103,.033],
      [.24,-.091,.089,.027],[.362,-.126,.06,.02],
      [.464,-.105,.064,.012],[.55,-.064,.093,.008],
      [.642,.011,.114,.005],[.711,.109,.129,.002]
    ];
    for(let j=1;j<ribs.length;j++){
      const a=ribs[j-1],z=ribs[j];
      const at=([span,start,end,h],k)=>[side*span,.019+h*(1.-Math.abs(k-.3)),start+k*(end-start)];
      for(const [u,v] of [[0,.28],[.28,.876],[.876,1]]){
        const c=j>=6&&v<1?tip:v===1||u===0?white:back;
        const points=[at(a,v),at(z,v),at(z,u),at(a,u)];
        if(side<0)points.reverse();
        b.quad(...points,c,1);
      }
    }
  }
  return b.geometry();
}

// Keep low over the water outside of the active approach corridors.
const routes=[
  // Centre, altitude, major/minor radius, angular velocity, phase, size.
  [-118,194,4.1,37,48,.269,.48,1.03],
  [-111,178,8.2,33,43,.277,-1.1,.93],
  [-114,181,3.4,34,48,.268,.079,.96],
  [251,382,5.5,117,122,.096,1.22,1],
  [227,366,4.1,113,143,.094,.614,.97],
  [232,337,8.1,104,113,.097,1.82,.92],
  [-499,421,6.1,111,125,-.095,3.19,1.04],
  [-544,472,8.7,116,96,-.109,1.93,.94]
];
export function birds(parent){
  const uniforms={time:{value:0},lightDir:{value:sunDir}};
  const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide});
  const g=gull(),mesh=new T.InstancedMesh(g,mat,routes.length);
  const phase=new T.InstancedBufferAttribute(new Float32Array(routes.length),1);
  g.setAttribute('phase',phase.setUsage(T.DynamicDrawUsage));
  parent.add(mesh);mesh.name='Gulls above the breakwater';mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const pose=new T.Object3D(),sphere=new T.Sphere(pose.position,.85);
  function update(s,camera,frustum,zoom){
    mesh.visible=false;
    const eye=camera.position,t=uniforms.time.value=s.t;
    if(eye.z>650+1210*zoom||eye.z<112-1210*zoom)return;
    let count=0;
    for(const [x,z,h,rx,rz,w,id,size] of routes){
      const a=w*t+id,b=t*.983+id*6.;
      const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
      pose.position.set(x+ca*rx+.76*sb,h+1.22*sb+1.34*sa,z+sa*rz+cb*.62);
      if(!frustum.intersectsSphere(sphere)||pose.position.distanceToSquared(eye)>(1210*zoom)**2)continue;
      const vx=-w*rx*sa+.76*.983*cb,vz=w*rz*ca-.62*.983*sb,vy=.983*1.22*cb+1.34*w*ca;
      const v=Math.hypot(vx,vz);
      pose.rotation.set(Math.atan2(vy,v),Math.atan2(-vx,-vz),Math.atan2(v*w,9.81)+.093*sb,'YXZ');
      pose.scale.setScalar(size);pose.updateMatrix();
      phase.setX(count,id*8.17);mesh.setMatrixAt(count++,pose.matrix);
    }
    mesh.count=count;mesh.visible=count>0;
    if(count)mesh.instanceMatrix.needsUpdate=phase.needsUpdate=true;
  }
  return {mesh,update};
}
