import {M,C} from './mesh.js';
import {TAU,PI,sin,cos,hex,hash,noise,smooth,mix,random,sub,cross,unit,lerp3} from './math.js';

// Signed distance to the spreading burn front. Clip triangles at zero
// so a hole is open from both sides and also lets light through the bake.
// Red stores proximity to a burnt edge, green heat, blue the original dye.
function perforate(g,fn,holes,U,V,seed,heat,dye,roof=false){
 const step=U+1,verts=[],crossings=new Map();
 const warps=random(seed);
 const H=roof?2.61:3.03;
 const make=(u,v,i)=>{
  let d=1;
  for(const [x,y,s,h,lean] of holes){
   const b=(v-y)/h,a=(u-x-lean*(v-y))/s;
   const cut=Math.hypot(a,b)-1;
   d=Math.min(d,cut*Math.min(s,h*H));
  }
  // Long burns along the warp, short cross-grain tears around them.
  const fine=(noise(u*8.39,v*17.1,seed)-.5)*.172+(hash(i,24,seed)-.5)*.042;
  d+=fine+.203*(noise(u*3.614,v*4.81,seed+13)-.5);
  const p=fn(u,v);
  return {p,u,v,d,i};
 };
 for(let j=0;j<=V;j++)for(let i=0;i<=U;i++)verts.push(make(i/U,j/V,j*step+i));
 for(let j=0;j<=V;j++)for(let i=0;i<=U;i++){
  const q=j*step+i;
  const a=sub(verts[i<U?q+1:q].p,verts[i?q-1:q].p);
  const b=sub(verts[j<V?q+step:q].p,verts[j?q-step:q].p);
  verts[q].n=unit(cross(a,b));
 }
 // At most one crossing per grid edge, including diagonals.
 g.room(4*verts.length+8);
 const index=a=>{
  if(a.id===undefined){
   const d=1-smooth(0,.139,a.d);
   const c=hex(255*d,heat*255,dye*255);
   a.id=g.vertex(a.p,a.n,[a.u,a.v*H],c,M.scorched);
  }
  return a.id;
 };
 const edge=(a,b)=>{
  const key=Math.min(a.i,b.i)*verts.length+Math.max(a.i,b.i);
  if(!crossings.has(key)){
   const t=a.d/(a.d-b.d);
   const p=lerp3(a.p,b.p,t),n=unit(lerp3(a.n,b.n,t));
   const curl=.064*(noise(mix(a.u,b.u,t)*6,mix(a.v,b.v,t)*12,seed*21)-.31)+warps(-.009,.009);
   p[0]+=n[0]*curl;p[1]-=warps(.0,.017);p[2]+=n[2]*curl;
   crossings.set(key,index({p,n,u:mix(a.u,b.u,t),v:mix(a.v,b.v,t),d:0}));
  }
  return crossings.get(key);
 };
 const triangle=(a,b,c)=>{
  if(Math.min(a.d,b.d,c.d)>=0){g.indices.push(index(a),index(b),index(c));return}
  if(Math.max(a.d,b.d,c.d)<0)return;
  const polygon=[];
  for(const [p,q] of [[a,b],[b,c],[c,a]]){
   if(p.d>=0)polygon.push(index(p));
   if((p.d>=0)!==(q.d>=0))polygon.push(edge(p,q));
  }
  g.indices.push(polygon[0],polygon[1],polygon[2]);
  if(polygon.length===4)g.indices.push(polygon[0],polygon[2],polygon[3]);
 };
 for(let j=0;j<V;j++)for(let i=0;i<U;i++){
  const q=j*step+i;
  triangle(verts[q],verts[q+1],verts[q+step+1]);
  triangle(verts[q],verts[q+step+1],verts[q+step]);
 }
}

