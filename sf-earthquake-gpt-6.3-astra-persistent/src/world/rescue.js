import * as T from 'three';
import {Batch,merged,painted,yaw} from './material.js';
import {air,output} from './air.js';
import {clamp,smooth} from '../math.js';

const metal=0x737471,glass=0x203136,rubber=0x1c2122,ivory=0xe1e0d5;
const yAxis=new T.Vector3(0,1,0);
const rig=(x,y,z)=>new T.Vector3(x,y,z);

function fuselage(batch,sar){
  const coat=sar?0xe45129:0xdcdad2,belly=sar?ivory:0x212932;
  // Main rotor axis is the origin. Each elliptical section has an independent
  // keel and shoulder. The window surfaces follow the airframe curvature.
  const hull=[
    [-3.21,.33,.27,.29],[-2.67,.18,.59,.62],[-1.85,.04,.9,.87],
    [-1.38,.015,.97,.993],[-.42,.012,1.,1.043],[-.12,.025,1.,1.056],
    [.62,.012,1.,1.071],[.74,-.006,.985,1.066],[1.63,-.045,.981,1.013],
    [2.21,-.097,.893,.985],[2.93,-.237,.64,.835],[3.27,-.344,.37,.577],[3.41,-.41,.092,.24]
  ];
  const N=18;
  function skin(k,j,m=1){
    const [x,y,h,w]=hull[k],a=2*Math.PI*j/N;
    return [x,y+h*Math.cos(a)*m,w*Math.sin(a)*m];
  }
  for(let k=0;k<hull.length-1;k++)for(let j=0;j<N;j++){
    const az=(j+.5)*Math.PI*2/N,upper=Math.cos(az);
    const x=.5*(hull[k][0]+hull[k+1][0]);
    const windshield=x>2.16&&x<3.13&&upper>-.11;
    const side=(k===3||k===5||k===7||k===8)&&upper<.71&&upper>-.31;
    const color=side||windshield?glass:upper<-.37?belly:k===4?ivory:coat;
    const n=batch.pos.length/3;
    const c=new T.Color(color);
    const first=hull[k],next=hull[k+1],s=(first[2]-next[2])/(next[0]-first[0]);
    for(const [i,v] of [[k,j],[k,j+1],[k+1,j+1],[k+1,j]]){
      const a=2*Math.PI*v/N,normal=rig(s,Math.cos(a),Math.sin(a)).normalize();
      batch.pos.push(...skin(i,v));batch.nor.push(normal.x,normal.y,normal.z);
      batch.rgb.push(c.r,c.g,c.b);batch.uv.push(0,0);
    }
    batch.index.push(n,n+1,n+2,n,n+2,n+3);
  }
  batch.box(3.37,-.406,0,.1,.21,.467,belly);
  for(const j of [0,3,15])for(let i=8;i<11;i++){
    batch.beam(...skin(i,j,1.014),...skin(i+1,j,1.014),.052,.047,rubber);
  }
  for(const e of [-1,1]){
    for(const i of [3,4,5,6,7,8,9])for(let j=2;j<6;j++){
      if(i===4&&j<3)continue;
      const size=i===8?.057:.027;
      batch.beam(...skin(i,e*j,1.007),...skin(i,e*(j+1),1.007),size,size,i===8?coat:rubber);
    }
    for(let j of [3,5])for(let i=3;i<9;i++){
      if(i===4||i===6)continue;
      batch.beam(...skin(i,e*j,1.007),...skin(i+1,e*j,1.007),.038,.038,0x333130);
    }
    for(const j of [4,5,6])batch.beam(...skin(2,j*e,1.021),...skin(2,(j+1)*e,1.021),.07,.07,ivory);
    for(const i of [-.89,.15,1.07]){
      batch.box(i,-.333,e*1.006,.173,.052,.034,rubber);
    }
    batch.box(-.54,-.279,.999*e,.29,.081,.026,0x9e2522);
    batch.beam(-.99,.81,e*.79,.71,.84,e*.824,.064,.078,0x5f4e42);
    batch.box(.386,.956,e*.691,.49,.21,.097,rubber);
    for(let k=0;k<7;k++)batch.box(-.57+k*.103,.959,e*.767,.037,.143,.019,0x372c29);
    for(let k=0;k<12;k++)batch.box(-1.28+k*.169,-.57,e*.881,.041,.043,.047,0x403638);
  }
  for(const e of [-1,1]){
    batch.beam(-1.58,.896,.4*e,.67,.938,.4*e,.71,.72,coat,10);
    batch.beam(-1.96,1.06,.46*e,-1.46,1.02,.46*e,.54,.54,metal,9);
    batch.beam(-2.01,1.065,.46*e,-1.92,1.06,.46*e,.488,.488,rubber,9);
    batch.box(-.43,-.45,1.01*e,2.28,.056,.043,rubber);
    batch.beam(-1.28,-.54,e*.77,-1.9,-1.14,e*1.21,.077,.077,rubber);
    if(sar){
      batch.beam(-1.79,-1.124,e*1.17,-1.79,-1.124,e*1.33,.466,.466,rubber,10);
      batch.beam(-1.79,-1.124,e*1.16,-1.79,-1.124,e*1.344,.239,.239,metal,8);
    }else{
      batch.beam(1.31,-.59,e*.77,1.43,-1.23,e*1.21,.095,.095,rubber);
      batch.beam(-2.18,-1.26,e*1.21,2.03,-1.26,e*1.21,.12,.12,rubber,7);
      batch.beam(2.03,-1.26,e*1.21,2.48,-1.06,e*1.21,.12,.12,rubber,7);
    }
  }
  if(sar){
    batch.beam(2.12,-.74,0,2.25,-1.146,0,.126,.09,metal);
    batch.beam(2.25,-1.15,-.19,2.25,-1.15,.19,.387,.387,rubber,9);
    batch.beam(.34,.85,.71,.3,.89,1.49,.18,.18,metal,8);
    batch.box(.32,.77,1.49,.71,.441,.37,coat);
  }
  batch.add(new T.SphereGeometry(.244,10,8),2.45,-.882,-.523,1,1,1,rubber);
  batch.beam(2.45,-.88,-.523,2.612,-1.06,-.523,.24,.24,0x65717b,9);
  batch.beam(-1.45,-.86,0,-1.89,-1.49,0,.038,.038,metal);

  // Tapered tail boom, fenestron and fins.
  const boom=new T.CylinderGeometry(.224,.543,1,14,1,true);
  const v=rig(-4.31,.563,0);
  batch.add(boom,-4.163,.59,0,1,v.length(),1,coat,new T.Quaternion().setFromUnitVectors(yAxis,v.normalize()));
  batch.box(-4.64,.79,0,.641,.126,3.78,coat);
  for(const e of [-1,1])batch.box(-4.7,.93,e*1.83,.62,.83,.084,belly);
  const tail=new T.Shape();
  tail.moveTo(-5.81,.64);tail.lineTo(-6.36,.05);tail.lineTo(-7.32,-.114);
  tail.lineTo(-7.91,1.09);tail.lineTo(-8.2,2.83);tail.lineTo(-7.54,2.83);
  tail.lineTo(-6.48,1.83);tail.lineTo(-5.81,1.15);tail.closePath();
  const duct=new T.Path();
  duct.absarc(-6.91,1.02,.64,0,2*Math.PI,false);
  tail.holes.push(duct);
  batch.add(new T.ExtrudeGeometry(tail,{depth:.195,bevelEnabled:false,curveSegments:12}),0,0,-.0975,1,1,1,coat);
  batch.add(new T.TorusGeometry(.628,.071,7,22),-6.91,1.02,0,1,1,1,rubber);
  for(let j=0;j<11;j++){
    const t=j*Math.PI*2/11;
    batch.beam(-6.91,1.02,0,-6.91+.59*Math.cos(t),1.02+.59*Math.sin(t),0,.041,.047,metal);
  }
  batch.beam(-6.91,1.02,-.16,-6.91,1.02,.16,.27,.27,ivory,10);
  batch.box(-7.76,2.76,0,.85,.17,.207,belly);
  batch.beam(0,.9,0,0,1.89,0,.195,.195,rubber,8);
  batch.beam(0,1.74,0,0,1.997,0,.465,.465,metal,10);
  for(let i=0;i<4;i++){
    const a=i*Math.PI*.5;
    batch.beam(.38*Math.cos(a),1.22,.38*Math.sin(a),.19*Math.cos(a),1.85,.19*Math.sin(a),.069,.069,metal);
  }
}
function rotor(parent){
  // Four moving blades, with a translucent trailing fan approximating
  // their continuous sweep over the exposure rather than a solid disk.
  const blades=new Batch();
  const hub=new T.Group();
  const blade=new T.BoxGeometry(1,1,1);
  for(let i=0;i<4;i++){
    const angle=Math.PI*i*.5;
    for(const [r,w,h] of [[.57,.916,.168],[3.19,4.57,.291],[5.66,.589,.25]]){
      blades.add(blade,r*Math.cos(angle),.015+r*.018,-r*Math.sin(angle),w,.046,h,r>5.?0xc4b195:0x303130,yaw(angle));
    }
  }
  merged(hub,'Composite main rotor blades',blades,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.47,depthWrite:false}));
  const fan=new T.Mesh(new T.CircleGeometry(5.96,72).rotateX(-Math.PI*.5),
    new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
      vertexShader:`
        varying vec2 q;
        void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`
        varying vec2 q;
        void main(){
          float a=mod(atan(q.y,q.x)+6.283185,1.570796);
          float value=.18*(1.-smoothstep(.011,.46,a))+.042;
          gl_FragColor=vec4(.058,.058,.062,value);
          ${output}
        }`
    }));
  hub.add(fan);
  hub.position.y=1.88;
  parent.add(hub);
  return hub;
}
function lamps(parent,shared){
  const coordinates=[[2.58,-.969,-.57,0],[-7.85,2.91,0,1],[-4.67,.91,-1.96,2],[-4.67,.91,1.96,3],[0,-1.026,0,4]];
  const g=new T.InstancedBufferGeometry(),plane=new T.PlaneGeometry(2,2);
  g.index=plane.index;g.setAttribute('position',plane.attributes.position);
  g.setAttribute('lamp',new T.InstancedBufferAttribute(new Float32Array(coordinates.flat()),4));
  g.instanceCount=coordinates.length;
  const m=new T.ShaderMaterial({uniforms:shared,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      attribute vec4 lamp;
      varying vec2 q;
      varying float id;
      varying float distanceToEye;
      varying float axial;
      void main(){
        q=position.xy;id=lamp.w;
        vec4 p=modelViewMatrix*vec4(lamp.xyz,1.);
        distanceToEye=length(p.xyz);
        axial=max(0.,dot(normalize(-p.xyz),normalize(mat3(modelViewMatrix)*vec3(.59,-.82,0.))));
        float size=(id<.5?.344:.159)+min(4.,distanceToEye*(id<.5?.0041:.0026));
        p.xy+=q*size;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:air+`
      varying vec2 q;
      varying float id;
      varying float distanceToEye;
      varying float axial;
      void main(){
        float r=dot(q,q);
        float pulse=1.-smoothstep(.026,.091,abs(fract(.859*hour+.17*id)-.5));
        float signal=1.+8.*pow(axial,8.);
        vec3 ray=id<.5?vec3(1.,.83,.569)*signal:
          id<1.5?vec3(1.,.036,.017)*pulse*4.6:
          id<2.5?vec3(.69,.022,.009):
          id<3.5?vec3(.014,.68,.228):vec3(.62,.86,1.4)*pulse*5.;
        gl_FragColor=vec4(ray*(exp(-r*5.85)*.8+exp(-r*64.)*4.7),exp(-.00077*distanceToEye));
        ${output}
      }`
  });
  const mesh=new T.Mesh(g,m);
  mesh.name='Approach lamps and anti-collision beacons';
  mesh.frustumCulled=false;parent.add(mesh);
}
function flight(scene,shared,sar,start,interval,points){
  const group=new T.Group();
  group.name=sar?'Coast Guard • inbound search and rescue':'Air patrol • west strait';
  const body=new Batch();
  fuselage(body,sar);
  merged(group,'Cabin, booms, duct and landing gear',body,painted(shared));
  const blades=rotor(group);
  lamps(group,shared);
  const path=new T.CatmullRomCurve3(points.map(v=>rig(...v)),false,'centripetal');
  const velocity=rig(),prev=rig(),next=rig(),x=rig(),y=rig(),z=rig(),pose=new T.Matrix4();
  scene.add(group);
  const duration=interval*(points.length-1);
  return ({time})=>{
    const t=time-start;
    group.visible=t>0;
    if(t<=0)return;
    const u=clamp(t/duration),delta=.45/duration;
    path.getPoint(u,group.position);
    path.getPoint(clamp(u-delta),prev);
    path.getPoint(clamp(u+delta),next);
    velocity.subVectors(next,prev).multiplyScalar(1/.9);
    const speed=velocity.length();
    if(t>=duration-.45){
      path.getTangent(.9995,velocity);
      const drift=t-duration;
      group.position.addScaledVector(velocity,Math.max(0,drift)*19.);
    }
    group.position.y+=.85*Math.sin(.67*t)+.41*Math.sin(1.28*t);
    x.copy(velocity).normalize();
    z.crossVectors(x,yAxis).normalize();
    y.crossVectors(z,x).normalize();
    const curvature=prev.add(next).addScaledVector(group.position,-2).dot(z)/(.45*.45);
    group.quaternion.setFromRotationMatrix(pose.makeBasis(x,y,z));
    group.rotateX(clamp(curvature*.089,-.411,.411)+.016*Math.sin(.43*t));
    group.rotateZ(-Math.min(.124,speed*.0024));
    group.scale.setScalar((sar?1.:.927)*smooth(0.,4.3,t));
    blades.rotation.y=(t*36.87)%(Math.PI*2);
  };
}
export function rescue(scene,shared){
  // Both response aircraft are already airborne elsewhere in the bay. They
  // redirect only after the shock, making a broad pass outside the cables.
  const coastGuard=flight(scene,shared,true,32.,12.,[
    [-3270,167,-3680],[-2767,166,-3230],[-2184,161,-2811],
    [-1610,132,-2309],[-986,122,-1852],[-524,102,-1440],
    [-243,98,-1220],[-107,107,-941],[-159,112,-630],
    [-374,117,-619],[-521,135,-877],[-403,128,-1217],
    [-224,102,-1415],[-182,108,-1648],[-489,144,-1844]
  ]);
  const patrol=flight(scene,shared,false,46.5,11.5,[
    [3547,173,-3655],[3092,182,-3203],[2511,158,-2931],[1998,159,-2651],
    [1473,156,-2250],[987,131,-1876],[549,119,-1537],[287,105,-1187],
    [153,91,-796],[218,77,-430],[477,83,-373],[671,109,-681],[630,124,-1109]
  ]);
  return state=>{coastGuard(state);patrol(state);};
}
