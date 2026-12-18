import {welt} from './binding.js';
import {C,M} from './mesh.js';
import {sin,cos,unit,sub,cross,TAU,PI,smooth,mix,tint,hash} from './math.js';

// The front of the tabard is cut to the same set of ribs as the breast
// without inheriting the flat facets of the iron underneath it.
function skin(g,shape,n,m,colour,material,map=(u,v)=>[u,v]){
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  const u=i/n,v=j/m;
  const du=sub(shape(u+.001,v),shape(u-.001,v)),dv=sub(shape(u,v+.001),shape(u,v-.001));
  const k=g.vertex(shape(u,v),unit(cross(du,dv)),map(u,v),colour,material);
  if(i&&j){const a=k-n-2;g.indices.push(a,a+1,k,a,k,k-1)}
 }
}
const edge=0x52321e,brass=0xad783e,gilt=0xdda553;
function stitch(g,path,width,colour,mat,n=16,segments=5){
 let a=path(0);
 for(let k=0;k<n;k++){
  const b=path((k+1)/n);
  g.rod(a,b,width,colour,mat,segments,width,false);
  a=b;
 }
}
// A folded leather point fastens the surcoat to the breastplate. Both
// edges share the same curve as the tanned face. The backing turns in
// under the brass pin and tucks beneath the cut edge of the aventail.
function fastening(g,s,close){
 const ribbon=(u,v,h=0)=>{
  const a=2*u-1;
  const root=smooth(.0,.528,v);
  const width=.0226+.0081*sin(PI*v)+.004*root;
  const x=s*(.083+.068*v+a*width);
  const y=.312+.095*v+.0112*a*a*(1.-root)-.0042*a;
  const z=.191-.054*v+.0036*cos(v*TAU)+.002*(1.-a*a)-a*(.008+.006*v)+h
          -.064*smooth(.659,1.,v);
  return [x,y,z];
 };
 skin(g,ribbon,close?9:4,close?16:7,0x563322,M.leather,(u,v)=>[.064*u,.108*v]);
 for(const a of [0,1]){
  const side=(u,v)=>ribbon(a,u,-.0082*v);
  skin(g,side,close?12:5,1,0x371e14,M.leather,(u,v)=>[.127*u,v*.008]);
 }
 if(!close){
  skin(g,(u,v)=>ribbon(u,0,-.0082*v),5,1,0x392315,M.leather,(u,v)=>[.042*u,v*.008]);
  return;
 }
 for(const a of [.123,.877]){
  stitch(g,t=>ribbon(a,t,.0006),.00113,0x301b13,M.leather,12);
  for(let j=0;j<16;j++){
   let v=(j+.132)/16;
   g.rod(ribbon(a,v,.00173),ribbon(a,v+.033,.00131),.00083,0xcaab82,M.cloth,4,.00069);
  }
 }
 const foot=(t)=>ribbon(t,0,.0001);
 stitch(g,foot,.0018,0x382212,M.leather,12);
 const q=ribbon(.5,.145,.00124);
 g.at(...q,.454*s,()=>{
  g.tilt(0,0,0,-.347,0,()=>{
   g.rod([0,0,-.005],[0,0,.002],.0091,edge,M.wrought,13,.0089);
   g.ball(0,0,.0021,.0063,.0063,.0034,brass,M.gold,11,5);
   g.rod([-.0029,-.001,.0053],[.0028,.001,.0053],.00077,edge,M.iron,5);
  });
 });
}

