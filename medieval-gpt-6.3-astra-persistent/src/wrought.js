import {M,C} from './mesh.js';
import {tint,sin,cos,random,TAU,PI,mix,hash,unit,sub,cross} from './math.js';

const iron=0x564d43,band=0x6b5c4b,scale=0x392f29;
const bronze=0xa27a4d,brass=0xb48a58;

// Forged fire baskets hang from a brace or stand on an iron-shod oak
// shaft. The flame and its light are centred on the crown of the fuel.
export function basket(g,wall,d){
 const p=g.point(0,0,0),seed=Math.round(p[0]*83+p[1]*17+p[2]*91);
 const r=random(2879+seed),n=22;
 function roll(y,radius,wire,col=band,m=M.wrought){
  g.tilt(0,y,0,PI/2,0,()=>g.torus(0,0,0,radius,wire,col,m,n,6));
 }
 if(wall){
  g.bevel(0,-.42,-.45,.171,.418,.056,iron,M.wrought,.018,.17);
  for(let s of [-1,1]){
   g.ball(0,-.42+s*.154,-.42,.018,.018,.011,bronze,M.gold,7,4);
   g.beam([s*.024,-.613,-.42],[s*.024,-.318,-.041],.026,.026,scale,M.wrought);
  }
  g.beam([0,-.334,-.421],[0,-.321,.033],.049,.052,iron,M.wrought);
  g.ball(0,-.358,0,.061,.073,.061,iron,M.wrought,10,5);
 }else{
  g.cyl(0,-(d+.211)/2,0,.081,.068,d-.21,0x633c23,M.oak,13);
  g.cyl(0,-d+.084,0,.166,.128,.168,iron,M.wrought,12);
  g.cyl(0,-d+.198,0,.126,.092,.106,scale,M.wrought,12);
  for(let y of [-d+.26,-.397]){
   g.cyl(0,y,0,.091,.089,.064,band,M.wrought,14,false);
   roll(y+.021,.091,.0054,bronze,M.gold);
  }
  for(let j=0;j<5;j++){
   const a=j*TAU/5;
   g.beam([.081*sin(a),-.302,.081*cos(a)],[.068*sin(a),-.659,.068*cos(a)],.021,.022,scale,M.wrought);
  }
 }
 g.cyl(0,-.327,0,.083,.105,.066,scale,M.wrought,n);
 g.cyl(0,-.251,0,.102,.143,.102,iron,M.wrought,n);
 g.cyl(0,-.191,0,.143,.146,.039,band,M.wrought,n,false);
 roll(-.304,.105,.009,bronze,M.gold);
 roll(-.177,.147,.009);
 // The uprights splay outward. Both bands have a turned lip. Charred
 // ends continue through the opening, visible in the gaps in the fire.
 g.cyl(0,-.048,0,.18,.197,.058,band,M.wrought,n,false);
 roll(-.076,.183,.0063,scale);
 roll(-.02,.197,.0093,bronze,M.wrought);
 for(let i=0;i<8;i++){
  const a=i*TAU/8;
  g.at(0,0,0,a,()=>{
   const j=r(.005,.031);
   // Forged flat bar with a rolled tongue. The fold faces the
   // coals so the inside of the curl picks up the orange light.
   const form=[[-.202,.138,.026,.017],[-.174,.146,.024,.015],
    [-.073,.184,.022,.014],[-.021,.197,.022,.016],[.025,.207,.026,.018],
    [.039+j,.209,.027,.019],[.054+j,.206,.026,.018],[.063+j,.198,.025,.016],
    [.068+j,.189,.024,.015],[.067+j,.179,.023,.014],[.06+j,.172,.022,.014],
    [.051+j,.171,.02,.013],[.046+j,.177,.017,.014],[.047+j,.183,.014,.011]];
   const pos=(t,h)=>{
    const [y,z,w,v]=form[h],l=form[Math.max(h-1,0)],q=form[Math.min(h+1,form.length-1)];
    const N=unit([0,l[1]-q[1],q[0]-l[0]]);
    const shape=x=>Math.sign(x)*Math.pow(Math.abs(x),.551);
    const b=.5*v*shape(cos(t));
    return [w*.5*shape(sin(t)),y+N[1]*b,z+N[2]*b];
   };
   g.room(form.length*9);
   for(let h=0;h<form.length;h++)for(let k=0;k<=8;k++){
    const t=k*TAU/8;
    const N=unit(cross(sub(pos(t+.077,h),pos(t-.077,h)),sub(pos(t,Math.min(h+1,form.length-1)),pos(t,Math.max(0,h-1)))));
    const u=g.vertex(pos(t,h),N,[k*.011,form[h][0]+.007*h],h<6?iron:band,M.wrought);
    if(k&&h)g.indices.push(u-10,u-9,u,u-10,u,u-1);
   }
   g.ball(0,.047+j,.182,.008,.006,.007,band,M.wrought,9,4);
   g.ball(0,-.049,.196,.013,.013,.009,i%2===0?bronze:brass,M.gold,10,6);
   g.ball(0,-.19,.153,.009,.009,.005,iron,M.wrought,5,3);
  });
 }
 // A bed of embers under blackened oak. Break up the top of each
 // stick, turn bark under the broken end and cut down into a dark
 // centre. Give the wood its own coordinates for longitudinal checking.
 g.cyl(0,-.183,0,.118,.131,.061,0x73301b,M.cinder,15);
 // Lump charcoal packs the gaps between the slats. The uneven ash
 // crust is cooler on top, with incandescent cracks around the base.
 for(let j=0;j<38;j++){
  const N=j<18?18:j<31?13:7;
  const a=TAU*j/N+r(-.062,.062),d=j<18?r(.106,.117):j<31?r(.117,.132):r(.107,.126);
  const x=d*sin(a),y=(j<18?-.142:j<31?-.098:-.057)+r(-.008,.009),z=d*cos(a);
  const w=r(.028,.042),h=r(.021,.032);
  const n=6;
  const tint0=tint(0xe16c39,r(.619,.974));
  g.room(4*(n+1));
  for(let k=0;k<4;k++)for(let l=0;l<=n;l++){
   const b=TAU*l/n+.131*k,a1=.21+.081*k+hash(seed+j,l%n,858)*.19;
   const u=sin(b),v=cos(b),s=[.269,.96,.87,.271][k]*(.815+hash(j,l%n,seed)*.344);
   const p=[x+w*(u*s+v*.136),y+h*([-1,-.519,.317,.787][k]+a1-.373),z+w*.798*v*s];
   const q=g.vertex(p,unit([u*s,[-1,-.339,.43,.95][k],v*s]),[b*w,y+h*k/3],tint(tint0,.716+.344*hash(k,l%n,j)),M.cinder);
   if(k&&l)g.indices.push(q-8,q-7,q,q-8,q,q-1);
  }
  for(let k=0;k<2;k++){
   const o=g.count-7-k*21;
   for(let q=1;q<5;q++)g.indices.push(o,o+q+k,o+q+1-k);
  }
 }
 for(let i=0;i<9;i++){
  const a=i*TAU/9+r(-.119,.119),d=r(.088,.134);
  const tip=i%3?r(-.011,.046):r(.041,.071);
  const w=r(.033,.047),azimuth=a+r(-.48,.43);
  const n=11,L=6;
  const f=[0,.434,.814,.931,.989,1,1.011];
  const point=(j,h)=>{
   const k=(n+j)%n,t=f[h];
   const u=TAU*(k+.26*hash(i,k,22))/n+azimuth;
   const r=w*(.853+.267*hash(seed+i,k,41))*(1-.227*t)*[1,1.02,1,.989,.905,.676,.372][h];
   const center=mix(.051,d,t);
   const split=.0141*(hash(k,seed,366*i)-.5)*t**3;
   const rise=mix(-.167,tip,t)+split+r*.231*sin(u-azimuth)-.015*Math.max(0,h-4)**1.36;
   return [center*sin(a)+r*sin(u),rise,center*cos(a)+r*cos(u)];
  };
  const base=tint(0x634f45,r(.601,1.07));
  const st=(j,h)=>[-2-.337*i+f[h]*.241+j*.0001,TAU*w*j/n+.467*i];
  g.room((L+1)*(n+1));
  for(let h=0;h<=L;h++)for(let k=0;k<=n;k++){
   const tangent=sub(point(k+1,h),point(k-1,h));
   const along=sub(point(k,Math.min(L,h+1)),point(k,Math.max(0,h-1)));
   const N=unit(cross(tangent,along));
   const tone=tint(base,(h>4?.642:1)*(.697+.482*hash(k%n,i,388)));
   const u=g.vertex(point(k,h),N,st(k,h),tone,M.firewood);
   if(k&&h)g.indices.push(u-n-2,u-n-1,u,u-n-2,u,u-1);
  }
  const X=d*sin(a),Z=d*cos(a),O=[X,tip-.031,Z];
  for(let k=0;k<n;k++){
   g.tri(point(k,L),point(k+1,L),O,tint(0xc24518,.71+.226*hash(seed+i,k)),M.cinder);
  }
 }
 for(let j=0;j<16;j++){
  const a=r(0,TAU),u=r(.048,.138),w=r(.014,.031);
  g.ball(u*sin(a),r(-.109,.007),u*cos(a),w*1.21,w*.88,w,
    tint(0xed7c30,r(.597,1.)),M.cinder,7,4);
 }
}
