import * as T from 'three';
import {Batch,merged,yaw} from './material.js';
import {air,output} from './air.js';
import {lagoon} from './basin.js';

const plaster=0xd6af83,limestone=0xc19b73,peach=0xb98664;
const soffit=0x785c47,tile=0x984e37,bronze=0x71533f;
const cx=-2432.3,cz=-2742.1;
const both=[-1,1];

// The City's 986 footprint and the state landmark nomination locate the
// octagonal rotunda. The supported dome rises to about 162 feet above grade.
function rotunda(mass,detail){
  const ring=(r,y,h,color,b=mass)=>{
    b.add(new T.CylinderGeometry(r,r,h,24,1),cx,y,cz,1,1,1,color);
  };
  ring(31.07,1.78,1.45,0xb09a7b);
  ring(29.65,2.61,.27,0xa28d6d);
  ring(27.91,2.86,.37,0x997956);
  const R=20.77;
  const polar=(angle,h,r,t=0)=>[cx+r*Math.cos(angle)-t*Math.sin(angle),h,cz+r*Math.sin(angle)+t*Math.cos(angle)];
  const width=2*R*Math.sin(Math.PI/8),face=R*Math.cos(Math.PI/8);
  const profile=new T.Shape();
  profile.moveTo(-width*.5,15.24);profile.lineTo(-5.68,15.24);
  profile.lineTo(-5.68,20.33);profile.absarc(0,20.33,5.68,Math.PI,0,true);
  profile.lineTo(5.68,15.24);profile.lineTo(width*.5,15.24);
  profile.lineTo(width*.5,31.18);profile.lineTo(-width*.5,31.18);profile.closePath();
  const arch=new T.ExtrudeGeometry(profile,{depth:5.17,bevelEnabled:false,curveSegments:7}).translate(0,0,-2.58);
  const voussoir=new T.TorusGeometry(5.96,.45,4,17,Math.PI);
  const fluted=new T.CylinderGeometry(.84,1.01,1,9,1,true);
  for(let i=0;i<8;i++){
    const ray=.064+i*Math.PI/4,phi=ray+Math.PI/8,q=yaw(-phi);
    const frame=(r,h,t,w,d,s,c,b=mass)=>b.box(...polar(phi,h,r,t),w,d,s,c,q);
    frame(R,9.93,0,6.32,14.49,5.96,limestone);
    frame(R,5.81,0,7.47,5.65,7.23,peach);
    frame(R,8.87,0,7.96,.71,7.67,plaster);
    const basis=yaw(-ray-Math.PI*.5);
    mass.add(arch,...polar(ray,0,face),1,1,1,limestone,basis);
    detail.add(voussoir,...polar(ray,20.33,face+2.8),1,1,1,plaster,basis);
    for(const dir of both){
      const x=dir*1.49;
      mass.add(fluted,...polar(phi,17.38,24.36,x),1,16.81,1,plaster);
      frame(24.36,26.1,x,2.42,1.92,2.25,peach);
      frame(24.36,27.16,x,2.81,.46,2.85,plaster,detail);
      frame(24.36,9.91,x,2.46,.89,2.23,limestone,detail);
      frame(24.36,7.01,x,2.19,3.64,2.12,plaster,detail);
      frame(21.13,29.25,dir*2.17,5.81,3.51,4.16,limestone);
      frame(23.51,29.11,dir*2.17,1.94,1.79,2.11,peach,detail);
    }
    frame(22.35,27.69,0,7.51,.86,8.14,plaster);
    frame(22.35,31.76,0,8.43,.91,8.87,plaster);
    frame(22.35,32.38,0,8.63,.42,9.21,peach,detail);
    for(let k=-2;k<=2;k++)frame(26.14,31.23,k*1.41,.72,.92,.8,plaster,detail);
    frame(22.17,33.93,0,6.54,2.67,7.51,limestone);
    for(const dir of both){
      frame(24.96,33.95,dir*2.12,1.29,2.79,1.43,plaster,detail);
      frame(24.96,35.67,dir*2.12,1.1,.73,1.03,peach,detail);
    }
  }
  ring(22.72,29.84,2.43,peach);
  ring(23.07,31.28,.91,soffit);
  ring(23.56,31.97,.64,plaster);
  ring(22.88,33.71,2.96,limestone);
  ring(23.31,35.42,.72,peach);
  ring(22.67,36.08,.64,bronze);
  const baseY=36.22,rad=22.68,rise=15.03;
  const dome=new T.SphereGeometry(1,40,11,0,2*Math.PI,0,Math.PI/2);
  mass.add(dome,cx,baseY,cz,rad,rise,rad,tile);
  for(let i=0;i<24;i++){
    const phi=.063+i*Math.PI/12;
    const p=t=>polar(phi,baseY+(rise+.139)*Math.sin(t),rad*Math.cos(t)+.17);
    for(let k=0;k<9;k++)detail.beam(...p(k*Math.PI/18),...p((k+1)*Math.PI/18),.193,.206,bronze);
  }
  ring(2.13,51.4,.32,bronze);
  ring(.96,51.69,.27,limestone);
}