export function tabard(g,actor){
 const enemy=actor.role==='raider',prince=actor.outfit===1;
 const front=(u,v,h=0)=>{
  const spread=.117-.016*v+.009*sin(v*PI);
  const a=(2*u-1)*.643;
  const x=(2*u-1)*spread;
  const fold=.00543*sin(u*TAU*5.41+2.3*v+1.26*sin(7*v+u*6))+
             .00271*sin(u*TAU*7.23+4.174*v)+.00141*cos(64*u+v);
  const curve=.158+.0324*sin(v*2.664)+.007*smooth(.217,.599,v)-.026*smooth(.767,.957,v);
  return [x,.065+.318*v-.026*sin(PI*u)*v+.0021*sin(3.71*v+13.1*u),curve*cos(a)+fold+.009+h];
 };
 g.mark(1);
 skin(g,front,23,15,0xece4d7,enemy?M.crescent:M.hart);
 // The belt covers the lower seam. Two folded shoulders are held at
 // the collar by a brass boss with a raised surround.
 for(let s of [-1,1]){
  g.detail(()=>fastening(g,s,true),()=>fastening(g,s,false));
  g.at(.118*s,.364,.163,.453*s,()=>{
   g.tilt(0,0,0,.263,0,()=>{
    g.rod([0,0,-.013],[0,0,.012],.025,0x6d5433,M.wrought,16,.021);
    g.ball(0,0,.013,.016,.016,.008,brass,M.gold,12,6);
   });
  });
 }
 g.detail(()=>{
  for(let s of [-1,1]){
   const u=s<0?.014:.986;
   stitch(g,v=>front(u,v,.0007),.00247,edge,M.leather,22);
   stitch(g,v=>front(u-s*.031,v,.0012),.00146,0xe5c087,M.brocade,22);
   for(let i=0;i<20;i++){
    const v=.121+i*.04;
    const q=front(u-s*.023,v,.0011);
    g.rod(q,front(u-s*.023,v+.019,.0013),.00099,0xb58d58,M.cloth,4);
   }
   g.at(.118*s,.364,.163,.453*s,()=>{
    g.tilt(0,0,0,.263,0,()=>{
     g.torus(0,0,.014,.0177,.0023,gilt,M.gold,22,5);
     for(let i=0;i<8;i++){
      const a=TAU*i/8;
      g.ball(.012*cos(a),.012*sin(a),.017,.0026,.0027,.0024,C.gold,M.gold,5,3);
     }
     g.ball(0,0,.019,.0074,.0074,.00271,enemy?0x14304d:0x811919,M.enamel,12,5);
    });
   });
   if(prince){
    for(let i=0;i<12;i++){
     const k=(i+.5)/12;
     g.at(.118*s*(1-k),.364-.086*sin(.5*PI*k),.175+.048*sin(PI*k*.5),i%2?.91:-.29,()=>{
      g.torus(0,0,0,.009,.00197,gilt,M.gold,10,4);
     });
    }
   }
  }
 });
}

export function neckDefence(g,actor){
 // The coif falls from the jaw to the breast. The top follows the
 // helmet. A few courses take up its twist before the bottom edge
 // settles over the chest, where the lower links are pinned.
 const cloth=(u,v)=>{
  const theta=TAU*(u-.5);
  const nose=cos(theta),s=sin(theta);
  const down=1-v,ripple=sin(17*theta+1.337*sin(v*4.73+theta));
  const pleat=.0027*ripple+.0021*sin(23*theta+v*5.51)+.0017*cos(11*theta-2.1*v);
  const scallop=.00181*cos(33*theta+.23)+.0037*cos(9*theta+2.41)+.0023*sin(14*theta);
  const height=mix(-.077-.061*nose*nose+scallop,.033-.021*nose,v)+.0032*cos(11*theta-3.74*v);
  const w=.115+.097*down*down+.018*down*v+pleat;
  const d=.108+.075*down*down+.067*v*down+pleat+.023*down*down*Math.max(0,nose);
  return [w*s,height,d*nose-.012+.013*Math.max(0,nose)];
 };
 g.mark(2,6);
 const front=(u,v)=>[u*.991,v*.158];
 const hood=(u,v)=>{
  const f=mix(.669-.023*v,1.331+.023*v,u);
  const q=cloth(f,1);
  const a=f*TAU;
  const end=[-.125*sin(a),.184-.003*cos(a*7),-.139*cos(a)-.011];
  return q.map((x,i)=>mix(x,end[i],v));
 };
 const top=(u,v)=>[mix(.669-.023*v,1.331+.023*v,u)*.991,.158+.156*v];
 const panel=(n,m)=>{
  skin(g,cloth,n,m,0xbcbcb6,M.mail,front);
  skin(g,hood,Math.round(n*.662),m,0x9e9b91,M.mail,top);
 };
 g.detail(()=>panel(90,13),()=>panel(42,7));
 g.mark(1);
 g.detail(()=>{
  const edge=(u,t=0)=>{
   const [x,y,z]=cloth(u,.004);
   // The edging binds to the chest while the coif was drafted in
   // the scaled head frame. The neck joint offset is in body metres.
   return [x,y+.489/g.scale-.0017,z+.017/g.scale+t];
  };
  stitch(g,f=>edge(f,.0002),.0029,0x503423,M.leather,116);
  for(let j=0;j<61;j++){
   const u=.228+.544*(j+.5)/61;
   const a=(u-.5)*TAU;
   const [x,y,z]=edge(u,.0022);
   g.at(x,y-.0017,z,a+(j%2?.549:-.541),()=>g.torus(0,0,0,.00604,.00126,j%5===0?brass:0x9b9280,M.wrought,11,4));
  }
 });
}

