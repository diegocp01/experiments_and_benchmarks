import {C,M} from './mesh.js';
import {PI,TAU,sin,cos,smooth,clamp,sub,cross,unit,hash,random,tint,lerp3,phase} from './math.js';

function piece(g,n,m,point,colour,material,metric=(u,v)=>[u,v]){
 g.room((n+1)*(m+1));
 const table=[];
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++)table.push(point(i/n,j/m));
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  const k=j*(n+1)+i;
  const u=sub(table[i===n?k:k+1],table[i?k-1:k]);
  const v=sub(table[j===m?k:k+n+1],table[j?k-n-1:k]);
  const idx=g.vertex(table[k],unit(cross(v,u)),metric(i/n,j/m),typeof colour==='function'?colour(i/n,j/m):colour,material);
  if(i&&j){const a=idx-n-2;g.indices.push(a,idx-1,a+1,idx-1,idx,a+1)}
 }
}
function seam(g,path,n,width,col,mat=M.cloth){
 let prev=path(0);
 for(let i=1;i<=n;i++){
  const q=path(i/n);
  g.rod(prev,q,width,col,mat,5,width,false);
  prev=q;
 }
}
const puff=(x,y)=>(1.-Math.pow(x,6))*(1.-Math.pow(y,6));
function pillow(g,x,y,z,w,h,d,seed,col,pressed=false){
 const point=(a,b,top=true)=>{
  const u=2*a-1,v=2*b-1;
  const t=clamp(puff(u,v));
  const margin=1.-Math.max(Math.abs(u),Math.abs(v));
  const roll=smooth(0,.05,margin)*(1.-smooth(.041,.387,margin));
  const folds=.078*cos(23*u+6*v+seed)+.071*sin(9*u-19*v+seed)+.061*cos(31*v+7*u);
  const crest=Math.pow(t,.427)*h*(1.+.048*sin(7*u-3*v)+.051*cos(4*v+seed)+roll*folds);
  const pleat=roll*.026*Math.sin(37*u+6*v+seed);
  const dip=pressed?.057*Math.exp(-8.24*u*u-2.613*v*v):0;
  let crease=0;
  if(pressed&&top){
   // Tension from the depressed centre travels towards the seam.
   // The fold has a narrow valley and broader, softer shoulders.
   const X=u+.048,Z=v-.096;
   const r=Math.hypot(X,.62*Z),a=Math.atan2(.62*Z,X);
   const fan=14*a+1.247*Math.sin(6.*a+seed)+r*5.127+.49*sin(21*r+8*a);
   const line=.5+.5*sin(fan);
   const ripple=.0041*sin(26*X+9*Z)+.00312*sin(41*X-21*Z+seed);
   const wave=.43+.291*cos(11*a-4*r+seed)+.153*sin(8*a+9*r);
   const deep=wave*(.0073-.022*line**3)+.00271*cos(fan*2+seed);
   crease=t*smooth(.144,.329,r)*(1.-smooth(.411,.813,r))*(ripple+deep);
  }
  return [x+w*u*(1.-.053*v*v+.014*sin(5*v+seed)+pleat*.34),
   y+.014*sin(4*u+2*v)+.012*cos(8*v+u)+.007*sin(11*u-2*v)+(top?crest-dip*t+crease:-crest),
   z+d*v*(1.-.081*u*u+.017*sin(7*u+seed)+pleat)];
 };
 const n=w>.7?24:pressed?109:41,m=n===24?35:pressed?64:25;
 // Light falls off under the occiput. Compress the ticking directly
 // beneath the head and keep the raised ridges lighter.
 const tone=(a,b)=>{
  const X=(2*a-.967)*w,Z=(2*b-1.086)*d;
  const turn=.11*sin(4*Z+seed);
  const r=Math.hypot((X-turn*Z)/.144,(Z-.297*X)/.186);
  return tint(col,.462+.526*smooth(.676,1.363,r));
 };
 piece(g,n,m,point,pressed?tone:col,M.cloth,(u,v)=>[u*2*w,v*2*d]);
 piece(g,n,m,(u,v)=>point(1-u,v,false),tint(col,.894),M.cloth,(u,v)=>[u*2*w,v*2*d]);
 for(const [a,b,c,e]of [[0,0,1,0],[1,0,1,1],[1,1,0,1],[0,1,0,0]]){
  seam(g,t=>point(a+(c-a)*t,b+(e-b)*t),n===24?17:29,.0042,0xc1ac83);
  if(pressed){
   const ridge=(t,inset=.035)=>point(inset+(1-2*inset)*(a+(c-a)*t),inset+(1-2*inset)*(b+(e-b)*t));
   for(const edge of [.047,.061])seam(g,t=>ridge(t,edge),87,.00173,0xbfaa83);
   const count=a===c?64:116;
   for(let k=0;k<count;k++){
    g.rod(ridge((k+.18)/count,.047),ridge((k+.88)/count,.061),.00106,0xcab18c,M.cloth,4);
   }
  }
 }
}
export function cot(g,x,y,z,sheet,side){
 const occupied=(x< -5)===(side===-1);
 const seed=TAU*hash(Math.floor(304*x),Math.floor(161*z),55);
 g.at(x,y,z,side===1?0:PI,()=>{
  for(let i=0;i<6;i++){
   const X=(i-2.5)*.243;
   g.timber(X,.439,0,.231,.074,2.386,tint(C.oak,.76+.24*sin(seed+i)),.009);
  }
  for(let s of [-1,1]){
   g.timber(s*.689,.312,0,.131,.274,2.372,0x795033,.014);
   g.timber(s*.713,.437,0,.102,.055,2.368,C.dark,.009);
   g.timber(0,.362,s*1.157,1.497,.237,.119,0x73462e,.017);
   for(let d of [-1,1]){
    const h=d===-1?1.468:.876;
    g.at(s*.726,0,d*1.17,0,()=>{
     g.timber(0,.257,0,.146,.513,.158,C.dark,.011);
     const rows=[[.44,.079],[.47,.11],[.514,.104],[.532,.081],[h-.174,.072],[h-.147,.096],[h-.108,.093],[h-.075,.055],[h-.043,.089],[h,.081]];
     for(let j=1;j<rows.length;j++){
      const [a,u]=rows[j-1],[b,v]=rows[j];
      g.cyl(0,(a+b)/2,0,u,v,b-a,j===3||j===6?0xb78548:0x71462b,j===3||j===6?M.wrought:M.oak,17,false);
     }
     g.ball(0,h+.041,0,.088,.104,.088,0x84522c,M.oak,18,10);
     g.cyl(0,h+.129,0,.058,.036,.027,0xbb8e55,M.wrought,16);
     g.ball(0,h+.157,0,.028,.033,.028,C.brass,M.gold,10,6);
     for(let H of [.296,.413])g.ball(.073*s,H,0,.014,.019,.018,0xb37c38,M.wrought,7,5);
    });
   }
  }
  // Stiles, recessed planks, a moulded arch and a pierced cinquefoil.
  for(let i=-4;i<=4;i++){
   const h=1.36-.168*(i*.25)**2;
   g.timber(i*.157,(.46+h)/2,-1.171,.156,h-.46,.074,tint(0x765037,.79+.327*hash(i,12)),.0058);
   if(i%2===0)g.timber(i*.157,.949,-1.124,.032,.49,.041,0x503624,.007);
  }
  for(let h of [.631,1.121])g.timber(0,h,-1.119,1.387,.077,.082,C.dark,.012);
  for(let j=0;j<13;j++){
   const p=k=>{const a=k/13*2-1;return [a*.723,1.371-.171*a*a,-1.157]};
   g.joinery(p(j),p(j+1),.136,.076,0x754425,.011);
  }
  for(let s=-1;s<=1;s++){
   const h=1.226-.044*s*s;
   g.at(.393*s,h,-1.122,0,()=>{
    g.torus(0,0,0,.081,.012,0x8b643b,M.oak,18,5);
    for(let i=0;i<5;i++)g.torus(.039*sin(i*TAU/5),.039*cos(i*TAU/5),.006,.027,.0075,0xb58441,M.wrought,12,5);
    g.ball(0,0,.012,.024,.023,.009,C.brass,M.gold,10,5);
   });
  }
  pillow(g,0,.579,0,.754,.129,1.186,seed,0xcbb591);
  pillow(g,0,.768,-.842,.582,.113,.304,seed,0xe7dabc,occupied);
  if(!occupied){
   const resting=(u,v)=>{
    const w=(u-.5)*2;
    const s=Math.abs(w),drop=smooth(.722,1,s);
    const wrinkle=.014*sin(34*u+6*v+seed)+.009*cos(14*v-11*u)+.011*sin(8*u+38*v);
    return [.994*w*(1.-drop*.184),.735+wrinkle*(1.+drop)-.371*drop+.046*sin(u*PI)-.16*smooth(.952,1.,v),
     -.489+1.758*v+.022*sin(14*u+v)+.009*sin(42*u)];
   };
   piece(g,47,46,resting,sheet,M.linen,(u,v)=>[u,v]);
   piece(g,47,11,(u,v)=>{
    const p=resting(u,v*.13);
    p[1]+=.006+.027*sin(v*PI);p[2]-=.023*(1-v);
    return p;
   },0xd3bf98,M.cloth,(u,v)=>[u*2,v*.249]);
   seam(g,u=>resting(u,0),48,.015,0xc2ab77);
  }
 },.964);
}
export function coverPoint(i,j){
 const u=i/36-.5,v=j/44;
 const peak=(x,c,r)=>Math.exp(-(((x-c)/r)**2));
 const hem=.011*sin(39*u+2.1*v)+.0075*sin(49*v+47*u);
 const shoulders=.066*peak(v,.09,.19)*peak(u,0,.281);
 const knees=.045*peak(v,.606,.138)*peak(u,0,.23);
 const feet=.147*peak(v,.887,.124)*(peak(u,.082,.092)+peak(u,-.082,.087));
 const middle=.292*peak(u,0,.317)*(1-.278*v);
 const end=.114*v**27;
 const x=u*1.54,z=-.523+1.615*v+.022*sin(15*u+2*v)+.085*peak(u,0,.131)*(1-v)**9;
 const folds=.0074*cos(77*u-17*v)+.0068*sin(41*u+v*8.571+2*cos(16*v+7*u))+.0041*cos(55*v-15*u);
 return [x,.84+middle+shoulders+knees+feet+hem+folds-.223*(2*u)**10-end,z];
}
export function blanket(g,x,y,z,a,col){
 g.at(x,y,z,a,()=>{
  const skin=(u,v)=>coverPoint(u*36,v*44);
  piece(g,72,88,skin,col,M.quilt);
  for(let s of [0,1]){
   piece(g,9,57,(u,v)=>{
    const q=skin(s,v);
    q[0]+=(2*s-1)*(.022*sin(u*PI)+.014*sin(v*49+u*3.52)*u);
    q[1]-=.268*u-.053*u*sin(v*7+3*s)+.018*u*cos(v*43);
    return q;
   },col,M.quilt,(u,v)=>[.241*u,v]);
  }
  const hem=(u,v)=>{
   const p=skin(u,0);
   p[1]+=.015*Math.sin(v*TAU)-.109*v*v+.0027*cos(31*u+v);
   p[2]-=.039*sin(PI*v)+.009*v;
   return p;
  };
  piece(g,67,11,hem,0xbcae8c,M.quiltEdge,(u,v)=>[u*1.61,v*.12]);
  for(let j of [0,.091,.216])seam(g,t=>hem(t,j),52,.0043,j?0xcebfa2:0x725631,M.quiltEdge);
  const r=random(Math.round(-x*839));
  for(let j=0;j<46;j++){
   const u=(j+.5)/46,pa=skin(u,1);
   for(let i=0;i<3;i++){
    const q=r(.104,.167),s=r(.044,.098),dx=r(-.018,.018);
    seam(g,t=>[pa[0]+dx*t+.006*Math.sin(9*t+i),pa[1]-q*t,pa[2]+s*(2*t-t*t)],3,.0028,0xa77f4a);
   }
  }
 });
}

// The folds rise with the rib cage. The free edges are heavy, so the
// movement dies away at the sides of each bed and beyond the knees.
export function restingBreath(page,t){
 const a=phase(t);
 const f=a*(page?16:19)+(page?.468:-1.243)+.23*sin(3*a);
 return .844*sin(f)+.156*sin(2*f-.59);
}
export const nightLinen=`
  if(abs(pigment.a*255.-30.)<.1||abs(pigment.a*255.-112.)<.1){
   bool page=p.z>-2.;
   vec2 d=(p.xz-(page?vec2(-6.326,-.298):vec2(-3.496,-4.651)))*(page?-1.:1.);
   float a=time*.07853981634;
   float f=a*(page?16.:19.)+(page?.468:-1.243)+.23*sin(3.*a);
   float height=.017*(.844*sin(f)+.156*sin(2.*f-.59));
   vec2 q=(d-vec2(0.,-.237))/vec2(.326,.415);
   float rise=height*exp(-dot(q,q))*(1.-smoothstep(.46,.658,abs(d.x)));
   p.y+=rise;
   N=normalize(N+N.y*vec3(q.x*6.135,0.,q.y*4.819)*(page?-rise:rise));
  }
`;