function galleries(mass,detail){
  // DataSF 31. The long exhibition gallery curves around the rotunda.
  const front=[[-2430,-2641],[-2407,-2660],[-2386,-2694],[-2378,-2744],
    [-2383,-2772],[-2398,-2804],[-2418,-2826],[-2443,-2841]];
  const rear=[[-2425,-2880],[-2386,-2855],[-2350,-2805],[-2335,-2744],
    [-2335,-2720],[-2350,-2668],[-2371,-2636],[-2396,-2613],[-2406,-2606]];
  const shape=new T.Shape([...front,...rear].map(([x,z])=>new T.Vector2(x,-z)));
  const wall=new T.ExtrudeGeometry(shape,{bevelEnabled:false,depth:1}).rotateX(-Math.PI/2);
  mass.add(wall,0,.55,0,1,15.84,1,0xbda37f);
  mass.add(wall,0,16.39,0,1,.82,1,0x86776d);
  const axis=(p,q,y,w,h,color,b)=>{
    const dx=q[0]-p[0],dz=q[1]-p[1];
    b.box((p[0]+q[0])*.5,y,(p[1]+q[1])*.5,Math.hypot(dx,dz)+.42,h,w,color,yaw(-Math.atan2(dz,dx)));
  };
  for(const side of [front,rear]){
    for(let i=1;i<side.length;i++){
      const a=side[i-1],c=side[i];
      axis(a,c,16.16,1.08,1.38,0xd4be9d,mass);
      axis(a,c,12.23,.84,3.07,0x77695c,mass);
      for(let j=0;j<5;j++){
        const u=j/5;
        detail.box(a[0]+(c[0]-a[0])*u,9.61,a[1]+(c[1]-a[1])*u,1.35,13.18,1.41,0xcbaf8c);
      }
    }
  }
  // Colonnade parcels 6360 and 6456 face the lagoon. Each return ends
  // in a taller planter and pairs of columns in front of a broken cornice.
  const arcs=[
    [[-2398,-2716],[-2405,-2691],[-2420,-2671],[-2438,-2662],[-2455,-2662],[-2453,-2633]],
    [[-2400,-2770],[-2416,-2795],[-2436,-2813],[-2466,-2820],[-2469,-2847]]
  ];
  for(const arc of arcs){
    for(let i=1;i<arc.length;i++){
      const a=arc[i-1],c=arc[i],dx=c[0]-a[0],dz=c[1]-a[1],length=Math.hypot(dx,dz);
      const count=Math.round(length/6.41),angle=yaw(-Math.atan2(dz,dx));
      axis(a,c,2.71,7.83,1.48,peach,mass);
      axis(a,c,20.26,5.46,1.83,limestone,mass);
      axis(a,c,21.42,6.11,.528,plaster,mass);
      axis(a,c,19.27,5.74,.31,soffit,detail);
      for(let j=0;j<count;j++){
        const u=j/count;
        for(const side of both){
          const x=a[0]+dx*u+1.47*side*dz/length,z=a[1]+dz*u-1.47*side*dx/length;
          mass.beam(x,3.3,z,x,19.36,z,1.47,1.47,plaster,6);
          detail.box(x,18.22,z,1.98,1.41,1.98,peach,angle);
          detail.box(x,4.13,z,1.94,1.71,1.97,limestone,angle);
        }
      }
    }
    for(const [x,z] of [arc[0],arc[arc.length-2],arc.at(-1)]){
      mass.box(x,11.2,z,5.89,19.96,6.36,limestone);
      mass.box(x,20.44,z,7.41,2.41,7.41,peach);
      detail.box(x,21.76,z,7.79,.525,7.8,plaster);
      detail.box(x,22.76,z,4.19,1.94,4.19,limestone);
    }
  }
}