export function helmetDetails(g,actor,rim){
 const guard=actor.role==='guard',rider=actor.style==='ride';
 // All fasteners share the ellipse of the turned binding. Offset along
 // its normal, including the tangent near the temples, so the gold leaf
 // never sinks through the strap or hangs in front of it.
 const w=.145,d=.163;
 const bearing=a=>Math.atan2(d*sin(a),w*cos(a));
 const pos=(a,y,h=0)=>[w*sin(a)+h*sin(bearing(a)),y,d*cos(a)+h*cos(bearing(a))];
 g.mark(2);
 for(const y of [.1767,.1923])welt(g,f=>pos(f*TAU,y),[0,1,0],96,.00178,brass,M.gold,8,true);
 for(let i=0;i<20;i++){
  const a=TAU*i/20;
  const y=.18445+.00019*sin(i*71.);
  const X=pos(a,y,.00047);
  g.at(...X,bearing(a),()=>{
   g.ball(0,0,0,.00425,.00425,.00093,0x503b2a,M.wrought,10,4);
   g.ball(0,0,.00072,.00346,.00346,.00244,rider?gilt:0xd1a36a,M.gold,9,5);
  });
  if(guard)for(const s of [-1,1]){
   const k=s/Math.hypot(w*cos(a),d*sin(a));
   const p=(x,h,off=.00049)=>pos(a+x*k,y+h,off);
   const tips=[p(.0064,0),p(.0125,.00377),p(.0183,0),p(.0125,-.00377)];
   const centre=p(.0122,.00013,.00153);
   for(let j=0;j<4;j++)g.tri(tips[j],tips[(j+1)%4],centre,j<2?gilt:brass,M.gold);
  }
 }
 if(guard){
  // Blackened comb with rolled, gilded lip and a hammered socket.
  const arch=t=>[0,.192+.13*sin(t*PI),.148*cos(t*PI)];
  for(let s of [-1,1])welt(g,t=>{
   let p=arch(t);p[0]=s*.0061;
   return p;
  },[1,0,0],33,.00463,0x775740,M.wrought,8);
  welt(g,arch,[1,0,0],37,.00347,brass,M.gold,9);
  g.at(0,.21,.149,0,()=>{
   g.tilt(0,0,0,-.254,0,()=>{
    g.ball(0,.002,-.001,.0142,.0154,.0078,0x624628,M.wrought,21,8);
    g.ball(0,.0025,.0034,.0126,.0133,.0044,0x8f6238,M.gold,16,6);
    for(let j=0;j<8;j++){
     const a=TAU*j/8;
     const p=(t,r,h)=>[r*sin(t),r*cos(t)+.002,h];
     const base=p(a,.0021,.0086),end=p(a,.0113,.00644);
     g.tri(base,p(a+.38,.0056,.00762),end,gilt,M.gold);
     g.tri(base,end,p(a-.38,.0056,.00762),brass,M.gold);
    }
    g.ball(0,.002,.008,.0038,.0038,.0024,C.gold,M.gold,10,5);
   });
  });
 }
}


