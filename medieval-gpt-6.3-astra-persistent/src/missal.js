import {PI,TAU,random,sin,cos,tint,mix,cross,sub,unit,smooth} from './math.js';
import {C,M} from './mesh.js';
import {turn,goblet,edging} from './setting.js';

// Subdivide in the directions of the grain. Ends and sides of the
// folios have independent normals so they catch a narrow line of light.
function sheet(g,point,w,h,mat,col,reverse=false,uv=(u,v)=>[u,1-v]){
 g.room((w+1)*(h+1));
 for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
  const u=i/w,v=j/h,d=.0002;
  const a=sub(point(u+d,v),point(u-d,v)),b=sub(point(u,v+d),point(u,v-d));
  const N=unit(reverse?cross(b,a):cross(a,b));
  const k=g.vertex(point(u,v),N,uv(u,v),typeof col==='number'?col:col(u,v),mat);
  if(i&&j){
   const l=k-w-2;
   if(reverse)g.indices.push(l,k,l+1,l,k-1,k);
   else g.indices.push(l,l+1,k,l,k,k-1);
  }
 }
}

function cord(g,curve,n,r,col,mat=M.cloth){
 let p=curve(0);
 for(let i=1;i<=n;i++){
  const q=curve(i/n);
  g.rod(p,q,r,col,mat,5,r,false);
  p=q;
 }
}