// Canvas stretches between the standing uprights. The charred side of
// the marquee slumps towards its broken ridge pole, pulling on the stays.
export function smoulder(g,hot,seed,close){
 const r=random(seed),N=16;
 const heat=a=>smooth(-.36,.69,cos(a-hot));
 const crown=[.741*sin(hot),3.223,.69*cos(hot)];
 const poles=[];
 for(let j=0;j<N;j++){
  const a=j*TAU/N,k=heat(a);
  const collapse=close?.87*smooth(.63,1,cos(a-3.353)):.364*k*smooth(-.166,.911,sin(a*5));
  const radius=2.376*(1.-k*.143)-.32*collapse,height=2.413-.669*k+.066*sin(5*a)-collapse;
  const x=sin(a),z=cos(a);
  const B=[x*2.672,-.844,z*2.672],L=[x*radius,height,z*radius];
  const join=lerp3(L,crown,.737);
  join[1]+=.268*(1.-k)-.134*k-.607*collapse;
  join[0]+=.127*sin(a*5)*collapse;join[2]+=.28*collapse;
  const foot=lerp3(B,L,.179);
  g.rod(B,L,.046,k>.23?0x462923:C.dark,k>.23?M.charcoal:M.oak,7,.034);
  g.rod(L,join,.048,0x45392d,M.charcoal,8,.035);
  g.rod(join,crown,.034,0x533224,M.charcoal,8,.029);
  if(j%3===1){
   const pin=[x*3.52,-.31,z*3.52];
   const middle=lerp3(L,pin,.39);
   middle[1]-=.127;
   g.rod(L,middle,.014,0x795539,M.oak,5,.012);
   g.rod(middle,pin,.013,0x6c492e,M.oak,5,.011);
   g.rod([pin[0],-.67,pin[2]],[pin[0]-.11*x,.204,pin[2]-.11*z],.039,C.dark,M.oak,6,.048);
  }
  if(j%2===0)g.rod(foot,[x*2.611,.304,z*2.611],.028,C.dark,M.oak,5);
  poles.push({B,L,join});
 }
 g.rod([0,-.02,0],crown,.088,C.dark,M.oak,9,.052);
 for(let j=0;j<N;j++){
  const A=poles[j],B=poles[(j+1)%N];
  const theta=TAU*(j+.5)/N,k=heat(theta),a=sin(theta),b=cos(theta);
  const s=r(.05,.196)+k*.26,t=r(-4,5);
  const ridge=(u)=>{
   const p=lerp3(A.L,B.L,u);
   p[1]-=s*sin(PI*u);return p;
  };
  const wall=(u,v)=>{
   let q=u;
   if(j===0||j===N-1){
    const pull=(1.-smooth(.47,.96,v))*(.67+.171*cos(v*9));
    q=mix(q,j===0?1:0,pull);
   }
   const p=lerp3(lerp3(A.B,B.B,q),ridge(q),v);
   const slack=sin(PI*u)*sin(PI*v);
   const fold=.046*sin(17.11*u+t+.74*sin(6*v))+.022*cos(34.*u+7.*v);
   const drape=(-.117+.123*k+.084*cos(u*6.03+4.78*v+t)+fold)*slack;
   return [p[0]+a*drape,p[1]+.041*slack*sin(29*v+7*u),p[2]+b*drape];
  };
  const roof=(u,v)=>{
   const p=ridge(u),mid=lerp3(A.join,B.join,u),tip=lerp3(mid,crown,.994);
   const end=v<.737?lerp3(p,mid,v/.737):lerp3(mid,tip,(v-.737)/.263);
   const loose=sin(u*PI)*sin(v*PI);
   const depth=loose*(-.131-.127*k+.036*sin(19.687*u+t)+.022*cos(34.*u+7.*v));
   return [end[0]+a*depth,end[1]+depth-.124*sin(PI*v),end[2]+b*depth];
  };
  const burn=.132+.647*k+.214*r();
  const holes=[],roofHoles=[];
  if(k>.421){
   holes.push([.51,.529,.25+.32*k,.27+.149*k,r(-.24,.35)]);
   roofHoles.push([.51,.539,.271+.271*k,.341+.224*k,r(-.34,.31)]);
  }else if(r()<.61||j===6||j===8){
   holes.push([r(.313,.671),r(.44,.73),r(.142,.33),r(.111,.242),r(-.47,.539)]);
  }
  for(let i=0;i<5;i++){
   holes.push([r(.084,.941),r(.378,1.),r(.034,.116),r(.018,.073),r(-.684,.694)]);
   roofHoles.push([r(.13,.871),r(.046,.933),r(.063,.177),r(.041,.202),r(-.321,.427)]);
  }
  if(close){
   if(j===5)holes.splice(0,2,[.692,.523,.144,.39,-.25]);
   if(j===6)holes.splice(0,2,[.487,.552,.561,.291,-.911]);
   if(j===7)holes.splice(0,3,[.453,.366,.283,.125,1.21]);
   if(j===8)holes.splice(0,2,[.441,.679,.408,.349,1.21]);
   if(j===9)holes.splice(0,3);
  }
  const dye=r(.629,.957);
  const near=close&&j>=3&&j<=10;
  perforate(g,wall,holes,near?34:10,near?74:22,r.int(1,93556),burn,dye);
  perforate(g,roof,roofHoles,near?24:9,near?56:17,r.int(1,93556),burn+.089,dye*.827,true);
  // Rolled edge and broken, hanging laces.
  for(let i=0;i<9;i++){
   const A=ridge(i/9),B=ridge((i+1)/9);
   if(k<.423||r()>.45)g.rod(A,B,.017,0x60422d,M.charcoal,5,.016,false);
   if(r()<.209){
    const end=lerp3(A,B,.336);
    end[1]-=r(.077,.314);
    g.rod(A,end,r(.003,.011),0x8f5a3e,M.charcoal,4,.003);
   }
  }
 }
}

export const smoulderVertex=`
 if(abs(pigment.a*255.-38.)<.1){
  float phase=time*.07853981634;
  float edge=color.r*color.r;
  float wind=.022*sin(72.*phase+p.x*2.074+p.z*4.317-p.y*6.1)+.011*cos(144.*phase-9.17*p.y+p.x);
  p+=edge*wind*vec3(1.,.37,.196);
 }
`;

