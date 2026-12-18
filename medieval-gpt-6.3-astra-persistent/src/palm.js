// The council portrait uses a continuous subdivision surface. The dorsal
// and palmar ridges meet across each web. A hole in the radial side opens
// into the saddle of the thumb. Model the small control cage in millimetres.
import {M} from './mesh.js';
import {PI,cos,sin,smooth,unit,sub,cross,add,mul,tint,blend} from './math.js';

function average(points){
 const v=points[0].map(()=>0);
 for(let p of points)for(let j=0;j<v.length;j++)v[j]+=p[j];
 return v.map(x=>x/points.length);
}
// One Catmull-Clark step. The fourth and fifth channels carry the
// colour of the tissue and occlusion below a finger or between knuckles.
function divide(points,polys){
 const next=points.slice(),cells=[],sides=new Map();
 const around=points.map(()=>({neighbours:[],faces:[]}));
 const key=(i,j)=>i<j?i*points.length+j:j*points.length+i;
 const edge=(i,j,f)=>{
  const k=key(i,j);
  let line=sides.get(k);
  if(!line){
   line={id:next.length,ends:[i,j],faces:[]};
   next.push(null);sides.set(k,line);
   around[i].neighbours.push(j);around[j].neighbours.push(i);
  }
  line.faces.push(f);
  return line.id;
 };
 for(let poly of polys){
  const n=poly.length;
  const centre=next.length,mid=average(poly.map(i=>points[i]));
  next.push(mid);
  const ring=poly.map((p,j)=>{
   around[p].faces.push(mid);
   return edge(p,poly[(j+1)%n],mid);
  });
  for(let j=0;j<n;j++)cells.push([poly[j],ring[j],centre,ring[(j+n-1)%n]]);
 }
 for(let {id,ends:[i,j],faces} of sides.values()){
  next[id]=faces.length===1?average([points[i],points[j]]):average([points[i],points[j],...faces]);
 }
 for(let k=0;k<points.length;k++){
  const {neighbours,faces}=around[k],n=neighbours.length;
  if(!n||faces.length<n)continue;
  const F=average(faces),other=average(neighbours.map(j=>points[j]));
  next[k]=points[k].map((v,j)=>(F[j]+other[j]+(n-2)*v)/n);
 }
 return [next,cells];
}