function reflectingPool(scene,shared){
  const ring=new T.Shape(lagoon.map(([x,z])=>new T.Vector2(x,-z)));
  const shape=new T.ShapeGeometry(ring).rotateX(-Math.PI*.5);
  const material=new T.ShaderMaterial({
    uniforms:shared,side:T.DoubleSide,
    vertexShader:`
      varying vec3 world;
      void main(){
        world=vec3(position.x,1.22,position.z);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:air+`
      varying vec3 world;
      void main(){
        vec3 v=normalize(world-cameraPosition);
        vec3 wind=texture2D(front,world.xz*vec2(.036,.019)-hour*.008).rgb;
        vec3 n=normalize(vec3((wind.g-.5)*.073,1.,(wind.r-.5)*.121));
        vec3 r=reflect(v,n);
        vec2 p=world.xz+vec2(2432.3,2742.1);
        // Intersect the reflected ray with the drum and its elliptical cap.
        vec3 sky=mix(vec3(.039,.057,.037),vec3(.67,.46,.291),smoothstep(.05,.26,r.y));
        vec3 q=vec3(p.x,world.y-36.22,p.y)/vec3(22.68,15.03,22.68);
        vec3 ray=r/vec3(22.68,15.03,22.68);
        float b=dot(ray,q),c=b*b-dot(ray,ray)*(dot(q,q)-1.);
        if(c>0.&&b<0.&&q.y-(b+sqrt(c))*ray.y/dot(ray,ray)>0.)sky=vec3(.291,.078,.021);
        float rx=max(.001,dot(r.xz,r.xz));
        b=dot(r.xz,p);
        c=b*b-rx*(dot(p,p)-22.*22.);
        if(c>0.&&b<0.){
          float t=(-b-sqrt(c))/rx;
          vec2 hit=p+t*r.xz;
          float y=world.y+r.y*t;
          float span=cos(8.*atan(hit.y,hit.x)-.512);
          if(y<36.3&&(y>24.9||span<-.182))sky=mix(vec3(.21,.114,.059),vec3(.64,.412,.214),wind.g);
        }
        float reflectance=.081+.72*pow(1.-sat(dot(-v,n)),3.);
        vec3 body=vec3(.018,.049,.038)*(.54+.73*wind.b);
        gl_FragColor=vec4(haze(mix(body,sky,reflectance),world),1.);
        ${output}
      }`
  });
  const pool=new T.Mesh(shape,material);
  pool.name='Palace of Fine Arts • sheltered lagoon';
  scene.add(pool);
  return pool;
}

export function palace(scene,shared,stone){
  const mass=new Batch(),detail=new Batch();
  rotunda(mass,detail);
  galleries(mass,detail);
  for(let i=0;i<lagoon.length;i++){
    const [x,z]=lagoon[i],[X,Z]=lagoon[(i+1)%lagoon.length],dx=X-x,dz=Z-z;
    const q=yaw(-Math.atan2(dz,dx));
    detail.box((x+X)/2,1.32,(z+Z)/2,Math.hypot(dx,dz)+1.87,1.36,4.43,0x776749,q);
  }
  const rot=merged(scene,'Palace of Fine Arts • octagonal rotunda and galleries',mass,stone);
  const trim=merged(scene,'Palace of Fine Arts • capitals, arch trim and copper ribs',detail,stone);
  const pool=reflectingPool(scene,shared);
  return camera=>{
    const d=camera.position.distanceTo(rot.geometry.boundingSphere.center);
    trim.visible=d<1910;
    pool.visible=d<3400;
  };
}
