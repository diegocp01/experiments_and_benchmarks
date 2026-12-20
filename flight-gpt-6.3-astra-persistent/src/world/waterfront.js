import {ShapeBatch,Frame,axis,surfaceMaterial,LAMP,METAL,ROOF} from './airport/geometry.js';
import {rng} from '../util.js';

function inside(path,x,z){
  let hit=false;
  for(let i=0,j=path.length-1;i<path.length;j=i++){
    const [a,b]=path[i],[c,d]=path[j];
    if((b>z)!=(d>z)&&x<a+(c-a)*(z-b)/(d-b))hit=!hit;
  }
  return hit;
}
function plant(b,p,kind,rand){
  // Parapets and the plant above the lift/service core break the bright
  // roof silhouette. The paired buildings beside CA 92 have mirrored plans.
  const col=kind?0xe1dfda:0xb3b1a9;
  if(kind){
    b.box(p,-1.1,1.96,-13,13,3.94,10,col,METAL,ROOF);
    b.box(p,-1.1,1.57,-1.91,16.2,3.21,10,0xa8aba9,METAL,ROOF);
    b.box(p,-1.13,.72,10,2.68,1.49,19,0xa0958a,METAL);
    for(const s of [-1,1]){
      b.box(p,s*6.9,.866,11.12,1.72,1.73,19.1,0x717173,METAL);
      for(let i=0;i<4;i++){
        const z=5+i*4.1;
        b.box(p,s*3.97,1.03,z,3.99,2.07,3.88,0xbfbfbb,METAL);
        b.cylinder(p,s*3.97,2.143,z,1.54,.23,0x46484a,METAL,8);
      }
    }
    b.box(p,4.2,4.51,-15.1,.196,4.1,.196,0xa2a5ab);
    b.box(p,4.2,6.59,-15.1,.245,.46,.245,0xd23316,LAMP);
  }else{
    const h=1.66+rand()*1.56;
    b.box(p,-.15,h*.5,-3.87,8.5,h,6.65,col,METAL,ROOF);
    b.box(p,-.32,.67,2.59,1.65,1.39,9.68,0xd1cdc4,METAL);
    for(let i of [-1,1]){
      b.box(p,i*3.47,1.13,4.57,3.8,2.31,4.21,0x999990,METAL);
      b.deck(p,i*3.47,2.344,4.57,2.99,3.17,0x48474a);
    }
  }
}

export function officeRoofs(root,records){
  const b=new ShapeBatch(),rand=rng(1729);
  for(const {top,outline} of records){
    let x=0,z=0,angle=0,longest=0;
    for(let j=0;j<outline.length;j++){
      const [a,c]=outline[j],[d,e]=outline[(j+1)%outline.length];
      x+=a;z+=c;
      const length=Math.hypot(d-a,e-c);
      if(length>longest){angle=Math.atan2(d-a,e-c);longest=length}
    }
    x/=outline.length;z/=outline.length;
    const pair=Math.abs(x+375)<89&&Math.abs(z-9240)<80;
    if(pair){
      const first=z<9250;
      x=first?-405.7:-337.5;z=first?9220.1:9281.5;
      angle=first?.809:Math.PI+.873;
    }
    if(longest<16)continue;
    for(let j=0;j<outline.length;j++){
      const [a,c]=outline[j],[d,e]=outline[(j+1)%outline.length];
      const len=Math.hypot(a-d,c-e);
      if(len<.43)continue;
      const f=axis(a,c,d,e);
      b.box(f,0,top+.16,0,.48,.57,len+.07,pair?0xe3ded2:0x9b9a92);
      if(pair)b.box(f,0,top-.68,0,.628,.18,len+.07,0xb9b3a8);
    }
    const p=new Frame(x,top,z,angle);
    const onRoof=(i,j)=>{const [px,_,pz]=p.p(i,0,j);return inside(outline,px,pz)};
    if(pair||[[-6,7],[6,7],[-6,-8],[6,-8]].every(([i,j])=>onRoof(i,j)))plant(b,p,pair,rand);
  }
  const mesh=b.build(root,surfaceMaterial(),'East Third Avenue · roof parapets and mechanical plant');
  if(mesh)mesh.userData.survey=records.length;
}

// Individual vehicles along the drive aisle and the top of the parking
// structures. A single batch is used for every parked vehicle on the lot.
export function waterfront(root,mat,heightAt){
  const b=new ShapeBatch(),rand=rng(2672);
  const colours=[0xd7d8d7,0xb2b4b6,0x464b52,0x75777d,0x963b38,0x3b4b69,0x999995,0xf2f0e9,0x37383b];
  const rows=[
    [-647,9249,-562,9168,2],[-620,9259,-546,9189,2],[-590,9267,-532,9212,2],
    [-555,9271,-499,9219,2],[-525,9280,-470,9228,2],[-498,9286,-447,9239,2],
    [-459,9306,-412,9258,2],[-431,9314,-390,9275,2],[-402,9325,-374,9298,1],
    [-376,9325,-359,9309,1],[-319,9316,-250,9337,2],[-231,9338,-181,9350,1]
  ];
  for(const [x1,z1,x2,z2,banks] of rows){
    const row=axis(x1,z1,x2,z2),size=Math.hypot(x1-x2,z1-z2),n=Math.floor(size/2.79);
    for(let j=1;j<=n;j++)for(let k=0;k<banks;k++){
      if(rand()<.234)continue;
      const a=k?1:-1;
      const [x,_,z]=row.p(a*2.62,0,-size*.5+(j-.51)*size/n);
      const y=heightAt(x,z);
      if(y<-3.04)continue;
      const f=new Frame(x,y,z,row.yaw+Math.PI*.5);
      const paint=colours[Math.floor(rand()*colours.length)];
      b.box(f,0,.56,0,1.93,.852,4.51,paint);
      b.box(f,.03,1.23,.02,1.781,.579,2.5,0x3b444b,0,METAL);
      b.deck(f,.02,1.54,0,1.626,2.246,paint);
      b.deck(f,0,.071,0,2.22,4.88,0x343437);
    }
    for(let j=1;j<=2;j++){
      const zc=size*(j/3-.5);
      const [x,_,z]=row.p(0,0,zc),y=heightAt(x,z);
      b.box(row,0,y+4,zc,.22,8,.22,0x41434a);
      b.box(row,0,y+8,zc,2.1,.21,.48,0xa08460,LAMP);
    }
  }
  b.build(root,mat,'Third Avenue · parked vehicles and light standards');
}
