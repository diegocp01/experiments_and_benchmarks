import * as T from 'three';
import {Batch,merged,yaw,rng} from './material.js';

// Origin at the centre of the cellhouse. These local axes line up with the
// skylights and the windward wall in the reprojected 2022 orthophotograph.
const C=.625,S=Math.sqrt(1-C*C),angle=Math.acos(C);
const at=(u,y,v)=>[-4909+C*u-S*v,y,-335+S*u+C*v];
const stone=0xc4b59b,limestone=0xd1c9b6,concrete=0x9b9287,
      roof=0xa59f94,lead=0x746c62,slate=0x67625f,frame=0x343b3b;

export function alcatraz(scene,material){
  const a=new Batch(),fine=new Batch(),rnd=rng(6602);
  const here=yaw(-angle),windowPlane=new T.PlaneGeometry();
  const box=(u,y,v,w,h,d,c,b=a)=>b.box(...at(u,y,v),w,h,d,c,here);
  const line=([u,v],[x,z],top,bottom,w,c,b=a)=>{
    b.box(...at((u+x)/2,(top+bottom)/2,(v+z)/2),Math.hypot(u-x,v-z),top-bottom,w,c,
      yaw(-angle-Math.atan2(z-v,x-u)));
  };
  function house(u,v,width,depth,bottom,top,facade,stories,roofTint=roof,turn=0){
    const q=yaw(-angle-turn),dx=Math.cos(turn),dz=Math.sin(turn);
    const pt=(x,y,z)=>at(u+x*dx-z*dz,y,v+x*dz+z*dx);
    const h=top-bottom;
    a.box(...pt(0,top-h/2,0),width,h,depth,facade,q);
    a.box(...pt(0,top+.22,0),width+.52,.45,depth+.52,roofTint,q);
    for(const side of [-1,1]){
      fine.box(...pt(0,top+.54,side*depth/2),width+.46,.61,.34,concrete,q);
      fine.box(...pt(0,top-.38,side*(depth/2+.15)),width+.55,.24,.43,lead,q);
      const count=Math.round(width/3.36),spacing=width/count;
      for(let j=0;j<count;j++){
        const x=(j+.5)*spacing-width/2;
        for(let floor=0;floor<stories;floor++){
          const y=top-3.21-floor*3.56;
          fine.add(windowPlane,...pt(x,y,side*(depth/2+.124)),spacing*.52,2.12,1,
            rnd()<.13?0x777265:0x3c4041,q);
        }
        if(j%3===1)fine.box(...pt(x-spacing*.5,top-h*.5,side*depth*.5),.37,h,.53,concrete,q);
      }
    }
  }
  // Main cell blocks, the dining hall, hospital, and glazed roof monitors.
  house(0,-1,81,31,31,54,limestone,3);
  house(14.4,-20.5,49,12,27,52.3,stone,4);
  house(-8.6,16,62,13.4,32,53.6,stone,3);
  house(62,-4.4,45.3,22,27,48.3,stone,2);
  house(-39,1.4,9.8,21,35,52.8,limestone,3);
  for(const v of [-10,-2,6,14]){
    const x=v===14?-7:5,y=v===14?54.65:55.06,width=v===14?44:57;
    box(x,y,v,width,1.32,2.72,0x736f67);
    box(x,y+.81,v,width+.45,.31,3.17,0xc8c4ba,fine);
  }
  for(let j=0;j<14;j++)box(-34.7+.72*j,54.6,4,.55,.32,17,0x425160,fine);
  for(const [u,v] of [[28,15],[71,4],[-41,7]]){
    const height=u===71?49:55;
    box(u,height,v,3.48,3.39,2.3,lead,fine);
    box(u,height+1.8,v,3.8,.35,2.64,concrete,fine);
  }
  // Recreation yard enclosure and the retaining walls of the west road.
  const yard=[[59,-43],[140,-30],[139,0],[83,-9],[59,-17],[59,-43]];
  for(let j=1;j<yard.length;j++){
    line(yard[j-1],yard[j],42.2,20,1.19,concrete);
    line(yard[j-1],yard[j],42.6,42.2,1.46,limestone,fine);
  }
  line([18,-35],[145,-34],31.5,12,1.4,slate);
  line([-87,-17],[-37,-26],34.6,17,1.61,concrete);
  line([-90,52],[-89,-14],37.8,15,1.4,concrete);
  line([-90,52],[-28,52],37.8,15,1.4,concrete);
  // The unroofed remains of the warden's house by the lighthouse.
  for(const v of [31,48])line([-79,v],[-52,v],46.2,32,.8,concrete);
  for(const u of [-79,-52])line([u,31],[u,48],46.2,31,.74,concrete);
  for(let i=-78;i<-51;i+=5.5)box(i,45,47.8,.72,8.2,1.3,lead,fine);
  // Barracks by the dock, Sally Port, New Industries, Model Industries,
  // storehouse and the northwest powerhouse and smokestack.
  house(-50,84,74,19,4,26.2,0xc6b79f,4,roof,-.146);
  house(-87,77,16,22,3,24.7,stone,4,roof,-.613);
  house(26,77,32,10,2,14.1,concrete,2,roof,-.165);
  house(39,74,9.7,17,5,18.2,limestone,2,0x9d583d,-.165);
  house(181,-48,95,19,5,26,0xae9d86,3,slate,.216);
  house(261,-48,35,16,2,29,0xa5917d,4,roof,-.143);
  house(259,-28,29,22,7,23.6,concrete,2,slate,-.143);
  house(231,9,48,20,5,25.1,concrete,2,roof,-.889);
  house(199,30,36,17,6,26.1,0xc5bcae,2,roof,-.092);
  a.add(new T.CylinderGeometry(1.59,2.43,33,8),...at(177,32.9,25),1,1,1,0x948571);
  box(-72,3.12,117,73,2.51,12,concrete);
  for(let u=-105;u<-35;u+=6)box(u,1.2,123,.74,6.38,.74,lead,fine);
  // Water tank and crossed stays on six tapered legs, 94 ft overall.
  const tank=(i,y,r)=>at(149+Math.cos(i*Math.PI/3)*r,y,4+Math.sin(i*Math.PI/3)*r);
  for(let i=0;i<6;i++){
    a.beam(...tank(i,24,7.2),...tank(i,49,5.8),.69,.69,concrete);
    for(const y of [30,39]){
      const r=6.9-(y-30)*.057;
      fine.beam(...tank(i,y,r),...tank(i+1,y+9,r-.49),.215,.215,lead);
      fine.beam(...tank(i+1,y,r),...tank(i,y+9,r-.49),.215,.215,lead);
      fine.beam(...tank(i,y,r),...tank(i+1,y,r),.324,.324,lead);
    }
  }
  a.beam(...at(149,47,4),...at(149,56.8,4),13.53,13.53,0xd5c6ad,14);
  a.add(new T.ConeGeometry(7.04,1.74,14),...at(149,57.65,4),1,1,1,lead);
  // The 1909 octagonal lighthouse has its lantern 214 ft above the bay.
  const light=(y)=>at(-69.9,y,9.2);
  a.add(new T.CylinderGeometry(2.28,3.86,24.2,8),...light(51.13),1,1,1,0xe0d9ca);
  a.beam(...light(62.4),...light(63.6),5.87,5.87,frame,10);
  a.beam(...light(63.6),...light(66.86),3.85,3.85,frame,10);
  a.beam(...light(64.75),...light(65.47),4.02,4.02,0xffe3b4,10);
  a.add(new T.ConeGeometry(2.32,1.47,10),...light(67.59),1,1,1,frame);
  fine.beam(...light(67.9),...light(69.31),.16,.16,frame);
  for(let i=0;i<6;i++)box(-67.1,42.22+3.15*i,9.2,.63,1.35,.59,frame,fine);
  merged(scene,'Alcatraz • cellhouse, exercise yard and 1909 lighthouse',a,material);
  const trim=merged(scene,'Alcatraz • roof monitors and ironwork',fine,material);
  return camera=>{
    trim.visible=camera.position.distanceTo(trim.geometry.boundingSphere.center)<
      1630*Math.min(3.7,Math.abs(camera.projectionMatrix.elements[5])*.64);
  };
}
