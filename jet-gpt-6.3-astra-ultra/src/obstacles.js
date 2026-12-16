// Compact collision proxies follow the solved skeletons at the turnout.
// Material can glance off trousers, shoes or camera gear while drifting
// behind people. This is a one-way influence on load-free fragments.
import {Vector4} from 'three';
import {v3,clamp} from './math.js';
import {standSpot,bagSpot} from './turnout.js';
const start=6.6,hz=60,count=420;
function sweep(observers,index,steps){
 const {frame,bones,limbs,footwork}=observers.people[index];
 const track=observers.motions[index],scale=frame.scale.x;
 const s=v3(),e=v3(),len=16*7;
 const data=new Float32Array(count*len);
 function local(v,bone,p){
   const b=bones[bone];
   return v.fromArray(p).applyQuaternion(b.quaternion).add(b.position)
    .multiplyScalar(scale).applyQuaternion(frame.quaternion).add(frame.position);
 }
 let j;
 function link(b0,p0,b1,p1,r){
   local(s,b0,p0);local(e,b1,p1);e.sub(s);
   s.toArray(data,j);e.toArray(data,j+3);data[j+6]=r*scale;j+=7;
 }
 for(let k=0;k<count;k++){
   const t=start+k/hz;
   track.update(t,t);j=k*len;
   link(0,[0,.86,.02],1,[0,1.34,-.013],.167);
   link(1,[-.157,1.362,-.02],1,[.157,1.362,-.02],.104);
   link(2,[0,1.525,-.023],2,[0,1.674,-.041],.105);
   link(0,[0,.844,.027],0,[0,.981,.023],.146);
   for(const {i,a,b,c,footIndex:shoe} of limbs.legs){
     link(i,a,i,b,.094);
     link(i+1,b,shoe,c,.074);
     link(shoe,[c[0],.056,c[2]+.038],shoe,[c[0],.056,c[2]-.161],.061);
   }
   for(const {i,a,b,c} of limbs.arms){
     link(i,a,i,b,.062);link(i+1,b,i+1,c,.045);
   }
   if(observers.people[index].photo)link(12,[.01,1.631,-.172],12,[.012,1.631,-.592],.074);
   if(observers.people[index].style==='bucket')link(1,[0,1.04,.198],1,[0,1.31,.19],.156);
 }
 if(footwork){
   const p=footwork.stepLeg.c,f=footwork.stepLeg.footIndex;
   local(s,f,[p.x,.006,p.z-.068]);
   steps.push(new Vector4(s.x,s.z,footwork.start+footwork.duration,footwork.offset.length()));
 }
 return {x:frame.position.x,z:frame.position.z,data,len};
}
function gear(){
 const [bx,bz]=bagSpot,[x,z]=standSpot;
 const list=[bx,.13,bz-.064,0,0,.128,.152,
    x,1.012,z,0,.414,0,.059,x-.17,1.451,z,.297,0,0,.113];
 for(let k=0;k<3;k++){
   const a=k*Math.PI*2/3+.33,c=Math.cos(a),s=Math.sin(a);
   list.push(x+.419*c,.012,z+.419*s,-.374*c,1.05,-.374*s,.019);
 }
 return {x:(x+bx)*.5,z:(z+bz)*.5,data:Float32Array.from(list),len:list.length,static:true};
}
export function movingContacts(observers){
 const steps=[],sweeps=[gear()];
 for(let i=13;i<18;i++)sweeps.push(sweep(observers,i,steps));
 const torsos=Array.from({length:5},()=>new Vector4());
 let hits=0;
 function sample(t){
   const k=clamp((t-start)*hz,0,count-1.0001),f=k%1;
   for(let i=0;i<5;i++){
     const {data,len}=sweeps[i+1];
     const j=Math.floor(k)*len;
     const read=a=>data[j+a]+(data[j+len+a]-data[j+a])*f;
     torsos[i].set(read(0)+.41*read(3),read(2)+.41*read(5),read(15)+read(18)+.12,read(4));
   }
 }
 function deflect(t,x,y,z,vx,vy,vz,radius,out){
   if(x<96.48||x>102.34||y>2.12||Math.abs(z)>7.3||Math.abs(z)<1.24)return false;
   const k=clamp(Math.round((t-start)*hz),1,count-1);
   let hit=false;
   for(let a=0;a<sweeps.length;a++){
     const o=sweeps[a];
     if(Math.abs(o.x-x)>1.07||Math.abs(o.z-z)>1.12)continue;
     const d=o.data,row=o.static?0:k*o.len;
     for(let j=row;j<row+o.len;j+=7){
       if(!d[j+6])continue;
       const r=d[j+6]+radius;
       const ax=x-d[j],ay=y-d[j+1],az=z-d[j+2],u=d[j+3],v=d[j+4],w=d[j+5];
       const p=clamp((ax*u+ay*v+az*w)/(u*u+v*v+w*w+.0000001));
       const dx=ax-u*p,dy=ay-v*p,dz=az-w*p;
       const dd=dx*dx+dy*dy+dz*dz;
       if(dd>=r*r||dd<1.e-12)continue;
       const dist=Math.sqrt(dd),nx=dx/dist,ny=dy/dist,nz=dz/dist;
       let speed=0;
       if(!o.static){
         const old=j-o.len;
         const a=(d[j]-d[old])+(u-d[old+3])*p;
         const b=(d[j+1]-d[old+1])+(v-d[old+4])*p;
         const c=(d[j+2]-d[old+2])+(w-d[old+5])*p;
         speed=clamp((a*nx+b*ny+c*nz)*hz,-3,3);
       }
       const impulse=1.31*Math.min(0,vx*nx+vy*ny+vz*nz-speed);
       vx=(vx-impulse*nx)*.93;vy=(vy-impulse*ny)*.93;vz=(vz-impulse*nz)*.93;
       x+=nx*(r-dist);y+=ny*(r-dist);z+=nz*(r-dist);hit=true;
     }
   }
   if(hit){
     out.x=x;out.y=y;out.z=z;out.vx=vx;out.vy=vy;out.vz=vz;hits++;
   }
   return hit;
 }
 return {steps,torsos,sample,deflect,get hits(){return hits}};
}
