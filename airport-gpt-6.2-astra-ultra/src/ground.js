import * as THREE from 'three';
import {seeded,canvasTexture,material,mesh,box,batchStatic} from './kit.js';

export function landsideRoute(){
  return new THREE.CatmullRomCurve3([[102,85],[135,85],[182,85],[223,85],[227.2,80],[227.2,64.7],[222,58.3],[195,58.3],[149,58.3],[111,58.3],[102,63],[97.5,74],[97.7,81]].map(([x,z])=>new THREE.Vector3(x,0,z)),true,'centripetal');
}
function airfieldMap() {
  const rand=seeded(945122);
  return canvasTexture(4096,1720,(c,W,H)=>{
    c.scale(W/500,H/210);c.translate(250,105);
    function rect(x,z,w,d,color){c.fillStyle=color;c.fillRect(x,z,w,d);}
    function line(points,color,width,dash=[]) {
      c.beginPath();c.lineWidth=width;c.strokeStyle=color;c.setLineDash(dash);
      points.forEach(([x,z],i)=>i?c.lineTo(x,z):c.moveTo(x,z));c.stroke();c.setLineDash([]);
    }
    function stroke(path,color,width) {c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.stroke(path);c.lineCap='butt';}
    function label(str,x,z,size,color,angle=0) {
      c.save();c.translate(x,z);c.rotate(angle);c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.font='bold '+size+'px Arial';c.fillText(str,0,0);c.restore();
    }
    rect(-250,-105,500,210,'#696d44');
    // Mowing rows and irregular variation in the infield turf.
    for(let x=-250;x<250;x+=5.4)rect(x,-105,2.7,210,'rgba(181,168,106,0.12)');
    for(let i=0;i<20000;i++){
      const x=rand()*500-250,z=rand()*210-105;
      c.fillStyle=rand()>.48?'rgba(51,57,35,.11)':'rgba(169,156,95,.12)';
      c.beginPath();c.ellipse(x,z,.15+rand()*2.8,.09+rand()*.9,0,0,Math.PI*2);c.fill();
    }
    const connectors=[];
    for(const [x,side] of [[-207,-1],[186,1],[92,1]]) {
      const path=new Path2D();
      if(x===92) {path.moveTo(68,-64);path.bezierCurveTo(91,-64,112,-26,137,-26);}
      else {
        const entry=x-side*19;path.moveTo(entry,-64);
        path.bezierCurveTo(entry+side*10.49,-64,x,-55.49,x,-45);
        path.bezierCurveTo(x,-34.51,entry+side*10.49,-26,entry,-26);
      }
      connectors.push(path);
    }
    // Ramp and taxi pavement, including turning fillets and inspection lanes.
    rect(-244,-37,480,22,'#565958');rect(-228,-23,385,61,'#97988e');
    rect(-242,5,116,68,'#8a8d82');rect(81,-18,76,83,'#8b8d83');
    for(const path of connectors)stroke(path,'#555858',16);
    rect(-236,-80,472,32,'#414549');rect(-235,-77,470,26,'#474a4b');
    // Saw-cut concrete slabs with individual aggregate tones and fine expansion joints.
    c.save();c.beginPath();c.rect(-228,-18,385,56);c.rect(-242,7,114,65);c.rect(82,6,75,58);c.clip();
    for(let x=-243;x<159;x+=8.6)for(let z=-21;z<80;z+=8.6){
      rect(x,z,8.6,8.6,rand()<.5?'rgba(50,56,54,'+(rand()*.071)+')':'rgba(240,224,192,'+(rand()*.077)+')');
      line([[x,z+8.6],[x,z],[x+8.6,z]],'rgba(38,42,40,.42)',.085);
      if(rand()<.13)line([[x+2,z+8.6],[x+3,z+6.4],[x+3.1,z+4.3],[x+4.2,z+2]],'rgba(53,53,49,.38)',.05);
    }c.restore();
    // Oil staining around aircraft stands and tire arcs through the ramp.
    for(const gx of [-208,-80,-17,46]){
      for(let j=0;j<55;j++){
        const x=gx+(rand()-.5)*13,z=8+(rand()-.5)*14;
        const g=c.createRadialGradient(x,z,0,x,z,.5+rand()*2.7);
        g.addColorStop(0,'rgba(47,44,39,.14)');g.addColorStop(1,'rgba(53,51,45,0)');
        c.fillStyle=g;c.fillRect(x-4,z-4,8,8);
      }
      for(let j=0;j<15;j++){
        const d=(rand()-.5)*3,k=new Path2D();k.moveTo(gx+19+d,-26+d);
        k.quadraticCurveTo(gx+d,-26+d,gx+d,-6);k.lineTo(gx+d,12);stroke(k,'rgba(57,57,52,.045)',.12+rand()*.35);
      }
    }
    // Narrow drainage grates between slab rows.
    for(let x=-114;x<75;x+=13.8){rect(x,31.12,2.8,.36,'#555d58');
      for(let q=0;q<14;q++)rect(x+.1+q*.19,31.12,.062,.36,'#aaa99b');}
    // Touchdown rubber, applied before the runway paint.
    for(let i=0;i<1400;i++){
      const side=rand()<.55?-1:1, x=side*(60+rand()*134),z=-64+(rand()<.5?-1:1)*(1.1+rand()*3.5);
      line([[x,z],[x+4+rand()*22,z+rand()*.09]],'rgba(20,24,24,'+(.025+rand()*.09)+')',.065+rand()*.13);
    }
    for(const z of [-76.3,-51.7])line([[-235,z],[235,z]],'#d9d5bb',.27);
    line([[-201,-64],[201,-64]],'#eee9d6',.6,[8,8]);
    for(const s of [-1,1]){
      for(let j=0;j<10;j++){const z=-75.1+j*2.33;rect(s<0?-232:224,z,8,.96,'#e1dfcd');}
      label(s<0?'09':'27',s*215,-64,7.4,'#e7e5d3',s*Math.PI/2);
      for(const [x,n] of [[187,3],[161,2],[121,1]]){
        for(let i=0;i<n;i++)for(const j of [-1,1])rect(s*x-3,-64+j*(5.2+i*1.12)-.27,6,.54,'#e1dfcf');
      }
      for(const j of [-1,1])rect(s*145-4,-64+j*6-1.25,8,2.5,'#e3e0cd');
    }
    line([[-238,-26],[229,-26]],'#464a46',.69);
    line([[-238,-26],[229,-26]],'#dcb74f',.27);
    for(const path of connectors){stroke(path,'#363834',.58);stroke(path,'#d2af48',.26);}
    for(const x of [-80,-17,46]){
      const p=new Path2D();p.moveTo(x+17,-26);p.quadraticCurveTo(x,-26,x,-9);p.lineTo(x,20.7);
      stroke(p,'#656461',.83);stroke(p,'#f0bf49',.34);
      line([[x-3.1,20.7],[x+3.1,20.7]],'#e8bc50',.41);
      line([[x-23,-4],[x-22,19],[x-12,29],[x+13,29],[x+23,19],[x+24,-4]],'#af655a',.29);
      rect(x-2.4,-14.2,4.8,2.8,'#41423b');label('A'+([-80,-17,46].indexOf(x)+1),x,-12.7,2.3,'#e8bf54');
      for(let i=0;i<7;i++)line([[x+17+i*.95,23.5],[x+14.5+i*.95,27.1]],'#e8e5c9',.18);
    }
    // Perimeter and landside approach roads, bordered by clipped shoulders.
    for(const [x,z,w,d] of [[-247,80,122,7],[84,81,162,8],[224,-3,9,88],[103,55,126,7],[-243,-2,7,89],[-239,69,112,6]]){
      rect(x-.4,z-.4,w+.8,d+.8,'#acaa95');rect(x,z,w,d,'#505454');
      if(w>d)line([[x,z+d/2],[x+w,z+d/2]],'#dbd9c9',.16,[2.6,2.8]);
      else line([[x+w/2,z],[x+w/2,z+d]],'#dbd9c9',.16,[2.6,2.8]);
    }
    const busPath=new Path2D(),busCurve=landsideRoute();
    busCurve.getSpacedPoints(230).forEach((p,i)=>i?busPath.lineTo(p.x,p.z):busPath.moveTo(p.x,p.z));
    busPath.closePath();stroke(busPath,'#a4a28d',7.7);stroke(busPath,'#515654',7.05);
    c.setLineDash([2.6,2.8]);stroke(busPath,'#d1cdb8',.17);c.setLineDash([]);
    rect(141,66,78,12.5,'#646763');rect(102,91,92,10,'#787a6f');
    for(let x=142;x<219;x+=3.5)line([[x,66.6],[x,71.8]],'#dedcc5',.12);
    for(let x=103;x<193;x+=3.5)line([[x,94.8],[x,99.8]],'#e1ddc8',.12);
    line([[-230,31.9],[151,31.9]],'#ece3c9',.18,[2,2.3]);line([[-230,35.5],[151,35.5]],'#ece3c9',.18);
    for(const x of [-208,187]){for(let i=0;i<2;i++)line([[x-6,-42+i*.55],[x+6,-42+i*.55]],'#e3c457',.21);}
    // Fine aggregate is baked into this one procedural atlas to avoid tiled repetition.
    c.setTransform(1,0,0,1,0,0);
    const img=c.getImageData(0,0,W,H),data=img.data;
    for(let i=0;i<data.length;i+=4){const d=(rand()-.5)*13;data[i]+=d;data[i+1]+=d;data[i+2]+=d;}
    c.putImageData(img,0,0);
  });
}
function earthTexture(){
  const rand=seeded(907);
  return canvasTexture(2048,168,(c,w,h)=>{
    c.fillStyle='#493f34';c.fillRect(0,0,w,h);
    let y=0;
    const colors=['#4a4234','#554b3a','#665944','#574d3e','#6c5b49','#594d40','#4d4840','#554e44','#4e4b44','#514d45'];
    for(let k=0;y<h;k++){
      const start=y;y+=3+rand()*12;c.beginPath();c.moveTo(0,h);
      for(let x=0;x<=w;x+=4)c.lineTo(x,start+3.2*Math.sin(x/140+k*.9)+1.3*Math.sin(x/32+k)+rand()*1.4);
      c.lineTo(w,h);c.closePath();c.fillStyle=colors[Math.min(9,Math.floor(k*.75))];c.fill();
    }
    for(let i=0;i<57000;i++){
      const x=rand()*w,z=rand()*h;c.fillStyle=rand()<.5?'rgba(201,183,154,.22)':'rgba(24,28,25,.27)';
      c.fillRect(x,z,.5+rand()*2.1,.4+rand()*1.3);
    }
  });
}
export function buildGround(ctx) {
  const g=new THREE.Group();ctx.scene.add(g);
  const earth=earthTexture();
  const brown=material('#ede2d4',.97,0,{map:earth});
  const core=material('#454645',.9),edging=material('#73766b',.8),base=material('#343b3b',.47,.42), trimmed=material('#62615a',.5,.36);
  function side(a,b) {
    const x=b[0]-a[0],z=b[1]-a[1],len=Math.hypot(x,z),h=14.6;
    const f=mesh(g,new THREE.PlaneGeometry(len,h),brown,(a[0]+b[0])/2,-7.95,(a[1]+b[1])/2);
    f.rotation.y=Math.atan2(-z,x);
    const uv=f.geometry.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*len/160);
    earth.wrapS=THREE.RepeatWrapping;
  }
  // Three solids leave a real open section beneath the terminal.
  box(g,core,0,-7.9,-20.1,499.8,14.5,169.5);
  box(g,core,-186.55,-7.9,84.8,126.7,14.5,39.7);
  box(g,core,166.45,-7.9,84.8,166.7,14.5,39.7);
  side([-250,105],[-123,105]);side([83,105],[250,105]);side([250,105],[250,-105]);side([250,-105],[-250,-105]);side([-250,-105],[-250,105]);
  box(g,base,0,-16.1,0,500.45,1.75,210.45);box(g,trimmed,0,-15.22,0,500.2,.22,210.2);
  box(g,base,0,-17.32,0,497.8,.84,207.8);
  // Exclude the open cutaway from both pavement and the concrete cap.
  const tex=airfieldMap();
  // Weathered concrete, smooth worn touchdown zones and a broken sheen on the taxi pavement.
  const rough=canvasTexture(1024,432,(c,w,h)=>{
    const r=seeded(8202);c.scale(w/500,h/210);c.translate(250,105);
    c.fillStyle='#e7e7e7';c.fillRect(-250,-105,500,210);
    c.fillStyle='#a9a9a9';c.fillRect(-241,-36,480,21);c.fillStyle='#aeaeae';c.fillRect(-239,-18,390,73);
    c.fillStyle='#666666';c.fillRect(-236,-80,472,32);
    for(let i=0;i<1700;i++){const x=r()*470-235,z=-77+r()*26,v=r()>.5?'200':'50';c.fillStyle='rgba('+[v,v,v].join(',')+',.15)';c.fillRect(x,z,1+r()*23,.1+r()*.8);}
  });
  rough.colorSpace=THREE.NoColorSpace;
  const emission=canvasTexture(2048,860,(c,w,h)=>{
    c.fillStyle='black';c.fillRect(0,0,w,h);c.scale(w/500,h/210);c.translate(250,105);c.globalCompositeOperation='lighter';
    function light(x,z,rx,rz,rgb,a) {
      c.save();c.translate(x,z);c.scale(rx,rz);
      const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba('+rgb+','+a+')');
      g.addColorStop(.37,'rgba('+rgb+','+(a*.71)+')');g.addColorStop(1,'rgba('+rgb+',0)');
      c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
    }
    for(const x of [-117,-52,17,77,-193,134]){
      const z=x===134?1:x===-193?13:26;
      light(x,z-7,15.8,18.5,'255,187,117',.56);light(x,z-6,8.4,12,'255,221,169',.29);
    }
    for(let x=-231;x<=231;x+=9.65)for(const sign of [-1,1]){
      const z=-64+14.45*sign;light(x,z,1.2,2.1,'255,215,152',.43);
      light(x,z-sign*1.35,.28,2,'255,228,175',.43);
    }
    for(let x=-232;x<=231;x+=12)for(const sign of [-1,1]){
      const z=-26+sign*9.05;light(x,z,1.23,1.8,'81,139,251',.43);
    }
    for(const [x,z] of [[143,80],[212,79],[-135,77]])light(x,z+3,9,11,'255,202,144',.55);
  });
  const capMat=material('#ffffff',.95,.075,{map:tex,roughnessMap:rough,emissiveMap:emission,emissive:0xffffff,emissiveIntensity:.5,envMapIntensity:.86});
  capMat.name='Airfield pavement';
  const capEdge=new THREE.BoxGeometry(1,1,1);
  // The asphalt atlas is the top face. A second coplanar face would flicker at overview distances.
  const sideIndices=Array.from(capEdge.index.array);sideIndices.splice(12,6);capEdge.setIndex(sideIndices);capEdge.clearGroups();
  function pad(x1,x2,z1,z2){
    const w=x2-x1,d=z2-z1;mesh(g,capEdge,edging,(x1+x2)/2,-.36,(z1+z2)/2).scale.set(w,.7,d);
    const geo=new THREE.PlaneGeometry(w,d);geo.rotateX(-Math.PI/2);
    const pos=geo.attributes.position, uv=geo.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,(pos.getX(i)+(x1+x2)/2+250)/500,1-(pos.getZ(i)+(z1+z2)/2+105)/210);
    const o=mesh(g,geo,capMat,(x1+x2)/2,.006,(z1+z2)/2);o.castShadow=false;
  }
  pad(-250,250,-105,84);pad(-250,-123,84,105);pad(83,250,84,105);
  batchStatic(g);
  return night=>{capMat.emissiveIntensity=.13+night*.97;};
}
