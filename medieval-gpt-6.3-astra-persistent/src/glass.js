import {random,PI,TAU,sin,cos,clamp} from './math.js';

// The lead matrix and the glass share a drawing. The lamp shader can read
// the matrix at each mip level, so fine wirework fades gradually in flight.
const lead='#10141b',bone='#f3e6b7',sky='#67c4dc',blue='#2956b6',lapis='#263985';
const navy='#192e66',ruby='#b71b34',cranberry='#791c39',amber='#f3a331',topaz='#ffdc72',mint='#52a8a5';
function bench(ctx,seed){
 const r=random(seed);
 function fill(path,colour,line=lead,width=1.8){
  if(colour){ctx.fillStyle=colour;ctx.fill(path)}
  if(line){ctx.strokeStyle=line;ctx.lineWidth=width;ctx.stroke(path)}
 }
 function trace(d,...style){fill(new Path2D(d),...style)}
 function disc(x,y,d,colour,l=lead,w=1.8){
  let p=new Path2D();p.arc(x,y,d,0,TAU);fill(p,colour,l,w);
 }
 function ring(n,x,y,rot,fn){
  ctx.save();ctx.translate(x,y);ctx.rotate(rot);
  for(let j=0;j<n;j++){ctx.save();fn(j);ctx.restore();ctx.rotate(TAU/n)}
  ctx.restore();
 }
 function star(x,y,radius,n,colour){
  const p=new Path2D();
  for(let j=0;j<2*n;j++){
   let a=TAU*j/(2*n),d=radius*(j%2?.371:1);
   p.lineTo(x+sin(a)*d,y+cos(a)*d);
  }
  p.closePath();fill(p,colour,lead,1.14);
 }
 function mirrored(fn){
  for(let d of [-1,1]){
   ctx.save();ctx.scale(d,1);fn(d);ctx.restore();
  }
 }
 function mottling(density){
  ctx.save();
  ctx.globalCompositeOperation='source-atop';
  for(let i=0;i<density;i++){
   ctx.globalAlpha=r(.019,.162);
   const x=r(0,512),y=r(0,512);
   disc(x,y,r(.16,1.34),r.pick(['#071329','#726247','#f7ede3']),null);
  }
  ctx.restore();
 }
 function rosette(x,y,size,facing=0){
  ctx.save();ctx.translate(x,y);ctx.rotate(facing);ctx.scale(size/41,size/41);
  disc(0,0,41,lapis,lead,4);
  disc(0,0,36,sky,lead,1.8);
  disc(0,0,32,cranberry,lead,2);
  ring(8,0,0,0,j=>{
   trace('M0 -4 Q-16 -17 0 -31 Q16 -17 0 -4Z',j%2?amber:bone,lead,1.7);
   trace('M0 -8 Q-6 -17 0 -22 Q6 -17 0 -8Z',ruby,lead,.94);
  });
  disc(0,0,8,topaz);disc(0,0,4.7,bone,lead,1.);
  ctx.restore();
 }
 return {r,trace,disc,ring,star,mirrored,mottling,rosette};
}

export function roseGlass(ctx){
 const {r,trace,disc,ring,star,mirrored,mottling,rosette}=bench(ctx,8815);
 ctx.fillStyle=navy;ctx.fillRect(0,0,512,512);
 ctx.save();ctx.translate(256,256);
 disc(0,0,256,blue,lead,5);
 for(const [d,c,w] of [[249,topaz,2.3],[244,ruby,1.8],[229,bone,2],[225,navy,2.1],[212,sky,2.4],[208,blue,2.3]])disc(0,0,d,c,lead,w);
 ring(84,0,0,0,j=>{
  trace('M0 -249 L0 -205',null,lead,1.4);
  disc(0,-237,4.9,j%2?bone:amber,lead,1.3);
  trace('M0 -212 Q-9 -218 0 -225 Q9 -218 0 -212Z',j%2?mint:blue,lead,1.3);
 });
 ring(12,0,0,0,j=>{
  trace('M-55 -186 Q-35 -217 0 -208 Q35 -217 55 -186 L26 -89 L0 -48 L-26 -89Z',j%2?lapis:navy,lead,3.4);
  trace('M0 -65 L-20 -112 Q-45 -148 -28 -177 Q0 -222 28 -177 Q45 -148 20 -112Z',j%2?sky:mint,lead,2.7);
  trace('M0 -69 C-8 -88 -18 -105 -15 -124 C-44 -143 -32 -170 0 -192 C32 -170 44 -143 15 -124 C18 -105 8 -88 0 -69Z',j%2?ruby:cranberry,lead,2.5);
  mirrored(s=>{
   trace('M-48 -191 Q-6 -202 -23 -169 Q-30 -157 -43 -163Z',r.pick([ruby,blue,sky]),lead,1.8);
   trace('M-32 -135 Q-14 -142 -23 -155 Q-39 -170 -42 -184 Q-49 -142 -32 -135Z',r.pick([blue,mint,amber]),lead,1.7);
   trace('M-9 -119 C-34 -143 -51 -132 -28 -97 C-13 -78 -24 -83 -37 -108',null,lead,3.3);
   trace('M-10 -122 C-40 -147 -41 -127 -27 -109 Q-20 -121 -10 -122Z',j%2?topaz:sky,lead,1.9);
   trace('M-38 -174 L-49 -198 M-29 -104 L-27 -133 M-10 -125 L-23 -93',null,lead,1.4);
  });
  rosette(0,-159,31,j*.493);
  trace('M0 -73 Q-15 -94 -9 -111 Q-5 -123 0 -129 Q5 -123 9 -111 Q15 -94 0 -73Z',topaz,lead,1.9);
  trace('M0 -81 C-12 -111 0 -113 0 -120 C0 -113 12 -111 0 -81Z',ruby,lead,1.4);
  disc(0,-103,4.9,bone);
  ctx.rotate(PI/12);rosette(0,-197,12);
 });
 disc(0,0,85,lapis,lead,3.);
 disc(0,0,80,topaz,lead,2.);
 disc(0,0,77,ruby,lead,2.);
 ring(24,0,0,0,j=>{
  trace('M-9 -74 L0 -63 L9 -74 L0 -78Z',j%2?mint:amber,lead,1.5);
  disc(0,-65,2.9,bone,lead,1.);
 });
 disc(0,0,61,navy);
 ring(12,0,0,0,j=>{
  trace('M-12 -53 Q0 -66 12 -53 L0 -24Z',j%2?blue:lapis);
  trace('M0 -56 Q14 -39 0 -25 Q-14 -39 0 -56Z',j%2?amber:topaz,lead,1.5);
  trace('M0 -52 L0 -30',null,lead,1.);
 });
 star(0,0,45,8,bone);disc(0,0,24,ruby);star(0,0,21,8,amber);disc(0,0,8,sky);
 ctx.restore();
 mottling(4203);
}