// A bent wooden core faced in painted rawhide. Every row keeps its own
// elevation so the motif doesn't compress into the point of the shield.
export function heater(g,enemy){
 const wood=0x895731,colour=enemy?0xe6e7ec:0xf3efe6;
 const bottom=u=>-.365+.438*Math.pow(Math.abs(u*2-1),1.91);
 const bend=(u,v,h=0)=>{
  const a=u*2-1;
  const y=mix(bottom(u),.324+.012*a*a,v);
  const x=.261*a*(1.-.037*(1.-v));
  return [x,y,.079-.879*x*x-.053*y*y+.006*v+h];
 };
 skin(g,bend,22,8,colour,enemy?M.buckler:M.shield,(u,v)=>[u,(bend(u,v)[1]+.365)/.705]);
 skin(g,(u,v)=>bend(1-u,v,-.024),16,4,wood,M.plank,(u,v)=>[.58*u,bend(1-u,v)[1]]);
 const ridge=(u,v)=>[...bend(u,v,-.012)];
 const edges=[t=>[t,1],t=>[1,t],t=>[t,0],t=>[0,t]];
 for(let [i,path] of edges.entries()){
  const n=[14,4,22,4][i];
  stitch(g,t=>ridge(...path(t)),.0221,0x553929,M.leather,n,7);
 }
 for(let sign of [-1,1]){
  g.at(.098*sign,.012,.033,.187*sign,()=>{
   g.bevel(0,.021,-.038,.044,.239,.03,edge,M.leather,.01);
   for(let s of [-1,1])g.rod([0,.021+s*.105,-.038],[0,.021+s*.152,.019],.024,edge,M.leather,6);
  });
 }
 g.detail(()=>{
  for(let [i,path] of edges.entries()){
   const n=[12,6,22,6][i];
   const inset=(t,h,d)=>{
    const [u,v]=path(t);
    return bend(mix(u,.5,d),mix(v,.5,d*.59),h);
   };
   stitch(g,t=>inset(t,.002,.024),.0086,enemy?0x756d5c:0xa97c3d,M.wrought,n*2,6);
   stitch(g,t=>inset(t,.002,.068),.0023,0x52351e,M.leather,n*2,4);
   for(let j=0;j<n;j++){
    const a=hash(i,j);
    g.ball(...inset((j+.48+.05*a)/n,.009,.024),.0061,.0063,.0047,tint(gilt,.772+.21*a),M.gold,7,4);
   }
  }
  for(let i=1;i<6;i++){
   stitch(g,t=>bend(i/6,t,-.024),.00132,0x3a2312,M.oak,6,4);
  }
  for(let s of [-1,1])for(let b of [-1,1]){
   const u=.5+s*.191;
   const v=(.021+b*.155-bottom(u))/(.326-bottom(u));
   const p=bend(u,v,.001);
   g.at(...p,.159*s,()=>{
    g.torus(0,0,.001,.0116,.00244,edge,M.leather,12,4);
    g.ball(0,0,.001,.0093,.0093,.0056,C.brass,M.gold,9,5);
   });
  }
 });
}

