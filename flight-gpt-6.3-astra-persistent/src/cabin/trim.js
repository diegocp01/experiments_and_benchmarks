import * as T from 'three';
import { Parts } from './meshes.js';
import { runStitch } from './needlework.js';
import { drawAtlas, addPockets } from './literature.js';

export function printed(w,h,painter,props={}) {
  const el=document.createElement('canvas');
  el.width=w;el.height=h;
  const c=el.getContext('2d');
  painter(c,w,h);
  const map=new T.CanvasTexture(el);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  const mat=new T.MeshStandardMaterial({map,roughness:.56,side:T.DoubleSide,vertexColors:true,...props});
  mat.userData.cast=false;
  return mat;
}

function cover(parts,m,near,variant) {
  const profile=[
    [.593,.019,.52],[.596,.014,.91],[.603,.012,1],[.693,.023,.99],
    [.746,.033,.96],[.771,.046,1],[.789,.069,.98],[.796,.091,.92],
    [.797,.124,.9],[.794,.146,.84],[.785,.164,.79],[.771,.172,.74],
    [.749,.176,.61],[.746,.174,.31]
  ];
  const path=[];
  for(let j=0;j<profile.length;j++) {
    const steps=near?(j===2?12:j===3?7:j===4?3:1):1;
    for(let k=0;k<steps;k++) {
      const row=profile[j].map((value,index)=>k?T.MathUtils.lerp(value,profile[j+1][index],k/steps):value);
      path.push([...row,j+k/steps]);
    }
  }
  // Stretched leather gathers where each side seam curls over the crown.
  // Use a handful of fitted patterns to vary the seat silhouettes without
  // changing any GPU programs or displacing seams independently of piping.
  const [hand,shift,offset,slack,tint]=[
    [-1,.0012,-.21,1.13,0x95674c],[1,-.0026,.07,.55,0xa27051],
    [-1,.0036,.29,.94,0x895941],[1,-.004,-.08,1.4,0x96654b],
    [1,.0023,.13,.78,0xa67655]
  ][variant];
  const bell=x=>Math.exp(-x*x);
  const n=near?31:6;
  const rows=path.map(([y,z,v,j])=>Array.from({length:n+1},(_,i)=>{
    const u=2*i/n-1,edge=Math.pow(Math.abs(u),6);
    const end=hand*u,fall=T.MathUtils.smoothstep(y,.65,.782);
    const bunch=bell((end-.691+.061*(j-9)+offset)*6.1);
    const pressed=bell((u-offset*.93-.17)*3.8);
    const diagonal=bell((end*(.03+.029*slack)+.709-y+.014*offset)*86);
    const crease=bell((end*(.03+.029*slack)+.697-y+.014*offset)*106);
    const ripple=near?.00103*Math.cos(u*8.6+j*.56+variant)+.00059*Math.sin(u*18+j*.33-variant):0;
    const pull=bell((end-.829)*3.9)*(1-fall);
    const squeeze=bell((y-.645-.044*end+.07*offset)*18)*pull;
    const pucker=Math.sin(202.*y+19.*u+variant*.86)*squeeze;
    const wrinkle=bell((y-.668+end*.021-.028*offset)*142)*bell((end+.74)*2.4);
    const tension=fall*(.0044*bunch-.00297*pressed)*slack;
    const drape=(1-fall)*(.00421*diagonal-.00305*crease+.00235*wrinkle+.00243*pucker)*slack;
    const roll=j<7?-.6:.75;
    const shade=1-.28*edge+slack*(.093*diagonal-.157*crease-.111*pressed*fall+.081*bunch*fall
      +.12*pucker-.134*wrinkle);
    return [u*.142+shift+.0015*end*fall,
      y-.0032*edge+ripple+tension+.0013*end-.0035*slack*pressed*(1-fall),
      z+.003*edge+.0013*Math.cos(Math.PI*u)-drape+roll*tension,
      v*shade,u*1.35+shift*3,j*.189];
  }));
  const skin=near?m.crown:m.leather;
  parts.grid(skin,tint,rows,true);
  if(near) {
    // Return the leather around its thin foam backing. Follow the rounded
    // cushion cross-section even at the lower hem and the crown.
    const c=Math.cos(.138),s=Math.sin(.138);
    function sidePanel(samples,side,flip) {
      const rails=samples.map(([x,y,z])=>{
        const h=(y-.67)*c+(z-.096)*s;
        const d=(z-.096)*c-(y-.67)*s;
        const a=T.MathUtils.clamp(h,-.0665,.0665),b=T.MathUtils.clamp(d,-.004,.004);
        const r=.052/Math.max(.0001,Math.hypot(h-a,d-b));
        const q=a+(h-a)*r,w=b+(d-b)*r;
        const Y=.67+q*c-w*s,Z=.096+q*s+w*c;
        return [[x,y,z,.71],[x+.00083*side,.77*y+.23*Y,.77*z+.23*Z,.86],
          [x-.00185*side,Y,Z,.29]];
      });
      parts.grid(skin,tint,rails,flip);
    }
    sidePanel(rows[0],0,true);
    sidePanel(rows.at(-1),0,false);
    for(const side of [-1,1]) {
      const pathLine=rows.map(row=>row[side===-1?0:n]);
      sidePanel(pathLine,side,side>0);
      const seam=pathLine.map(pt=>new T.Vector3(pt[0],pt[1],pt[2]));
      const curve=new T.CatmullRomCurve3(seam);
      parts.face(skin,new T.TubeGeometry(curve,34,.00167,6),0x68412f);
      const stitching=distance=>pathLine.map((outer,j)=>{
        const inner=rows[j][side===-1?1:n-1];
        const p=pathLine[Math.max(j-1,0)],q=pathLine[Math.min(j+1,pathLine.length-1)];
        const d=(distance*side)/Math.abs(inner[0]-outer[0]);
        const dy=q[1]-p[1],dz=q[2]-p[2],lift=.00044/Math.hypot(dy,dz);
        return [outer[0]-distance,outer[1]+d*(inner[1]-outer[1])+lift*dz,
          outer[2]+d*(inner[2]-outer[2])-lift*dy];
      });
      runStitch(parts,skin,0xe1bf96,stitching(.0047*side+.0003),stitching(.0047*side-.0003),.0046);
    }
    const hem=t=>rows[1].map((a,i)=>[a[0],T.MathUtils.lerp(a[1],rows[2][i][1],t),
      T.MathUtils.lerp(a[2],rows[2][i][2],t)-.00045]);
    runStitch(parts,skin,0xc99675,hem(.38),hem(.48),.0046,true);
  }
}