export const smoulderSurface=`
 if(mat==38){
  vec2 q=vec2(.361*p.x+.548*p.z,p.y+.243*p.x);
  vec4 field=cloud(q*.519);
  vec4 soot=cloud(tex*vec2(.893,.649)+field.ba*.186);
  vec4 fly=cloud(tex*vec2(8.137,4.281)+soot.bg*.196);
  float heat=baseTint.g,edge=baseTint.r;
  float sootiness=smoothstep(.342,.911,heat+.37*field.b+.177*soot.r+.142*edge);
  float burnt=smoothstep(.754,.99,edge+.233*(fly.r-.53)+.18*(soot.b-.5));
  float seam=1.-smoothstep(.002,.03,min(tex.x,1.-tex.x));
  vec3 linen=vec3(.69,.578,.423)*baseTint.b;
  rgb=mix(linen,vec3(.103,.075,.064),sootiness)*(.624+.583*soot.b)*(1.-.288*seam);
  rough=.886;
  float cycle=time*.07853981634;
  float pulse=.827+.127*sin(69.*cycle+field.g*6.-2.3*p.y)+.117*sin(126.*cycle-p.y*5.43+p.z);
  float fibre=1.-smoothstep(.004,.056,abs(fly.b+.281*soot.g-.626));
  float hot=smoothstep(.416,.892,.571*soot.b+.377*field.g+.323*fly.r-.137+heat*.293);
  float blaze=pulse*(burnt*.57+burnt*hot*.807+edge*fibre*.196)*hot;
  float thin=(1.-sootiness)*(.131+.71*soot.b)*(.274+.526*field.b);
  emit+=vec3(.183,.045,.016)*pulse*thin*baseTint.b;
  emit+=vec3(4.57*blaze,.953*blaze*blaze,.132*blaze*blaze*blaze);
 }
`;


export function tornStandard(g,seed){
 const r=random(seed);
 const holes=[[.538,.034,.694,.42,.033]];
 for(let j=0;j<11;j++)holes.push([r(0,1),r(.264,.88),r(.041,.139),r(.061,.292),r(-.237,.337)]);
 const hanging=(u,v)=>[u*2.-1,9.74+2.87*v,2.3+(1.-v)*(.217+.173*cos(u*21.+v*5.3))];
 perforate(g,hanging,holes,26,25,seed,.794,.839);
}

// Hot wood cracks along the growth rings before it splits across them.
// Keep the contact patch fixed to the timber. Wind modulates its radiance
// without moving the cracks. Other hearths only have live charcoal on the bed.
export const scorchedWood=`
 if(mat==37||mat==100){
   vec2 face=vec2(p.x+.574*p.z,p.y+.281*p.z-.292*p.x);
   vec4 carbon=cloud(face*.216);
   vec4 ash=cloud(face*.644+.082*carbon.ga);
   vec4 cut=cloud(tex*vec2(6.41,1.17)+.039*ash.rg);
   vec4 fibre=cloud(tex*vec2(26.91,4.27)+.047*cut.rg);
   float distance2=4.;
   if(mat==100){
     for(int j=0;j<3;j++){
       vec3 v=(p-pyres[j].xyz)*pyres[j].w;
       v.y=(v.y-.32)*(v.y<.32?1.78:.86);
       distance2=min(distance2,dot(v,v));
     }
   }
   float coal=mat==37?smoothstep(.535,.809,baseTint.r):0.;
   float bed=mat==37?.16+.8*coal:1.-smoothstep(.009,.317,distance2);
   float stain=mat==37?.898:smoothstep(.097,.71,1.-distance2+.418*(carbon.b-.5)+.37*(ash.r-.5));
   float pulse=.874+.097*sin(3.61283155*time+6.37*ash.r-p.y*5.4)
                       +.053*sin(7.1471233*time+11.17*carbon.b+p.x);
   float along=1.-smoothstep(.004,.032,abs(cut.b+.142*fibre.a-.58));
   float crossGrain=1.-smoothstep(.007,.038,abs(ash.g+.218*fibre.b-.594));
   float thin=max(along,.85*crossGrain);
   float cracks=thin*(.617+.697*fibre.g);
   float flare=smoothstep(.477,.964,bed+.52*(ash.b-.5)+.33*(cut.a-.5)+.24*(fibre.r-.5));
   float core=smoothstep(.62,.83,.68*ash.r+.32*cut.b+.226*(fibre.a-.5));
   float heat=pulse*(flare*(.002+.362*cracks+.124*core)+coal*(.112+.472*cracks));
   float flake=smoothstep(.535,.894,.61*cut.g+.46*ash.b+.233*(fibre.r-.5));
   vec3 crust=mix(vec3(.105,.078,.062),vec3(.314,.281,.266),flake);
   rgb=mix(rgb,crust*(.737+.414*cut.r),stain);
   n=normalize(mix(n,perturb(N,(cut.rg-.5)*1.54+(fibre.rg-.5)*.99,dx,dy,tx,ty),.583*stain));
   rough=mix(rough,.657+.281*cut.g,stain);
   microAO*=1.-.314*stain*thin;
   emit+=vec3(3.41,.126+.681*heat,.093*heat*heat)*heat;
 }
`;
