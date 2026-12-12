import * as T from 'three';
import {abs,max,min,sin,cos,sqrt,exp,pow,PI,s,mix,profile,noise,bell,grid,rng,smoothMax} from './math.js';

// The main ridge is a stack of closed, progressively smaller contour lines.
const width=[-92,105,-58,78,-32,62,-10,50,5,41,10,33,12,20,13,0];
const length=[-92,114,-66,80,-30,49,-10,35,5,29,10,22,12,13,13,0];
function contour(a,y){
  const dx=sin(a),dz=cos(a);
  const rx=profile(width,y), rz=profile(length,y);
  const p=dx*rx,q=dz*rz-35;
  const split=noise((p+q)*.082-y*.014,(p-q)*.086+y*.017);
  const step=noise((p+q)*.165-y*.04,(p-q)*.15+y*.034);
  const f=(split*3.7+step*1.76-.81*abs(noise(p*.53+q*.21,y*.19-p*.04))+
    noise(p*.23-y*.06,q*.24-y*.16)*1.2+noise(p*.73+q*.4,y*.55)*.52+.3*noise(p*1.7+q,y*1.8))*s(0,7,rx);
  const x=p+dx*f, z=q+dz*f-6*s(0,1,dz)*bell((x-4)/19)*s(-37,-5,y);
  const h=y-8.4*bell((x-9)/13)*s(-20,8,y)-8*s(24,55,x)+1.3*noise(p*.15,q*.16)+.48*noise(p*.86,q*.86);
  return [x,h,z];
}

