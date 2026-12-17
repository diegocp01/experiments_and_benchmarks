import * as T from '../vendor/three.module.min.js';
import {clamp,smooth,hash,random,mix,mod,TAU,sin,cos,abs,floor,min,max,hypot} from './math.js';

// Tiled relief maps. R/G are slopes in the local tangent frame, B/A are reflectance and mineral variation.
function noiseTile(n,f,seed) {
 const a=new Float32Array(n*n);
 for(let y=0;y<n;y++) {
  const v=y*f/n,j=floor(v),t=smooth(0,1,v-j),jj=(j+1)%f;
  for(let x=0;x<n;x++) {
   const u=x*f/n,i=floor(u),s=smooth(0,1,u-i),ii=(i+1)%f;
   a[y*n+x]=mix(mix(hash(i,j,seed),hash(ii,j,seed),s),mix(hash(i,jj,seed),hash(ii,jj,seed),s),t)-.5;
  }
 }
 return a;
}
export function buildStone(N=512){
 const L=N*N,count=16, data=new Uint8Array(L*count*4);
 const [A,B,C,D,E,F,G]=[4,8,16,32,64,128,256].map((f,i)=>noiseTile(N,f,i*13));
 const heights=new Float32Array(L);
 function bake(layer,k,fn){
  let i=0;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++,i++) {
   let p=(layer*L+i)*4;
   const fleck=hash(x,y,81)-.5;
   fn(i,x/N,y/N,fleck);
   heights[i]=h;
   // Preserve the stone, slate, paving and plank elevation profiles for
   // parallax tracing under low raking light.
   const channel=layer===0?0:layer===1?1:layer===6?2:layer===8?3:-1;
   if(channel!==-1)data[15*4*L+i*4+channel]=clamp(.16+2.81*h)*255;
   data[p+2]=clamp(c,0,1.59)*160;
   data[p+3]=clamp(v+.5)*255;
  }
  i=0;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++,i++){
   const p=(layer*L+i)*4;
   const dx=heights[y*N+((x+1)%N)]-heights[y*N+((x+N-1)%N)];
   const dy=heights[((y+1)%N)*N+x]-heights[((y+N-1)%N)*N+x];
   data[p]=clamp(.5-dx*k)*255; data[p+1]=clamp(.5-dy*k)*255;
  }
 }
 let h,c,v;
 function tile(i,x,y,g,shingle=false,paving=false) {
  let f=A[i]*.35+B[i]*.32+C[i]*.28+D[i]*.21+E[i]*.18+F[i]*.12+G[i]*.1+g*.08;
  const rough=paving?.9:shingle?.13:.52;
  let ty=y*(paving?12:shingle?17:11)+(E[i]*.10+D[i]*.065+G[i]*.06)*rough;
  let j=floor(ty),b=ty-j,ry=mod(j,paving?12:shingle?17:11);
  let cols=shingle?14:paving?8+floor(4*hash(ry,4)):7+floor(6*hash(ry,781));
  let tx=x*cols+hash(ry,7)+rough*(C[i]*.04+E[i]*.065+F[i]*.06);
  let l=floor(tx),a=tx-l;
  let m=hash(mod(l,cols),ry,31)-.5, m2=hash(mod(l,cols),ry,80)-.5;
  let dx=min(a,1-a),dy=min(b,1-b);
  if(shingle) {
   let d=b-.06*(a-.5)**2;
   let shadow=smooth(.0,.05,d)*smooth(0,.048,dx)*(.65+.35*smooth(.0,.32,1-b));
   h=.28*(1-b)+.05*f-.085*(1-shadow)+.03*m;
   c=.58+shadow*.5+f*.55+m*.25+g*.14;v=m2*.4+C[i]*.1;
  } else {
   let k=dx*(paving?1.45:2.08);
   let e=min(min(k,dy),.7*(k+dy)-.034)+g*.024+G[i]*.045;
   const joint=smooth(.011,.065,e),elev=smooth(.0,.125,e);
   const wear=smooth(.0,.09,abs(E[i]+F[i]*.74+G[i]*.54));
   h=elev*(.19+.068*m)+.066*f+.031*F[i]+.026*G[i]+g*.034-.016*(1-wear);
   c=(.55+joint*.43+elev*.025)*(1+m*.30+m2*.10+f*.51+g*.15+F[i]*.1+G[i]*.15);
   v=m2*.52+f*.46+B[i]*.31;
  }
 }
 bake(0,.87,(i,x,y,g)=>tile(i,x,y,g));
 bake(1,1.42,(i,x,y,g)=>tile(i,x,y,g,true));
 function timber(i,x,y,g,boards){
   let f=A[i]+B[i]*.46+C[i]*.21+F[i]*.04;
   let line=x*9+.105*f+.021*D[i]+g*.016;
   const ix=floor(x*9),side=mod(x*9,1),edge=min(side,1-side),join=boards?smooth(.00,.055,edge):1;
   const knots=hash(ix,18)*.86+.07;
   const d=hypot(side-.5,8*(y-knots));
   const s=sin(line*TAU*6+sin(line*TAU)*1.8+.77*sin(d*26)*max(0,1-d*1.55));
   const wire=hash(floor(line*35),8);
   h=s*.022+.025*f+.012*wire+.017*g+join*.16;
   c=(.96+.18*f+g*.15+F[i]*.15+.083*s+wire*.17-.33*smooth(.26,.08,d))*(.4+.6*join)*(boards?.83+.22*hash(ix,17):1);
   v=.24*f+g*.12;
 }
 bake(2,1.09,(i,x,y,g)=>timber(i,x,y,g,false));
 bake(3,1.34,(i,x,y,g)=>{
  let f=A[i]*.64+B[i]*.5+C[i]*.34+D[i]*.2+E[i]*.14+F[i]*.08+G[i]*.07;
  let split=abs(C[i]+D[i]*.65+E[i]*.36+F[i]*.19);
  let crag=1-smooth(.004,.053,split);
  let l=sin(y*TAU*11+f*4+sin(x*TAU)*1.7);
  h=f*.36+D[i]*.076+E[i]*.091+g*.055-.105*crag+l*.03;
  c=.93+f*.56+F[i]*.27+G[i]*.25+g*.21-crag*.26+l*.054;v=f*.22+B[i]*.54;
 });
 for(let j=0;j<2;j++)bake(4+j,1.06,(i,x,y,g)=>{
  const f=A[i]*.35+B[i]*.34+C[i]*.27+D[i]*.24+E[i]*.19+F[i]*.15+G[i]*.11;
  let pebble=smooth(.31,.5,F[i]+g*.14+E[i]*.5);
  h=f*.34+G[i]*.046+g*.059+pebble*.07;
  c=.94+f*.74+pebble*.11+g*(.28+j*.17)+G[i]*.19;v=f*.72+C[i]*.44;
 });
 bake(6,.93,(i,x,y,g)=>tile(i,x,y,g,false,true));
 bake(7,.61,(i,x,y,g)=>{
  let f=A[i]*.45+B[i]*.32+C[i]*.21+D[i]*.15+E[i]*.16+F[i]*.12+G[i]*.15;
  h=.11*f+.035*g+.045*G[i]; c=1+.21*f+.14*g; v=.44*f;
 });
 bake(8,1.17,(i,x,y,g)=>timber(i,x,y,g,true));
 // Seamless multiscale noise for atmosphere and water.
 for(let i=0;i<L;i++){
  const p=(L*9+i)*4;
  data[p]=(A[i]+.5)*255;data[p+1]=(B[i]+.5)*255;
  data[p+2]=clamp(.5+A[i]*.52+B[i]*.38+C[i]*.25+D[i]*.19+E[i]*.10+F[i]*.07)*255;
  data[p+3]=(D[i]+.5)*255;
 }
 // Raised warp and weft, with irregular dye uptake at three scales.
 bake(10,.65,(i,x,y,g)=>{
  const yarn=sin(64*TAU*x+.42*C[i]+.31*F[i])*sin(64*TAU*y+.46*B[i]+.38*F[i]);
  let fibre=.242*A[i]+.139*B[i]+.18*C[i]+.09*D[i]+.089*E[i]+.11*G[i];
  h=.087*yarn+.053*g+.173*fibre;
  c=.959+.541*fibre+.11*yarn+.154*g;
  v=fibre+.117*g;
 });
 // Staggered rows of interlocked wire with a dark padded ground underneath.
 bake(11,1.12,(i,x,y,g)=>{
  const Y=y*32,j=floor(Y),dy=Y-j-.5;
  const dx=mod(x*20+.5*(j%2)+.018*E[i],1)-.5;
  const wire=1-smooth(.018,.146,abs(hypot(dx+(.5-j%2)*dy*.367,dy*.741)-.269));
  h=.289*wire+g*.032+.04*G[i];
  c=.46+.635*wire+.162*g+.133*D[i];
  v=wire-.5;
 });
 // Bundles of hair, with a small waviness and occasional loose strands.
 bake(12,.56,(i,x,y,g)=>{
  let line=x*57+1.23*A[i]+B[i]*.6+.26*C[i]+.049*D[i];
  let fiber=.53*sin(line*TAU)+.42*sin(line*TAU*2.052631578947368);
  let tone=hash(mod(floor(line*3),171),55);
  h=.109*fiber+.057*tone+.042*g;
  c=1.033+.17*fiber+.214*(tone-.5)+.127*g+.28*A[i];
  v=.24*fiber+.06*g;
 });
 // Roll a strip of rutted mud around the route. A horseshoe leaves a
 // U-shaped trough, while a boot leaves two depressions at toe and heel.
 const impressions=new Float32Array(L),trackRng=random(10773);
 function stamp(x,y,w,d,angle,strength,hoof){
  const R=Math.ceil(Math.max(w,d)*1.36*N/8);
  const X=Math.floor(x*N),Y=Math.floor(y*N),s=sin(angle),q=cos(angle);
  for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++){
   let u=(10.4*i*q+8*j*s)/(N*w),v=(8*j*q-10.4*i*s)/(N*d);
   let r2=u*u+v*v;
   if(r2>1.62)continue;
   let k=mod(X+i,N)+mod(Y+j,N)*N;
   let dent=hoof?smooth(.537,.269,abs(r2-.653))*smooth(-.7,-.3,u):smooth(1.,.479,r2);
   impressions[k]+=strength*(dent-.156*smooth(.376,.051,abs(r2-1.087)));
  }
 }
 for(let lane of [-1.08,-.11,.92]){
  for(let gait=0;gait<4;gait++){
   let drift=trackRng(-.43,.45),start=trackRng(),tilt=trackRng(-.087,.087);
   for(let i=0;i<13;i++){
    const side=i%2===0?1:-1,a=tilt+side*trackRng(.013,.198);
    let x=start+i/13+trackRng(-.007,.007);
    let y=.5+(lane+drift+.077*side+trackRng(-.041,.041))/8;
    const weight=trackRng(.126,.401);
    stamp(x,y,.089,.054,a,weight,false);
    stamp(x-.012,y-sin(a)*.012,.052,.046,a,weight*.93,false);
   }
  }
 }
 for(let i=0;i<81;i++)stamp(trackRng(),trackRng(.702,.924),.09,.077,trackRng(-.47,.411),trackRng(.226,.538),true);
 bake(13,1.71,(i,x,y,g)=>{
  let s=(y-.5)*8+.139*sin(x*TAU+.682)+.07*cos(x*TAU*2)+.041*E[i]+.014*g;
  let rut=abs(abs(s)-.722+.026*sin(x*TAU*3));
  let groove=.43*smooth(.129,.024,rut)+.12*smooth(.257,.04,rut);
  let ridge=.118*smooth(.094,.013,abs(rut-.163));
  let grain=.259*C[i]+.192*D[i]+.176*E[i]+.136*F[i]+.114*G[i]+.119*g;
  let rill=groove*(.76+grain+.94*B[i]+.37*D[i]);
  let clod=smooth(.112,.348,grain)*.161;
  let trace=clamp(impressions[i]*(.716+grain+.64*B[i]),-.11,.48);
  h=.332*grain+clod-rill+ridge-trace;
  c=1.04+grain*.776-rill*.652-trace*.714+clod*1.033+ridge*.811;
  v=rill*.46+trace*.569+.487*B[i]+.389*C[i]-.734*grain-.18;
 });
 // Skin relief on a quarter-metre repeat. A mixture of small, round pores
 // and very fine mottling under the skin leave the colour mostly intact.
 bake(14,.29,(i,x,y,g)=>{
  let pore=smooth(.274,.521,.623*G[i]+.285*F[i]+.281*g);
  let spot=smooth(.283,.48,.814*E[i]+.473*F[i]+.163*D[i]);
  h=.134*F[i]+.247*G[i]+.145*g-.461*pore+.09*E[i];
  c=1+.041*g+.048*E[i]+.036*G[i]-.101*spot-.098*pore;
  v=.337*C[i]+.201*D[i]+.122*E[i]-.418*spot;
 });
 let tex=new T.DataArrayTexture(data,N,N,count);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
 tex.anisotropy=4;tex.needsUpdate=true;return tex;
}
export function buildArt(N=512) {
 const cv=document.createElement('canvas');cv.width=cv.height=N;
 const ctx=cv.getContext('2d',{willReadFrequently:true});
 const L=4*N*N,art=new Uint8Array(L*6),r=random(2026);
 function paint(layer,fn){
  ctx.save();ctx.scale(N/512,N/512);ctx.lineJoin='round';ctx.lineCap='round';fn();ctx.restore();
  const pixels=ctx.getImageData(0,0,N,N).data;
  for(let i=0;i<N;i++) art.set(pixels.subarray(i*N*4,(i+1)*N*4),layer*L+(N-i-1)*N*4);
 }
 const frame=(x,w,c)=>{ctx.strokeStyle=c;ctx.lineWidth=w;ctx.strokeRect(x,x,512-x*2,512-x*2)};
 const bg=(c)=>{ctx.fillStyle=c;ctx.fillRect(0,0,512,512)};
 const poly=(pts,c,stroke=false,w=2)=>{
  ctx.beginPath();for(let [x,y] of pts)ctx.lineTo(x,y);
  if(stroke){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()}else{ctx.fillStyle=c;ctx.fill()}
 };
 const disc=(x,y,d,c)=>{ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,d,0,TAU);ctx.fill()};
 const star=(x,y,d,N,c)=>poly(Array.from({length:N*2},(_,i)=>[x+sin(i*TAU/(N*2))*d*(i%2?.46:1),y+cos(i*TAU/(N*2))*d*(i%2?.46:1)]),c);
 const gold='#f3bf59',light='#ffe5a0',deep='#6a1318';
 paint(0,()=>{
  bg('#0c111b');const colours=['#64c6db','#237bb7','#ed8743','#cf3241','#fadc75','#725bbb','#d7f3de'];
  for(let i=0;i<18;i++)for(let j=0;j<23;j++){
   let x=i*32+16*(j%2),y=j*24;
   poly([[x-15,y],[x,y-23],[x+15,y],[x,y+23]],r.pick(colours));
  }
  for(let [w,c] of [[220,'#131623'],[213,'#ffd77b'],[206,'#131623'],[200,'#2463a2']])disc(256,256,w,c);
  for(let i=0;i<12;i++){
   ctx.save();ctx.translate(256,256);ctx.rotate(i*TAU/12);
   disc(0,151,44,'#101324');disc(0,151,38,i%2?'#ffc05f':'#b52428');star(0,151,32,6,'#ffedad');
   ctx.restore();
  }
  disc(256,256,106,'#0e1725');disc(256,256,99,'#dc3736');star(256,256,94,8,'#f8c24f');disc(256,256,37,'#eef9fb');
 });
 for(let k=0;k<2;k++)paint(k+1,()=>{
  let col=k?'#153750':'#a31327';bg(col);
  for(let y=0;y<512;y+=32)for(let x=0;x<512;x+=40)star(x+(y/32%2)*20,y,6,4,k?'#25516b':'#b6292d');
  let g=k?'#eadab8':gold;
  frame(14,7,g);frame(26,2,g);
  for(let i=0;i<4;i++){
   ctx.save();ctx.translate(256,256);ctx.rotate(i*TAU/4);ctx.translate(-256,-256);
   star(55,55,22,4,g);poly([[32,97],[57,82],[76,76],[83,55],[96,32]],g,true,3);ctx.restore();
  }
  if(k) {
   disc(256,239,125,g);disc(293,208,111,col);
   star(324,223,69,8,g);star(243,93,17,6,g);
   for(let x of [165,256,347])poly([[x-26,412],[x,370],[x+26,412],[x,395]],g);
  } else {
   // House Vesper's white hart, antlers and north star.
   star(256,116,37,8,light);
   for(let j of [-1,1]){
    ctx.save();ctx.translate(256,0);ctx.scale(j,1);
    poly([[0,235],[51,220],[97,209],[154,177],[189,119],[185,166],[160,202],[116,222],[71,234],[37,263],[30,318],[16,341],[15,372],[0,390]],gold);
    poly([[67,224],[92,168],[91,138],[114,82],[108,141],[111,166],[91,222]],gold);
    poly([[103,186],[152,128],[148,155],[103,204]],gold);
    poly([[120,211],[157,165],[147,210]],gold);
    poly([[40,240],[57,186],[52,134],[74,181],[63,232]],gold);
    poly([[21,262],[93,237],[72,270],[39,280]],light);
    poly([[0,238],[34,260],[16,318],[0,355]],light);
    poly([[12,295],[32,287],[22,299]],deep);
    ctx.restore();
   }
   poly([[240,366],[272,366],[256,381]],deep);
   star(256,428,22,4,gold);for(let x of [193,319])star(x,428,10,4,gold);
  }
 });
 paint(3,()=>{
  bg('#932233');
  for(let i=0;i<8;i++)frame(i*7+2,i%2?7:4,i%2?'#502034':'#c78a48');
  for(let j=0;j<9;j++)for(let i=0;i<9;i++)star(65+i*48,65+j*48,14,4,'#ca6840');
  for(let [d,c] of [[185,gold],[173,deep],[151,'#243844'],[137,'#eca757'],[124,'#76222b']])star(256,256,d,8,c);
  disc(256,256,53,gold);star(256,256,46,12,deep);
 });
 paint(4,()=>{
  bg('#ecd6a4');frame(13,3,'#77472d');frame(21,1,'#915125');
  for(let i=0;i<42;i++) {
   let x=r(29,483),y=r(36,477);
   for(let j=0;j<r(5,15);j++){
    poly([[x-6,y+6],[x,y-7],[x+6,y+6]],'#8e6243',true,1);x+=r(-12,11);y+=r(-5,10);
   }
  }
  let river=Array.from({length:90},(_,i)=>[i*6,248+sin(i*.156)*46+sin(i*.55)*9-i*1.45]);
  poly(river,'#447579',true,8);
  for(let x=0;x<5;x++) for(let y=0;y<4;y++){
   let a=50+x*97+r(-12,12),b=65+y*126+r(-20,29);
   disc(a,b,4,'#8b3626');poly([[a+7,b],[a+27,b+2]],'#7b432d',true,2);
  }
  star(428,424,43,8,'#72503b');disc(428,424,7,'#ffce71');
  ctx.strokeStyle='#9e3833';ctx.lineWidth=4;ctx.strokeRect(208,228,88,65);
 });
 paint(5,()=>{
  bg('#ffda88');
  for(let i=-8;i<=16;i++)for(let d of [-1,1])poly([[i*64,0],[i*64+512*d,512]],'#744934',true,6);
 });
 const t=new T.DataArrayTexture(art,N,N,6);
 t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t;
}
