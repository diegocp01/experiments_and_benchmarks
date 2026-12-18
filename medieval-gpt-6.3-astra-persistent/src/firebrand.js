import {M,C} from './mesh.js';
import {TAU,PI,sin,cos,random,tint} from './math.js';
import {barRadius} from './palm.js';

// Pitch-bound splints burn inside a small wrought cage. The ash and
// hot seams are rooted in the head of the torch, even on the stairs.
export const wick=.763;
export function firebrand(g,rich){
 const n=rich?27:9;
 const band=(y,r,size,col,mat=M.wrought)=>{
  g.tilt(0,y,0,PI/2,0,()=>g.torus(0,0,0,r,size,col,mat,n,6));
 };
 g.mark(14);
 g.cyl(0,.181,0,barRadius,barRadius,.829,0xa46835,M.oak,n);
 const dark=0x462e21,gun=0x534b45,steel=0x807369,wire=0xb78a4c;
 g.cyl(0,-.223,0,.023,.025,.054,gun,M.wrought,n);
 g.cyl(0,.549,0,.025,.033,.103,gun,M.wrought,n);
 g.cyl(0,.603,0,.036,.057,.05,steel,M.wrought,n);
 g.cyl(0,.628,0,.057,.059,.02,gun,M.wrought,n);
 g.cyl(0,.711,0,.076,.077,.023,gun,M.wrought,n,false);
 if(rich){
  for(const y of [-.202,.503,.581,.593])band(y,y<0?.024:y<.51?.026:.033,.0027,wire,M.iron);
  for(const [h,r] of [[.62,.054],[.638,.061],[.699,.076],[.725,.078]])band(h,r,.0037,steel);
  for(let s of [-1,1]){
   // The leather binding leaves the central portion bare for the palm.
   for(let j=0;j<5;j++){
    const y=s*(.071+.0091*j);
    g.cyl(0,y,0,.0235,.0247,.0096,tint(dark,.86+.18*cos(7.*j)),M.leather,19);
   }
  }
 }
 const r=random(84264);
 for(let k=0;k<7;k++){
  const a=k*TAU/7;
  g.at(0,0,0,a,()=>{
   const top=.763+r(-.004,.013);
   const p=[0,.627,.054],q=[0,.705,.073],end=[0,top,.078];
   if(rich){
    g.beam(p,q,.017,.008,steel,M.wrought);
    g.beam(q,end,.016,.008,gun,M.wrought);
    g.ball(...end,.008,.012,.0059,steel,M.wrought,9,6);
    g.ball(0,.711,.081,.00547,.00547,.0034,wire,M.gold,10,6);
    g.ball(0,.629,.058,.0047,.0047,.0041,wire,M.gold,9,5);
   }else g.rod(p,end,.0078,gun,M.wrought,5);
  });
 }
 const splints=rich?17:7;
 for(let j=0;j<splints;j++){
  const a=j*2.39996,distance=Math.sqrt(j/splints);
  const length=.656+r(.091,.152)-.009*distance;
  const width=rich?r(.013,.018):.027;
  const shade=r(.76,1.17);
  g.at(0,0,0,a,()=>{
   const rows=rich?11:4,count=rich?8:5;
   const start=g.count;
   for(let k=0;k<=rows;k++){
    const f=k/rows,cap=k===rows;
    const d=cap?.00021:width*(.891+.102*cos(k*.917+a));
    const y=.633+(length-.633)*f;
    const x=.0071*f*sin(3.*a);
    for(let i=0;i<=count;i++){
     const u=TAU*i/count;
     const height=y+f*(.0074*sin(u*3+a)+.0032*cos(2.*u-k));
     const z=distance*(.026+.034*f);
     const scale=d*(.893+.141*cos(3*u+a)+.079*cos(8*f+u));
     const P=[x+scale*sin(u),height,z+scale*cos(u)];
     const N=cap?[0,1,0]:[sin(u),-.109,cos(u)];
     const hue=tint(0xdd4820,shade*(.677+.281*f+.069*cos(u)));
     const v=g.vertex(P,N,[.113*j+i/count*width*TAU,y],hue,M.pitch);
     if(i&&k)g.indices.push(v-count-2,v-count-1,v,v-count-2,v,v-1);
    }
   }
   for(let k=1;k<count-1;k++)g.indices.push(start+1+k,start+k,start);
  });
 }
 g.cyl(0,.663,0,.041,.051,.066,0xaf401b,M.pitch,n);
}

export const embers=`
 if(mat==111){
  vec4 bed=cloud(tex*5.1);
  vec4 bark=cloud(tex*vec2(45.,14.7)+.076*bed.rg);
  vec4 ash=cloud(tex*vec2(31.,44.)+.137*bark.ga);
  float height=smoothstep(.622,.816,tex.y);
  float hot=sat((baseTint.r-.274)*1.31+.62*(bed.z-.46)+.329*(ash.a-.5));
  float crack=1.-smoothstep(.009,.103,abs(bark.a+.143*(ash.g-.5)-.443));
  float flake=smoothstep(.539,.732,ash.r*.327+.284*bed.a+.389*bark.g);
  float charred=smoothstep(.47,.762,bark.r*.449+.561*bed.g);
  float glow=sat(.039+.247*hot+.412*height+.357*crack-.321*charred-.258*flake);
  glow*=1.+.126*sin(cycle*113.+5.34*bed.b)+.089*cos(cycle*171.+bark.b*7.12);
  emit=vec3(3.95*glow*glow,.703*pow(glow,3.4),.067*pow(glow,5.2));
  base=vec3(.021,.017,.013)*(.519+ash.g+.81*flake);
  n=perturb(N,(bark.gr-.5)*.737+(ash.rb-.5)*.567,dx,dy,tx,ty);
  rough=.864;
  microAO=.566+.267*ash.r;
 }
`;

