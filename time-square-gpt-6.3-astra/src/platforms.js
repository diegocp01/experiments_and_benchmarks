import {roadbed} from './refuge.js';
import {ruptureAt} from './lava.js';
import {trafficPlan,drive,queueOffset,wheels,GREEN} from './traffic.js';
import {roadContact,fallingVehicle} from './road-contact.js';
import {landing,helipad,theatre} from './theatre.js';
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {inside,CUT,FORK,STAIRS,REVEAL,STILL} from './game.js';

const gantryHeight=20.44;

export function painted(w,h,paint){
  const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}
export function panel(map,w,h,x,y,z,parent,angle=0) {
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide}));
  m.position.set(x,y,z);m.rotation.y=angle;parent.add(m);return m;
}
export function batch(parent){
  const geo=[[],[]];
  function add(shape,color,lit){
    const a=new Float32Array(shape.attributes.position.count*3),c=new T.Color(color);
    for(let i=0;i<a.length;i+=3)c.toArray(a,i);
    shape.setAttribute('color',new T.BufferAttribute(a,3));
    geo[+lit].push(shape);
  }
  function box(x,y,z,w,h,d,color,lit=false,rz=0,rx=0,ry=0){
    const shape=new T.BoxGeometry(w,h,d);
    shape.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z);
    add(shape,color,lit);
  }
  function cylinder(x,y,z,r,h,color,lit=false,rx=0,rz=0,base=r){
    const shape=new T.CylinderGeometry(r,base,h,12);
    shape.rotateX(rx).rotateZ(rz).translate(x,y,z);
    add(shape,color,lit);
  }
  function globe(x,y,z,r,color,lit=false){
    add(new T.SphereGeometry(r,14,9).translate(x,y,z),color,lit);
  }
  function commit(){
    for(let i=0;i<2;i++)if(geo[i].length){
      const M=i?T.MeshBasicMaterial:T.MeshLambertMaterial;
      parent.add(new T.Mesh(mergeGeometries(geo[i]),new M({vertexColors:true})))
      geo[i].length=0;
    }
  }
  return {box,cylinder,globe,commit};
}
function deck(p){
  if(p.kind==='rail')return landing(p,batch,painted);
  const group=new T.Group();
  if(p.kind==='roof'){helipad(group,batch,painted);return group}
  const {box,commit}=batch(group),w=p.w,d=p.d;
  const steel=0x57647a,yellow=0xffa41a;
  {
    box(0,-.14,0,w,.26,d,0x098753);
    for(const j of [-1,1]){
      box(j*w/2,-.085,0,.06,.16,d,0xffcf39,true);
      box(j*.6,-.28,0,.1,.12,d,steel);
      box(0,-.065,j*d/2,w,.13,.06,yellow,true);
    }
    const map=painted(1024,170,(c,w,h)=>{
      c.fillStyle='#007457';c.fillRect(0,0,w,h);c.strokeStyle='white';c.lineWidth=7;c.strokeRect(6,6,w-12,h-12);
      c.fillStyle='white';c.font='bold 128px Arial';c.textAlign='center';c.fillText('BROADWAY',510,128)
    });
    const sign=panel(map,d,w,0,.014,0,group);sign.rotation.set(-Math.PI/2,0,Math.PI/2);
  }
  commit();return group;
}
function arrowMap(){
  return painted(256,192,(c)=>{
    c.lineJoin='round';c.lineCap='round';c.shadowColor='#00fcff';c.shadowBlur=16;
    for(const y of [39,98]){
      c.beginPath();c.moveTo(44,y);c.lineTo(128,y+46);c.lineTo(212,y);
      c.strokeStyle='#062639';c.lineWidth=40;c.stroke();
      c.strokeStyle='#52ffee';c.lineWidth=27;c.stroke();
      c.strokeStyle='#edffff';c.lineWidth=10;c.stroke();
    }
  });
}
export function platforms(scene,g,vehicle){
  const map=arrowMap();
  const supports=roadbed(g.platforms,scene);
  const shadow=panel(painted(128,128,c=>{
    const f=c.createRadialGradient(64,64,0,64,64,63);
    f.addColorStop(0,'#100916ed');f.addColorStop(.5,'#1303276b');f.addColorStop(1,'#0000');
    c.fillStyle=f;c.fillRect(0,0,128,128)
  }),1.25,.88,0,0,0,scene);
  shadow.rotation.x=-Math.PI/2;
  const arrow=panel(map,1.67,1.25,0,0,0,scene);
  const objs=g.platforms.map(p=>{
    const obj=['rail','sign','roof'].includes(p.kind)?deck(p):vehicle(p.kind,p.w,p.d,p.id);
    scene.add(obj);
    if(p.kind==='bus'||p.kind==='sign'){
      const paint=batch(obj),dir=p.kind==='sign'?0xffd439:0x172b4a;
      for(const j of [-1,1]){
        const x=(p.w*.5-.18)*j;
        paint.box(x,.097,-p.d*.5+.19,.22,.035,.32,0xffb228,true);
        paint.box(x,.097,-p.d*.5+.66,.22,.035,.3,dir,true);
      }
      if(p.kind==='bus')for(const j of [-1,1])for(const k of [0,1])
        paint.box(.18*j,.036,-p.d*.5+.76+k*.39,.46,.014,.12,dir,true,0,0,-j*.58);
      if(p.kind==='sign')for(const j of [-1,1])for(const k of [-1,1]){
        const span=gantryHeight-p.baseY;
        paint.box(j*.8,span*.5,k*4.25,.024,span,.024,0x27242e);
        paint.box(j*.8,.12,k*4.25,.12,.24,.12,0xff9b13,true)
      }
      paint.commit()
    }
    const rails=new T.Group(),{box,commit}=batch(rails);
    const color=p.id===CUT?0xffde2c:0x42ffed;
    const w=p.kind==='cab'?.84:p.w/2-.08,d=p.kind==='cab'?.97:p.d/2-.14;
    for(const s of [-1,1]){
      box(s*w,.115,0,.062,.06,d*2,color,true);
      for(const e of [-1,1])box(s*(w-.29),.115,e*d,.63,.06,.06,color,true)
    }
    commit();obj.add(rails);
    return {obj,rails,release:STILL+REVEAL*ruptureAt(p.x,p.z)};
  });
  return (t,cam,clean,feet)=>{
    supports(t,g);
    const guide=T.MathUtils.smoothstep(g.heat,.81,.99);
    const below=g.platforms.filter(p=>inside(p,g.x,g.z,.1)&&p.y<=g.y+.1).sort((a,b)=>b.y-a.y)[0];
    shadow.visible=guide>0&&!!below&&below.y>.1;
    if(below){shadow.position.set(feet.x,below.y+.037,feet.z);shadow.material.opacity=guide*Math.max(.22,1-(g.y-below.y)*.25)}
    for(const p of g.platforms){
      const {obj,rails,release}=objs[p.id];
      const extra=queueOffset(p.id,t);
      obj.position.set(p.x,p.y,p.z+extra);
      if(p.id<STAIRS)wheels(obj,queueOffset(p.id,0)-extra,extra===0||extra===queueOffset(p.id,0));
      // Keep the long bus deck on its collision plane as it sinks.
      if(p.age>=0&&p.id<STAIRS&&p.kind!=='bus'){
        const a=p.age;
        obj.rotation.z=.025*Math.sin(6*a)+.0025*Math.sin(38*a)+.13*Math.max(0,a-3.85);
        obj.rotation.x=.028*Math.sin(4*a)+.18*Math.max(0,a-3.85);
      }else{
        obj.rotation.set(0,0,0);
        // Suspension compresses, rebounds, and settles before the jump is
        // enabled. Never change the roof plane during a playable landing.
        if(p.id<STAIRS&&p.id>0&&g.heat>0&&g.heat<1){
          const tau=Math.max(0,t-release);
          const kick=Math.sin(tau*18)*Math.exp(-tau*5.4)*(1-T.MathUtils.smoothstep(g.heat,.85,1));
          obj.position.y-=.14*kick;
          obj.rotation.x=.038*kick;
          obj.rotation.z=.052*kick*Math.cos(p.id*2.3);
        }
      }
      obj.visible=p.y>-.55&&(p.id!==CUT||g.heat>.45);
      rails.visible=guide>0&&(p.id===g.aim||g.last===FORK&&(p.id===CUT||p.id===7));
      if(rails.visible){
        rails.scale.z=guide;
        if(p.kind==='cab')rails.position.z=.21;
      }
    }
    const dest=g.platforms[g.aim];
    arrow.visible=guide>0&&!clean&&!!dest&&dest.y>.14&&g.mode!=='dead';
    if(arrow.visible){
      arrow.position.set(dest.x,dest.y+1.04+.15*Math.sin(t*3.6),dest.z+(dest.d>6?2.1:0));
      arrow.quaternion.copy(cam.quaternion);
      arrow.scale.setScalar(g.last>=STAIRS?.65:1);
      arrow.material.opacity=guide*Math.min(1,arrow.position.distanceTo(cam.position)/6);
    }
  }
}