function book(g){
 const leather=0x76211b,gilt=0xce964b,r=random(1754);
 const support=(x,z)=>.0096+.191*(.27-z)+.106*Math.abs(x);
 for(const s of [-1,1]){
  // Sloping carved oak book rest and tooled leather over boards.
  for(const [z,w,h] of [[-.206,.039,.273],[.186,.026,.274]]){
   const y=support(.196,z);
   g.box(.196*s,y*.478,z,h,y*.956,w,0x563321,M.oak);
  }
  const board=(u,v,offset=0)=>{
   const x=s*.379*u,z=.532*(v-.5);
   return [x,support(x,z)+offset,z];
  };
  for(const [bottom,top,mat,col] of [[-.001,.012,M.oak,0x60351f],[.012,.029,M.leather,leather]]){
   const fn=(u,v)=>board(u,v,top);
   sheet(g,fn,6,7,mat,col,s===1);
   sheet(g,(u,v)=>board(u,v,bottom),6,7,mat,tint(col,.7),s!==1);
   for(const edge of [0,1]){
    sheet(g,(u,v)=>board(u,edge,mix(bottom,top,v)),7,2,mat,col,s!==(2*edge-1));
    sheet(g,(u,v)=>board(edge,u,mix(bottom,top,v)),9,2,mat,col,s===(2*edge-1));
   }
  }
  for(const z of [0,1]){
   const k=z===1?.979:.021;
   cord(g,t=>board(t,k,.0291),18,.0012,gilt,M.gold);
   cord(g,t=>board(t,z,.026),15,.0024,0x87251e,M.leather);
   const anchor=board(.967,k,.029);
   g.tilt(...anchor,.189,.102*s,()=>{
    g.box(-s*.023,.001,0,.067,.0035,.025,C.brass,M.wrought);
    g.box(0,.002,z?-.023:.023,.022,.0036,.066,gilt,M.wrought);
    g.ball(0,.004,0,.006,.0031,.006,0xf1c16a,M.gold,9,5);
    g.ball(-s*.049,.004,0,.0025,.0022,.0025,gilt,M.gold,7,4);
   });
  }
  cord(g,t=>board(.976,t,.0292),15,.0011,gilt,M.gold);
  cord(g,t=>board(1,t,.022),15,.0029,gilt,M.wrought);
  // Sheets spring up at the stitching and flatten as their own
  // weight brings them down onto the boards. The fore edge fans out.
  const leaf=(u,v,t,seed=0)=>{
   const wave=sin(13.41*v+seed+2.71*u);
   const flex=(.004*sin(TAU*(u+.09*v))+.0019*wave+.0011*cos(19*u+7*v))*t;
   const x=s*(.0011+(.342+.011*t+.00137*wave)*u+.0017*t*sin(PI*u));
   const z=(v-.5)*(.489+.004*t+.0023*sin(11*u+seed));
   const arc=(.031*(1.-Math.exp(-u*19))-.018*u)*t;
   const corner=smooth(.824,1.0,u)*smooth(.762,.997,v)*(.007+.004*s);
   return [x,support(x,z)+.0292+.055*t+arc+flex+corner*t,z];
  };
  const edgeColour=(u,v)=>tint(0xbd8c4c,.894+.157*sin(453.21*v+2.67*u)+.087*cos(97*v+2*sin(7*u)));
  for(let end of [0,1])sheet(g,(u,v)=>leaf(u,end,v),19,46,M.vellum,edgeColour,s!==(2*end-1));
  sheet(g,(u,v)=>leaf(1,u,v),15,56,M.vellum,edgeColour,s===1);
  for(let j=0;j<28;j++){
   const t=(j+.14+r(0,.53))/28,col=tint(j%6?0xd6ad71:0x73401e,r(.63,1.19));
   const slope=r(-.005,.005);
   cord(g,u=>leaf(u,1.0013,t+slope*u),17,.00054,col,M.vellum);
   cord(g,v=>leaf(1.0013,v,t-slope*v),13,.00047,col,M.vellum);
  }
  sheet(g,(u,v)=>leaf(u,v,1),23,13,M.vellum,0xd7b484,s===1);
  // A few displaced tips break up the silhouette on the light side.
  for(let j=1;j<=3;j++){
   const top=j===3;
   const page=(u,v)=>{
    const p=leaf(u,v,1+.011*j);
    p[1]+=j*(.00083+.00059*sin(PI*u)+.0014*u**4*(1+cos(v*12.5+.8*s)));
    p[0]-=s*.00084*j*u;p[2]+=.00056*sin(7*u+j);
    return p;
   };
   sheet(g,page,top?52:23,top?35:14,top?(s===1?M.recto:M.verso):M.vellum,
    top?0xffffff:tint(0xebca93,.874+.032*j),s===1,(u,v)=>[s>0?u:1-u,1-v]);
   cord(g,u=>page(u,1),23,.00055,0xe0bb83,M.vellum);
  }
 }
 const yarn=0x941c22;
 const ribbon=(u,v)=>{
  const t=6*v,i=Math.max(0,Math.min(5,Math.floor(t))),f=t-i;
  const keys=[[-.002,.162,-.053],[.001,.127,.144],[.004,.103,.253],[.008,.055,.284],
   [.023,.008,.393],[.027,-.054,.416],[.012,-.178,.438]];
  const b=keys[i],c=keys[i+1],a=keys[Math.max(0,i-1)],d=keys[Math.min(6,i+2)];
  const p=b.map((v,j)=>v+.5*f*(c[j]-a[j]+f*(2*a[j]-5*v+4*c[j]-d[j]+f*(3*(v-c[j])+d[j]-a[j]))));
  const w=.022*(u-.5),twist=1.14*sin(v*7.24);
  return [p[0]+w*cos(twist),p[1]+w*sin(twist)*(1-v),p[2]+w*sin(twist)*v];
 };
 sheet(g,ribbon,6,53,M.cloth,yarn,true,(u,v)=>[.023*u,.598*v]);
 for(let k of [.087,.913])cord(g,v=>ribbon(k,v),47,.00063,gilt,M.gold);
 for(let k=0;k<9;k++){
  const [x,y,z]=ribbon(k/8,1);
  g.rod([x,y,z],[x+r(-.002,.003),y-r(.008,.016),z+.004],.00087,yarn,M.cloth,4);
 }
}

export function missal(g,x,y,z){
 g.at(x,y,z,-.079,()=>book(g));
 g.at(x-.607,y,z-.028,0,()=>{
  goblet(g,0,0,0,1.469,0xbb873f,true);
  turn(g,[[0,.111],[.007,.112],[.014,.104],[.017,.094],[.019,.087]],45,0xb1824f,M.wrought,
   (a,y,R)=>[y,R+.008*cos(a*6)]);
  edging(g,.094,.036,.0032,C.gold,M.gold,28);
  for(let i=0;i<6;i++)g.at(0,0,0,i*TAU/6,()=>{
   g.ball(0,.013,.103,.006,.005,.006,C.gold,M.gold,8,5);
   g.ball(0,.088,.037,.009,.009,.005,0x5b140e,M.gem,8,5);
  });
 });
}