const zKnuckle=[-42,-32.4,-22.4,-12,-.8,10.8,22.3,33,43.4];
// The four separate finger loops use the same vertices at the webs.
function draft(grasp=false){
 const points=[],faces=[],tips=[],rings=[];
 const put=(p,w=.124,ao=1)=>points.push([...p,w,ao])-1;
 const connect=(A,B,skip=false)=>{
  for(let i=0;i<A.length;i++){
   if(skip&&(i===8||i===9))continue;
   const j=(i+1)%A.length;
   faces.push([A[i],A[j],B[j],B[i]]);
  }
 };
 const palm=[
  // y, back thickness, palm thickness, half span, thenar, knuckle
  [46,27,25,32,0,0],[32,25,23,32,0,0],[13,23,22,32,0,0],
  [1,22,22,33,2,0],[-10,21,22,34.4,4,0],[-31,19,20,37.7,8.5,0],
  [-51,19,17,41,6.1,.15],[-66,18.3,14,43.4,2.1,.42],
  [-76,18,13,44,.4,.92],[-83,17,11.7,43.7,0,1],[-89,15,11,43.3,0,.69]
 ];
 for(let i=0;i<palm.length;i++){
  const [h,back,front,w,bulk,peak]=palm[i];
  const row=[];
  for(let j=0;j<20;j++){
   const u=j<=8?j:j===9?8:j<19?18-j:0;
   const edge=j===9||j===19;
   const s=zKnuckle[u]/43.4;
   const thumb=smooth(.03,.809,s);
   const ridge=u%2?1.:0.;
   const tendons=smooth(2,7,i)*(.69+.31*peak);
   const profile=Math.pow(1.-.616*Math.pow(Math.abs(s),4.),.42);
   const palm=front+bulk*thumb+1.7*s*s-2.1*(1-s*s)*tendons;
   const dorsal=back+(2.53+2.11*peak)*ridge*tendons+1.49*peak-2.53*s*s;
   const x=edge?1.7-.36*bulk*thumb:
    (j<9?dorsal:-palm)*profile+(2.71-2.34*s*s)*tendons;
   const z=(edge?(j===9?1:-1):s*(.81+.129*tendons))*w+.78*tendons;
   const y=h+smooth(6,10,i)*(11.64*s*s-2.37*s+2.31*(1.-ridge));
   const density=1.-(.092*(1.-ridge)+.043*(j>9?1:0))*peak;
   // Tuck the open end of the wrist just inside the elbow skin.
   const seam=smooth(12,46,y);
   const v=grasp?[x*(1.-.255*seam)+38.1+(.058*y+.141*z*z/43)*(1.-seam),y+81,z*(1.-.164*seam)]:[x,y,z];
   row.push(put(v,.082+.24*peak*ridge+.113*bulk*.094,density));
  }
  rings.push(row);
  if(i)connect(rings[i-1],row,i===5||i===6);
 }
 const base=rings.at(-1);
 const webs=[base[19],...[-22,-.23,21.2].map((z,i)=>put(grasp?[32.1,[-8,-11,-9.5][i],z]:[.71,[-89,-92,-90.5][i],z],.219,.56)),base[9]];
 function finger(loop,path,thumb,index){
  const frame=[];
  for(let i=0;i<path.length;i++){
   const [x,y,z,r,w,blush=.136,tone=1]=path[i],c=[x,y,z];
   const a=path[Math.max(0,i-1)],b=path[Math.min(i+1,path.length-1)];
   const d=unit(sub(b,a));
   const v=thumb?smooth(-.72,3.61,i):1.;
   const dir=unit([d[0]*v,d[1]*v,d[2]*v+1-v]);
   const lat=thumb?unit(cross(dir,[.179*v,1.-.296*v,v])):unit(cross(dir,[dir[1]*-1,dir[0],0.]));
   const norm=unit(cross(lat,dir));
   const row=[];
   for(let j=0;j<8;j++){
    const t=j*PI/4;
    const N=cos(t),L=sin(t);
    const ridge=tone*(1.-.149*L*L-.065*(1.-N));
    const pad=(i>path.length-6&&N<0)?1.074:1.;
    const waist=thumb?1.:.906+.094*smooth(0.,3.,i);
    const p=add(c,add(mul(norm,N*r*1.105*pad),mul(lat,L*w*1.105*waist)));
    row.push(put(p,blush,ridge));
   }
   connect(loop,row);
   frame.push({c,dir,norm,lat,r,w});
   loop=row;
  }
  faces.push(loop);
  tips.push({index,frame,thumb});
 }
 for(let f=0;f<4;f++){
  const j=f*2+1;
  const root=[base[j],base[j+1],webs[f+1],base[17-j],base[18-j],base[19-j],webs[f],base[j-1]];
  const z=zKnuckle[j],y=[-85,-91,-94,-90][f];
  if(grasp){
   // In the grip the back of the hand is uppermost. Allow the proximal
   // knuckles to fan out and press the pads flat against the oak.
   const weight=[.868,.961,1.031,.987][f],span=[.827,.934,1.,.951][f];
   const a=[.003,.283,.397,.279][f];
   const profile=[
    [0,12.28,11.29,.281,.927],[3.89,11.61,10.84,.176,.97],
    [10.95,10.941,10.21,.102],[18.5,10.21,9.73,.081],
    [24.21,10.82,10.12,.191],[29.36,11.41,10.13,.326],
    [32.37,10.63,9.914,.22],[37.21,9.71,9.572,.095],[43.1,9.46,9.22,.096],
    [47.37,9.586,9.47,.26],[49.93,9.836,9.238,.28],[52.61,9.29,8.92,.17],
    [58.21,8.93,8.729,.091],[63.14,8.48,8.35,.119],[66.7,7.99,7.61,.152],
    [69.6,6.21,6.18,.143],[71.89,3.713,3.93,.121],[72.93,1.147,1.02,.183]
   ];
   finger(root,profile.map(([q,r,w,b,light],j)=>{
    const theta=a+.102+q*span*.0329;
    const R=21.9+weight*(j>=14?8.079:r)+.747*cos(theta*4.39-.182);
    const lateral=z+.28*sin(.54*j)+.41*(f-1.4)*smooth(1,8,j);
    return [R*cos(theta),-R*sin(theta),lateral,r*weight,w*weight,b,light];
   }),false,f);
   continue;
  }
  if(f===3){
   finger(root,[
    [4.2,-93,33.031,11.8,10.91,.22,.928],[4.6,-99,33.3,10.9,10.27,.13,.977],
    [4.3,-108,34,10.4,9.7],[3.9,-114,34.6,10.4,9.68,.18],
    [3.4,-119,35,10.81,10.13,.31],[3,-122,35.3,10.27,9.93,.25],
    [2.62,-125,35.7,9.64,9.31,.159],[2.07,-132,36.7,9.16,8.97,.111],
    [1.93,-139,37.1,9.27,9.07,.134],[1.7,-142,37.4,9.6,9.23,.261],
    [1.62,-145,37.61,8.94,8.71,.204],[1.58,-149,37.97,8.66,8.62],
    [1.39,-155,38.4,8.64,8.48,.097],[1.09,-159.5,38.7,8.16,8.21,.146],
    [.716,-162.43,38.9,7.21,7.31,.169],[.613,-164.7,39.,5.34,5.7,.22],
    [.47,-166.1,39.1,2.84,2.719,.182],[.38,-166.49,39.15,.81,.83,.189]
   ],false,f);
   continue;
  }
  const span=[.789,.949,1][f],weight=[.874,.987,1.032][f];
  // Relaxed fingers curl inward progressively, with the greatest bend
  // through the proximal joint and a shorter distal phalanx.
  const line=[
   [3.,0,11.76,11.23,.236,.883],[3.23,-6,11.46,10.85,.168,.931],
   [2.37,-13,10.92,10.28,.129,.979],[.83,-23,10.26,9.92],
   [-1.03,-29.4,10.98,10.01,.202],[-2.77,-34.6,11.27,10.57,.321],
   [-5.32,-38.1,10.49,10.21,.19],[-11.7,-42.8,9.76,9.72,.137],
   [-20.42,-46.89,9.44,9.28,.111],[-24.12,-47.65,9.71,9.51,.259],
   [-28.49,-47.9,9.34,9.24,.196],[-32.23,-47.49,8.62,8.67],
   [-37.94,-45.51,8.76,8.51],[-42.1,-43.24,8.58,8.39,.163],
   [-44.7,-41.6,7.4,7.41,.184],[-46.19,-40.42,5.48,5.49,.208],
   [-47.3,-39.5,2.41,2.66,.179],[-47.69,-39.22,.84,.73,.163]
  ];
  finger(root,line.map(([x,d,r,w,b,t],k)=>{
   const a=(2-f)*.063*smooth(0,7,k);
   return [span*(x*cos(a)+d*sin(a)),y+span*(d*cos(a)-x*sin(a)),
      z+(f-1.47)*1.84*smooth(0,10,k)+.54*sin(k*.47),r*weight,w*weight,b,t];
  }),false,f);
 }
 const top=rings[4],mid=rings[5],end=rings[6];
 const socket=[top[9],top[10],mid[10],end[10],end[9],end[8],mid[8],top[8]];
 if(grasp)finger(socket,[
  [30.4,48,44.21,17.42,15.64,.138,.979],[22.3,43.1,46.63,16.04,14.86],
  [14.8,39.31,47.67,15.54,13.51],[8.13,37.82,47.07,14.78,13.56,.236],
  [1.18,35.71,45.93,14.21,13.58,.284],[-4.47,34.93,44.1,13.86,12.88,.152],
  [-11.64,32.96,41.88,12.37,12.16],[-15.74,31.09,39.66,12.17,11.966],
  [-20.8,27.84,37.82,12.387,11.906,.27],[-24.67,24.1,35.95,12.68,11.87,.297],
  [-27.88,20.27,34.09,12.11,11.643,.14],[-30.53,15.12,32.33,11.34,11.17,.093],
  [-31.92,11.87,30.717,10.01,10.08,.15],[-32.84,9.25,29.47,8.66,8.41,.234],
  [-33.27,7.12,28.61,6.73,6.47,.224],[-33.54,5.07,27.88,3.91,3.71,.149],
  [-33.03,4.06,27.13,1.13,1.014,.1]
 ],true,4);
 else finger(socket,[
  [-5.1,-32,43.93,17.8,15.9,.104,.936],[-13.49,-37.85,51.41,16.61,15.03,.136,.973],
  [-21.62,-45.8,55.55,15.74,14.8,.111],[-26.6,-51.9,59.45,14.6,13.81,.219],
  [-30.17,-58.2,62.83,14.21,13.8,.242],[-32.1,-65.55,65.02,13.2,12.6],
  [-34.14,-74.96,65.64,12.53,11.5],[-35.2,-80.84,65.14,12.66,11.91,.246],
  [-35.85,-84.37,64.37,12.33,11.91,.174],[-36.17,-87.83,63.15,11.92,11.54],
  [-36.47,-92.8,60.95,11.23,10.89],[-36.63,-98.71,57.3,10.99,10.36,.146],
  [-36.85,-102.03,54.79,9.52,9.84,.172],[-36.93,-104.25,52.69,7.3,7.9,.183],
  [-36.9,-105.32,51.4,3.72,3.64,.212],[-36.74,-105.81,50.87,1.29,1.1,.137]
 ],true,4);
 return {points,faces,tips};
}

