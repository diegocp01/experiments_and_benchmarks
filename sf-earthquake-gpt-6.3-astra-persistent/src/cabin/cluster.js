import * as T from 'three';
import {CLUSTER,DISPLAY} from './shell.js';
import {plate,mesh,group,TAU,clamp,rand} from './shapes.js';
import {optics} from './screen.js';

const points=['N','NE','E','SE','S','SW','W','NW'];
const compass=p=>points[Math.round(170/45-(p.yaw||0)*8/TAU)&7];

function display(parent,trim,mat,width,height,r,z,w,h){
  const root=group(parent);
  root.applyMatrix4(mat);
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  const m=new T.MeshBasicMaterial({map:texture,toneMapped:false,color:0xeeeeef});
  mesh(root,plate(width,height,r),optics(m,trim,mat===DISPLAY),0,0,z);
  return {ctx:canvas.getContext('2d'),root,texture};
}
function txt(c,text,x,y,size,col='#f3f6f6',weight=500,align='center'){
  c.fillStyle=col;c.font=weight+' '+size+'px -apple-system, BlinkMacSystemFont, Arial, sans-serif';
  c.textAlign=align;c.textBaseline='middle';c.fillText(text,x,y);
}
function rect(c,x,y,w,h,col,r=0){
  c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
}
function line(c,points,col,width=1) {
  c.lineWidth=width;c.strokeStyle=col;c.beginPath();
  for(const [x,y] of points)c.lineTo(x,y);c.stroke();
}
export function clock(t){
  const total=17*60+42+Math.floor(t/60);
  const hour=Math.floor(total/60)%24;
  return (hour%12||12)+':'+String(total%60).padStart(2,'0')+(hour>=12?' PM':' AM');
}
function drawDial(c,x,y,fraction,max,n,legend,tach) {
  const start=.78*Math.PI,span=1.44*Math.PI;
  c.save();c.translate(x,y);
  const rad=c.createRadialGradient(0,0,16,0,0,170);
  rad.addColorStop(0,'#0e1117');rad.addColorStop(.88,'#10141e');rad.addColorStop(1,'#283648');
  const arc=(r,t,color,w)=>{
    c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.arc(0,0,r,start,start+span*t);c.stroke();
  };
  c.fillStyle=rad;c.beginPath();c.arc(0,0,163,0,TAU);c.fill();
  arc(164,1,'#536371',2);arc(157,1,'#333c48',6);
  arc(157,clamp(fraction),'#9de0ed',6);
  for(let i=0;i<=n*5;i++) {
    const angle=start+span*i/(n*5),sn=Math.sin(angle),cs=Math.cos(angle),r=i%5===0?132:143;
    const red=tach&&i>n*4;
    line(c,[[cs*r,sn*r],[cs*150,sn*150]],red?'#cb493f':'#b4bfcb',i%5===0?4:1.5);
    if(i%5===0)txt(c,Math.round(i*max/(n*5)),cs*113,sn*113,21,red?'#ff7d6a':'#dae3e7',500);
  }
  const a=start+span*clamp(fraction),sn=Math.sin(a),cs=Math.cos(a);
  line(c,[[cs*90,sn*90],[cs*162,sn*162]],'#fd7a4d',6);
  txt(c,legend,0,112,18,'#b9c0ca',500);
  c.restore();
}
function speedArc(c,mph){
  c.save();c.translate(512,119);
  const a=.98*Math.PI,range=1.032*Math.PI,end=a+range*clamp(mph/100);
  const arc=(start,stop,width,ink)=>{
    c.lineWidth=width;c.strokeStyle=ink;c.beginPath();c.arc(0,0,104,start,stop);c.stroke();
  };
  arc(a,a+range,13,'#283541');arc(a,end,13,'#426879');
  for(let j=0;j<=20;j++){
    const t=a+range*j/20;
    arc(t,t+.011,j%2===0?11:6,t<=end?'#a8d9ec':'#586873');
  }
  arc(end-.011,end+.011,17,'#88d6ee');
  txt(c,mph,0,-36,mph>=100?64:79,'#e2edf2',400);
  txt(c,'mph',0,7,19,'#c2ced5');
  c.restore();
}
function drawCluster(c,p,t,mode){
  const mph=Math.round(Math.abs(p.speed||0)*2.236936),rpm=p.rpm||1450;
  const tire=p.wheels?.some(w=>w.damage>.074);
  const engine=(p.engineDamage||0)>.118;
  const abs=p.brake>.61&&Math.max(p.slip||0,p.skid||0)>.13;
  const alert=(t>=21&&mode!=='safe'&&mode!=='won')||tire||engine||p.damage>.18;
  const grad=c.createLinearGradient(0,0,0,384);
  grad.addColorStop(0,'#19212a');grad.addColorStop(.48,'#0b0e14');grad.addColorStop(.93,'#07090d');
  rect(c,0,0,1024,384,grad);
  drawDial(c,222,213,rpm/8000,8,8,'RPM × 1000',true);
  drawDial(c,802,213,mph/160,160,8,'MPH');
  txt(c,p.gear<0?'R':p.gear===0?'N':'D',244,180,51,'#d9e6e3',450);
  if(p.gear>0)txt(c,p.gear,272,187,20,'#adc1cc');
  txt(c,'63°F',666,38,21,'#c4d1d5');
  txt(c,clock(t),358,38,21,'#c4d1d5');
  speedArc(c,mph);
  if(!alert){
    txt(c,'COMFORT',784,174,19,'#a7dad9',550);
    line(c,[[742,195],[829,195]],'#463f3b',2);
    txt(c,compass(p),783,220,23,'#a6b3ba',550);
    line(c,[[400,302],[476,159]],'#577785',4);line(c,[[624,302],[548,159]],'#577785',4);
    for(let i=0;i<4;i++) {
      const y=164+(i*37+t*52)%135;
      line(c,[[512,y],[512,y+14]],'#526676',3);
    }
    rect(c,480,165,64,78,'#8d9fab',12);rect(c,485,180,54,21,'#26313d',7);
    rect(c,485,215,54,10,'#34424b',3);rect(c,484,232,15,5,'#d35543');rect(c,525,232,15,5,'#d35543');
  } else {
    const amber=p.damage>.56?'#ff6255':'#ffb54b';
    line(c,[[650,60],[629,96],[671,96],[650,60]],amber,4);
    txt(c,'!',650,83,22,amber,700);
    const label=p.damage>=1?'ENGINE OFF':p.damage>.56?'REDUCED POWER':tire?'TIRE PRESSURE':p.damage>.18||engine?'CHECK VEHICLE':
      p.hit>.08?'COLLISION':mode==='intro'?'ROAD HAZARD':'ASSIST OFF';
    if(label.length>10){
      const parts=label.split(' ');
      txt(c,parts[0],802,162,20,amber,650);
      txt(c,parts[1],802,186,20,amber,650);
    }else txt(c,label,802,176,20,amber,650);
    if(abs||tire)txt(c,abs?'ABS':'TPMS',212,247,20,'#ffbb49',700);
    if(engine)txt(c,'ENGINE',775,223,19,'#ff7450',650);
  }
  txt(c,(12748+Math.max(0,Math.round(-(p.z||0)/1609))).toLocaleString('en-US')+' mi',437,329,20,'#c4d1d5');
  txt(c,'263 mi',586,329,20,'#c4d1d5');
  rect(c,379,355,266,4,'#323e4a');rect(c,379,355,194,4,'#91bdcc');
  if(p.brake>.85)txt(c,'BRAKE',212,135,17,'#ff6249',700);
}

