// A few curled leaves and scraps of dry grass remain visible before and
// after the wake. They follow the moving ground-level air, including when
// they roll back through it. Time is absolute so a scrub never re-seeds them.
import * as T from 'three';
import {rng,clamp,placements,smooth} from './math.js';
import {propagation,windAt} from './response.js';
const hz=120,dt=1/hz;
const floor=.0017;
const unit=new T.Vector3(0,1,0);
const state=new T.Euler(0,0,0,'YXZ'),q=new T.Quaternion(),up=new T.Vector3();
const cells=new Map();
function sample(x,z,p){
 const i=Math.floor(x/2),j=Math.floor(z/2);
 p.force=p.wash=p.tilt=p.duration=0;
 for(let k=0;k<4;k++){
   const a=i+(k&1),b=j+(k>>1),key=a*1024+b;
   let c=cells.get(key);
   if(!c){c=propagation(a*2,0,b*2);cells.set(key,c)}
   const w=(1-Math.abs(x*.5-a))*(1-Math.abs(z*.5-b));
   p.force+=c.force*w;p.wash+=c.wash*w;p.tilt+=c.tilt*w;p.duration+=c.duration*w;
 }
 p.x=x;p.z=z;
}
export function leafTrajectories(seed=4272,contacts) {
 const rand=rng(seed),r=(a,b)=>a+(b-a)*rand();
 const result=[],wind={},contact={};
 for(let i=0;i<149;i++){
   const end=i<121;
   let x,z;
   do{
     x=end?r(94.8,118):r(-8.5,21);
     z=end?r(-6.3,6.3):r(28,32.9);
   }while(placements.some(([a,,b])=>Math.hypot(x-a,z-b)<.41));
   const p=propagation(x,0,z),phase=r(0,6.28);
   const len=r(.049,.134),width=len*(i%3===1?r(.11,.174):r(.27,.61));
   const scale=new T.Vector3(len,.58*len,width);
   let yaw=phase,roll=0,flip=0,spin=0,turn=0,twist=0;
   let y=floor,vx=0,vy=0,vz=0,free=false,first=null,skips=0;
   const t0=p.wash-.06,frames=Math.ceil(4.7*hz);
   const mass=r(.52,1.49),snag=r(19,93)*mass*(i%7===4?5:1);
   const colour=new T.Color([0x90734a,0x876944,0xbfa374,0x706144,0x745438,0x6e543a][i%6]).multiplyScalar(r(.29,1.09));
   const data=new Float32Array(frames*6);
   for(let k=0;k<frames;k++){
     const t=t0+k*dt;
     if(k%4===0&&free)sample(x,z,p);
     windAt(t,p,wind);
     const u=wind.x-vx,v=wind.z-vz,breeze=u*u+v*v;
     if(!free&&wind.gust*breeze>snag){free=true;first=t}
     if(free){
       const lev=clamp(y*4),force=wind.gust;
       const lift=.36+.27*Math.sin(phase+12*t)+.11*Math.sin(z*.64+23*t+phase);
       q.setFromEuler(state.set(roll,yaw,flip,'YXZ'));
       up.copy(unit).applyQuaternion(q);
       const w=wind.y-vy+force*(1.24+.41*Math.cos(7.93*t+phase));
       const speed=Math.sqrt(breeze+w*w);
       const incidence=Math.abs(up.x*u+up.z*v+up.y*w)/Math.max(.01,speed);
       const drag=(.169+1.21*incidence)*speed/mass;
       const f=1-Math.exp(-drag*dt);
       const sustained=force*breeze*(1.-.59*lev)*lift*.28/mass;
       vx+=f*u;vz+=f*v;vy+=f*w+(sustained-9.80665)*dt;
       const drive=force*speed;
       const tail=Math.sin(t*8.+phase);
       spin+=(drive*(1.28+.33*tail)*(i%2?1:-1)-spin)*.122;
       turn+=(drive*Math.sin(z+phase+t*4.88)-turn)*.069;
       twist+=(drive*.87*Math.sin(phase+y*5.05+t*8.55)-twist)*.084;
       flip+=spin*dt;roll+=twist*dt;yaw+=turn*dt;
       x+=vx*dt;z+=vz*dt;y+=vy*dt;
       if(end&&contacts?.deflect(t,x,y,z,vx,vy,vz,width*.41,contact)){
         ({x,y,z,vx,vy,vz}=contact);
         spin=-.55*spin;turn*=.47;
       }
       // Support distance for the actual half-length and half-width of
       // the oriented leaf. Settle onto the nearest face after a bounce.
       const xEdge=.5*Math.abs(Math.sin(flip)*Math.cos(roll))*len;
       const zEdge=.501*Math.abs(Math.sin(roll))*width;
       const rim=.127*scale.y*Math.max(0,-Math.cos(flip)*Math.cos(roll));
       const R=floor+Math.hypot(xEdge,zEdge)+rim;
       if(y<R){
         const hard=vy<-.57;
         if(hard)skips++;
         const friction=hard?.65:Math.exp(-dt*(13.+17.*mass));
         y=R;vy=hard?-.22*vy:0;vx*=friction;vz*=friction;
         spin*=.82;twist*=.59;turn*=.84;
         const flat=.21*(1.-smooth(.1,.57,force));
         roll-=flat*roll;flip-=flat*(flip-Math.round(flip/Math.PI)*Math.PI);
         if(force<.039&&Math.abs(spin)<.53&&Math.hypot(vx,vz)<.187){
           free=false;roll=0;spin=twist=turn=0;flip=Math.round(flip/Math.PI)*Math.PI;
           vx=vy=vz=0;y=floor+(Math.cos(flip)<0?.127*scale.y:0);
         }
       }
     }
     data.set([x,y,z,roll,yaw,flip],k*6);
   }
   result.push({scale,colour,t0,frames,first,skips,data});
 }
 return result;
}
export function leaves(parent,contacts){
 const records=leafTrajectories(4272,contacts);
 const pos=[],tint=[],idx=[];
 for(let i=0;i<=12;i++){
   const u=i/12,z=Math.pow(Math.sin(Math.PI*u),.74)*(.44+.037*Math.cos(i*2.95));
   for(let j=0;j<5;j++){
     const a=[-1,-.059,0,.059,1][j];
     const q=j===2?1.41:j===0?.66:j===4?1.09:.81;
     pos.push(u-.5,.066*a*a+.24*(u-.52)**2+.02*Math.sin(15.*u)*a,a*z+.041*Math.sin(4*u));
     tint.push(q,q*(1.01-.136*u),q*.83);
     const k=i*5+j;
     if(i&&j)idx.push(k-6,k-1,k,k-6,k,k-5);
   }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new T.Float32BufferAttribute(tint,3));g.setIndex(idx);g.computeVertexNormals();
 const o=new T.InstancedMesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.841}),records.length);
 const m=new T.Matrix4(),v=new T.Vector3();
 records.forEach(({colour},i)=>o.setColorAt(i,colour));
 o.instanceMatrix.setUsage(T.DynamicDrawUsage);o.layers.enable(2);o.receiveShadow=true;
 o.boundingSphere=new T.Sphere(new T.Vector3(50,1,16),91);
 parent.add(o);
 const before=Math.min(...records.map(a=>a.t0)),after=Math.max(...records.map(a=>a.t0+a.frames/hz));
 let last=-1;
 return t=>{
    if((last<before&&last>=0&&t<before)||(t>after&&last>after))return;
    last=t;
    for(let i=0;i<records.length;i++){
      const {t0,data,frames,scale}=records[i];
      const age=clamp((t-t0)*hz,0,frames-1.00001),j=Math.floor(age),u=age-j;
      const at=n=>data[j*6+n]+(data[j*6+6+n]-data[j*6+n])*u;
      v.set(at(0),at(1),at(2));
      q.setFromEuler(state.set(at(3),at(4),at(5),'YXZ'));
      o.setMatrixAt(i,m.compose(v,q,scale));
    }
    o.instanceMatrix.needsUpdate=true;
 };
}
