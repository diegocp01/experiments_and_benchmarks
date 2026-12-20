import * as T from 'three';
import {rng,mesh,mat,sat} from '../util.js';

function panel(w,h,random){
  // Rip the thin and already curved cowl on an irregular contour. The outer
  // and unpainted inner faces use the same profile, with separate normals.
  const verts=[],indices=[];
  const burr=rng(Math.ceil(w*h*137119));
  for(let a=0;a<8;a++){
    for(let b=0;b<5;b++){
      const taper=.741+.239*Math.sin((b+.12)*.755);
      const x=w*((a+(b===0||b===4?random()*.58:0))/7-.5)*taper+h*.07*(b-2);
      const z=h*((b+(a===0||a===7?random()*.46:0))/4-.5);
      const distortion=x*x*.42+z*.18+.005*Math.sin(z*122)+.023*(burr()-.5)+.061*(b===4?1:0)*Math.sin(a*.6);
      verts.push(x,-distortion,z);
      const k=a*5+b;
      if(a*b>0)indices.push(k-6,k-5,k,k,k-1,k-6);
    }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  geo.setIndex(indices);geo.computeVertexNormals();return geo;
}
const rate=240;
// Integrate once. A deterministic strike must produce the same trajectory on
// a 144 Hz monitor, a slower phone, and in a paused frame-by-frame replay.
function path(random,origin,velocity,area,mass,cd,life,spin){
  const count=Math.ceil(life*rate),dt=1/rate,xyz=new Float32Array(count*3+3);
  let [x,y,z]=origin,[vx,vy,vz]=velocity;
  for(let i=0;i<=count;i++){
    const t=i*dt;
    xyz[3*i]=x;xyz[3*i+1]=y;xyz[3*i+2]=z;
    const wx=vx-.61,wy=vy-4.75,wz=vz-85.98;
    const air=Math.hypot(wx,wy,wz);
    const ratio=area*cd*(.25+.75*Math.abs(Math.cos(spin*t)))/mass;
    // Semi-implicit quadratic drag, stable at high area/mass ratios. The
    // reference velocity is that of the undisturbed aircraft, in local axes.
    const drag=dt*.578*ratio*air;
    vx-=wx*drag/(1+drag);vy-=wy*drag/(1+drag);vz-=wz*drag/(1+drag);
    vy-=9.80665*dt;
    x+=vx*dt;y+=vy*dt;z+=vz*dt;
  }
  return (age,out)=>{
    const frame=Math.max(0,Math.min(count-.00001,age*rate)),a=Math.floor(frame),p=frame-a;
    const j=a*3;
    return out.set(xyz[j]+p*(xyz[j+3]-xyz[j]),xyz[j+1]+p*(xyz[j+4]-xyz[j+1]),xyz[j+2]+p*(xyz[j+5]-xyz[j+2]));
  };
}

export function fragments(engine){
  const group=new T.Group(),random=rng(8153);
  group.name='Separated fan cowl and fasteners';engine.add(group);
  const navy=mat(0x162946,.27,.54,{side:T.BackSide});
  const torn=mat(0xa3a39f,.54,.66,{side:T.FrontSide});
  const metal=mat(0x9a9995,.45,.58,{side:T.DoubleSide});
  const p=new T.Vector3(),q=new T.Vector3(),axis=new T.Vector3(),tmp=new T.Object3D();
  const pieces=[];
  for(let i=0;i<11;i++){
    const a=i<8?.39+i*.164:-1.35+.26*(i-8);
    const w=i===2?.48:.144+random()*.255,h=i===2?.643:.245+random()*.382;
    const r=1.225,cs=Math.cos(a),sn=Math.sin(a),z=1.08+.69*random();
    const speed=1.4+random()*5.7,spin=6+random()*14;
    const mass=(2.82+random()*4.31)*w*h;
    const velocity=[sn*Math.min(speed,5.13)+random()*.8,Math.min(.94,cs*speed+random()*.97-.57)-1.23,(random()-.63)*4.9];
    const trajectory=path(random,[sn*r,cs*r,z],velocity,w*h,mass,1.14,2.7,spin);
    const shell=panel(w,h,random),part=new T.Group();group.add(part);
    mesh(part,shell,navy);mesh(part,shell,torn);
    const angle=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-a);
    const axle=new T.Vector3(random()-.5,random()-.5,random()-.5).normalize();
    pieces.push({part,mass,area:w*h,launch:.039+.039*random(),angle,spin,axle,trajectory});
  }
  const chips=new T.InstancedMesh(new T.OctahedronGeometry(1,0),metal,81);
  const ember=new T.MeshBasicMaterial({color:new T.Color(19.,4.61,.255),transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const streaks=new T.InstancedMesh(new T.OctahedronGeometry(1,0),ember,219);
  for(const m of [chips,streaks]){m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(m)}
  const sparks=Array.from({length:chips.count+streaks.count},(_,i)=>{
    const spark=i>=chips.count;
    const a=random()*1.167+.393,sn=Math.sin(a),cs=Math.cos(a);
    const speed=(spark?1.1:3.1)+random()*(spark?11:16);
    const size=spark?.00225+.0072*random():.009+random()**2*.057;
    const life=spark?.067+random()**2*.62:1.32+random();
    const launch=spark?.023+random()**2*1.36:.024+.085*random();
    const spin=6+random()*43;
    const trajectory=path(random,[sn*1.19,cs*1.19,.94+random()*1.035],
      [sn*speed+random()*.61,cs*speed+(random()-.704)*18,(random()-.55)*22],
      size*size*(spark?.86:1.19),size*size*(spark?.14:1.3+random()*5.49),.85,life,spin);
    return {spark,life,launch,size,trajectory,spin};
  });
  const zAxis=new T.Vector3(0,0,1),emberTint=new T.Color();
  streaks.setColorAt(0,emberTint);
  return {group,pieces,update(t){
    group.visible=t>=.019&&t<2.73;if(!group.visible)return;
    for(const o of pieces){
      const age=t-o.launch;o.part.visible=age>0;
      if(age<=0)continue;
      o.trajectory(age,o.part.position);
      o.part.quaternion.setFromAxisAngle(o.axle,age*o.spin).multiply(o.angle);
    }
    streaks.count=chips.count=0;
    for(const bit of sparks){
      const age=t-bit.launch;
      if(age<0||age>=bit.life)continue;
      bit.trajectory(age,p);
      if(bit.spark){
        bit.trajectory(age-.008,q);
        tmp.position.lerpVectors(p,q,.5);
        const len=axis.subVectors(p,q).length();
        tmp.quaternion.setFromUnitVectors(zAxis,axis.normalize());
        const cooling=sat(age/bit.life);
        const r=bit.size*sat(1.06-cooling);
        streaks.setColorAt(streaks.count,emberTint.setRGB(1.-cooling*.72,(1.-cooling)**2,.16+.82*(1.-cooling)**3));
        tmp.scale.set(r,r,Math.max(len*.48,r));
        tmp.updateMatrix();streaks.setMatrixAt(streaks.count++,tmp.matrix);
      }else{
        tmp.position.copy(p);tmp.scale.set(bit.size,bit.size*.24,bit.size*1.34);
        tmp.rotation.set(age*bit.spin,age*bit.spin*.73,age*bit.spin*.41);
        tmp.updateMatrix();chips.setMatrixAt(chips.count++,tmp.matrix);
      }
    }
    streaks.instanceColor.needsUpdate=true;
    streaks.instanceMatrix.needsUpdate=true;chips.instanceMatrix.needsUpdate=true;
  }};
}
