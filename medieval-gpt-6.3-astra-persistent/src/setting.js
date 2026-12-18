import {C,M} from './mesh.js';
import {place,wares} from './wares.js';
import {PI,TAU,cos,sin,hash,random,unit,sub,cross,tint,blend,mix,clamp,smooth} from './math.js';

// The handles and rims should still read in silhouette when the flame
// behind them is the brightest thing in frame.
export function turn(g,profile,n,col,mat,wave=null){
 g.room((n+1)*profile.length);
 for(let j=0;j<profile.length;j++){
  let [height,radius]=profile[j],last=profile[Math.max(0,j-1)],next=profile[Math.min(profile.length-1,j+1)];
  for(let i=0;i<=n;i++){
   const a=TAU*i/n,b=sin(a),d=cos(a);
   const [y,r]=wave?wave(a,height,radius,j):[height,radius];
   const normal=unit([(next[0]-last[0])*b,last[1]-next[1],(next[0]-last[0])*d]);
   const v=g.vertex([b*r,y,d*r],normal,[a*.084,y],col,mat);
   if(i&&j){const q=v-n-2;g.indices.push(q,q+1,v,q,v,v-1)}
  }
 }
}
export function edging(g,y,r,t,col,mat,n=24){
 g.tilt(0,y,0,PI*.5,0,()=>g.torus(0,0,0,r,t,col,mat,n,5));
}
export function goblet(g,x,y,z,s,col,hero=false){
 g.at(x,y,z,0,()=>{
  const elegant=!g.actor||hero,detail=hero?42:elegant?26:14;
  turn(g,[[0,.061],[.004,.07],[.011,.07],[.015,.059],[.022,.056],[.03,.024],[.042,.017],
   [.047,.016],[.052,.025],[.061,.026],[.069,.019],[.074,.014],[.091,.016],[.099,.038],
   [.105,.043],[.115,.061],[.139,.068],[.167,.072],[.204,.082],[.224,.091],[.232,.09],
   [.233,.085],[.197,.078],[.182,.072]],detail,col,M.wrought);
  edging(g,.232,.089,.0041,0xe8ba7a,M.gold,detail);
  edging(g,.192,.08,.0028,C.brass,M.gold,detail);
  edging(g,.104,.044,.0032,C.gold,M.gold,detail);
  edging(g,.014,.068,.0027,C.brass,M.gold,detail);
  const liquid=g.actor?.186:.205;
  g.cyl(0,liquid,0,g.actor?.073:.079,g.actor?.074:.08,.0036,0x440d17,M.wineglass,detail);
  if(elegant){
   for(let j=0;j<16;j++)g.at(0,0,0,j*TAU/16,()=>{
    g.tilt(0,.148,.069,.149,0,()=>{
     g.ball(0,0,0,.009,.034,.0037,j%2?0xba8747:0xc3955d,M.wrought,6,5);
     g.ball(0,.035,.002,.0031,.003,.0031,0xd6ac71,M.gold,5,4);
     if(j%4===1)g.ball(0,.001,.004,.0045,.009,.002,0x443421,M.enamel,6,4);
    });
   });
   edging(g,.21,.083,.0014,0x4e321b,M.wrought);
  }
 },s);
}
export function taper(g,x,y,z,s,power){
 const seed=2372*hash(Math.floor(x*66+y*14),Math.floor(z*76),73);
 const rich=power>0;
 const r=random(154+Math.floor(seed*577.31));
 const h=rich?r(.273,.344):r(.241,.292);
 const base=rich&&power>1.23;
 g.at(x,y,z,seed,()=>{
  const rim=0xb48548;
  if(base){
   place(g,wares.candlestick,0,.001,0,.913,.3,0xffeed8);
   edging(g,.187,.043,.0043,C.brass,M.gold);
  }
  g.at(0,base?.198:0,0,0,()=>{
   const width=base?.038:rich?.047:.036;
   turn(g,[[.002,.041],[.007,.052],[.012,.088],[.018,.094],[.029,.099],[.032,.097],
    [.024,.091],[.017,.075],[.015,.049]],rich?24:12,rim,M.wrought);
   edging(g,.031,.098,.003,0xb78a53,M.gold,rich?24:10);
   g.cyl(0,.02,0,.066,.062,.009,0xccb481,M.wax,rich?17:9);
   const wax=rich?0xf5dea4:0xecd8b4;
   const irregular=(a,Y,R,j)=>{
    const drop=.018*Math.cos(3*a+seed)+.009*sin(7*a+.4*seed);
    const h1=.00162*cos(a*6.41+Y*4)+.00147*sin(4*a+.162*seed);
    return [Y+(j>=4&&j<=6?.64*drop:j===3?.374*drop:0),R+h1];
   };
   turn(g,[[.011,width+.006],[.037,width+.001],[h*.57,width],[h-.035,width-.001],
     [h-.008,width],[h,width-.0023],[h+.002,width-.008],[h-.012,width*.59],[h-.016,.002]],rich?20:11,wax,M.wax,irregular);
   g.cyl(0,h-.012,0,width*.631,width*.741,.002,0xe5b365,M.wax,16);
   const wick=[.004,h+.011,.003];
   g.rod([0,h-.016,0],wick,.0027,0x26170f,M.charcoal,5,.00186);
   g.ball(...wick,.0027,.0048,.0029,0xde5311,M.ember,5,3);
   const count=rich?9:3;
   for(let j=0;j<count;j++){
    const a=TAU*(j+r(-.31,.31))/count;
    const end=r(.044,h-.041),thick=r(.0027,.0071);
    const pt=k=>[(width+.001)*sin(a+.027*sin(k*8)),mix(h-.016,end,k),(width+.001)*cos(a+.027*sin(k*8))];
    for(let i=0;i<(rich?3:1);i++){
     const n=rich?3:1;
     g.rod(pt(i/n),pt((i+1)/n),thick,0xedd7a7,M.wax,5,thick*.83,false);
    }
    g.ball(...pt(1),thick*1.11,thick*1.76,thick*1.11,0xf9e9bc,M.wax,6,4);
   }
  });
 },s);
 return y+(h+(base?.198:0)+.0017)*s;
}
export function orchard(g,x,y,z,n,s,r){
 // A supported pyramid. One wide ring surrounds a centre apple. On the
 // small trenchers the fifth piece rests across a square of four.
 const spin=TAU*hash(Math.floor(x*106),Math.floor(z*76),8);
 const small=n<=5;
 for(let i=0;i<n;i++){
  const u=r(),v=r(),top=i>=(small?4:7);
  const tier=small?0:top?.062:.116;
  const radius=(small?top?0:.074:top?(n===8?0:tier):i===6?0:tier)*s;
  const a=spin+(top?PI/6+(i-7)*TAU/Math.max(1,n-7):i*TAU/(small?4:6));
  const X=x+radius*cos(a),Z=z+radius*sin(a);
  const item=v<.316?wares.pear:v<.628?wares.pomegranate:wares.apple;
  const width=(small?1.075:1.087)*s*(.926+.091*u);
  const h=y+(top?(small?.059:.068):0)*s;
  const colour=tint(item===wares.pear?0xebffcf:v<.6?0xffdcd8:0xfff6e9,.892+.31*hash(i,n,12));
  const f=width*(item===wares.pear?1.866:item===wares.apple?1.04:.904);
  place(g,item,X,h,Z,f,spin+6.273*v,colour,(v-.61)*.893,(u-.584)*.706);
 }
}
export function broth(g,level){
 g.cyl(0,level,0,.28,.286,.006,0x773413,M.broth,28);
 const r=random(671);
 for(let i=0;i<83;i++){
  const a=r(-PI,PI),d=.261*Math.sqrt(r()),s=r(.004,.023);
  const col=r.pick([0xd6a338,0xb7641d,0x636524,0xa04221,0xc08f4c,0x868232]);
  g.at(d*cos(a),level+r(-.006,.003),d*sin(a),a*3,()=>{
   if(i%2)g.ball(0,0,0,s,.53*s,1.27*s,col,M.glaze,6,4);
   else g.bevel(0,0,0,1.45*s,.796*s,s*2,col,M.glaze,.004);
  });
 }
}
export function longLoaf(g,x,y,z,s=1,hero=null){
 const small=s<.611||hero===false;
 const n=small?16:hero?89:59,k=small?12:hero?48:32;
 const seed=hash(Math.round(x*311),Math.round(z*47),632);
 const shape=(i,j)=>{
  const v=PI*(clamp(i/n)-.5),u=sin(v),D=cos(v);
  const a=j*TAU/k,b=cos(a)*D,c=sin(a)*D;
  const ridge=.027*cos(a*5+v*9)+.016*sin(13*u-3.73*seed)+.015*cos(16*c+4*u+seed);
  let split=0,lip=0;
  for(let q of [-.488,.0,.457]){
   const gap=u-q-.369*c+.029*sin(u*8+c*10+32*seed)+.01*sin(46*c-18*u);
   const cusp=gap*gap*64+(c+.084)*c*1.892;
   split=Math.max(split,(1-smooth(.011,.917,cusp))*smooth(.0,.42,b));
   lip=Math.max(lip,(1-smooth(.0,.616,Math.abs(cusp-.863)))*smooth(.11,.68,b)*smooth(.0,.048,gap));
  }
  const top=.067+.094*b*(1-.184*split+.061*lip+ridge);
  const pos=[x+s*(.198*u+.0045*D*sin(7*c)),y+s*Math.max(.001,top),z+.132*s*c*(1+ridge)];
  return {pos,split,lip,b,c,u};
 };
 g.room((n+1)*(k+1));
 for(let i=0;i<=n;i++)for(let j=0;j<=k;j++){
  const {pos,split,lip,b,c,u}=shape(i,j);
  const du=sub(shape(i+.1,j).pos,shape(i-.1,j).pos);
  const dv=sub(shape(i,j+.1).pos,shape(i,j-.1).pos);
  const N=i===0||i===n?unit([u,0,0]):unit(cross(dv,du));
  const crust=blend(0x8f4620,0xc98246,smooth(.98,-.298,b));
  const col=blend(tint(crust,1-.29*lip),0xf1cf91,split);
  // Measure arc length down from the crown. Straight XZ projection
  // stretches the flour into long streaks on the vertical sides.
  const theta=Math.acos(clamp(b,-1,1)),arc=theta<.0001?1:theta/Math.max(.466,sin(theta));
  const st=[.197*u*arc+.182*seed,c*.132*arc+.147*seed];
  const q=g.vertex(pos,N,st,col,M.crust),t=q+k+1;
  if(i<n&&j<k)g.indices.push(q,q+1,t,q+1,t+1,t);
 }
}