// Project a subdivided sphere onto an intersection of sheared fracture planes.
// Large blocks share cleavage directions, small loose blocks have tumbled.
function joints(seed){
  const random=rng(seed);
  const verts=[], extra=[], index=[], lod={};
  function template(n){
    if(lod[n])return lod[n];
    const geo = new T.IcosahedronGeometry(1,n-1);
    const points=geo.attributes.position.array,seen=new Map(),unit=[],faces=[];
    for(let i=0;i<points.length;i+=3){
      const x=points[i],y=points[i+1],z=points[i+2];
      const key=Math.round(x*1e4)+Math.round(y*1e4)*4e4+Math.round(z*1e4)*16e8;
      if(!seen.has(key)){seen.set(key,unit.length/3);unit.push(x,y,z)}
      faces.push(seen.get(key));
    }
    geo.dispose();
    return lod[n]={unit,faces};
  }
  function block(x,y,z,rx,ry,rz,yaw=0,tilt=.16,lean=.1,n=5,shade=.9){
    const {unit,faces}=template(n),offset=verts.length/3;
    for(const k of faces)index.push(k+offset);
    const planes=[];
    for(let i=0;i<14;i++){
      const p=random()*PI*2,v=2*random()-1;
      const r=sqrt(1-v*v),scale=.67+random()*.36;
      planes.push([cos(p)*r*scale,v*scale,sin(p)*r*scale]);
    }
    const kx=random()*.44-.22,ky=random()*.4-.2,kz=random()*.3-.15;
    const ca=cos(yaw),sa=sin(yaw),hue=random()-.5;
    for(let k=0;k<unit.length;k+=3){
      const i=unit[k],j=unit[k+1],l=unit[k+2];
      let m=max(abs(i+kx*j),abs(j+ky*l),abs(l+kz*i));
      for(const [a,b,c] of planes)m=smoothMax(m,i*a+j*b+l*c,.059);
      const u=i*rx/m, v=j*ry/m, w=l*rz/m;
      let px=x+ca*u+sa*w+tilt*v,py=y+v,pz=z+ca*w-sa*u+lean*v;
      if(n>2){
        const q=px+.37*pz-.18*py,r=.73*pz-.32*px+.16*py;
        const scale=min(.74,.08*min(rx,ry,rz));
        const d=scale*(noise(q*.66,r*.6)*1.3+noise(q*1.9,py*.83)*.56+.4*noise(q*3.3,r*3.5));
        px+=d*i+.36*d;py+=d*j+.3*d;pz+=d*l;
      }
      verts.push(px,py,pz);
      extra.push(0,shade,hue);
    }
  }
  function make(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    g.setAttribute('stone',new T.Float32BufferAttribute(extra,3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }
  return {block,make,random};
}

function outcrops(){
  const {block,make,random:r}=joints(8516644);
  // Steep broken columns of the summit and flanks.
  const tors=[
   [-36,-14,-12,6,24,9],[-43,-17,-24,6,21,11],[-47,-27,-10,7,17,8],
   [-39,-23,1,6,14,7],[-35,-19,4,5,15,5],[-30,-25,6,7,11,5],
   [-16,-25,5,5,10,6],[-12,-27,9,4,7,6],[-4,-25,4,6,9,5],
   [4,-29,4,6,10,5],[12,-24,6,6,9,7],[18,-26,6,5,11,7],
   [24,-24,4,5,11,8],[29,-20,-3,6,15,7],[35,-16,-11,8,16,9],
   [43,-23,-23,7,19,7],[49,-34,-30,8,18,6],
   [26,-12,-32,7,19,10],[35,-10,-37,6,17,10],
   [-25,-3,-23,8,15,10],[-15,-4,-21,7,13,11],[-6,-3,-18,5,12,9],
   [4,-4,-24,10,10,9],[17,-4,-19,7,11,10],[24,-7,-17,6,14,9],
   [-21,-6,-44,13,21,11],[-36,-12,-45,9,24,8],[20,-11,-53,11,21,8],
   [10,-16,-60,14,18,11],[-6,-14,-61,7,23,8],[-33,-15,-59,9,17,7]
  ];
  for(const [x,y,z,w,h,d] of tors){
    const tilt=noise(x*.038,z*.053)*.21+.046;
    const yaw=noise(x*.02,z*.04)*.5;
    const lean=-.12;
    block(x,y,z,w,h,d,yaw,tilt,lean,12);
    for(let j=0;j<8;j++){
      const a=r()*PI*2;
      const qx=x+w*sin(a),qz=z+d*cos(a);
      if(qz>-9 && abs(qx)<30 && y>-15)continue;
      const v=(r()-.57)*h;
      const hh=(.16+r()*.47)*h;
      const qy=min(y+v,y+h-hh+r()*1.25);
      block(qx+tilt*v,qy,qz+lean*v,w*(.12+.38*r()),hh,d*(.14+.25*r()),yaw+.28*r(),tilt,lean,5,.85);
    }
  }
  for(let k=0;k<470;k++){
    const a=r()*PI*2,y=-61+61*r();
    const [x,h,z]=contour(a,y);
    if(abs(x)<30 && z>-8 && h>-23)continue;
    const w=1.23+pow(r(),2)*5.9;
    block(x,h,z,w,w*(.6+r()*1.45),w*(.58+r()*.72),r()*.64,.1-.24*sin(a),.085-.31*cos(a),4,.84);
  }
  // A fractured crown spans the saddle above the memorial.
  block(-4,5,-36,9,8.1,12,.13,-.24,.08,12);
  block(3,4,-38,6,7.6,13,.09,-.13,.15,9);
  block(9,2,-36,5,8.6,9,.35,-.03,.23,11);
  block(-14,6,-31,7,7.2,11,.27,-.17,.24,10);
  for(let k=0;k<90;k++){
    const x=36*r()-19,z=-22-30*r();
    const h=6.6-3.5*bell((x-8)/9)+3*r();
    const w=.48+2.67*r();
    block(x,h,z,w,1.92+2.7*r(),w*.94,r()*.72,-.23,.04,5);
  }
  // The exposed core breaks into smaller tors above forested saddles.
  const flanks=[
    [-61,-42,-18,11,24,14],[-58,-32,-36,9,25,11],[-68,-48,2,8,19,10],
    [-75,-48,-29,6,16,9],[-63,-48,-60,7,22,9],[-48,-37,-70,9,15,10],
    [54,-37,-3,9,24,10],[61,-32,-13,8,26,12],[70,-37,-17,7,21,7],
    [74,-46,-10,10,16,11],[53,-44,8,6,17,12],[49,-29,-45,8,23,11],
    [51,-28,-60,8,19,9],[60,-42,-60,7,21,8],[32,-32,-73,7,17,11],
    [15,-43,-80,9,25,8],[-20,-49,-89,7,17,9],[-28,-42,-77,8,18,6]
  ];
  for(const [x,y,z,w,h,d] of flanks){
    const lean=-Math.sign(x)*(.045+r()*.174);
    block(x,y,z,w,h,d,.34,lean,.09,8,.86);
    block(x,y-h,z,w*1.41,h*1.32,d*1.58,.13,lean,.11,6,.84);
    for(let k=0;k<9;k++){
      const qx=x+(r()-.5)*w*2.3,qz=z+(r()-.5)*d*2;
      const sz=(.16+.5*r())*w,sh=h*(.61+.32*r());
      block(qx,y-6*r(),qz,sz,sh,sz*.98,.14,lean,.12,4,.83);
    }
  }
  return make();
}

// Fans of blasted rock descending from the waist of the memorial.
function apron(x,z){
  const edge=abs(x+3);
  const h=-19-.77*(z-8)-.0022*x*x-18*s(28,65,edge);
  const g=2.2*noise(x*.088,z*.026)+1.87*noise(x*.15,z*.13)+.82*noise(x*.55,z*.65)+.43*noise(x*1.4,z*1.7);
  return h+g-5*bell((x-16)/9,(z-30)/31);
}
// Interpolate the exact triangle under a loose rock so it sits on the mesh,
// including on the sloping margins of the fan.
function scree(bed){
  const p=bed.attributes.position.array;
  function base(x,z){
    const i=(x/146+.5)*241,j=(100-z)/104*160;
    const u=i-Math.floor(i),v=j-Math.floor(j);
    const a=3*(Math.floor(i)+242*Math.floor(j))+1,b=a+3,c=a+3*242,d=c+3;
    return u+v<1?p[a]*(1-u-v)+u*p[b]+v*p[c]:p[d]*(u+v-1)+(1-v)*p[b]+(1-u)*p[c];
  }
  const {block,make,random:r}=joints(871122);
  for(let i=0;i<18300;i++){
    const x=(r()-.5)*122, z=r()*73+9;
    const h=base(x,z);
    if(h<-80)continue;
    const band=.36+.62*s(-.38,.53,noise(x*.11,z*.076));
    const w=.117+pow(r(),3.25)*1.51*band;
    block(x,h-.15*w,z,w*(.63+r()*.61),w*(.44+r()*.62),w*(.61+r()*.66),
      r()*PI,r()-.48,r()-.21,w>1.11?2:1,.76);
  }
  return make();
}
export function massif(material){
  const group=new T.Group();
  function add(name,geometry){const m=new T.Mesh(geometry,material);m.name=name;group.add(m)}
  add('Summit',grid(490,206,(u,v)=>contour(u*2*PI,13-106*pow(1-v,1.47))));
  add('Granite joints',outcrops());
  const bed=grid(241,160,(u,v)=>{
    const x=(u-.5)*146,z=100-104*v;
    return [x,apron(x,z)-29*s(9,-4,z)-38*s(56,73,abs(x)),z,0,.64];
  });
  add('Talus',bed);
  add('Broken granite',scree(bed));
  return group;
}