function mapArtwork(c,x,y,w,h){
  c.save();c.beginPath();c.roundRect(x,y,w,h,17);c.clip();c.translate(x,y);
  rect(c,0,0,w,h,'#234861');
  const land=(pts,color)=>{c.fillStyle=color;c.beginPath();pts.forEach(([x,y])=>c.lineTo(x,y));c.closePath();c.fill();};
  land([[0,0],[w,0],[w,88],[517,105],[401,83],[333,124],[263,108],[221,117],[155,81],[41,102],[0,94]],'#39584d');
  land([[0,h],[w,h],[w,311],[481,331],[368,319],[325,345],[263,366],[181,332],[118,347],[37,265],[0,257]],'#355544');
  land([[0,0],[157,0],[116,67],[21,82],[0,69]],'#464c53');
  const r=rand(531);
  for(let i=0;i<18;i++){
    const x0=r()*118;
    line(c,[[x0,0],[x0-49,72]],'#70767b',1);
  }
  line(c,[[0,70],[134,52],[216,66],[253,50],[269,2]],'#9ba1a7',4);
  line(c,[[561,29],[410,65],[335,64],[281,83],[235,50]],'#7c938a',4);
  line(c,[[584,357],[548,329],[502,348],[425,350],[383,369]],'#7c938a',4);
  line(c,[[314,-2],[309,25],[337,37],[351,69],[347,96],[310,110],[293,104]],'#7b8b78',3);
  line(c,[[550,84],[503,68],[467,76],[403,60],[364,66],[351,33],[315,17]],'#728679',3);
  line(c,[[533,38],[508,44],[461,28],[412,24],[390,14],[407,-5]],'#728679',2);
  line(c,[[165,71],[227,67],[240,40],[288,23],[303,-6]],'#798978',3);
  line(c,[[352,313],[401,316],[452,323],[468,342],[512,345],[552,331]],'#798978',2);
  const route=[[0,32],[117,49],[209,84],[252,86],[294,82],[328,108],[354,330],[386,357],[427,358],[472,380]];
  line(c,route,'#d3e7ef',14);line(c,route,'#54b5f0',9);
  line(c,[[341,111],[367,323]],'#98b1bf',3);
  txt(c,'Presidio',411,39,17,'#c0d9b9',600);
  txt(c,'Golden Gate',236,199,21,'#7fa5bb',500);
  txt(c,'Fort Point',265,126,15,'#c7d7db');
  txt(c,'Pacific Ocean',464,247,16,'#7fa5bb');
  rect(c,323,139,42,29,'#e7eff2',8);txt(c,'101',344,154,16,'#243542',700);
  rect(c,15,14,200,50,'#0b171ff0',13);txt(c,'↱   US 101   S',111,39,22,'#e6f3fa',600);
  c.restore();
}
function drawCenter(c,p,t,mode) {
  const alert=t>=21&&mode!=='safe'&&mode!=='won';
  const lost=t>=19.2;
  const grad=c.createLinearGradient(0,0,0,540);
  grad.addColorStop(0,'#1a212c');grad.addColorStop(.82,'#10131c');grad.addColorStop(.83,'#090d14');
  rect(c,0,0,960,540,grad);
  txt(c,compass(p)+'   /   63°F',84,34,20,'#dbe7ed',500);
  txt(c,clock(t),865,34,21,'#e2e9ed',500);
  txt(c,'● ● ●    5G',747,34,15,'#c2ced6');
  c.save();if(!lost)c.translate(366,0);
  mapArtwork(c,22,64,550,364);
  const py=64+302-clamp((166-(p.z||0))/2000)*161,px=22+315+(py-64)*.118;
  c.fillStyle='#eff6ff';c.beginPath();c.arc(px,py,20,0,TAU);c.fill();
  c.fillStyle='#1578e0';c.beginPath();c.moveTo(px-3,py-16);c.lineTo(px-12,py+13);c.lineTo(px,py+7);c.lineTo(px+12,py+10);c.closePath();c.fill();
  if(lost){
    rect(c,22,64,550,364,'#090f1ba9',16);
    rect(c,307,186,246,58,'#141b27fa',13);txt(c,'GPS signal lost',430,216,23,'#f1bc75',550);
    if(t<21)for(let i=0;i<6;i++){
      const y=87+323*((i*.47+3.4*t)%1);
      rect(c,30,y,521,3,'#bed2e344');
    }
  }
  c.restore();
  c.save();if(!lost)c.translate(-565,0);
  rect(c,587,64,351,364,'#212935',16);
  const logo=c.createLinearGradient(575,104,906,219);
  logo.addColorStop(0,alert?'#963b32':'#405171');logo.addColorStop(1,alert?'#401b26':'#243645');
  rect(c,603,80,319,149,logo,10);
  const radio=mode==='safe'||mode==='won'?'OFF':alert?'ALERT':'96.7';
  txt(c,radio,758,164,alert?50:72,'#edf3f7',500);
  txt(c,'FM   /   PRESET  2',760,105,15,'#d4e0ed',540);
  txt(c,alert?'Emergency broadcast':'Pacific FM',761,267,alert?23:30,'#f0f6fa',550);
  txt(c,alert?'Bay Area   •   M 8.2':'San Francisco',761,308,20,'#adbbc7',450);
  txt(c,'‹‹         Ⅱ         ››',761,378,32,'#eff7fc',650);
  c.restore();
  txt(c,'70°',84,491,35,'#e7eefa',500);
  txt(c,'AUTO',189,491,19,'#65bedb',600);
  txt(c,'♨',301,488,35,'#d9e3eb');
  txt(c,'NAV        MEDIA        VEHICLE',503,492,18,'#dee5ed',600);
  rect(c,472,522,78,3,'#84c8e4');
  txt(c,'A/C',773,491,20,'#81d7ef',600);
  txt(c,'68°',877,491,35,'#e7eefa',500);
}
export function instruments(parent,trim){
  const cluster=display(parent,trim,CLUSTER,.392,.147,.012,.0193,1024,384);
  const center=display(parent,trim,DISPLAY,.357,.198,.014,.017,960,540);
  let was='',last='';
  return ({player:p,time:t,mode})=>{
    const key=[Math.round(Math.abs(p.speed)*2.23694),Math.round(p.rpm/65),p.gear,Math.floor(t*5),Math.floor(p.damage*10),p.brake>.85,mode].join('/');
    if(key!==was) {
      drawCluster(cluster.ctx,p,t,mode);cluster.texture.needsUpdate=true;was=key;
    }
    const route=[t>=19.2?t<21?Math.floor(t*8):'off':Math.floor(p.z/20),mode,Math.floor(t/60),compass(p)].join('/');
    if(route!==last){
      drawCenter(center.ctx,p,t,mode);center.texture.needsUpdate=true;last=route;
    }
  };
}
