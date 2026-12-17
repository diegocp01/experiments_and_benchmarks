// A local sculpt for the near figures. The front and back of the skull
// share rings. Dense samples around the orbit and lips give the animation
// room to move without increasing the cost of the distant formations.
import {M} from './mesh.js';
import {PI,TAU,cos,sin,smooth,mix,abs,min,max,clamp,cross,sub,unit,tint,hex,hash} from './math.js';
const white=0xffffff;
const sq=x=>x*x,gauss=x=>Math.exp(-x*x);
function patch(g,n,m,evaluate,material,palette=1){
 const points=[];
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++)points.push(evaluate(i/n,j/m,i,j));
 g.mark(2,palette);
 const stride=n+1;
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++) {
  const k=i+j*stride,[p,tint,uv,normal]=points[k];
  const dx=sub(points[k+(i<n?1:0)][0],points[k-(i?1:0)][0]);
  const dy=sub(points[k+(j<m?stride:0)][0],points[k-(j?stride:0)][0]);
  const index=g.vertex(p,normal||unit(cross(dx,dy)),uv||[p[0],p[1]],tint,material);
  if(i<n&&j<m)g.indices.push(index,index+1,index+stride+1,index,index+stride+1,index+stride);
 }
}
const profile=[
 // centre height, width, face, back, width and height of the bridge
 [.002,.012,.089,.082,0,0],
 [.008,.038,.111,.045,0,0],
 [.018,.058,.12,.02,0,0],
 [.029,.074,.121,-.021,0,0],
 [.041,.082,.118,-.048,0,0],
 [.056,.085,.121,-.073,0,0],
 [.064,.087,.123,-.082,0,0],
 [.071,.089,.123,-.091,0,0],
 [.079,.09,.124,-.096,.007,.001],
 [.087,.091,.123,-.101,.008,.003],
 [.093,.092,.122,-.104,.008,.009],
 [.098,.093,.122,-.107,.009,.022],
 [.102,.094,.122,-.109,.011,.038],
 [.108,.096,.122,-.111,.012,.043],
 [.113,.097,.122,-.113,.012,.039],
 [.119,.098,.121,-.115,.012,.03],
 [.128,.099,.12,-.118,.011,.025],
 [.135,.099,.119,-.119,.011,.022],
 [.14,.099,.118,-.121,.011,.02],
 [.146,.098,.118,-.122,.012,.017],
 [.15,.098,.119,-.123,.013,.014],
 [.157,.098,.121,-.124,.013,.011],
 [.164,.098,.122,-.126,.016,.008],
 [.172,.099,.123,-.127,.016,.006],
 [.183,.1,.122,-.128,.018,.002],
 [.196,.101,.119,-.127,0,0],
 [.211,.101,.114,-.124,0,0],
 [.229,.098,.107,-.119,0,0],
 [.244,.091,.096,-.111,0,0],
 [.257,.078,.082,-.099,0,0],
 [.268,.062,.063,-.079,0,0],
 [.277,.04,.039,-.052,0,0],
 [.282,.015,.008,-.027,0,0],
 [.283,.001,-.009,-.011,0,0]
];
export function face(g,actor){
 const {role,outfit,style}=actor;
 const woman=['villager','maid','cook'].includes(role);
 const age=role==='bishop'?.98:role==='king'?.67:role==='noble'?.54:role==='prisoner'?.77:woman?.27:.43;
 const seed=(role.charCodeAt(0)*7+role.length*19+outfit)*117;
 const width=(woman?.913:1)*(.973+.052*hash(3,seed));
 const widthEye=(.037+.002*hash(9,seed))*width;
 const eyeHeight=.14+hash(7,seed)*.002;
 const bridge=(woman?.826:1.093)*(.934+.144*hash(71,seed));
 const resolve=(y,basis)=>{
  if(basis)return basis;
  let i=profile.findIndex(v=>v[0]>y);
  if(i<1)return profile.at(-1);
  const a=profile[i-1],b=profile[i],t=(y-a[0])/(b[0]-a[0]);
  return a.map((v,k)=>mix(v,b[k],t));
 };
 function surface(x,y,base=null){
  const [,w,f,b,r,h]=resolve(y,base),u=abs(x),xx=u/width;
  const cos=Math.sqrt(max(0,1-sq(xx/w)));
  let z=.5*(f+b)+.5*(f-b)*cos;
  const wing=gauss((xx-.0155)/.0078)*gauss((y-.102)/.0062);
  const socket=gauss((u-widthEye)/.022)*gauss((y-eyeHeight)/.012);
  const bag=gauss((u-widthEye-.002)/.024)*gauss((y-.128)/.005);
  const brow=gauss((xx-.04)/.028)*gauss((y-.161-.069*xx)/.0089);
  const cheek=gauss((xx-.053)/.028)*gauss((y-.113)/.021);
  const plane=gauss((xx-.039)/.018)*gauss((y-.078)/.017);
  const furrow=gauss((xx-.023-.421*(.093-y))/.0048)*gauss((y-.081)/.019);
  const chin=gauss(xx/.031)*gauss((y-.028)/.011);
  const philtrum=gauss((xx-.006)/.004)*gauss((y-.087)/.011);
  const crease=gauss((y-.19-.003*sin(xx*91))/.0018)*gauss(xx/.041);
  z+=smooth(.21,.52,cos)*(
    (r?bridge*h*gauss(xx/r):0)+.0153*wing
    +.0124*cheek-(woman?.002:.0068)*plane
    -.0154*socket+(.0023+.0041*age)*bag+(.0064+.0069*age)*brow+.0043*chin
    +.0038*philtrum-(.0014+.0046*age)*furrow-age*.0014*crease
    +.0054*gauss((xx-.054)/.038)*gauss((y-.149)/.043));
  return z;
 }
 // Spend most of the angular samples on the lips and bridge. Keep the
 // profile along the jaw broad for adults and tapered at the chin.
 const n=64,back=12;
 const samples=[];
 for(let j=0;j<=n;j++){
  const u=j/n*2-1;
  samples.push(u*(.932+.639*sq(u)));
 }
 for(let j=1;j<=back;j++)samples.push(PI/2+j*PI/back);
 patch(g,n+back,profile.length-1,(u,v,i,j)=>{
  const a=samples[i],row=profile[j];
  const [y,w,f,b]=row;
  const x=w*width*sin(a);
  const z=cos(a)>0?surface(x,y,row):.5*(f+b)+.5*(f-b)*cos(a);
  const mask=smooth(.16,.56,cos(a));
  const shade=gauss((abs(x)-widthEye)/.027)*gauss((y-eyeHeight)/.015);
  const cheek=gauss((abs(x)-.053)/.03)*gauss((y-.115)/.021);
  const dark=gauss((abs(x)-.014)/.008)*gauss((y-.095)/.004);
  const stubble=woman||role==='page'?0:(1-smooth(.042,.094,y))*smooth(.01,.033,abs(x));
  const k=1-mask*(.268*shade+.38*dark+.194*stubble)-.11*(1-smooth(.003,.024,y));
  const tone=hex(255*k,251*k-mask*(18*cheek+16*shade),242*k-mask*(14*cheek+7*shade));
  // Integral part of v carries skin age. Angular u follows the cheek
  // contours, keeping smile lines and freckles attached as the jaw moves.
  return [[x,y,z],tone,[a*.106,y+Math.round(age*100)]];
 },M.face);
 const weary=role==='prisoner'||role==='bishop'||style==='pray';
 const upturned=role==='minstrel'||style==='eat'||style==='toast';
 const watch=role==='raider'||role==='guard'||role==='king'||style==='smith';
 const eyeWidth=.0183*width,half=(weary?.0041:watch?.00536:.00573);
 for(const s of [-1,1]){
  g.mark(2,1);
  g.ball(s*.099*width,.123,-.006,.019,.036,.019,0xefd1bd,M.skin,8,6);
  g.ball(s*.108*width,.126,.006,.009,.025,.009,0xab7464,M.skin,8,6);
  g.ball(s*.104*width,.118,.012,.008,.014,.006,0xe6b099,M.skin,6,4);
  const eyelid=(u,v)=>{
   const t=u*2-1,X=t*eyeWidth;
   const almond=1-sq(t);
   const x=s*widthEye+X,y=eyeHeight+.0013*t*s+half*almond*(2*v-.86);
   const z=surface(x,y)+.0038+.0068*almond*(1-.49*sq(2*v-1));
   return [x,y,z];
  };
  // The cornea, iris and tear line follow the same arc as the two lids.
  patch(g,12,4,(u,v)=>{
   const p=eyelid(u,v);
   const x=p[0]-s*widthEye;
   const down=style==='grind'||style==='roll'||style==='pray'||style==='music';
   return [p,0xf2dfcc,[x/.0071,(p[1]-eyeHeight+(down?.0017:-.0004))/.0071],unit([x*36+s*.193,(p[1]-eyeHeight)*31,1])];
  },M.eye,0);
  for(const side of [-1,1]){
   patch(g,12,4,(u,v)=>{
    const [x,y,z]=eyelid(u,side<0?0:1),t=u*2-1;
    const k=side>0?v:1-v;
    const y1=y+side*k*(.0048+(1-t*t)*.0043);
    const z1=mix(z+.0007,surface(x,y1)-.0017,k)+.0022*sin(k*PI);
    let tint=side>0?[0x482824,0xdfa995,0xdaa48c,0xba8576,0xffefe2]:[0xc48179,0xefc8b6,0xf5d6bc,0xe7cab9,0xffefe4];
    const crease=eyeHeight+.0013*t*s-.00147*(1-t*t);
    return [[x,y1,z1],tint[Math.round(k*4)],[(crease-y)*(1-k),.0027*(1-t*t)*(1-k)]];
   },M.lid);
  }
  // A curved, tapered brow and a shadow under each nostril.
  patch(g,18,4,(u,v,i,j)=>{
   const k=s>0?u:1-u;
   const x=s*width*(.0155+k*.059+.0013*hash(j,seed));
   const arch=.16+.0068*sin(k*3.72-.346)+.0022*(1-k)*s*(hash(63,seed)-.51)
    +(watch?-.004:weary?.009:.004)*(1-k)+(woman?.0028:0);
   const feather=(.67+.28*hash(i,seed+j))*smooth(0,.087,k+.041);
   const span=(.0019+.0077*(1-k)+.0035*sin(k*PI))*(woman?.677:1);
   const y=arch+(v-.5)*span*feather;
   return [[x,y,surface(x,y)+.0016+.0011*sin(v*PI)],tint(white,(.79+.192*hash(i,seed))*(.86+.17*v))];
  },M.fur,2);
  patch(g,8,2,(u,v)=>{
   const t=u*2-1;
   let x=.013*s+.0067*t,y=.0983+.0013*s*t+.0024*(1-t*t)*(2*v-1);
   return [[x,y,surface(x,y)+.0017],tint(0x5a342c,.731+.61*t*t)];
  },M.skin,0);
 }
 const lips=woman?.028:.029;
 const seam=x=>.07+.0013*gauss((abs(x)-.006)/.005)+sq(x/lips)*(upturned?.0031:weary?-.0049:watch?-.0021:-.0005);
 patch(g,20,3,(u,v)=>{
  const t=2*u-1,x=t*lips,y=seam(x)+(v-.5)*.004*(1-t*t);
  return [[x,y,surface(x,y)+.0024],0x411f1c,[u,v]];
 },M.mouth,0);
 for(const side of [-1,1]){
  patch(g,20,4,(u,v)=>{
   const t=2*u-1,x=t*lips,k=side>0?v:1-v;
   const width=(1-sq(t))*(side>0?.0076:.0093);
   let y=seam(x)+side*(.001+width*k);
   const depth=(1-t*t)*(.0057*(1-k)+.0041*sin(k*PI));
   const pigment=side>0?[0xa54b46,0xd97a70,0xc57566,0xe6a392,0xffecdf]:[0xc77263,0xf1a090,0xffb3a1,0xdca392,0xdfbeaa];
   return [[x,y,surface(x,y)+.0009+depth],pigment[Math.round(k*4)]];
  },side>0?M.skin:M.lip);
 }
}