// A pair of narrow lancets shares a vine and a sequence of quatrefoils.
// Drawing in physical proportions prevents the medallions stretching.
export function choirGlass(ctx){
 const {r,trace,disc,ring,star,mirrored,mottling,rosette}=bench(ctx,57193);
 ctx.fillStyle=navy;ctx.fillRect(0,0,512,512);
 ctx.save();ctx.scale(1,1/2.795);
 for(let k=0;k<2;k++){
  ctx.save();ctx.translate(128+256*k,0);
  for(let j=0;j<34;j++)for(let i=-3;i<=3;i++){
   ctx.save();ctx.translate(45*i+22.5*(j%2),j*46);
   trace('M-23 0 L0 -46 L23 0 L0 46Z',r.pick([lapis,blue,navy,mint,lapis,lapis,sky]),lead,3.6);
   ctx.restore();
  }
  for(let j=0;j<5;j++){
   const y=219+j*268;
   ctx.save();ctx.translate(0,y);
   mirrored(()=>{
    trace('M0 -154 Q151 -119 82 0 Q153 116 0 154Z',ruby,lead,5.6);
    trace('M0 -133 Q118 -103 66 0 Q119 108 0 133Z',mint,lead,4.4);
    trace('M0 -124 Q101 -87 52 0 Q106 78 0 124Z',blue,lead,4.1);
    for(let sign of [-1,1]){
     ctx.save();ctx.scale(1,sign);
     trace('M0 3 Q-121 21 -83 -51 Q-49 -89 -33 -57 Q-23 -29 -52 -42 C-36 -72 -100 -57 -61 0',null,bone,6);
     trace('M-72 -21 C-132 -24 -105 -96 -112 -106 Q-112 -103 -85 -85 Q-54 -64 -72 -21Z',topaz,lead,3.);
     trace('M-77 -39 Q-77 -68 -102 -81 Q-102 -44 -77 -39Z',ruby,lead,2.6);
     ctx.restore();
    }
   });
   rosette(0,0,79,j*.159);
   for(let s of [-1,1])star(0,s*101,23,6,topaz);
   ctx.restore();
  }
  for(let s of [-1,1]){
   ctx.fillStyle=amber;ctx.fillRect(114*s-6,0,12,1440);
   ctx.fillStyle=lead;ctx.fillRect(106*s-2,0,4,1440);
   for(let j=0;j<38;j++)disc(115*s,j*39,7,j%2?sky:bone,lead,2.9);
  }
  ctx.restore();
 }
 ctx.restore();
 mottling(6107);
}

export function diamondGlass(ctx){
 const {r,trace,disc,mottling}=bench(ctx,5042);
 ctx.fillStyle='#393534';ctx.fillRect(0,0,512,512);
 // Small, slightly lopsided lozenges of blown crown glass, with several
 // tints and a fine highlight along one side of each lead came.
 const w=50,d=23;
 ctx.save();ctx.scale(1,.499);
 const sy=d*2;
 for(let j=-1;j<25;j++)for(let i=-1;i<=6;i++){
  const y=j*sy,x=i*w*2+w*(j%2)+6;
  const c=r.pick(['#c6b694','#c3ad90','#e7d5b9','#ebdab7','#f3e4c3','#eacc9d','#c1c2b3','#d9d3b9','#f4e6c8']);
  const grad=ctx.createLinearGradient(x-w,y-sy,x+w,y+sy);
  grad.addColorStop(0,r.pick(['#a7a398','#c7b494','#c9bda8']));
  grad.addColorStop(.32,c);grad.addColorStop(1,r.pick(['#e3c9a6','#d5cbb6','#fff3d5']));
  ctx.save();ctx.translate(x,y);
  ctx.translate(-x,-y);
  trace('M'+(x-w)+' '+y+' L'+x+' '+(y-sy)+' L'+(x+w)+' '+y+' L'+x+' '+(y+sy)+'Z',grad,'#322d2b',4.4);
  trace('M'+(x-w+2)+' '+(y+1)+' L'+x+' '+(y-sy+2)+' L'+(x+w-1)+' '+y,null,'#7e7165',1.37);
  disc(x,y-sy,3.47,'#483e37',null);
  if(r()<.082){
   disc(x,y,11.5,'#b7aa8d','#b4ada0',1.7);disc(x-.9,y+.9,7.1,'#dfccb3','#c5bfb6',1.6);
  }
  ctx.restore();
 }
 ctx.restore();
 mottling(3091);
}

