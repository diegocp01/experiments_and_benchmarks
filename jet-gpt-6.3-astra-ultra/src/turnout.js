import {finder} from './finder.js';
// Small, human-scale inertial cues in the last row of the photographer turnout.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {v3,mesh,clamp} from './math.js';
import {Hz} from './flight.js';
import {propagation,windAt,texturePressure,pressureAt,bake,resonator} from './response.js';
const PI=Math.PI,up=v3(0,1,0);
export const standSpot=[100.916,-3.464],bagSpot=[101.48,-2.19],drinkSpot=[102.1,-1.733];
// A lightly loaded, capped plastic bottle. The lower rim is the first pivot.
// Once the long side of the bottle hits the ground it loses angular energy,
// slides and rolls across the soil until resistance exceeds the drag.
export function bottleMotion(x=drinkSpot[0],z=drinkSpot[1]){
 const wind=propagation(x,.125,z),r=.038,arm=.118,balance=.077;
 const mass=.102,I=mass*(.0058+r*r+balance*balance),dt=1/Hz;
 const sample=windAt(wind.wash+.319,wind),speed=Math.hypot(sample.x,sample.z);
 const dx=sample.x/speed,dz=sample.z/speed;
 const air={};
 const drag=.5*1.2*.77*(.242*r*2);
 let angle=0,w=0,v=0,vr=0,d=0,cross=0,flat=false;
 const hits=[];
 const sampleState=bake(['angle','along','cross','roll','v','vr','x','z'],t=>{
   windAt(t,wind,air);
   const u=dx*air.x+dz*air.z-v,l=-dz*air.x+dx*air.z-vr;
   if(!flat){
      const s=Math.sin(angle),c=Math.cos(angle);
      const restoring=mass*9.80665*(r*c-balance*s);
      const armY=r*s+arm*c;
      const relative=u-w*armY;
      const moment=drag*relative*Math.abs(relative)*armY*(.21+.79*c);
      w+=dt*((moment-restoring)/I-3.9*w);
      angle+=dt*w;
      if(angle<=0){angle=0;w=0}
      if(angle>=PI*.5){
         hits.push({t,speed:w*balance});
         v+=w*r*.506;
         angle=PI*.5;w*=-.194;if(-w<.829){w=0;flat=true}
      }
   }
   const brake=(n,friction)=>Math.sign(n)*Math.max(0,Math.abs(n)-friction*9.80665*dt);
   if(flat||v>0){
      v=brake(v+drag*.249*u*Math.abs(u)*dt/mass,.45+.04*Math.sin(59*d));
      vr=brake(vr+drag*.61*l*Math.sqrt(l*l+.117*u*u)*dt/mass,.061+.022*Math.cos(24*d));
      d+=dt*v;cross+=dt*vr;
   }
   const a=d+r*(1-Math.cos(angle));
   return [angle,a,cross,cross/r,v,vr,x+a*dx-cross*dz,z+a*dz+cross*dx];
 });
 return {wind,dx,dz,hits,sampleState,r};
}
export function tripodMotion(x=standSpot[0],z=standSpot[1]){
 const p=propagation(x,1.15,z);
 const columnX=resonator(9.31,.124),columnZ=resonator(10.16,.178);
 const clutch=resonator(5.66,.19),yaw=resonator(4.77,.22);
 const line=resonator(1.47,.198),sway=resonator(1.8,.156);
 const air={};
 const pose=bake(['leanX','leanZ','pitch','yaw','roll','throwX','throwZ'],t=>{
   windAt(t,p,air);
   const wave=pressureAt(t,p)*texturePressure(t-p.sound,p);
   const fx=air.x*Math.abs(air.x),fz=air.z*Math.abs(air.z);
   const x=columnX(.0023*wave+.000015*fx);
   const z=columnZ(-.0017*wave+.000019*fz);
   const swing=line(air.x*.052+.064*wave);
   const side=sway(air.z*.058+.055*wave);
   return [x,z,.015*wave+clutch(.033*wave+.00013*fx),yaw(.019*wave+.000175*fz),.003*wave,
       clamp(swing,-1.44,1.44),clamp(side,-1.14,1.14)];
 });
 return {p,pose};
}
function constructor(root,material) {
 const pieces=[];
 function add(g,c,v){
   if(g.index)g=g.toNonIndexed();
   if(v)g.translate(...v);
   const colors=new Float32Array(g.attributes.position.count*3),color=new T.Color(c);
   for(let k=0;k<colors.length;k+=3)color.toArray(colors,k);
   g.setAttribute('color',new T.BufferAttribute(colors,3));
   pieces.push(g);
 }
 function box(col,[x,y,z],w,h,d,s=.003) {
   add(new RoundedBoxGeometry(w,h,d,1,s),col,[x,y,z]);
 }
 function tube(col,a,b,r,r2=r,n=10){
    const d=v3(...b).sub(v3(...a)),mid=v3(...a).addScaledVector(d,.5);
    const q=new T.Quaternion().setFromUnitVectors(up,d.clone().normalize());
    add(new T.CylinderGeometry(r2,r,d.length(),n).applyQuaternion(q),col,mid.toArray());
 }
 function cord(col,points,r,n=8){
    add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>v3(...p))),n,r,6),col);
 }
 function finish(){
   const o=mesh(mergeGeometries(pieces),material,root);
   o.layers.enable(2);o.castShadow=true;o.receiveShadow=true;
   pieces.forEach(g=>g.dispose());pieces.length=0;
   return o;
 }
 return {add,box,tube,cord,finish};
}
export function kit(root){
 const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.535,metalness:.32});
 const cloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.91});
 const dark=0x202126,slate=0x40414a,matte=0x17171a,alloy=0x929397,red=0xa53a23;
 const pivot=new T.Group();pivot.position.set(standSpot[0],0,standSpot[1]);root.add(pivot);
 const tripod=constructor(pivot,metal);
 for(let j=0;j<3;j++){
    const a=j*PI*2/3+.33;
    const p=u=>[Math.cos(a)*(.419-.374*u),.012+1.05*u,Math.sin(a)*(.419-.374*u)];
    const segment=(s,t,c,r)=>tripod.tube(c,p(s),p(t),r);
    segment(0,.029,matte,.026);segment(.024,.376,alloy,.011);
    segment(.376,.676,slate,.013);segment(.676,.991,dark,.017);
    for(let k of [.361,.667,.79,.995]){
      segment(k-.014,k+.014,matte,.02);segment(k+.014,k+.023,red,.02);
      if(k<.7)tripod.box(dark,p(k),.053,.04,.035);
    }
    tripod.tube(dark,p(.37),[0,.393,0],.007);
    tripod.box(matte,p(.98),.053,.087,.053);
 }
 tripod.tube(slate,[0,.347,0],[0,1.23,0],.021);
 tripod.tube(matte,[0,1.021,0],[0,1.113,0],.079,.068);
 tripod.tube(dark,[0,1.187,0],[0,1.232,0],.062);
 tripod.tube(red,[0,1.229,0],[0,1.238,0],.059);
 tripod.finish();
 const head=new T.Group();head.position.y=1.255;pivot.add(head);
 const cam=constructor(head,metal);
 cam.box(dark,[0,.001,0],.139,.045,.102);
 cam.box(slate,[.001,.043,0],.118,.064,.096);
 cam.box(matte,[.001,.129,0],.141,.136,.179,.011);
 cam.box(dark,[.047,.178,.034],.059,.067,.085);
 cam.box(slate,[.068,.144,-.104],.065,.096,.047);
 cam.box(dark,[.071,.138,.018],.015,.083,.114);
 cam.tube(slate,[.013,.225,-.061],[.013,.195,-.061],.026);
 cam.tube(matte,[-.216,.138,-.017],[.009,.138,-.017],.062,.054,24);
 for(const [d,r,l,c] of [[.104,.064,.061,dark],[.141,.064,.008,red],[.178,.06,.054,slate],[.227,.071,.064,matte]]){
   cam.tube(c,[-d-l*.5,.138,-.017],[-d+l*.5,.138,-.017],r,r,20);
 }
 cam.tube(dark,[0,0,-.063],[.31,-.176,-.158],.009);
 cam.tube(matte,[.215,-.122,-.128],[.361,-.205,-.173],.017);
 cam.box(slate,[-.008,.256,-.01],.109,.032,.043);
 cam.tube(matte,[.012,.239,-.01],[.012,.173,-.01],.016);
 cam.add(new T.SphereGeometry(1,16,10).scale(.119,.041,.042),0x64625e,[-.035,.28,-.01]);
 cam.finish();
 finder(head,.079,.137,.015,.099,.062,true);
 const lamp=mesh(new T.SphereGeometry(.0054,8,6),new T.MeshBasicMaterial({color:new T.Color(4.9,.059,.016)}),head,.082,.181,-.074);
 const strap=new T.Group();strap.position.set(.023,.139,.093);head.add(strap);
 const lace=constructor(strap,cloth);
 lace.cord(dark,[[0,0,0],[-.028,-.114,.047],[-.024,-.277,.01],[.016,-.285,.024],[.044,-.136,.065],[.018,0,0]],.007,21);
 lace.box(red,[-.027,-.142,.045],.016,.045,.012);
 lace.finish();
 // Canvas lens bag, two zippers, a buckle, seam binding and a webbing loop.
 const bagG=constructor(root,cloth);
 const [x,z]=bagSpot;
 bagG.box(0x2c2c28,[x,.138,z],.294,.272,.395,.046);
 bagG.box(0x594735,[x,.247,z],.309,.079,.405,.024);
 bagG.box(0x644e37,[x+.136,.13,z],.101,.177,.303,.023);
 bagG.box(dark,[x+.188,.17,z],.012,.011,.241);
 bagG.box(slate,[x+.196,.15,z+.102],.005,.036,.014);
 bagG.box(dark,[x+.199,.111,z-.052],.007,.047,.061);
 for(let a of [-1,1]){
    bagG.box(dark,[x+.142,.203,z+a*.119],.043,.172,.029);
    bagG.box(alloy,[x+.164,.23,z+a*.119],.009,.045,.033);
    bagG.cord(slate,[[x+.121,.201,z+.18*a],[x+.23,.054,z+.229*a],[x+.227,.023,z+.137*a]],.009);
 }
 bagG.cord(0x2b2926,[[x,.277,z-.114],[x,.332,z-.066],[x,.33,z+.071],[x,.277,z+.114]],.017,14);
 bagG.finish();
 const drink=new T.Group();root.add(drink);
 const bottle=new T.Group();drink.add(bottle);
 const pet=constructor(bottle,new T.MeshStandardMaterial({vertexColors:true,roughness:.241,metalness:.23}));
 const band=(y0,y1,r,c,r2=r)=>pet.tube(c,[0,y0,0],[0,y1,0],r,r2,20);
 band(.001,.014,.035,0x7b8994,.038);band(.014,.205,.036,0x8e9697);
 for(let h of [.022,.033,.044,.155,.167,.181,.202])band(h,h+.006,.038,0xabb8c1);
 band(.061,.147,.0372,0x577f8e);band(.101,.129,.038,0xb1bfc1);
 band(.063,.071,.038,0xe49d46);band(.204,.243,.036,0x899798,.014);
 band(.242,.255,.014,0x9da9ab);band(.249,.268,.016,0x305579);
 pet.finish();
 const b=bottleMotion(),m=tripodMotion(),s={},q={};
 drink.rotation.y=-Math.atan2(b.dz,b.dx);
 return (t,wall)=>{
    b.sampleState(t,s);m.pose(t,q);
    drink.position.set(s.x,b.r*Math.sin(s.angle)+.002,s.z);
    bottle.rotation.set(0,s.roll,-s.angle,'ZXY');
    pivot.rotation.set(q.leanZ,0,-q.leanX,'ZXY');
    head.rotation.set(q.roll,.058+q.yaw,-.221+q.pitch,'YXZ');
    strap.rotation.set(-q.throwZ,0,q.throwX,'ZXY');
    lamp.material.color.r=.72+3.82*(Math.cos(wall*5)>.17);
 };
}