function plate(g,{index,frame,thumb},grasp=false,grime=false){
 const j=frame.length-6,mid=frame[j],a=frame[j-2],b=frame[j+2];
 const tangent=unit(sub(b.c,a.c));
 const side=unit(cross(tangent,mid.norm)),up=unit(cross(side,tangent));
 const mat=!grasp&&index>=3?M.indexNail:M.nail;
 const length=thumb?15.27:12.4*mid.r/8.6;
 const width=.676*mid.w;
 for(let i=0;i<=10;i++)for(let j=0;j<=12;j++){
  const x=j/6-1,v=i/10;
  const d=(v-.54)*length+(.166-.304*v)*length*x*x;
  const w=width*x*(.855+.163*sin(PI*v));
  const crown=mid.r+.544-.39*x*x*mid.r*.65-1.81*(v-.46)*(v-.46);
  const p=add(mid.c,add(mul(tangent,d),add(mul(side,w),mul(up,crown))));
  const n=unit(add(up,add(mul(side,.736*x),mul(tangent,.263*(v-.4)))));
  const colour=i===0?0xb7806b:i===10?0xf6e1c7:tint(0xe9c3ae,1.-.093*x*x);
  const k=g.vertex(mul(p,.001),n,[x,v],grime?tint(colour,.651):colour,mat);
  if(i&&j)g.indices.push(k-14,k-13,k,k-14,k,k-1);
 }
}

