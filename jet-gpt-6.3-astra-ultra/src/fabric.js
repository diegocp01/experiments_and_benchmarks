import * as T from 'three';
import {propagation,resonator,bake,windAt,pressureAt,texturePressure} from './response.js';
import {v3,mesh,clamp} from './math.js';

function canopyField(x,y,z,slack=1){
 const site=propagation(x,y,z);
 const rot=resonator(1.63/slack,.67),lift=resonator(1.92/slack,.43);
 const twitch=resonator(6.84/slack,.53),flap=resonator(4.3/slack,.51);
 const out={};
 return bake(['turn','elev','gust','flick','flap','pressure'],t=>{
   const wind=windAt(t,site,out);
   const speed=Math.hypot(wind.x,wind.z);
   const dir=Math.atan2(wind.z,-wind.x);
   const suspend=clamp(.67*Math.exp(-speed*.181)-wind.y*.021,.017,.66);
   const spike=pressureAt(t,site)*texturePressure(t-site.sound,site);
   const shake=(.45+wind.gust)*Math.sin(19.6*t+2.41*z+x)*.14;
   return [rot(dir),lift(suspend),wind.gust,twitch(shake+spike*.135),flap(.09*Math.cos(14.4*t+x)+.24*wind.gust*Math.cos(24*t)+.084*spike),spike];
 });
}
export function windsock(parent,x,y,z){
 const cloth=new T.BufferGeometry(),pos=[],face=[],tint=[],rot=[];
 const rows=36,res=18;
 for(let i=0;i<rows;i++){
   const u=i/(rows-1),section=Math.floor((u+.0001)*7);
   for(let j=0;j<res;j++){
     const a=j*Math.PI*2/res,k=i*res+j,next=i*res+(j+1)%res;
     const col=new T.Color(section%2&&i<rows-1?0xe3dcc7:0xcf3b13);
     col.multiplyScalar((1-.117*(j%3===0))*(i%5===0?.736:1));
     pos.push(-u*3,Math.cos(a),Math.sin(a));rot.push(Math.cos(a),Math.sin(a));
     tint.push(col.r,col.g,col.b);
     if(i)face.push(k-res,k,next-res,k,next,next-res);
   }
 }
 cloth.setAttribute('position',new T.Float32BufferAttribute(pos,3));cloth.setAttribute('color',new T.Float32BufferAttribute(tint,3));cloth.setIndex(face);
 const m=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.91});
 const wind=mesh(cloth,m,parent,x,y,z);
 wind.castShadow=wind.receiveShadow=true;wind.frustumCulled=false;
 const rim=mesh(new T.TorusGeometry(.386,.014,5,28).rotateY(Math.PI*.5),new T.MeshStandardMaterial({color:0x838483,metalness:.6,roughness:.43}),parent,x,y,z);
 const field=canopyField(x,y,z),center=v3(),a=v3(),b=v3(),d=v3(),value={};
 return (t,wall)=>{
   const pos=cloth.attributes.position;
   center.set(0,0,0);
   for(let i=0;i<rows;i++){
     const u=i/(rows-1),{turn,elev,flick,flap,gust}=field(t-.25*u,value);
     const angle=turn+flick*u+.066*Math.cos(wall*8-u*5+x)*u;
     const slope=elev*(.47+1.23*u)+u*flap+.074*u*Math.sin(wall*9-u*9+x);
     const radius=.38-.233*u;
     if(!i)rim.rotation.y=angle;
     d.set(-Math.cos(angle)*Math.cos(slope),-Math.sin(slope),Math.sin(angle)*Math.cos(slope));
     a.set(Math.sin(angle),0,Math.cos(angle));b.crossVectors(d,a).normalize();
     if(i)center.addScaledVector(d,2.91/(rows-1));
     for(let j=0;j<res;j++){
       const k=i*res+j,wave=Math.sin(j*2.094+u*12-wall*11+z);
       const r=(1+.065*u*(1+gust)*wave+.048*u*Math.sin(j*1.47-u*15+wall*13))*radius;
       const cross=r*rot[2*k+1],v=r*rot[2*k]*(1-u*.18*Math.abs(elev));
       pos.setXYZ(k,center.x+cross*a.x+v*b.x,center.y+v*b.y,center.z+cross*a.z+v*b.z);
     }
   }
   pos.needsUpdate=true;cloth.computeVertexNormals();
 };
}

