import {M} from './mesh.js';
import {PI,TAU,cos,sin,tint,mix,sub,cross,unit,add,mul,smooth,random} from './math.js';
import {strand} from './groom.js';

// Sections from the lower lip to the nasal bridge in the frame of the
// face. The cheeks bulge on either side of a narrow, mobile upper lip.
const rings=[
 [-.123,.001,.001,.014],[-.121,.029,.017,.012],[-.116,.048,.029,.009],
 [-.107,.059,.038,.006],[-.098,.064,.046,.005],[-.089,.068,.049,.007],
 [-.083,.069,.053,.009],[-.078,.068,.053,.007],[-.074,.071,.059,.008],
 [-.071,.074,.065,.009],[-.063,.078,.069,.011],[-.055,.081,.072,.011],
 [-.047,.084,.074,.012],[-.039,.087,.076,.012],[-.031,.089,.079,.011],
 [-.023,.091,.081,.01],[-.015,.091,.082,.008],[-.007,.091,.084,.005],
 [.001,.09,.085,.003],[.009,.089,.088,0],[.017,.087,.089,-.002],
 [.025,.085,.087,-.004],[.033,.084,.087,-.006],[.041,.083,.086,-.007],
 [.049,.081,.089,-.011],[.063,.078,.092,-.014],[.075,.077,.091,-.016],
 [.089,.076,.084,-.017],[.101,.074,.078,-.018],[.116,.062,.052,-.023],
 [.122,.044,.041,-.022]
];
function section(h){
 let i=1;
 while(i<rings.length-1&&rings[i][0]<h)i++;
 const a=rings[i-1],b=rings[i],t=(h-a[0])/(b[0]-a[0]);
 const pre=rings[Math.max(0,i-2)],post=rings[Math.min(i+1,rings.length-1)];
 return [1,2,3].map(j=>{
  const x=(b[j]-pre[j])/(b[0]-pre[0]),y=(post[j]-a[j])/(post[0]-a[0]);
  return mix(a[j],b[j],t*t*(3-2*t))+(b[0]-a[0])*t*(1-t)*((1-t)*x-t*y);
 });
}
function sample(angle,h){
 const [w,r,z]=section(h);
 const s=sin(angle),c=cos(angle),u=Math.abs(angle);
 // The inlet is a raised comma with a folded upper rim. Pull its inner
 // wall back into the head instead of painting a black spot on the skin.
 const v=(h+.003-.009*cos(angle*4.931))/.0323;
 const q=(u-.788+.104*v+.048*v*v)/.278;
 const d=Math.hypot(q*(1+.149*v),v);
 const band=1.-smooth(.12,.469,Math.abs(d-.971));
 const hole=1.-smooth(.482,1.003,d);
 const edge=.0067*band-.0229*hole;
 const crease=h+.078-.016*(1.-c);
 const lip=1-smooth(.001,.005,Math.abs(crease));
 const mouth=lip*(1-smooth(1.281,1.944,u));
 const philtrum=(1-smooth(.017,.102,u))*(1-smooth(-.046,-.014,h));
 const bump=edge-.0042*mouth-.00167*philtrum;
 const tone=(1.-.93*hole)*(1.-.728*mouth)*(1.+.147*band-.234*philtrum);
 return {p:[(w+bump)*s,h+.0083*(1-smooth(-.121,-.079,h)),z+(r+bump)*c],tone};
}
export function muzzle(g,ride){
 const rng=random(824956);
 g.mark(2);
 g.tilt(0,-.27,.344,-.607,0,()=>{
  const n=ride?54:112,refine=ride?1:3;
  const count=1+(rings.length-1)*refine;
  g.room((n+1)*count);
  const step=i=>{
   const a=i/n-.5;
   return a*TAU-.553*sin(a*5.967)*cos(PI*a);
  };
  for(let j=0;j<count;j++){
   const k0=Math.floor(j/refine);
   const h=mix(rings[k0][0],rings[Math.min(k0+1,rings.length-1)][0],j/refine-k0);
   for(let i=0;i<=n;i++){
    const a=step(i),{p,tone}=sample(a,h);
    const u=sub(sample(a+.01,h).p,sample(a-.01,h).p);
    const v=sub(sample(a,h+.0012).p,sample(a,h-.0012).p);
    const normal=unit(cross(u,v));
    const k=g.vertex(p,normal,[a*.087,h],tint(0xa19a98,tone),M.muzzle);
    if(i&&j)g.indices.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
   }
  }
  // Fit the leather to the actual bridge. The inner face follows the
  // same surface as the horse. Turn the edges under and stitch each side.
  const strap=(a,h,pad)=>{
   const {p}=sample(a,h);
   const q=unit([sin(a),.031,cos(a)]);
   return add(p,mul(q,pad));
  };
  const m=ride?32:72;
  const edge=[[.049,.0004],[.049,.0046],[.051,.0073],[.056,.0074],[.066,.0076],[.073,.0072],[.075,.0052],[.075,-.0011]];
  for(let i=0;i<=m;i++){
   const a=i*TAU/m-PI;
   for(let j=0;j<edge.length;j++){
    const [h,d]=edge[j],p=strap(a,h,d);
    const N=unit(cross(sub(strap(a+.003,h,d),strap(a-.003,h,d)),
      sub(strap(a,...edge[Math.min(edge.length-1,j+1)]),strap(a,...edge[Math.max(0,j-1)]))));
    const k=g.vertex(p,N,[i*.53/m,h],j===1||j===6?0x6d4730:0x3c251a,M.leather);
    if(j&&i)g.indices.push(k-9,k-1,k,k-9,k,k-8);
   }
  }
  if(!ride)for(let h of [.053,.071]){
   for(let i=-21;i<=21;i++){
    const a=i*.0731;
    g.rod(strap(a,h,.0078),strap(a+.046,h,.0078),.00057,0xad8660,M.cloth,4,.00049,false);
   }
  }
  for(let s of [-1,1]){
   for(let i=0;i<(ride?13:93);i++){
    const h=rng(-.092,-.04),a=rng(.21,1.934)*s;
    const p=sample(a,h).p;
    const v=[sin(a),rng(-.844,.136),cos(a)];
    const len=rng(.003,.021),tail=rng(.002,.009);
    const colour=rng()<.38?0xa49a89:0x47342c;
    strand(g,t=>add(add(p,mul(v,t*len)),[0,-tail*t*t,0]),[.12,1,.209],
      rng(.00017,.00044),colour,i+5,3);
   }
  }
 });
}