function foldedNapkin(g){
 const U=32,V=35;
 const point=(u,v,layer)=>{
  const x=(u-.5)*.338+Math.sin(6*v)*.002,z=(v-.5)*.346;
  const d=Math.hypot(x/.171,z/.123);
  const fold=smooth(.61,1.02,d);
  const grain=.0028*sin(31*u+2*sin(v*9))+.0021*cos(42*v+u*11)+.0016*cos(67*u-31*v);
  const rim=.015*smooth(.246,.31,Math.hypot(x-.062,z));
  const y=layer?.02+fold*(.004+.642*grain+.0024*sin(10*u+2*v)):.0133+.001*fold*(1+sin(15*u+v));
  return [x,y+rim,z];
 };
 for(let a=0;a<2;a++)g.at(-.062,0,-.001,.157-.183*a,()=>{
  const cloth=(u,v)=>point(u,v,a);
  for(let j=0;j<=V;j++)for(let i=0;i<=U;i++){
   const u=i/U,v=j/V,p=cloth(u,v);
   const n=unit(cross(sub(cloth(u,v+.003),cloth(u,v-.003)),sub(cloth(u+.003,v),cloth(u-.003,v))));
   const stripe=i===2||i===30;
   const k=g.vertex(p,n,[p[0]*1.34,p[2]*1.34],stripe?0x854133:a?0xd9c197:0xb69a74,M.cloth);
   if(i&&j)g.indices.push(k-U-2,k-1,k,k-U-2,k,k-U-1);
  }
  for(let which of [0,1]){
   for(let i=0;i<U;i++)g.rod(cloth(i/U,which),cloth((i+1)/U,which),.00151,0xc5b38d,M.cloth,4,.00151,false);
  }
 });
}

