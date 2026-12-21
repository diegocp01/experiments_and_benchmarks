import * as T from 'three';
import {Batch,merged,yaw,rng} from './material.js';
import {air,output} from './air.js';

// The mooring fingers and the modern fishing pier are positioned against
// the 2022 Horseshoe Cove orthophoto, in the same frame as the north tower.
const paint=0xc9c2b4,roof=0x894a3a,concrete=0x92897a,wood=0x665343;
const glass=0x303c41,iron=0x626769;
export function mooredFleet(scene,shared,slips=null){
  const b=new Batch(),rnd=rng(30441);
  const hull=new T.Shape();
  hull.moveTo(-4.75,-1.08);hull.lineTo(-3.37,-1.49);hull.lineTo(.91,-1.57);
  hull.quadraticCurveTo(3.52,-1.2,5.57,0);
  hull.quadraticCurveTo(3.52,1.2,.91,1.57);
  hull.lineTo(-3.37,1.49);hull.lineTo(-4.75,1.08);hull.closePath();
  const boat=new T.ExtrudeGeometry(hull,{depth:1.12,curveSegments:4,bevelEnabled:false});
  boat.rotateX(-Math.PI/2);
  b.add(boat,0,-.43,0,1,1,1,0xebe9de);
  b.add(boat,0,.69,0,1,.122,1,0xc7beb1);
  b.box(.29,1.02,0,3.81,.51,2.27,paint);
  b.box(.29,1.21,0,3.28,.31,2.29,glass);
  b.box(.29,1.47,0,3.43,.23,2.34,0xe7e1d4);
  b.beam(1,1.47,0,1,14.18,0,.129,.129,0xccd0cb);
  b.beam(-3.24,2.03,0,1,2.11,0,.31,.28,0x283448);
  b.beam(-4.76,.83,0,1,14,0,.048,.048,0x8e989e);
  b.beam(1,14,0,5.33,.86,0,.079,.079,paint);
  b.beam(1,8.8,-1.11,1,8.8,1.11,.077,.077,iron);
  const g=b.geo(),boats=[];
  for(let i=0;i<16;i++)boats.push([-458+5.14*i,683,Math.PI/2]);
  for(let i=0;i<11;i++)for(const s of [-1,1]){
    boats.push([-478+7*s,700+i*5.37,s>0?0:Math.PI]);
  }
  for(let i=0;i<10;i++)for(const s of [-1,1]){
    if(i===0&&s>0)continue;
    boats.push([-477+3.63*i+5.21*s,765+4.13*i-4.59*s,s>0?-.721:2.421]);
  }
  if(slips){
    boats.length=0;
    boats.push(...slips);
  }
  const mat=new T.ShaderMaterial({
    uniforms:shared,vertexColors:true,
    vertexShader:`
      uniform float hour;
      varying vec3 world;
      varying vec3 face;
      varying vec3 tint;
      void main(){
        vec3 here=instanceMatrix[3].xyz;
        vec3 p=position;
        float seed=float(gl_InstanceID)*21.7;
        float phase=dot(here.xz,vec2(-.984,.178))*.202-1.409*hour+.49;
        float bank=.019*sin(phase)+.021*sin(seed+1.83*hour);
        p.yz=mat2(1.,bank,-bank,1.)*p.yz;
        world=(instanceMatrix*vec4(p,1.)).xyz;
        world.y+=.098*sin(phase)+.034*cos(seed+2.16*hour);
        face=normalize(mat3(instanceMatrix)*normal);
        tint=color;
        if(position.y<.76)tint*=instanceColor;
        if(position.y<.1)tint*=.222;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:air+`
      varying vec3 world;
      varying vec3 face;
      varying vec3 tint;
      void main(){
        vec3 n=normalize(face);
        vec3 light=vec3(.247,.286,.349)*(.86+.35*n.y)+vec3(1.57,.935,.512)*sat(dot(n,sunVector));
        gl_FragColor=vec4(haze(tint*light,world),1.);
        ${output}
      }`
  });
  const moored=new T.InstancedMesh(g,mat,boats.length);
  const matrix=new T.Matrix4(),scale=new T.Vector3();
  for(let j=0;j<boats.length;j++){
    const [x,z,a,lengthFactor]=boats[j],s=lengthFactor??(.76+rnd()*.364);
    matrix.makeRotationY(-a+.09*(rnd()-.5)).scale(scale.set(s,s,s));
    matrix.setPosition(x,-.07,z);
    moored.setMatrixAt(j,matrix);
    moored.setColorAt(j,new T.Color(rnd()<.23?0x46617a:rnd()<.08?0xa65344:0xe5e2da));
  }
  moored.name=slips?'San Francisco Marina • moored sloops':'Horseshoe Cove • moored sloops';
  scene.add(moored);
  return moored;
}
function piers(a,fine){
  function pier(x,z,X,Z,width,y,walk=false){
    const u=X-x,v=Z-z,L=Math.hypot(u,v),dx=u/L,dz=v/L;
    const q=yaw(-Math.atan2(v,u));
    const at=(s,h,t)=>[x+dx*s-dz*t,h,z+dz*s+dx*t];
    a.box(...at(L*.5,y-.32,0),L,.64,width,walk?concrete:0x947c66,q);
    for(const side of [-1,1]){
      const j=side*(width*.5-.172);
      a.box(...at(L*.5,y-.35,j),L,.73,.26,wood,q);
      if(walk)fine.box(...at(L*.5,y+1.1,j),L,.126,.11,iron,q);
      for(let d=.5;d<L;d+=walk?3.37:6.24){
        fine.box(...at(d,(y-1)*.5,j),.29,y+3.28,.31,wood,q);
      }
    }
  }
  // Squared former mine depot pier and access trestle.
  pier(-135,707,-215,634,9.3,4.65,true);
  pier(-201,646,-227,622,34.4,4.67,true);
  pier(-185,751,-173,803,2.44,1.71);
  pier(-181,782,-201,786,2.4,1.69);
  pier(-177,799,-197,804,2.4,1.69);
  pier(-447,900,-440,836,3.24,1.78);
  pier(-481,657,-480,756,2.3,.98);
  pier(-480,756,-437,807,2.3,.98);
  pier(-465,675,-372,675,1.86,1.06);
  pier(-443,659,-443,675,1.9,1.1);
  for(let j=0;j<9;j++)a.box(-460+j*10.28,.61,681,.68,.54,12,wood);
  for(let j=0;j<6;j++)a.box(-478,.63,697+j*10.75,23,.54,.66,wood);
}
function station(a,fine){
  const windowPlane=new T.PlaneGeometry();
  const fronton=new T.Shape();
  fronton.moveTo(-.5,0);fronton.lineTo(0,.208);fronton.lineTo(.5,0);fronton.closePath();
  const gable=new T.ShapeGeometry(fronton);
  function block(x,z,base,w,d,h,angle){
    const q=yaw(-angle),dx=Math.cos(angle),dz=Math.sin(angle);
    const at=(u,y,v)=>[x+dx*u-dz*v,y+base,z+dz*u+dx*v];
    a.box(...at(0,(h-3)*.5,0),w,h+3,d,0xa6a29a,q);
    fine.box(...at(0,-.41,0),w+.29,1.5,d+.29,0x56544e,q);
    const side=yaw(-angle+Math.PI*.5);
    const pitch=.394;
    for(const s of [-1,1]){
      const tilt=q.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),pitch*s));
      a.box(...at(0,h+.102*d,d*.25*s),w+.9,.39,(d*.5+.48)/Math.cos(pitch),roof,tilt);
      const n=Math.floor(w/4);
      for(let j=0;j<n;j++)for(let k=0;k<(h>6?2:1);k++){
        const u=((j+.5)/n-.5)*w;
        fine.add(windowPlane,...at(u,h-1.97-3.11*k,(d*.5+.071)*s),1.34,1.84,1,glass,q);
      }
      fine.box(...at(0,h-.11,d*.5*s),w+.58,.31,.45,0xb8aa95,q);
      a.add(gable,...at(w*.5*s,h,0),d,d,1,0x988f82,side);
      fine.add(windowPlane,...at((w*.5+.08)*s,h-.012,0),1.14,1.05,1,glass,side);
      fine.box(...at((w*.5+.05)*s,1.35,0),.132,2.69,1.56,0x5d4940,q);
      for(const u of [-1,1]){
        fine.add(windowPlane,...at((w*.5+.08)*s,h-2.9,d*.288*u),1.6,2.31,1,glass,side);
      }
    }
    a.box(...at(-w*.32,h+.925,0),1.2,4.35,1.1,0x835b4b,q);
  }
  block(-454,904,3.9,52,15,5,.127);
  block(-411,923,4,19,14,5,-.18);
  block(-182,948,3.9,28,18,6.9,-.375);
  block(-166,933,3.9,16,31,7.18,-.375);
  block(-137,929,4.43,14,38,6.4,-.37);
  block(-162,887,4.22,13,11,4.82,-.26);
  for(let j=0;j<4;j++)for(let r=0;r<2;r++){
    const x=-404+j*29.8-r*7,z=1045+j*8.84+25*r;
    block(x,z,4.52+.9*r,26.1,13.6,6.65,.315);
  }
  block(-335,1154,11.4,41.1,19.6,7.11,.096);
  for(let j=0;j<5;j++)block(-7+7.9*j,1120+29.6*j,13.91+1.02*j,16,17,7.22,-.16);
}
export function fortBaker(scene,mat,shared){
  const a=new Batch(),fine=new Batch();
  piers(a,fine);
  station(a,fine);
  const main=merged(scene,'Fort Baker • barracks, Coast Guard station and fishing pier',a,mat);
  const trim=merged(scene,'Fort Baker • railings and timberwork',fine,mat);
  const yachts=mooredFleet(scene,shared);
  return camera=>{
    const d=camera.position.distanceTo(main.geometry.boundingSphere.center);
    trim.visible=d<1290;
    yachts.visible=d<2140;
  };
}