// A convex cornea seen through an almond-shaped opening. The eyelid has
// both thickness and a pigmented waterline. UVs in aperture coordinates
// remain independent of the light direction.
export function horseEye(g,s,ride){
 const eye=[s*(s<0?.107:.105),-.002,.202];
 g.mark(2);
 g.at(...eye,s*.912,()=>{
  const n=ride?25:35,m=ride?9:13;
  const point=(x,y)=>{
   const f=Math.sqrt(Math.max(.00001,1-x*x));
   const Y=y*f*(.0159+.0023*y);
   return [.0277*x,Y-.0036*x*s,.0038+.0128*Math.sqrt(Math.max(.00001,1.-.968*x*x-.639*(Y/.018)**2))];
  };
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
   const x=2*i/n-1,y=2*j/m-1;
   let p=point(x,y);
   const N=unit([.718*x,1.183*y,.877]);
   const k=g.vertex(p,N,[x,y],0xffffff,M.cornea);
   if(i&&j)g.indices.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
  }
  g.mark(2,3);
  for(let top of [-1,1]){
   const lid=(x,f)=>{
    const p=point(x,top);
    const taper=.521+.479*(1-x*x);
    // Follow the underside of the globe all the way into the socket.
    // The lateral corner is deeper on the far side of the skull.
    const depth=(top>0?.0146:.0257)+.0031*x*s;
    const roll=.00274*sin(f*PI*1.2);
    return [p[0]*(1+.331*f),p[1]+top*f*(top>0?.0133:.0174)*taper,p[2]+roll-f*f*depth];
   };
   for(let i=0;i<=n;i++)for(let j=0;j<=5;j++){
    const x=2*i/n-1,t=j/5,p=lid(x,t);
    const N=unit(mul(cross(sub(lid(x+.002,t),lid(x-.002,t)),sub(lid(x,t+.016),lid(x,t-.016))),top));
    const k=g.vertex(p,N,[x,top*(t+.031)],tint(0xfbf5f1,.179+.703*smooth(.018,.928,t)),M.horseLid);
    if(i&&j)g.indices.push(k-7,k-1,k,k-7,k,k-6);
   }
  }
  g.mark(2);
  const r=random(3752);
  for(let i=0;i<(ride?12:51);i++){
   const x=r(-.947,.81),p=point(x,1);
   const d=r(.005,.012),start=g.uvs.length;
   strand(g,t=>[p[0]+d*x*t,p[1]+.0024+.81*d*t*t,p[2]+t*d],[0,.94,-.5],r(.00021,.00054),0x1f1613,i+7,3);
   const lid=2*(2+Math.round(100*Math.sqrt(1-x*x)));
   for(let j=start+1;j<g.uvs.length;j+=2)g.uvs[j]+=lid;
  }
 });
}

