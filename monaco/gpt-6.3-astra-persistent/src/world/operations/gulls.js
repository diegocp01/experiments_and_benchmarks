import * as T from 'three';
import {Yard,cos,sin,TAU,PI,mix} from '../../fleet/yard.js';

const feathers=0xf8f9f6,wing=0xa6b2bf,flight=0x171e27,beak=0xeab142;
function gull(){
  const b=new Yard(1);
  b.ball([0,0,.014],[.067,.066,.187],feathers,8,5);
  b.ball([0,.035,-.154],[.048,.051,.062],feathers,7,4);
  b.rod([0,.029,-.198],[0,.019,-.272],.015,beak,5,.005);
  b.rod([0,.021,-.248],[0,.014,-.258],.007,0xb43114,4,.006);
  b.face([-.054,.013,.09],[.054,.013,.09],[.095,.031,.276],[-.095,.031,.276],feathers);
  for(const d of [-1,1]){
    b.ball([d*.041,.045,-.172],[.006,.007,.007],flight,4,2);
    b.rod([d*.025,-.038,.086],[d*.046,-.045,.198],.007,beak,4,.004);
    // From the covert feathers to the swept black primaries, stations give
    // half-span, dihedral, leading edge and trailing edge.
    const rows=[
      [.043,.018,-.061,.104],[.194,.033,-.094,.112],[.332,.061,-.133,.07],
      [.427,.067,-.124,.045],[.538,.047,-.073,.054],[.619,.026,-.009,.076],
      [.691,.012,.043,.088],[.721,.003,.077,.089]
    ];
    for(let j=0;j<rows.length-1;j++){
      b.patch(1,3,(u,v)=>{
        const [x,y,a,c]=rows[j+u];
        return [d*x,y+.016*sin(PI*v),mix(a,c,v)];
      },j<5?wing:flight);
    }
    for(let i=0;i<7;i++){
      const x=.437+i*.038;
      b.face([d*x,.067-i*.007,-.023],[d*(x+.034),.06-i*.007,.006],
        [d*(x+.078),.043-i*.007,.111],[d*(x+.046),.039-i*.007,.104],i>3?flight:feathers);
    }
    b.face([d*.673,.029,.061],[d*.702,.019,.073],[d*.706,.013,.092],[d*.68,.019,.085],feathers);
  }
  return b.geometry();
}
const groups=[
  [121,74,30.7,39,45,.186,-.391,2],
  [174,-34,39.2,52,58,-.16,1.337,3],
  [391,24,11.7,26,24,.30,1.544,3],
  [568,-45,30.1,51,53,-.126,-.694,4]
];
export function gulls(root,clock){
  const g=gull(),birds=[];
  for(const [x,z,y,rx,rz,rate,angle,n] of groups)for(let i=0;i<n;i++)birds.push({
    x,z,y:y+1.381*i,rx:rx+i*1.253,rz:rz-i*1.103,rate:rate*(1-.058*i),phase:angle+i*.253,
    seed:birds.length*.6621,scale:.91+.161*Math.sin(i*13.93+angle)
  });
  const phase=new T.InstancedBufferAttribute(new Float32Array(birds.length*3),3);
  g.setAttribute('flight',phase);
  const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  m.onBeforeCompile=s=>{
    s.uniforms.seaTime=clock;
    s.vertexShader=`
      attribute vec3 flight;
      uniform float seaTime;
      float stroke(vec3 p){
        float span=smoothstep(.048,.676,abs(p.x));
        float glide=smoothstep(.247,.834,cos(seaTime*.835+flight.x));
        float angle=seaTime*flight.y+flight.x*7.13;
        float beat=sin(angle-span*.946)-.112*sin(angle*2.-span*1.22);
        float flex=.056*sin(seaTime*.71+flight.z)+glide*(.521*beat+.069);
        return sign(p.x)*smoothstep(.061,.253,abs(p.x))*flex;
      }
      mat2 hinge(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
    `+s.vertexShader
      .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
        float flap=stroke(position);
        objectNormal.xy=hinge(flap)*objectNormal.xy;
      `)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vec2 pivot=vec2(.048*sign(position.x),.026);
        transformed.xy=hinge(flap)*(position.xy-pivot)+pivot;
        transformed.z+=.071*abs(flap)*abs(position.x);
        transformed.y+=.015*sin(seaTime*flight.y+flight.x*7.13+1.177);
      `);
  };
  const mesh=new T.InstancedMesh(g,m,birds.length);
  mesh.name='Yellow-legged gulls • Port Hercule';
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=false;mesh.layers.set(1);root.add(mesh);
  const e=new T.Euler(),q=new T.Quaternion(),matrix=new T.Matrix4(),s=new T.Vector3();
  const sphere=new T.Sphere(new T.Vector3(),1.01),frustum=new T.Frustum(),v=sphere.center;
  return {mesh,birds,update(camera,time){
    mesh.count=0;
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const b of birds){
      const a=b.phase+b.rate*time;
      const dx=b.rx*cos(a)*b.rate,dz=-b.rz*sin(a)*b.rate;
      const height=b.y+2.438*sin(.453*time+b.seed)+1.081*cos(2*a);
      v.set(b.x+b.rx*sin(a),height,b.z+b.rz*cos(a));
      if(!frustum.intersectsSphere(sphere)||v.distanceTo(camera.position)>711)continue;
      const pitch=.121*cos(.453*time+b.seed);
      const roll=Math.atan(b.rate*Math.hypot(dx,dz)/9.81)+.103*cos(time*.761+b.seed);
      q.setFromEuler(e.set(pitch,Math.atan2(-dx,-dz),roll,'YXZ'));
      matrix.compose(v,q,s.setScalar(b.scale));
      phase.setXYZ(mesh.count,b.seed,TAU*(2.78+.322*sin(b.seed*7.335)),b.phase);
      mesh.setMatrixAt(mesh.count++,matrix);
    }
    mesh.visible=mesh.count>0;
    mesh.instanceMatrix.needsUpdate=phase.needsUpdate=true;
  }};
}