function headrests(root,m,locations,near) {
  const sets=Array.from({length:near?5:3},()=>[]);
  for(const seat of locations) {
    const [x,,z]=seat;
    const id=Math.abs(Math.round(83*x+71*z+(x>0?27:0)));
    sets[id%sets.length].push(seat);
  }
  sets.forEach((seats,k)=>{
    if(!seats.length)return;
    const parts=new Parts(!near);
    cover(parts,m,near,k);
    parts.add(root,seats,false,'Leather headrest covers');
  });
}

export function seatTrim(root,m,near,far,open) {
  const atlas=printed(1280,1280,drawAtlas);
  headrests(root,m,[...near,open],true);
  headrests(root,m,far,false);
  addPockets(root,m,atlas,near,far,open);
}

export function lapBelt(root,m,x,z) {
  const lap=new Parts();
  const profile=[[.04,.19,.096],[.116,.194,.105],[.163,.187,.107],[.194,.174,.106],[.207,.17,.102],[.229,.17,.097],[.236,.159,.092],[.25,.134,.077],[.255,.071,.042],[.258,0,0]];
  lap.grid(m.fabric,0x344254,profile.map(([y,w,d],j)=>Array.from({length:37},(_,i)=>{
    const a=i/36*Math.PI*2,cloth=.0034*Math.cos(9*a+j*.61)+.0015*Math.sin(13*a+j*1.4);
    return [x+w*Math.sin(a),y+cloth*w*5,z-.106+d*Math.cos(a),.7+.15*Math.sin(a*5+j*.38),i*.23,j*.45];
  })));
  const span=Array.from({length:39},(_,i)=>{
    const a=(i/38-.5)*Math.PI,cos=Math.cos(a);
    return [x+Math.sin(a)*.204,.054+.134*Math.pow(cos,.82),z-.108-.128*cos,cos,i/35];
  });
  lap.grid(m.fabric,0x343c4c,[-1,-.93,-.86,-.78,.78,.86,.93,1].map(w=>span.map(([a,b,c,d,e])=>[
    a,b+.016*w,c+.016*w,Math.abs(w)>.9?.54:Math.abs(w)>.8?1.38:1,e*5,w*.27])));
  lap.box(m.metal,0xb9bbc0,x+.014,.192,z-.24,.069,.009,.054,.004,-.71);
  lap.box(m.metal,0x7d7c7b,x+.025,.2,z-.244,.046,.007,.05,.003,-.71);
  lap.box(m.metal,0xc5c7c4,x+.025,.203,z-.248,.041,.004,.045,.002,-.71);
  lap.box(m.mould,0x303338,x-.01,.199,z-.245,.009,.008,.036,.003,-.71);
  lap.box(m.metal,0xaaaaa6,x+.045,.207,z-.25,.0023,.002,.033,.0007,-.71);
  lap.add(root,null,true,'Fastened belt');
}