// Frayed strips on the spectator barrier and a rope on the dirt track.
// Each sample trails the previous one, with a fixed segment length.
export function ribbon(parent,x,y,z,dim=.37,color=0xbc5526){
 const l=14,geom=new T.PlaneGeometry(1,1,l,1);
 const cloth=new T.MeshLambertMaterial({color,side:T.DoubleSide});
 const strip=mesh(geom,cloth,parent,x,y,z);strip.castShadow=true;strip.frustumCulled=false;
 const sample=canopyField(x,y,z,.48),v={},p=v3(0,0,0),d=v3();
 return (t,wall)=>{
   p.set(0,0,0);
   const a=geom.attributes.position;
   for(let i=0;i<=l;i++){
     const u=i/l,{turn,elev,flick,flap,gust}=sample(t-u*.104,v);
     const yaw=turn+flick*1.52+u*.23*Math.sin(22*wall-5*u+z);
     const tilt=elev*(2.3+u)+u*flap*2.6+u*.23*Math.sin(25.7*wall-8*u);
     d.set(-Math.cos(yaw)*Math.cos(tilt),-Math.sin(tilt),Math.sin(yaw)*Math.cos(tilt));
     if(i)p.addScaledVector(d,dim/l);
     const f=Math.sin(5*u+13.3*wall+x)*(1.3+gust)*u, w=.024*(1-.21*u);
     for(let j=0;j<2;j++){
       const n=j?1:-1;
       a.setXYZ(i+j*(l+1),p.x-n*w*Math.cos(f)*Math.sin(tilt),p.y+n*w*Math.cos(f)*Math.cos(tilt),p.z+n*w*Math.sin(f));
     }
   }
   a.needsUpdate=true;geom.computeVertexNormals();
 };
}

// A length of rope rotates about the straight line between two fixed posts.
// Rotate the plane of the catenary to carry the slack sideways in the gust.
export function fenceRope(parent,x,y,z,span,material){
 const point=propagation(x,y,z+span*.5),lateral=resonator(2.91,.266),jitter=resonator(8.2,.33),wind={};
 const response=bake(['swing','vibration'],t=>{
   windAt(t,point,wind);
   const pressure=pressureAt(t,point)*texturePressure(t-point.sound,point);
   return [lateral(Math.atan(.0044*wind.x*Math.abs(wind.x))+.114*pressure),
     jitter(.008*pressure+.004*wind.gust*Math.sin(46*t+z))];
 });
 const n=20,sides=5,geo=new T.BufferGeometry(),index=[],pts=new Float32Array((n+1)*sides*3);
 for(let i=1;i<=n;i++)for(let j=0;j<sides;j++){
   const a=i*sides+j,b=i*sides+(j+1)%sides;
   index.push(a,b,b-sides,a,b-sides,a-sides);
 }
 geo.setIndex(index);geo.setAttribute('position',new T.BufferAttribute(pts,3));
 const rope=mesh(geo,material,parent,x,y,z);rope.frustumCulled=false;rope.castShadow=true;
 material.side=T.DoubleSide;
 const out={};
 return t=>{
   const {swing,vibration}=response(t,out);
   for(let i=0;i<=n;i++){
     const u=i/n,bow=u*(1-u)*.589,twist=Math.sin(Math.PI*2*u)*vibration;
     const dx=bow*Math.sin(swing)+twist,dy=-bow*Math.cos(swing);
     for(let j=0;j<sides;j++){
        const a=j*2*Math.PI/sides,k=(i*sides+j)*3;
        pts[k]=dx+.0098*Math.cos(a);pts[k+1]=dy+.0098*Math.sin(a);pts[k+2]=u*span;
     }
   }
   geo.attributes.position.needsUpdate=true;geo.computeVertexNormals();
 };
}