// Pass a smooth surface through the cage twice. Accumulate oriented
// area at the shared vertices so the thumb and webs have no normal seams.
export function pointingHand(g,signet){
 const {points,faces,tips}=draft();
 const [P,F]=divide(...divide(points,faces));
 const normals=P.map(()=>[0,0,0]);
 for(const face of F){
  const [i,j,k,l]=face,N=cross(sub(P[k],P[i]),sub(P[l],P[j]));
  for(const h of face)normals[h]=add(normals[h],N);
 }
 const ids=[],tone=0xe9c9b5;
 g.mark(14,1);
 for(let i=0;i<P.length;i++){
  const N=normals[i];
  if(N[0]===0&&N[1]===0&&N[2]===0)continue;
  const [x,y,z,red,shadow]=P[i],u=unit(N);
  const tinting=blend(tone,0xaa6659,red);
  const colour=tint(tinting,shadow*(.961+.069*u[0]-.069*smooth(-9,11,y)));
  ids[i]=g.vertex([.001*x,.001*y,.001*z],u,[(z-x*.087)*.001-1.,(y+x*.048)*.001],colour,M.indexPad);
 }
 for(let q of F){
  const a=ids[q[0]],b=ids[q[1]],c=ids[q[2]],d=ids[q[3]];
  g.indices.push(a,b,c,a,c,d);
 }
 for(let finger of tips)plate(g,finger);
 const joint=tips[1].frame[2];
 signet(g,14,{...joint,c:mul(joint.c,.001),r:joint.r*.001029});
}