export function salver(g,detail){
 const n=detail?72:23;
 const gold=0xcc9351;
 // Shallow, turned walnut bowl with a flat pad for the stem of the cup.
 g.cyl(0,-.001,0,.254,.254,.026,0x835532,M.oak,n);
 turn(g,[[-.014,.246],[-.014,.263],[-.011,.28],[-.006,.291],[.005,.304],
  [.016,.311],[.023,.312],[.029,.309],[.032,.304],[.032,.298],
  [.029,.293],[.023,.29],[.017,.279],[.013,.262],[.012,.25]],n,0x795032,M.oak);
 edging(g,.028,.308,.00223,gold,M.gold,n);
 if(detail){
  edging(g,.032,.299,.00124,0x562618,M.wrought,n);
  edging(g,.013,.255,.00146,gold,M.gold,n);
  edging(g,.008,.306,.0026,0xa4774d,M.wrought,n);
  edging(g,-.013,.146,.0033,0x7f522f,M.oak,54);
  foldedNapkin(g);
  const r=random(951);
  for(let i=0;i<53;i++){
   const a=r(-1.34,1.869),x=-.078+sin(a)*r(.132,.226),z=cos(a)*r(.136,.19);
   const on=Math.abs(x+.062)<.164&&z<.17;
   const y=on?.028:.013;
   const s=r(.0009,.0041);
   if(Math.hypot(x,z)>.242||Math.hypot(x-.171,z)<.067)continue;
   g.ball(x,y,z,s,.715*s,1.36*s,tint(0xc1823c,r(.68,1.26)),M.plain,5,3);
  }
 }else g.bevel(-.062,.017,0,.329,.009,.341,0xd9c197,M.cloth,.004);
 g.at(-.081,.022,.002,-.227,()=>longLoaf(g,0,0,0,.803,detail));
 goblet(g,.171,.012,-.001,.927,C.brass,detail);
}
