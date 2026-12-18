import {C,M} from './mesh.js';
import {PI,TAU,sin,cos,random,hash,unit,tint} from './math.js';

// Keep a continuous grain direction along the bark, including across the
// irregular broken ends. Short cracks in the end grain follow the split.
function billet(g,l,r,seed){
 const n=29,m=16,ends=[[],[]];
 g.room((m+1)*(n+1));
 for(let j=0;j<=m;j++){
  const t=j/m,s=t*2-1;
  for(let i=0;i<=n;i++){
   const k=i%n,a=TAU*k/n,b=cos(a),c=sin(a);
   const knurl=hash(k,1,seed),wear=hash(k,j,seed);
   const d=r*(.925+.112*knurl+.094*sin(2*a+.5*t+seed)+.058*cos(3*a-seed)+.053*wear-.033*s);
   const x=s*l*.5+.017*sin(a*3+t+seed)+s**9*(.066*hash(k,j+25,seed)-.033);
   const point=[x,b*d+.012*cos(5*t+seed),c*d+.022*sin(3*t+seed)];
   if(j===0||j===m)ends[+(j>0)].push(point);
   const u=g.vertex(point,unit([.062*wear,b+.39*c*(knurl-.5),c-.39*b*(knurl-.5)]),
    [x+seed,TAU*r*i/n+seed*.877],tint(0x55413a,.71+.45*knurl+.16*wear),M.firewood);
   if(i&&j){const v=u-n-2;g.indices.push(v,v+1,u,v,u,u-1)}
  }
 }
 for(let j=0;j<2;j++){
  const o=[(j-.5)*l,.009,.003],p=ends[j];
  for(let i=0;i<n;i++){
   const a=p[i+1-j],b=p[i+j];
   g.tri(o,a,b,tint(0x5b4435,.76+hash(i,32,seed)*.43),M.sawn,[[0,0],a.slice(1),b.slice(1)]);
  }
 }
}
export function andirons(g){
 const rand=random(7132);
 g.bevel(0,.192,.662,1.84,.057,.721,0x332522,M.charcoal,.021);
 for(let i=0;i<192;i++){
  const x=rand(-1.079,1.079),z=rand(.29,1.207),s=rand(.016,.094);
  const live=Math.abs(x)<.874&&z<1.063;
  const h=live?rand(.192,.235):.175;
  const c=live?tint(0xf77a4d,rand(.28,1.115)):tint(0x7a6c64,rand(.64,1.12));
  g.tilt(x,h,z,rand(-.43,.43),rand(-.45,.45),()=>{
   g.ball(0,0,0,s*(live?1:.62),s*.43,s*rand(.4,.92),c,live?M.cinder:M.rock,5,3);
  });
 }
 for(let sign of [-1,1]){
  const x=sign*.568;
  g.bevel(x,.279,.714,.052,.056,.796,C.iron,M.wrought,.008);
  for(const z of [.401,1.076]){
   for(const dir of [-1,1])g.rod([x,.281,z],[x+dir*.073,.178,z+dir*.014],.023,C.iron,M.wrought,8,.016);
  }
  g.rod([x,.264,1.074],[x,.59,1.082],.028,C.iron,M.wrought,11,.017);
  for(const y of [.328,.356,.566])g.cyl(x,y,1.078,.03,.033,.016,0x706259,M.wrought,12);
  let old=[x,.58,1.082];
  for(let j=1;j<=21;j++){
   const a=j/21*PI*1.76,r=.087-.047*(j/21)**2;
   const next=[x+sign*(.087-r*cos(a)),.58+r*sin(a),1.082+.014*sin(a)];
   g.rod(old,next,.018-.00038*j,C.iron,M.wrought,8,.018-.00038*(j+1),false);old=next;
  }
  g.ball(...old,.017,.017,.017,C.iron,M.wrought,9,6);
 }
 g.at(.018,.418,.517,.016,()=>billet(g,1.769,.12,12));
 g.at(-.066,.424,.839,-.048,()=>billet(g,1.62,.129,13));
 g.at(.013,.574,.673,.087,()=>billet(g,1.381,.105,14));
}

export const emberSurface=`
 #if !defined(PEOPLE) && !defined(GROVE)
 if(mat==95){
  vec4 coal=cloud(tex*vec2(.819,1.371)),split=cloud(tex*vec2(2.173,8.107)+.116*coal.rg);
  vec4 ash=cloud(tex*vec2(17.52,29.29)+.143*split.rg);
  float furrow=abs(split.r+.134*ash.g-.568);
  float along=1.-smoothstep(.006,.049,furrow);
  float across=(1.-smoothstep(.004,.041,abs(coal.g+.081*ash.r-.53)))*smoothstep(.33,.67,split.b);
  float hot=smoothstep(.306,.725,.508*coal.b+.35*split.b+.142*ash.g-.147*N.y);
  float flare=(along+.78*across+.045)*hot*(.92+.08*sin(3.2986723*time+coal.b*5.));
  float flake=smoothstep(.449,.763,.485*split.a+.315*ash.g+.20*coal.g);
  rgb=mix(rgb*.493,vec3(.53,.491,.472),flake)*(1.-.418*along);
  n=perturb(N,(split.rg-.5)*.84+(ash.rg-.5)*.694,dx,dy,tx,ty);
  rough=.907;
  if(tex.x<0.){
   float line=smoothstep(.332,.607,ash.b+.13*split.b);
   float pits=smoothstep(.382,.71,coal.b-.164*N.y+.311*ash.r);
   float ember=smoothstep(.522,.848,split.b+.213*ash.g);
   flare+=line*pits*(.252+.308*ember)+.073*along;
   // Ash insulates the outside. Its edges can smoulder, while exposed
   // fibres in the fissures give much brighter, brief points of heat.
   rgb=mix(rgb*.273,vec3(.163,.141,.116),smoothstep(.617,.921,flake));
   microAO=.497+.242*line;
   flare*=.746+.137*sin(time*7.3042029+9.78*ash.g);
  }
  emit+=vec3(4.43*flare,.768*flare*flare,.079*flare*flare*flare);
 }
 #endif`;

