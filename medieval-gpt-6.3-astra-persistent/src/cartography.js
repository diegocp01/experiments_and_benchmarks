// The chart is prepared at print resolution. Coordinates cover the same
// 3.388 × 2.006 m vellum as the two rolled ends in the great hall.
import * as T from '../vendor/three.module.min.js';
import {sin,cos,PI,TAU,mix,random,fbm,hypot} from './math.js';

export function valleyChart(width=3072){
 const W=2000,H=1184;
 const paper=document.createElement('canvas');
 paper.width=width;paper.height=Math.round(width*H/W);
 const c=paper.getContext('2d',{alpha:false});
 c.scale(width/W,paper.height/H);
 c.lineJoin=c.lineCap='round';
 const r=random(124320);
 const ink='#3e251c',umber='#75462a',red='#882b1a',indigo='#273e45',sea='#55827c',light='#f1d49e',gold='#bb8235';
 function line(points,colour=ink,w=1,fill){
  c.beginPath();for(let p of points)c.lineTo(...p);
  if(fill){c.closePath();c.fillStyle=fill;c.fill()}
  if(colour){c.strokeStyle=colour;c.lineWidth=w;c.stroke()}
 }
 function circ(x,y,rad,col,w=1,fill,aspect=1){
  c.beginPath();c.ellipse(x,y,rad,rad*aspect,0,0,TAU);
  if(fill){c.fillStyle=fill;c.fill()}
  if(col){c.strokeStyle=col;c.lineWidth=w;c.stroke()}
 }
 function letter(text,x,y,height,angle=0,colour=ink){
  c.save();c.translate(x,y);c.rotate(angle);
  c.font='italic '+height+'px "Baskerville", "Times New Roman", serif';
  c.textAlign='center';c.fillStyle=colour;
  c.strokeStyle='#e8cc97cb';c.lineWidth=3;
  c.strokeText(text,0,0);c.fillText(text,0,0);
  c.restore();
 }
 function shift(x,y,angle,s,fn){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s);fn();c.restore();
 }
 function rule(i,col,w){c.strokeStyle=col;c.lineWidth=w;c.strokeRect(i,i,W-2*i,H-2*i)}
 // Stained size and tide marks in the margin. Smaller veins and fibre
 // catch the light in the surface shader so they follow the lens.
 const ground=c.createRadialGradient(986,539,133,912,547,1186);
 for(let [k,col] of [[0,'#dabe8a'],[.58,'#dec592'],[.9,'#c7a679'],[1,'#a17b53']])ground.addColorStop(k,col);
 c.fillStyle=ground;c.fillRect(0,0,W,H);
 for(let i=0;i<169;i++){
  let x=r(0,W),y=r(0,H),radius=r(4,117);
  const f=c.createRadialGradient(x,y,2,x,y,radius);
  f.addColorStop(0,i%3?'#69280004':'#fff1b511');
  f.addColorStop(.76,i%3?'#773b0b08':'#ffea9122');
  f.addColorStop(1,'#7d2d0b00');c.fillStyle=f;
  c.fillRect(x-radius,y-radius,radius*2,radius*2);
 }
 for(let j=0;j<4;j++){
  rule(18+6*j,[ink,gold,umber,red][j],[2,8,1.2,3.3][j]);
 }
 rule(47,ink,1.1);
 for(let [x,y,a,l] of [[38,37,0,W-76],[W-38,37,PI*.5,H-74],[W-38,H-37,PI,W-76],[38,H-37,-PI*.5,H-74]]){
  shift(x,y,a,1,()=>{
   for(let i=0;i<=l;i+=5.5){
    const main=i%55===0;
    line([[i,0],[i,main?10:4]],ink,main?1.65:.73);
    if(main)line([[i-4,-14],[i,-19],[i+4,-14],[i,-9]],umber,.77,i%110?red:ink);
   }
  });
 }
 c.save();c.beginPath();c.rect(49,49,W-98,H-98);c.clip();
 // The faint red and green lines are wind courses joining the marginal
 // roses. Dip-pen outlines are drawn over them.
 for(const [x,y] of [[1703,935],[243,171],[514,869],[1172,203]]){
  for(let i=0;i<24;i++){
   const a=i*TAU/24;
   line([[x,y],[x+2400*cos(a),y+2400*sin(a)]],i%3?'#552d2040':'#95302359',i%3?.51:1.134);
  }
 }
 for(let x=118;x<W;x+=111)line([[x,47],[x+r(-5,5),H-47]],'#48271c43',.85);
 for(let y=131;y<H;y+=111)line([[45,y],[W-45,y+r(-5,5)]],'#80523355',.86);
 // Broken hatching on the lee side of the range.
 function ridge(x,y,w,h){
  const peak=x+r(-.29,.29)*w;
  const left=[[x-w,y],[x-w*.65,y-h*.2],[peak-.31*w,y-h*.54],[peak-.23*w,y-h*.57],[peak-.13*w,y-h*.84],[peak,y-h]];
  const right=[[peak,y-h],[peak+.11*w,y-h*.827],[peak+w*.229,y-h*.776],[x+.49*w,y-h*.329],[x+w*.7,y-h*.142],[x+w,y]];
  line([...left,...right],null,0,'#dab883');
  line(left,umber,1.87);line(right,ink,1.94);
  for(let i=0;i<17;i++){
   const t=r(.14,.91),a=peak+t*(x+w-peak)*.751,b=y-h*(1.-t);
   const d=r(.23,.83)*t;
   line([[a-d*w*.65,b+r(-4,4)],[a-d*w*.48,b+d*h*.105],[a,b+d*h*.46]],'#4e3523b2',r(.711,1.56));
  }
  line([[x-w*.53,y-h*.16],[peak-.25*w,y-h*.485],[peak-.15*w,y-h*.389],[peak,y-h*.81]],'#845e42b0',1.32);
  line([[x-w,y+1],[peak,y+r(-2,4)],[x+w,y]],'#60351b73',1.18);
 }
 for(let [x,y,n,f] of [[149,319,13,0],[399,203,12,1],[846,187,18,2],[1476,292,10,3],[1511,477,9,4],[122,693,9,5],[716,1079,15,6],[1227,963,7,7]]){
  let mountains=[];
  for(let k=0;k<n;k++){
   const q=k/(n-1),u=x+k*34+r(-13,13),v=y-54*sin(PI*q+f)+r(-27,24);
   mountains.push([u,v,r(37,92),r(41,109)]);
  }
  mountains.sort((a,b)=>a[1]-b[1]).forEach(args=>ridge(...args));
 }
 function woods(x,y,w,h,count){
  const points=[];
  for(let i=0;i<count;i++){
   const a=r(0,TAU),d=Math.sqrt(r());
   points.push([x+w*d*cos(a),y+h*d*sin(a),r(6,14)]);
  }
  for(let [x,y,s] of points.sort((a,b)=>a[1]-b[1])){
   line([[x,y],[x,y-2*s]],ink,1.4);
   line([[x-.6*s,y],[x+.56*s,y]],umber,.8);
   line([[x-.68*s,y-.61*s],[x-.31*s,y-s],[x-.56*s,y-s],[x-.24*s,y-1.61*s],[x-.37*s,y-1.54*s],[x,y-2.38*s],[x+.524*s,y-1.12*s],[x+.321*s,y-1.18*s],[x+.628*s,y-.625*s]],'#454328',1.22,r()<.5?'#75703d':'#97844f');
   line([[x,y-2*s],[x+.17*s,y-s],[x+.31*s,y-.75*s]],'#252918',1.01);
  }
 }
 for(let v of [[454,495,261,79,142],[844,248,149,37,46],[1312,319,202,76,97],[1465,662,144,61,73],[320,896,183,59,78],[893,894,169,41,51],[1122,1058,129,72,61],[1826,137,82,57,41]])woods(...v);

 // A river from the pass divides around the fortified island. Short
 // stippled courses run parallel to the two banks.
 const river=[];
 for(let j=0;j<390;j++){
  const q=j/389;
  const dx=101*sin(q*17.)+44*sin(q*36.309)+8.3*cos(q*169)+14*fbm(q*43,2,11,5);
  const x=mix(1563,491,q)+dx,y=q*H;
  river.push([x,y]);
 }
 function waterway(points,w){
  for(let [a,col] of [[1.32,ink],[1.19,light],[1.,sea],[.79,'#75958a'],[.679,'#97a896']])line(points,col,w*a);
  for(let i=1;i<points.length-1;i+=3){
   const [x,y]=points[i];
   line([[x-w*.24,y],[x-w*.05,y-1],[x+w*.16,y]],'#1f5258b2',.866);
   for(let s of [-1,1]){
    const gap=w*r(.91,1.88);
    line([[x+s*gap,y],[x+s*(gap+r(1.1,7)),y+r(-2,3)]],'#77533083',r(.64,1.19));
   }
  }
 }
 waterway(river,19);
 const stream=Array.from({length:179},(_,j)=>[j*6.34,562+146*sin(j*.019)-27*cos(j*.15)+13*sin(j*.454)+7*fbm(3,j*.48,4)]);
 waterway(stream,7);
 const moat=Array.from({length:173},(_,i)=>{
  const a=TAU*i/172,d=1.+.054*sin(7*a)+.012*cos(29*a);
  return [998+211*d*cos(a),596+146*d*sin(a)];
 });
 waterway(moat,22);
 function road(v,w=3.1){
  const steps=[];
  for(let j=1;j<v.length;j++){
   const [x,y]=v[j-1],[a,b]=v[j];
   const n=Math.ceil(hypot(a-x,b-y)/6.04);
   for(let k=0;k<n;k++){
    const f=k/n;
    steps.push([mix(x,a,f)+r(-.95,.95),mix(y,b,f)+r(-1.05,1.05)]);
   }
  }
  line(steps,'#e7ca968b',w*2.46);
  c.setLineDash([w*3.41,w*2.03]);line(steps,red,w);c.setLineDash([]);
  for(let [x,y] of v.slice(1,-1)){circ(x,y,w+1,red,1.247,light);circ(x,y,w*.423,null,0,red)}
 }
 road([[1179,31],[1166,99],[1064,167],[1076,265],[1047,306],[1064,418],[1008,532]],3.13);
 road([[1959,576],[1771,635],[1651,577],[1487,552],[1398,586],[1299,522],[1159,611],[1088,613]],3.52);
 road([[60,419],[267,392],[388,345],[554,392],[668,359],[767,408],[804,525],[897,551]]);
 road([[844,691],[684,799],[626,914],[451,991],[334,974],[163,1031],[36,991]]);
 road([[931,675],[951,765],[1098,884],[1283,871],[1350,825],[1565,819]]);
 road([[1303,526],[1301,423],[1237,334],[1074,264]],1.83);
 // Miniature towers and walled towns. Each picks up the same direction
 // of pen shade as the mountains. A pennon marks the larger garrisons.
 function tower(x,y,s,colour,banner=false){
  shift(x,y,0,s,()=>{
   line([[-11,0],[-11,-31],[-13,-34],[-14,-39],[14,-39],[13,-34],[11,-31],[11,0]],ink,1.691,light);
   for(let j=0;j<7;j++)line([[2+j,-1],[4+j,-31+j%2]],umber,1.12);
   for(let j=0;j<5;j++)line([[-10,-6*j-2],[10,-6*j-2]],'#723c29a3',.947);
   line([[-14,-39],[0,-62],[15,-39]],ink,1.6,colour);
   line([[0,-61],[3,-39],[14,-39]],null,0,'#2d0d0ac5');
   for(let j of [-1,1])line([[j*5,-26],[j*5,-20]],ink,2.1);
   if(banner){
    line([[0,-58],[0,-88]],ink,1.56);
    line([[.3,-86],[13,-89],[32,-82],[18,-78],[.3,-74]],ink,1.154,colour);
   }
  });
 }
 function town(x,y,s,enemy=false){
  const colour=enemy?indigo:red;
  shift(x,y,0,s,()=>{
   for(let k=-5;k<=5;k++)line([[k*7-3,r(-3,4)],[k*7+11,r(-2,5)]],umber,1.276);
   for(let j=0;j<5;j++)tower(-27+13*j,-11+r(-4,1),r(.442,.986),colour);
   line([[-34,-19],[36,-19],[36,0],[-34,0]],ink,1.639,'#d9b376');
   for(let h=1;h<4;h++)line([[-32,-4*h],[35,-4*h]],umber,.836);
   for(let k=-5;k<=5;k++)line([[6*k,-18],[6*k,-23]],ink,3.741);
   for(let side of [-1,1])tower(side*29,0,.693,colour,side<0);
   c.fillStyle=ink;c.beginPath();c.arc(0,-7,6,PI,TAU);c.lineTo(6,0);c.lineTo(-6,0);c.fill();
  });
 }
 for(let [x,y,s,o] of [[156,475,.701,1],[387,346,.89,0],[695,801,1.036,1],[1108,876,.731,0],[1351,827,.69,0],[1651,575,.891,1],[1733,353,1.18,1],[1312,391,.619,0],[1003,619,1.45,0],[902,459,.55,0],[1798,717,.593,1],[590,249,.639,0]])town(x,y,s,!!o);
 for(let [x,y,t,a,s] of [[178,521,'West Ford',-.16,33],[433,303,'Sable Pass',-.15,34],[710,858,'Old Mill',-.18,29],[938,388,'North Gate',-.08,34],[1309,417,'Ironwood',.026,28],[963,706,'Vesper',-.08,54],[1742,403,'Stonewatch',-.14,31],[1765,652,'East Road',.07,34],[1772,767,'Salt Marsh',-.179,29],[403,1081,'South Bank',-.074,36],[1303,786,'The Ferry',-.345,28],[1018,150,'High Road',-.426,31]])letter(t,x,y,s,a,ink);
 for(let [x,y,a] of [[367,748,-.137],[728,378,.263],[1176,144,-.282],[1460,749,-.213],[1862,462,.018]]){
  shift(x,y,a,1,()=>{
   // Tight horizontal ink strokes for marginal notes.
   for(let j=0;j<3;j++){
    for(let k=0,n=r.int(9,24);k<n;k++){
     let x=k*3.941+r(-1,1),y=j*13+r(-.97,.67);
     if(k%5)line([[x-2,y],[x+2,y-r(3,12)],[x+1,y],[x+4,y-2]],'#653f31c7',r(.71,1.53));
    }
   }
  });
 }
 function rose(x,y,S){
  shift(x,y,-.1,S,()=>{
   for(let [rad,colour,w] of [[139,ink,2],[133,red,4],[129,umber,1],[111,ink,2],[98,red,2],[56,ink,1]])circ(0,0,rad,colour,w);
   for(let i=0;i<96;i++){
    const a=i*TAU/96;
    line([[113*cos(a),113*sin(a)],[(i%3?118:128)*cos(a),(i%3?118:128)*sin(a)]],ink,i%3?.953:1.558);
   }
   for(let j=15;j>=0;j--){
    const a=j*TAU/16,d=j%2?66:j%4?89:112;
    const A=[d*cos(a),d*sin(a)],B=[21*cos(a-.594),21*sin(a-.594)],D=[21*cos(a+.594),21*sin(a+.594)];
    line([[0,0],B,A,[0,0]],ink,1.121,j%2?gold:red);
    line([[0,0],D,A,[0,0]],ink,1.147,j%2?indigo:light);
   }
   circ(0,0,17,ink,2,red);circ(0,0,9,ink,2,gold);
   for(let [i,t] of ['E','S','W','N'].entries()){
    const a=i*TAU/4;
    letter(t,155*cos(a),155*sin(a)+10,32,0,red);
   }
  });
 }
 rose(1703,935,1.07);rose(243,171,.528);
 // Distance scale and burnished compass corners.
 for(let j=0;j<12;j++){
  c.fillStyle=j%2?light:ink;c.fillRect(101+j*22,1090,22,9);
  c.strokeStyle=ink;c.lineWidth=1.091;c.strokeRect(101+j*22,1090,22,9);
 }
 for(let j=0;j<=4;j++)letter(['0','I','II','III','IV'][j],102+j*66,1122,18);
 c.restore();
 const tex=new T.CanvasTexture(paper);
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
 tex.anisotropy=8;tex.generateMipmaps=true;tex.needsUpdate=true;return tex;
}