// Symmetric hands hold stationary handles. The centre cylinder turns on
// the spindle. Fit the soft pads to its measured radius after subdivision.
export const ironScale=1.08,barRadius=.021*ironScale;
export const graspX=.545,graspY=Math.sqrt(1.-graspX*graspX);
export const bailWrist=[graspX*.039+graspY*.081,graspY*.039-graspX*.081,0];
let pressed;
export function rollingHand(g,side,centre,radius,fine=true){
 const axes=[[0,1,0],[0,0,-1],[-side,0,0]];
 enclose(g,14,side,[side*centre,0,0],axes,M.flourHand,radius,fine);
}
export function bars(g,side,fine=true,staff=false){
 const axes=[[side,0,0],[0,0,-1],[0,1,0]];
 enclose(g,side>0?14:15,side,[0,0,0],axes,staff?M.staffHand:M.barHand,.021,fine);
}
export function lanternHand(g,fine=true){
 const axes=[[graspX,graspY,0],[graspY,-graspX,0],[0,0,1]];
 enclose(g,15,-1,[0,0,0],axes,M.bailHand,.021,fine);
}
function enclose(g,slot,side,origin,axes,skin,radius,fine){
 const key=(fine?'full':'small')+radius;
 pressed??={};
 if(!pressed[key]){
  const {points,faces,tips}=draft(true);
  const first=divide(points,faces);
  const [P,F]=fine?divide(...first):first;
  for(const p of P){
   const length=Math.hypot(p[0],p[1]);
   // Reserve chord sag across the wider facets on the reduced mesh.
   const bore=radius*1000+(fine?.021:.084);
   if(length<bore){
    p[0]*=bore/length;p[1]*=bore/length;
    p[4]*=1.-.186*smooth(0.,5.,bore-length);
   }
  }
  const normals=P.map(()=>[0,0,0]);
  for(let face of F){
   const [a,b,c,d]=face,n=cross(sub(P[c],P[a]),sub(P[d],P[b]));
   for(const k of face)normals[k]=add(normals[k],n);
  }
  pressed[key]={P,F,tips,normals};
 }
 g.mark(slot,1);
 g.frame(origin,...axes,()=>{
  const {P,F,normals,tips}=pressed[key];
  const first=g.indices.length,ids=[];
  for(let i=0;i<P.length;i++){
   const [x,y,z,blush,shade]=P[i],n=unit(normals[i]);
   const shadeAtWrist=.953+.054*n[0]-.113*smooth(91,118,y);
   const pale=skin===M.flourHand?0xffe4d8:skin===M.bailHand||skin===M.staffHand?0xe8c8ac:0xe0c4ad;
   const col=tint(blend(pale,skin===M.barHand?0x994f3d:0xb76f5d,blush),shade*shadeAtWrist);
   ids.push(g.vertex([.001*x,.001*y,.001*z],n,[(z+.129*x)*.001,(y+.287*x)*.001],col,skin));
  }
  for(const [a,b,c,d] of F)g.indices.push(ids[a],ids[b],ids[c],ids[a],ids[c],ids[d]);
  if(fine)for(const f of tips)plate(g,f,true,skin===M.barHand);
  if(side<0)for(let i=first;i<g.indices.length;i+=3){
   const p=g.indices[i];g.indices[i]=g.indices[i+1];g.indices[i+1]=p;
  }
 });
}