export function streets(scene,vehicle,images,pavement){
  const {box,cylinder,globe,commit}=batch(scene);
  const iron=0x24253a,steel=0x50506a,white=0xddefff,orange=0xffb322;
  const radial=painted(128,128,c=>{
    const f=c.createRadialGradient(64,64,0,64,64,64);
    for(const [u,col] of [[0,'#fff'],[.12,'#ffffffaa'],[.36,'#ffffff41'],[1,'#ffffff00']])f.addColorStop(u,col);
    c.fillStyle=f;c.fillRect(0,0,128,128);
  });
  function flare(x,y,z,color,size){
    const halo=new T.Sprite(new T.SpriteMaterial({map:radial,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    halo.position.set(x,y,z);halo.scale.setScalar(size);scene.add(halo);return halo;
  }
  theatre(scene,images[7],{batch,painted,flare});
  // The shortcut rig drops with its sign once the eruption starts.
  const gantry=new T.Group();
  scene.add(gantry);
  const rig=batch(gantry);
  for(const z of [-53.15,-61.65]){
    const {box}=rig;
    box(8,gantryHeight,z,15.1,.178,.21,iron);
    box(8,gantryHeight+.69,z,15.1,.131,.141,steel);
    for(let i=0;i<18;i++)box(1+i*.82,gantryHeight+.33,z,.98,.058,.058,steel,false,i%2===0?.66:-.66);
    box(12.83,gantryHeight*.5,z,.35,gantryHeight,.36,iron);
    box(12.83,gantryHeight*.5,z+.18,.06,gantryHeight,.06,0xff7041,true);
    box(1.8,gantryHeight-.04,z,2.75,.12,.35,orange,true);
  }
  rig.commit();
  const signs=['Broadway','W 45 St','7 Av','W 44 St','W 43 St','W 46 St'];
  const streetLabels=signs.map(label=>painted(512,112,(c,w,h)=>{
    const grad=c.createLinearGradient(0,0,0,h);
    grad.addColorStop(0,'#207660');grad.addColorStop(1,'#005343');
    c.fillStyle=grad;c.fillRect(0,0,w,h);c.strokeStyle='#d4f6e8';c.lineWidth=4;c.strokeRect(6,6,w-12,h-12);
    c.fillStyle='white';c.font='bold 81px Arial';c.textAlign='center';c.fillText(label,w*.5,84,w-42);
    for(const x of [14,498])for(const y of [14,98]){c.fillStyle='#101b1f';c.fillRect(x-2,y-2,4,4)}
  }));
  const directions=[1,-1].map(dir=>painted(512,146,(c,w,h)=>{
    c.fillStyle='#eef4f0';c.fillRect(0,0,w,h);
    c.fillStyle='#0b1017';c.fillRect(5,5,w-10,h-10);
    c.save();c.translate(w/2,h/2);c.scale(dir,1);
    c.fillStyle='#eef4f0';c.beginPath();
    for(const [x,y] of [[-231,-38],[149,-38],[149,-62],[239,0],[149,62],[149,38],[-231,38]])c.lineTo(x,y);
    c.closePath();c.fill();c.restore();
    c.fillStyle='#111920';c.font='900 66px Arial';c.textAlign='center';c.fillText('ONE WAY',w/2-40*dir,96,358);
  }));
  const stop=painted(256,256,c=>{
    c.fillStyle='#100f12';c.fillRect(0,0,256,256);
    c.strokeStyle=c.fillStyle='#ff7622';c.lineWidth=21;c.lineCap='round';c.lineJoin='round';
    c.beginPath();c.moveTo(167,181);c.lineTo(119,180);c.lineTo(59,108);c.stroke();
    for(let i=0;i<4;i++){
      c.beginPath();c.moveTo(89+29*i,[52,32,40,62][i]);c.lineTo(89+29*i,145);c.stroke();
    }
    c.beginPath();c.roundRect(78,105,109,109,39);c.fill();c.fillRect(103,197,60,30);
    c.fillStyle='rgba(0,0,0,.38)';
    for(let i=0;i<256;i+=7){c.fillRect(i,0,1,256);c.fillRect(0,i,256,1)}
  });
  const pedestrianSignals=[];
  const walk=painted(256,256,c=>{
    c.fillStyle='#100f12';c.fillRect(0,0,256,256);
    c.strokeStyle=c.fillStyle='#ebfaff';c.lineCap=c.lineJoin='round';c.lineWidth=20;
    c.beginPath();c.arc(142,43,20,0,Math.PI*2);c.fill();
    c.beginPath();c.moveTo(58,123);c.lineTo(84,89);c.lineTo(133,81);
    c.lineTo(166,118);c.lineTo(200,135);c.stroke();
    c.beginPath();c.lineWidth=34;c.moveTo(132,83);c.lineTo(111,144);c.stroke();
    c.beginPath();c.lineWidth=24;c.moveTo(47,221);c.lineTo(112,140);
    c.lineTo(153,171);c.lineTo(169,221);c.stroke();
  });
  const housing=0xf49b19, cast=0x171c23, signalPole=0x45474b;
  // Southbound along Seventh. Westbound cross traffic on odd streets,
  // eastbound on the even ones. The plaza takes up more width to the east.
  const bulbs=[];
  const heads=[[-1,-15.75,11.21,0],[1,-17.3,11.44,1],
    [-1,-84.7,5.37,3],[1,-85.3,11.34,3],
    [-1,-146.8,.54,4],[1,-146.8,11.35,4]];
  for(const [n,[s,z,x,street]] of heads.entries()){
    const X=x*s,len=n<2?4.65:4.1,Y=5.88+(n%2)*.3;
    cylinder(X,Y/2,z,.078,Y+.28,signalPole,false,0,0,.112);
    cylinder(X,.46,z,.177,.92,cast,false,0,0,.248);
    for(const h of [.26,.83,.97,2.32,Y-.05])cylinder(X,h,z,h>1?.128:.207,.062,steel);
    cylinder(X-s*len/2,Y,z,.073,len+.25,signalPole,false,0,Math.PI/2);
    box(X-.87*s,Y-.56,z,2.03,.065,.065,signalPole,false,.57*s);
    const sx=X-s*len;
    box(sx,Y-.13,z,.15,.26,.124,signalPole);
    box(sx,Y-.972,z,.62,1.636,.315,housing);
    for(let j=0;j<3;j++){
      const h=Y-.441-j*.523;
      box(sx,h,z+.164,.529,.498,.044,cast);
      cylinder(sx,h,z+.217,.208,.093,0x0e1117,false,Math.PI/2);
      cylinder(sx,h,z+.271,.161,.044,[0x2c0d12,0x241a13,0x0e2321][j],true,Math.PI/2);
      if(j!==1){
        const color=j===0?0xff160a:0x42ff95;
        const lens=new T.Mesh(new T.CircleGeometry(.16,20),new T.MeshBasicMaterial({color}));
        lens.position.set(sx,h,z+.297);scene.add(lens);
        bulbs.push({lens,glow:flare(sx,h,z+.45,color,1.73),red:j===0,near:n<2});
      }
      // Sun visor over the lens. Leave the lower half of its arc open.
      for(let k=-2;k<=2;k++){
        const a=k*.53;
        box(sx+.209*Math.sin(a),h+.209*Math.cos(a),z+.305,.121,.018,.243,cast,false,-a);
      }
    }

    const sign=panel(streetLabels[street],2.62,.574,X-s*1.36,Y-.56,z+.22,scene,-s*.063);
    sign.material.transparent=false;sign.material.depthWrite=true;
    for(const j of [-1,1])box(X-s*1.36+j*.84,Y-.11,z+.16,.05,.4,.05,steel);
    if(street!==0&&street!==2){
      const blade=panel(directions[+(street===3)],1.58,.45,X-s*.57,Y-1.18,z+.201,scene);
      blade.material.transparent=false;blade.material.depthWrite=true;
      box(X-s*.57,Y-1.18,z+.165,1.61,.48,.052,cast);
    }
    const cross=panel(streetLabels[2],2.47,.54,X-s*.147,Y-1.79,z-.95,scene,-s*Math.PI*.5);
    cross.material.transparent=false;cross.material.depthWrite=true;
    box(X,Y-1.79,z-.95,.21,.55,2.48,signalPole);
    // Pedestrian stop signal with the amber palm facing the crosswalk.
    const px=X-s*.392;
    box(px,2.97,z,.677,.66,.31,housing);
    box(px,2.97,z+.16,.591,.592,.036,cast);
    const hand=panel(stop,.538,.539,px,2.97,z+.185,scene);
    if(n<2)pedestrianSignals.push(hand);
    box(px,3.29,z+.25,.63,.028,.25,cast);
    box(X,1.48,z+.113,.186,.351,.113,housing);
    cylinder(X,1.457,z+.178,.052,.028,cast,false,Math.PI/2);
  }
  // The northern crossing is visible when looking back at the red steps.
  for(const [x,z,street] of [[-10.93,28.2,5],[11.45,28.14,5],[-11.17,55.4,2]]){
    const dir=Math.sign(x);
    cylinder(x,2.61,z,.077,5.22,steel,false,0,0,.111);
    cylinder(x,.421,z,.166,.84,cast,false,0,0,.215);
    box(x-dir*.93,5.13,z,2.38,.088,.084,steel);
    box(x-dir*.98,4.63,z,2.32,.55,.088,cast);
    panel(streetLabels[street],2.28,.51,x-dir*.98,4.63,z-.054,scene,Math.PI);
    box(x,2.9,z,.591,.62,.281,housing);
    panel(stop,.505,.515,x,2.9,z-.149,scene,Math.PI);
  }
  const subway=painted(512,120,c=>{
    c.fillStyle='#070f18';c.fillRect(0,0,512,120);
    c.fillStyle='white';c.fillRect(9,9,494,3);c.font='bold 72px Arial';c.fillText('Subway',18,86);
    for(let i=0;i<3;i++){
      c.fillStyle=['#eb2428','#fbc31d','#8e3fc1'][i];c.beginPath();c.arc(335+64*i,62,29,0,Math.PI*2);c.fill();
      c.fillStyle=i===1?'black':'white';c.font='bold 40px Arial';c.fillText(['1','N','7'][i],323+64*i,76);
    }
  });
  const rail=0x163735;
  for(const [x,z] of [[-9.6,-148],[12.39,-150.1]]){
    box(x,.048,z,2.52,.092,4.87,0x10131e);
    for(const side of [-1,1]){
      const X=x+side*1.17;
      box(X,.164,z,.187,.328,4.83,rail);
      for(let i=0;i<21;i++)box(X,.86,z+2.2-i*.224,.036,1.226,.036,rail);
      for(const h of [.351,1.29,1.46])box(X,h,z,.088,.088,4.82,rail);
      for(const dz of [-2.33,0,2.33])box(X,.742,z+dz,.124,1.49,.124,rail);
      cylinder(X,1.241,z+2.30,.067,2.48,rail);
      cylinder(X,2.42,z+2.30,.166,.14,rail);
      globe(X,2.61,z+2.30,.209,0x81ffd2,true);
      cylinder(X,2.602,z+2.30,.218,.031,rail);
      flare(X,2.65,z+2.30,0x4bffc2,1.69);
    }
    box(x,1.768,z+2.32,2.46,.625,.1,rail);
    panel(subway,2.39,.56,x,1.768,z+2.38,scene);
  }
  // Pedestrian protection bollards, litter bins and hydrants mark the curb.
  for(const s of [-1,1]){
    const X=s*11.44;
    for(const [start,end] of (s<0?[[-13.1,25.3]]:[[-39,-27.1],[-73,-58]])){
      for(let z=start;z<end;z+=1.79){
        if(Math.abs(z-5.5)<.38||Math.abs(z+8)<.7||Math.abs(z+11.8)<.9||Math.abs(z-4.29)<.9)continue;
        cylinder(X,.452,z,.092,.912,steel);
        cylinder(X,.092,z,.124,.185,cast);
        cylinder(X,.77,z,.094,.055,white);
        cylinder(X,.91,z,.086,.018,0xaaafbc);
      }
    }
    for(const z of [-30.5,-3.41,17.48]){
      const x=X+s*.894;
      cylinder(x,.549,z,.358,1.1,cast,false,0,0,.308);
      cylinder(x,1.01,z,.38,.125,rail);
      cylinder(x,1.107,z,.273,.009,0x050b11);
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6;
        box(x+Math.cos(a)*.339,.49,z+Math.sin(a)*.339,.036,.96,.036,steel);
      }
      const h=z-1.206;
      cylinder(x,.411,h,.141,.799,cast);
      cylinder(x,.784,h,.162,.093,steel);
      cylinder(x,.406,h,.117,.448,cast,false,Math.PI/2);
      cylinder(x,.406,h+.222,.096,.047,steel,false,Math.PI/2);
      globe(x,.816,h,.135,0x9fa7b4);
      cylinder(x,.939,h,.053,.085,steel);
    }
  }
  commit();
  const road=roadContact(pavement);
  const traffic=trafficPlan().map(driver=>{
    const {type,seed}=driver;
    const kind=type==='car'?'cab':type;
    const car=vehicle(kind,kind==='bus'?3.2:kind==='cab'?2.55:2.85,kind==='bus'?8.4:kind==='cab'?3.1:4.7,seed,type==='car',true);
    const {base,track,wheelbase}=car.userData;
    const fall=driver.cross?null:fallingVehicle(driver,road,track,wheelbase,base);
    scene.add(car);
    return {car,base,driver,fall};
  });
  return (t,g)=>{
    gantry.visible=g.heat>.45;
    for(const sign of pedestrianSignals)sign.material.map=t>=GREEN?walk:stop;
    for(const {lens,glow,red,near} of bulbs){
      const stopped=!near||t<GREEN;
      glow.visible=lens.visible=red===stopped&&g.heat<(near?.62:.33);
    }
    for(const {car,base,driver,fall} of traffic){
      const pose=t<=STILL||driver.cross?drive(driver,t):fall(t);
      const {x,z,yaw,brake,distance}=pose;
      const height=pose.y??0;
      car.visible=Math.abs(x)<93&&Math.abs(z-g.z)<91&&height> -base-1.7;
      if(!car.visible)continue;
      wheels(car,distance,brake,pose.compression);
      // The mesh origin is on the roof. Keep the tire contact plane
      // fixed under suspension compression and braking-induced dive.
      const pitch=pose.pitch??pose.a*.004,roll=pose.roll??0;
      const dx=-Math.sin(roll)*base,dz=Math.sin(pitch)*Math.cos(roll)*base;
      car.position.set(x+dx*Math.cos(yaw)+dz*Math.sin(yaw),
        base*Math.cos(pitch)*Math.cos(roll)+height,
        z+dz*Math.cos(yaw)-dx*Math.sin(yaw));
      car.rotation.set(pitch,yaw,roll,'YXZ');
    }
  }
}