export function frontal(g,x,y,z){
 const linen=0xe1d2b7,red=0x892032,flax=0xdebc75,gold=0xc99748,edge=0x543320;
 const rand=random(43027);
 g.at(x,y,z,0,()=>{
  // The baize pad rests flush with the wooden top. The linen rolls
  // over the edge and falls in folds which deepen towards the hem.
  g.box(0,1.494,0,3.064,.038,1.132,0x9f8258,M.cloth);
  sheet(g,(u,v)=>{
   const X=(u-.5)*3.142,Z=(v-.5)*1.136;
   return [X,1.519+.0014*sin(X*9.84+Z*11.3)+.0013*cos(X*29.3+Z*7),Z];
  },72,20,M.linen,linen,true);
  function fold(u,v,s){
   const X=3.142*(u-.5),a=PI*.5*Math.min(v/.107,1),b=Math.max(0,(v-.107)/.893);
   const wave=sin(51*X+1.074*b)+.399*cos(85*X-4*b+.5)+.717*cos(19*X+3*b)+.241*cos(95*X+6*b);
   const db=(.017*wave*b+.028*sin(17*X)*b**2)*smooth(.51,.68,Math.abs(X));
   const drop=.234+.019*sin(13*X)+.009*sin(41*X);
   return [X+.006*b*wave,1.493+.026*cos(a)-b*drop+.0013*cos(29*X)+.0014*sin(X*10.44),
    s*(.568+.026*sin(a)+db+.009*b)];
  }
  for(const s of [-1,1]){
   sheet(g,(u,v)=>fold(u,v,s),189,17,M.cloth,linen,s===1,(u,v)=>[3.142*u,.273*v]);
   for(let [v,r,c] of [[.774,.0034,edge],[.831,.0051,flax],[.946,.0027,0xa29076],[1,.0036,linen]]){
    cord(g,t=>fold(t,v,s),180,r,c);
   }
   for(let j=0;j<102;j++){
    const p=fold((j+.2)/102,.835,s),q=fold((j+.78)/102,.931,s);
    g.rod(p,q,.0019,flax,M.cloth,5);
   }
  }
  for(let side of [-1,1]){
   const hang=(u,v)=>{
    const t=.5+side*.5,a=PI*.5*Math.min(v/.109,1);
    const b=Math.max(0,(v-.109)/.891),k=2*u-1;
    const corner=smooth(.72,1,Math.abs(k));
    const [x1,y1,z1]=fold(t,v,Math.sign(k));
    const wave=.019*sin(43*u+4*v)+.009*sin(93*u-v*3)+.017*cos(27*u-2*v);
    const f=smooth(.918,1,Math.abs(k));
    return [mix(side*(1.571+.019*sin(a)+b*(wave+.016)),x1,f),
     mix(1.5+.019*cos(a)-b*(.268-.025*sin(6.71*u)-.038*corner),y1,f),
     mix(k*.568+corner*.021*k*b,z1,f)];
   };
   sheet(g,hang,73,17,M.cloth,linen,side<0,(u,v)=>[u*1.172,.276*v]);
   for(let v of [.839,.949,1])cord(g,t=>hang(t,v),76,.0033,v===.839?flax:linen);
  }
  const rail=(u,v)=>{
   const X=(u-.5)*1.12,k=2*u-1;
   const a=PI*.5*Math.min(1,v/.061),t=Math.max(0,(v-.061)/.939);
   const wave=sin(31*X-1.53*v+sin(10*X))+.417*sin(X*52+2*v)+.194*cos(X*91+3.14*t);
   const sag=.029*cos(4*X)+.009*sin(21*X+.53)+.004*sin(X*49-.446);
   return [X+.008*k*t+.003*t*sin(7*v+2*k),1.479+.047*cos(a)-(.789+sag)*t,
    .569+.047*sin(a)+.021*t+(.004+.014*t)*wave*(.56+.41*k*k)*t];
  };
  const bend=(u,v,d=0)=>{const p=rail(u,v);p[2]+=d;return p};
  // Silk overlay and the two orphreys along the long edges.
  sheet(g,(u,v)=>[(u-.5)*1.12,1.525+.0011*sin(9*u+4*v),1.138*(v-.5)],25,18,M.brocade,red,true,(u,v)=>[1.12*u,1.138*v]);
  sheet(g,(u,v)=>rail(u,v),97,42,M.brocade,red,true,(u,v)=>[1.12*u,1.14-.889*v]);
  for(const s of [-1,1]){
   const U=.5+.417*s;
   const width=.073;
   sheet(g,(u,v)=>bend(U+width*(u-.5),v,.003),8,35,M.brocade,0xa58543,true,(u,v)=>[width*u,.884*v]);
   for(const du of [-.048,-.038,.038,.048]){
    cord(g,v=>bend(U+du,v,.004),47,.0033,Math.abs(du)<.04?flax:gold,M.wrought);
    cord(g,t=>[1.12*(U+du-.5),1.527,1.138*(t-.5)],18,.0026,flax);
   }
   for(let j=0;j<11;j++){
    const f=.107+j*.079;
    const ring=t=>bend(U+.027*sin(TAU*t),f+.031*cos(TAU*t),.0081);
    cord(g,ring,8,.0022,0xe3c485);
    g.ball(...bend(U,f,.008),.0094,.0107,.004,0x633842,M.cloth,7,5);
   }
  }
  for(const v of [.923,.941,.967,.988])cord(g,t=>bend(t,v,.004),72,.0033,flax);
  for(let j=0;j<54;j++){
   const u=(j+.54)/54,p=bend(u,.989,.002);
   const d=rand(-.005,.006),L=rand(.067,.091);
   g.at(...p,0,()=>{
    g.ball(0,-.024,0,.0067,.0084,.007,flax,M.cloth,6,4);
    for(let k=0;k<5;k++){
     const dy=k%2?.018:.026,q=TAU*k/5;
     g.rod([.003*sin(q),-.023,.003*cos(q)],
      [d+.009*sin(q),-L+dy*.131,.01*cos(q)+.006],.0022,k%2?flax:gold,M.cloth,4,.0034);
    }
    g.rod([0,.003,0],[0,-.027,0],.0035,gold,M.cloth,5);
   });
  }
  const icon=(a,b,d=.013)=>bend(.5+a,.466+b,d);
  const crossArm=(x,y,length,width)=>{
   const l=x*length,h=y*length;
   const pos=(u,v,d)=>{
    const radius=width*(.85+.326*smooth(.58,1,v)+.331*cos(4*PI*v)*v**4);
    const side=radius*(u-.5)*2;
    return icon(v*l+side*y,v*h-side*x,d);
   };
   sheet(g,(u,v)=>pos(u,v,.009),6,28,M.brocade,flax,true);
   for(let u of [0,1])cord(g,v=>pos(u,v,.009),21,.0035,edge);
   cord(g,u=>pos(u,1,.009),9,.0033,edge);
   cord(g,v=>pos(.5,v,.012),27,.003,0xb27730);
   for(let j=0;j<9;j++){
    const t=.2+.072*j;
    g.rod(pos(.21,t-.013,.01),pos(.79,t+.013,.01),.00189,gold,M.wrought,5);
   }
  };
  for(let s of [-1,1]){crossArm(s,0,.163,.025);crossArm(0,s,s<0?.213:.363,.031)}
  for(let radius of [.119,.13]){
   cord(g,v=>icon(radius*sin(TAU*v),1.28*radius*cos(TAU*v),.005),72,.0048,gold,M.wrought);
  }
  for(let j=0;j<16;j++)if(j%4){
   const a=j*TAU/16,q=j%2===0;
   const path=t=>icon(t*sin(a),1.28*t*cos(a));
   g.rod(path(.046),path(q?.24:.167),q?.0062:.0039,gold,M.gold,6,.0019);
   g.ball(...path(q?.248:.175),.0045,.0058,.0036,flax,M.cloth,6,5);
  }
  g.ball(...icon(0,0),.041,.041,.012,0xcda758,M.gold,20,6);
  g.ball(...icon(0,0,.023),.023,.023,.009,0x782223,M.gem,13,6);
 });
}