// The lower thong runs under the chin, through an open frame and
// back under a keeper. The tongue sits over one of the punched holes.
export function chin(g,side,near){
 const points=[
  [.097,.167,.035],[.101,.123,.051],[.095,.091,.069],
  [.09,.065,.078],[.085,.045,.0825],[.077,.027,.088],
  [.056,.007,.092],[.028,-.007,.095],[0,-.011,.096]
 ];
 const position=t=>{
  const u=Math.max(0,Math.min(points.length-1,t));
  const k=Math.min(Math.floor(u),points.length-2),h=u-k;
  const a=points[k],b=points[k+1],x=points[Math.max(k-1,0)],y=points[Math.min(k+2,points.length-1)];
  return a.map((v,j)=>(j?1:side)*(mix(v,b[j],h*h*(3-2*h))+
   .5*h*(1-h)*((1-h)*(b[j]-x[j])-h*(y[j]-v))));
 };
 const frame=t=>{
  const p=position(t),up=unit(sub(position(t-.021),position(t+.021)));
  const U=unit(cross(up,[p[0],-.017,p[2]]));
  return {p,up,U,N:unit(cross(U,up))};
 };
 const leather=0x67412c;
 const strip=(t,x,y)=>{
  const {p,U,N}=frame(t);
  const width=.00978+.00072*cos(2.13*t+.341);
  const pressure=1.-smooth(.12,.47,Math.abs(t-4));
  return p.map((v,i)=>v+width*x*U[i]+(.00236*y-.00117*pressure-.00079*x*x+.00026*sin(t*9.31))*N[i]);
 };
 g.mark(2);
 // A rounded section with lighter shoulders where the dye has worn off.
 const section=near?[[-1,-.72],[-1,.54],[-.91,.89],[-.69,.99],[0,1],[.69,.99],[.91,.89],[1,.54],[1,-.72],[.89,-1],[-.89,-1]]:[[-1,-1],[-1,1],[1,1],[1,-1]];
 const n=near?32:11,m=section.length;
 for(let j=0;j<=n;j++){
  const t=8*j/n;
  for(let k=0;k<=m;k++){
   const [x,y]=section[k%m];
   const d=sub(strip(t,...section[(k+1)%m]),strip(t,...section[(k+m-1)%m]));
   const a=sub(strip(t+.013,x,y),strip(t-.013,x,y));
   const color=tint(leather,(y<0?.49:1.)*(1.+.231*Math.abs(x)));
   const id=g.vertex(strip(t,x,y),unit(cross(a,d)),[x*.011,.024*t],color,M.leather);
   if(j&&k)g.indices.push(id-m-2,id,id-m-1,id-m-2,id-1,id);
  }
 }
 const at=(t,fn)=>{
  const {p,up,U,N}=frame(t);
  g.frame(p,U,up,N,fn);
 };
 if(!near){
  at(4,()=>g.bevel(0,0,.004,.024,.018,.005,brass,M.gold,.001,.12));
  return;
 }
 for(let sign of [-1,1]){
  welt(g,t=>strip(1.68+5.02*t,sign*.823,1.02),t=>frame(1.68+5.02*t).N,30,.00058,0x412c21,M.leather,5);
  for(let i=0;i<18;i++){
   const t=2.83+.188*i;
   const P=f=>strip(f,.749*sign,1.039);
   g.rod(P(t),P(t+.107),.000457,0xb5916b,M.linen,4,.000473,false);
  }
 }
 for(let i=0;i<4;i++)at(4.+i*.42,()=>{
  g.ball(0,0,.00222,.00195,.00238,.0005,0x271a13,M.leather,9,4);
  g.torus(0,0,.00236,.00167,.00039,0x826345,M.wrought,9,4);
 });
 at(4,()=>{
  // The frame is a bent rectangular bar with radiused corners.
  const hoop=t=>{
   const a=t*TAU,c=cos(a),s=sin(a),corner=v=>Math.sign(v)*Math.pow(Math.abs(v),.449);
   return [.01326*corner(c),.0108*corner(s),.00424+.00093*cos(2*a)];
  };
  welt(g,hoop,[0,0,1],40,.00198,0xb98344,M.gold,8,true);
  g.rod([-.0125,.00867,.0045],[.0125,.00867,.0045],.00163,0x724c33,M.wrought,8);
  welt(g,t=>[.00056*sin(PI*t),.009-.0219*t,.0047+.0031*sin(PI*t)], [1,0,0],9,.0012,0xcd9f5b,M.gold,7);
  g.tilt(0,.0088,.0047,0,0,()=>g.at(0,0,0,PI/2,()=>g.torus(0,0,0,.00208,.00086,0x987041,M.gold,12,6)));
  g.ball(0,-.0118,.0053,.0015,.00161,.00186,0xe1ab61,M.gold,9,5);
 });
 at(3.18,()=>{
  g.bevel(0,0,.0029,.0226,.0068,.0047,0x5b3525,M.leather,.00126,.1);
  g.ball(0,.0078,.00241,.00276,.0028,.00192,brass,M.gold,9,5);
 });
}
