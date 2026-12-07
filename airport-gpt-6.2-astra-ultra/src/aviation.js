import * as THREE from 'three';
import {batchStatic, material, mesh, box, beam, cylinder, canvasTexture, clamp, smooth} from './kit.js';

const TAU = Math.PI * 2;
const gateX = [-80, -17, 46];
const identities = [
  {airline:'Meridian', id:'MR 418', ink:'#193344', accent:'#db9852', edge:'#f3d4a0', plate:'N418MD'},
  {airline:'Aster', id:'AS 206', ink:'#304d53', accent:'#8ccbc5', edge:'#ffcf7d', plate:'C-FASR'},
  {airline:'Solenne', id:'SL 731', ink:'#76372f', accent:'#e39762', edge:'#f6c681', plate:'F-HSLN'}
];
const V = (x,y,z)=>new THREE.Vector3(x,y,z);
const carWheel = new THREE.CylinderGeometry(1,1,1,14).rotateZ(Math.PI/2);
const round = new THREE.SphereGeometry(1,18,12);
const bodyRings = [
  [-18.2,.025,.035,4.38],[-17.6,.34,.38,4.32],[-16,.76,.83,4.19],
  [-13.7,1.20,1.22,3.95],[-11,1.56,1.59,3.72],[-7.6,1.80,1.83,3.58],
  [-4.8,1.88,1.92,3.53],[7.5,1.88,1.92,3.53],[9.8,1.85,1.89,3.51],
  [11.5,1.79,1.78,3.49],[13.1,1.68,1.58,3.42],[14.3,1.47,1.29,3.31],
  [15.5,1.21,1.00,3.17],[16.45,.98,.75,3.12],[17.1,.74,.56,3.10],[17.58,.47,.35,3.10],[17.85,.025,.028,3.10]
];
const tailZ=bodyRings[0][0], noseZ=bodyRings.at(-1)[0], length=noseZ-tailZ;

function fuselageSection(z) {
  let i=0;
  while(i<bodyRings.length-2 && z>bodyRings[i+1][0]) i++;
  const a=bodyRings[i], b=bodyRings[i+1], u=clamp((z-a[0])/(b[0]-a[0]));
  const prev=bodyRings[Math.max(0,i-1)], next=bodyRings[Math.min(bodyRings.length-1,i+2)];
  const interp=k=>{
    const d=b[0]-a[0];
    const ma=(b[k]-prev[k])/(b[0]-prev[0])*d, mb=(next[k]-a[k])/(next[0]-a[0])*d;
    return a[k]+ma*u+(3*(b[k]-a[k])-2*ma-mb)*u*u+(2*(a[k]-b[k])+ma+mb)*u*u*u;
  };
  return [interp(1),interp(2),interp(3)];
}
function bodyGeo() {
  const verts=[], uvs=[], indices=[];
  const sides=72, steps=96;
  for(let j=0;j<=steps;j++){
    const u=j/steps, z=tailZ+length*u,[rx,ry,cy]=fuselageSection(z);
    for(let k=0;k<=sides;k++){
      const a=k/sides*TAU;
      verts.push(Math.sin(a)*rx,cy+Math.cos(a)*ry,z); uvs.push(u,1-k/sides);
      if(j<steps && k<sides){
        const a=j*(sides+1)+k,b=a+sides+1;
        indices.push(a,b,b+1,a,b+1,a+1);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  g.setIndex(indices);g.computeVertexNormals();return g;
}
function airframePaint(livery, index){
  return canvasTexture(3072,1024,(c,w,h)=>{
    const U=z=>(z-tailZ)/length*w;
    c.fillStyle='#f5f5ef';c.fillRect(0,0,w,h);
    // Match the paint and lettering on the port and starboard sides.
    for(const sign of [1,-1]){
      c.save();
      if(sign<0){c.translate(w,h);c.rotate(Math.PI)}
      const X=z=>sign===1?U(z):w-U(z);
      const rect=(z1,z2,y,dy)=>c.fillRect(Math.min(X(z1),X(z2)),y,Math.abs(X(z2)-X(z1)),dy);
      c.fillStyle='#b5bfbe';c.fillRect(0,353,w,161);
      c.fillStyle=livery.ink;c.beginPath();c.moveTo(X(-18.2),-3);c.lineTo(X(-12.9),96);
      c.bezierCurveTo(X(-10.7),240,X(-8.2),305,X(-3),312);c.lineTo(X(17.85),322);
      c.lineTo(X(17.85),351);c.lineTo(X(-18.2),439);c.closePath();c.fill();
      c.strokeStyle=livery.accent;c.lineWidth=9;c.beginPath();c.moveTo(X(-18.2),64);
      c.bezierCurveTo(X(-12),146,X(-13),291,X(-4),312);c.lineTo(X(17.85),323);c.stroke();
      c.strokeStyle='rgba(65,85,89,.15)';c.lineWidth=1;
      for(let z=-13.5;z<16;z+=1.72){c.beginPath();c.moveTo(X(z),5);c.lineTo(X(z),510);c.stroke()}
      c.strokeStyle='rgba(75,85,86,.34)';c.lineWidth=2.2;
      for(const z of (livery.freight?[11.35]:[-11.5,.6,2.1,10.5])){
        const dx= Math.abs(X(z+.75)-X(z));
        c.beginPath();c.roundRect(X(z)-dx/2,168,dx,118,12);c.stroke();
        c.fillStyle='#2c454b';c.beginPath();c.roundRect(X(z)-9,189,18,20,5);c.fill();
        c.fillStyle='#aa6846';c.fillRect(X(z)+11,233,9,3);
      }
      for(let z=-10.6;!livery.freight && z<10;z+=.715){
        if(Math.abs(z-.6)<.55 || Math.abs(z-2.1)<.53)continue;
        const x=X(z);
        c.fillStyle='#aab6b6';c.beginPath();c.roundRect(x-14,199,28,39,11);c.fill();
        const grd=c.createLinearGradient(x,201,x,236);grd.addColorStop(0,'#526c78');grd.addColorStop(.48,'#243d4a');grd.addColorStop(1,'#1e3037');
        c.fillStyle=grd;c.beginPath();c.roundRect(x-11,202,22,33,8);c.fill();
        c.fillStyle='rgba(202,225,222,.5)';c.fillRect(x-7,205,14,2);
      }
      c.fillStyle=livery.ink;c.textAlign='center';c.font=index===2?'bold 75px Georgia':'bold 70px Arial';
      const title=(value,z,y)=>{c.save();c.translate(X(z),y);c.scale(-1,1);c.fillText(value,0,0);c.restore()};
      title(livery.airline.toUpperCase(),livery.freight?-.8:6,livery.freight?204:165);
      c.font='23px Arial';title(livery.plate,-7.9,263);
      c.fillStyle=livery.accent;rect(-9.9,-8.9,252,4);
      // The five angled cockpit panes wrap across the tapered nose.
      const pane=(pts)=>{
        c.beginPath();pts.forEach(([z,y],n)=>n?c.lineTo(X(z),y):c.moveTo(X(z),y));c.closePath();
        c.fillStyle='#283d48';c.fill();c.strokeStyle='#a7ada9';c.lineWidth=2;c.stroke();
      };
      pane([[12.15,140],[12.74,115],[13.43,118],[12.92,165],[12.23,173]]);
      pane([[12.83,111],[13.38,76],[14.52,79],[13.57,118]]);
      pane([[13.46,71],[13.98,24],[15.21,25],[14.57,78]]);
      pane([[14.00,21],[14.05,3],[15.31,3],[15.24,23]]);
      c.restore();
    }
  });
}

function cabinLights(index){
  return canvasTexture(1536,512,(c,w,h)=>{
    c.fillStyle='#000';c.fillRect(0,0,w,h);c.scale(.5,.5);
    for(const side of [1,-1]){
      c.save();if(side<0){c.translate(3072,1024);c.rotate(Math.PI)}
      for(let z=-10.6,k=0;z<10;z+=.715,k++){
        if(Math.abs(z-.6)<.55||Math.abs(z-2.1)<.53||((k+index)%11===4))continue;
        const u=(z-tailZ)/length,x=(side===1?u:1-u)*3072;
        const shade=(k*7+index*3)%9;
        c.fillStyle=['#c2c9ac','#e6d09f','#baa885','#ebd8aa'][k%4];
        c.beginPath();c.roundRect(x-10,205+shade,20,28-shade,7);c.fill();
      }
      c.restore();
    }
  });
}
function cargoDoor(root,stat,m,freight=false){
  const top=freight?5.17:3.97,bottom=freight?3.06:2.66,z0=freight?6.25:7.62,z1=freight?9.95:9.61,side=freight?1:-1;
  function surface(y,z,offset){
    const [rx,ry,cy]=fuselageSection(z);
    return [side*(rx*Math.sqrt(1-((y-cy)/ry)**2)+offset),y,z];
  }
  const hinge=surface(top,(z0+z1)*.5,.062),pivot=new THREE.Group();pivot.position.fromArray(hinge);root.add(pivot);
  const local=(y,z,offset)=>surface(y,z,offset).map((v,i)=>v-hinge[i]);
  for(let j=0;j<7;j++){
    const ya=bottom+(top-bottom)*j/7,yb=bottom+(top-bottom)*(j+1)/7;
    pocket(stat,[surface(ya,z0,.031),surface(ya,z1,.031),surface(yb,z1,.031),surface(yb,z0,.031)],m.dark);
    pocket(pivot,[local(ya,z0,.060),local(ya,z1,.060),local(yb,z1,.060),local(yb,z0,.060)],m.door);
  }
  for(const z of [z0+.12,z0+.62,z1-.62,z1-.12])beam(pivot,m.metal,local(bottom+.12,z,.019),local(top-.11,z,.025),.031,5);
  for(const z of [z0+.15,z0+.52,z0+.90,z1-.50,z1-.15])beam(stat,m.metal,surface(bottom+.055,z,.052),surface(bottom+.10,z,.065),.043,5);
  return batchStatic(pivot);
}
function pocket(g,pts,m) {
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pts.flat(),3));
  const ind=[];for(let i=1;i<pts.length-1;i++)ind.push(0,i,i+1);
  geo.setIndex(ind);geo.computeVertexNormals();return mesh(g,geo,m);
}
function ellipsoid(g,m,x,y,z,rx,ry,rz) {
  const s=mesh(g,round,m,x,y,z);s.scale.set(rx,ry,rz);return s;
}
function foil(g, stations, side, m){
  const verts=[],idx=[];
  // Leading-edge radius, convex upper skin and a thin trailing edge.
  const chord=[[0,0],[.055,.49],[.18,.84],[.34,1],[.64,.67],[1,.02],[.83,-.12],[.35,-.33],[.10,-.27]];
  for(let j=0;j<stations.length;j++){
    const [x,y,le,te,thick]=stations[j];
    for(const [f,h] of chord)verts.push(side*x,y+h*thick,le+(te-le)*f);
    if(j===stations.length-1)continue;
    for(let k=0;k<chord.length;k++){
      const n=chord.length,a=j*n+k,b=j*n+(k+1)%n;idx.push(a,a+n,b+n,a,b+n,b);
    }
  }
  const g3=new THREE.BufferGeometry();g3.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  if(side===-1)idx.reverse();
  g3.setIndex(idx);g3.computeVertexNormals();mesh(g,g3,m);
}
const wingStations=[[1.35,2.76,4.4,-6.45,.66],[4.2,2.94,2.86,-6.0,.55],[6.8,3.11,1.26,-5.92,.42],[10.7,3.48,-1.0,-6.20,.29],[14.6,3.88,-3.25,-6.51,.18],[16.9,4.13,-4.51,-6.40,.10],[17.6,4.28,-5.10,-6.28,.07]];
function wingPoint(x,f){
  let i=0;while(i<wingStations.length-2 && x>wingStations[i+1][0])i++;
  const a=wingStations[i],b=wingStations[i+1],u=(x-a[0])/(b[0]-a[0]);
  const at=n=>THREE.MathUtils.lerp(a[n],b[n],u);
  return [x,at(1)+at(4)*(f<.64?1-(f-.34)*1.1:.67*(1-f)/.36)+.014,at(2)+(at(3)-at(2))*f];
}
function stripeOnTail(parent,side,livery,mark){
  const skin=(y,f)=>{
    const t=clamp((y-4.05)/6.68), front=-8.15-6.37*t,rear=-17.0+.1*t;
    return [side*((.43*(1-t)+.085*t)*2*Math.sqrt(f*(1-f))+.012),y,THREE.MathUtils.lerp(front,rear,f)];
  };
  for(let i=0;i<2;i++){
    const band=(t,offset)=>{
      const y=5.13+4.29*t+i*.35;
      const f=.82-.55*t-.13*Math.sin(t*Math.PI)-i*.18+offset*(1-.65*t);
      return skin(y,f);
    };
    for(let k=0;k<12;k++){
      const t=k/12,u=(k+1)/12;
      pocket(parent,[band(t,0),band(t,.11),band(u,.11),band(u,0)],i?mark:livery);
    }
  }
}
function addFin(parent,tailMat,sideMat,accent,edge){
  const verts=[],idx=[];
  for(let j=0;j<=14;j++){
    const t=j/14,y=4.05+6.68*t,front=-8.15-6.37*t,rear=-17.0+.10*t;
    for(let k=0;k<=28;k++){
      const a=k/28*TAU, f=(1-Math.cos(a))*.5;
      verts.push((.43*(1-t)+.085*t)*Math.sin(a),y,THREE.MathUtils.lerp(front,rear,f));
      const p=j*29+k;if(j<14&&k<28)idx.push(p,p+1,p+30,p,p+30,p+29);
    }
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));geo.setIndex(idx);geo.computeVertexNormals();mesh(parent,geo,tailMat);
  for(const side of [-1,1]){
    stripeOnTail(parent,side,accent,edge);
    foil(parent,[[.29,4.3,-11.4,-16.8,.23],[3,4.63,-13,-16.55,.18],[6.35,5.28,-15,-16.7,.1]],side,sideMat);
  }
}
function nacelle(parent,side,paint,metal,dark,fan,belly){
  const x=5.85*side, y=1.83,z=1.75;
  const section=[[-2.65,.64],[-2.33,.84],[-1.6,.98],[-.3,1.12],[.75,1.13],[1.31,1.04],[1.45,.98],[1.48,.89],[1.37,.82],[.8,.80]];
  const verts=[],indices=[];
  const sides=36;
  for(let j=0;j<section.length;j++)for(let i=0;i<=sides;i++){
    const a=i*TAU/sides,r=section[j][1],vz=section[j][0];
    verts.push(Math.cos(a)*r,Math.max(-.93,Math.sin(a)*r),vz);
    if(i<sides && j<section.length-1){
      const v=j*(sides+1)+i;indices.push(v,v+1,v+sides+2,v,v+sides+2,v+sides+1);
    }
  }
  const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));geom.setIndex(indices);geom.computeVertexNormals();
  // Separate metal intake ring and dark inlet allow the fan face to read at close range.
  for(let j=0;j<section.length-1;j++) {
    const geo=geom.clone();geo.setIndex(indices.slice(j*sides*6,(j+1)*sides*6));
    mesh(parent,geo,j>=7?dark:j>=5?metal:paint,x,y,z);
  }
  for(let i=0;i<22;i++){
    const a=i*TAU/22,blade=(r,off,depth)=>[x+Math.cos(a+off)*r,y+Math.sin(a+off)*r,z+depth];
    pocket(parent,[blade(.14,0,.94),blade(.78,.28,.93),blade(.78,.41,.92),blade(.16,.26,.94)],fan);
  }
  const disk=cylinder(parent,dark,x,y,z+.80,.81,.81,.08,32);disk.rotation.x=Math.PI/2;
  const exhaust=cylinder(parent,dark,x,y,z-2.60,.61,.57,.12,32);exhaust.rotation.x=Math.PI/2;
  ellipsoid(parent,metal,x,y,z+.97,.19,.19,.24);
  ellipsoid(parent,belly,x,y,z-2.64,.29,.29,.37);
  pocket(parent,[[x,2.61,z+.83],[x,3.49,z-.97],[x,3.41,z-2.65],[x,2.61,z-1.55]],belly);
}
function wheel(g,x,y,z,r,wide,rubber,metal){
  const tire=mesh(g,carWheel,rubber,x,y,z);tire.scale.set(wide,r,r);
  const hub=mesh(g,carWheel,metal,x,y,z);hub.scale.set(wide+.02,r*.50,r*.50);
}
function flightModel(livery,i,mats){
  const {metal,wire,dark,fan,rubber,belly,wing}=mats;
  const root=new THREE.Group(), stat=new THREE.Group(), gear=new THREE.Group();
  root.rotation.order='YXZ';root.add(stat,gear);
  const skin=material('#ffffff',.31,.13,{map:airframePaint(livery,i),emissive:0xffdaac,emissiveMap:livery.freight?null:cabinLights(i),emissiveIntensity:0});
  mesh(stat,bodyGeo(),skin);
  const tail=material(livery.tail||livery.ink,.30,.2,{side:THREE.DoubleSide});
  const edge=material(livery.edge,.34,.17,{side:THREE.DoubleSide});
  const accent=material(livery.freight?livery.ink:livery.accent,.33,.22,{side:THREE.DoubleSide});
  addFin(stat,tail,wing,accent,edge);
  const spoilers=[];
  for(const side of [-1,1]){
    foil(stat,wingStations,side,wing);
    foil(stat,[[17.24,4.20,-4.9,-6.36,.08],[17.64,4.85,-5.21,-6.43,.07],[18.12,6.12,-5.82,-6.55,.06],[18.18,6.25,-5.95,-6.5,.04]],side,tail);
    for(const f of [.17,.66,.83]){
      for(let k=0;k<wingStations.length-1;k++){
        const ax=wingStations[k][0],bx=wingStations[k+1][0];const a=wingPoint(ax,f),b=wingPoint(bx,f);
        a[0]*=side;b[0]*=side;beam(stat,wire,a,b,.022,4);
      }
    }
    for(const x of [5.0,8.2,11.1]){
      const p=wingPoint(x,.85);
      ellipsoid(stat,belly,x*side,p[1]-.23,p[2]-.33,.18,.19,1.19);
    }
    for(const [a,b] of [[3.7,5.6],[5.8,7.8],[8,10.1],[10.3,12.0]]){
      const h1=wingPoint(a,.46),h2=wingPoint(b,.46),e1=wingPoint(a,.68),e2=wingPoint(b,.68);
      for(const p of [h1,h2,e1,e2])p[0]*=side;
      const pivot=new THREE.Group();pivot.position.fromArray(h1);root.add(pivot);
      const corners=[h1,h2,e2,e1].map(p=>[p[0]-h1[0],p[1]-h1[1]+.025,p[2]-h1[2]]);
      pocket(pivot,corners,wing); const axis=V(...h2).sub(V(...h1)).normalize();if(axis.x<0)axis.negate();
      spoilers.push({pivot,axis});
    }
    nacelle(stat,side,tail,metal,dark,fan,belly);
    for(const dx of [-.24,.24])wheel(gear,side*2.52+dx,.56,-.92,.56,.34,rubber,metal);
    beam(gear,metal,[side*2.52,.6,-.92],[side*2.32,2.83,-.69],.116);
    beam(gear,metal,[side*2.52,1.12,-.92],[side*1.46,2.15,-.73],.077);
  }
  for(const x of [-.23,.23])wheel(gear,x,.39,11.0,.39,.27,rubber,metal);
  beam(gear,metal,[0,.38,11],[0,2.2,10.64],.115);
  beam(gear,metal,[0,.82,11],[0,1.91,9.92],.065);
  for(const z of [-5.1,4.7])pocket(stat,[[-.033,5.32,z-.39],[.018,5.99,z-.23],[.025,6.03,z+.04],[.035,5.32,z+.37]],belly);
  ellipsoid(stat,belly,0,5.34,-5.8,.38,.22,.89);
  const lights=[];
  function light(x,y,z,col,kind){
    const mat=new THREE.MeshBasicMaterial({color:col});
    const lens=ellipsoid(root,mat,x,y,z,.11,.09,.13);
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:mats.halo,color:col,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,toneMapped:false}));
    sprite.position.copy(lens.position);root.add(sprite);lights.push({sprite,kind});
  }
  if(!livery.freight){
  light(18.04,6.05,-6.08,0xff3a29,'nav');light(-18.04,6.05,-6.08,0x44ff92,'nav');
  light(0,4.36,-18.16,0xfff5d2,'nav');
  light(0,5.53,1.72,0xff3c25,'beacon');light(0,1.60,-2.13,0xff3821,'beacon');
  light(17.84,5.57,-6.55,0xf1f9ff,'strobe');light(-17.84,5.57,-6.55,0xf1f9ff,'strobe');
  for(const side of [-1,1])light(2.92*side,3.13,3.57,0xffefd2,'landing');
  }
  const hatch=cargoDoor(root,stat,mats,livery.freight);
  batchStatic(stat);batchStatic(gear);
  return {root,gear,spoilers,lights,skin,hatch};
}

function vehicleWheels(root, m, halfTrack, front, rear, radius){
  for(const side of [-1,1])for(const z of [front,rear])wheel(root,halfTrack*side,radius,z,radius,.27,m.rubber,m.metal);
}
function cab(root,m,z,color){
  box(root,color,0,.96,z,2.21,.96,1.87);
  box(root,m.glass,0,1.82,z+.02,2.07,.84,1.67);
  box(root,color,0,2.29,z,2.21,.18,1.91);
  for(const x of [-1.02,1.02]){
    for(const dz of [-.76,.76])box(root,color,x,1.84,z+dz,.095,.93,.12);
    box(root,m.glass,x*1.18,1.83,z+.95,.16,.32,.16);
  }
  box(root,m.wire,0,.62,z+.99,2.16,.21,.1);
  for(const x of [-.72,.72])box(root,m.lamp,x,.91,z+.956,.38,.19,.055);
}
function fuelTruck(m){
  const g=new THREE.Group();
  box(g,m.dark,0,.65,-.08,1.81,.40,7.50);
  cab(g,m,2.72,m.ivory);
  const tank=cylinder(g,m.tanker,0,1.67,-.88,1.08,1.08,4.66,28);tank.rotation.x=Math.PI/2;tank.scale.z=.90;
  for(const z of [-3.20,1.43])ellipsoid(g,m.tanker,0,1.67,z,1.08,.98,.30);
  for(const z of [-2.81,.85]){
    const strap=mesh(g,new THREE.TorusGeometry(1.08,.042,6,30),m.wire,0,1.67,z);
    strap.scale.y=.91;
  }
  for(const side of [-1,1]){
    box(g,m.orange,side*1.061,1.63,-.84,.039,.24,4.32);
    box(g,m.dark,side*.96,.87,-1.0,.30,.40,3.34);
    beam(g,m.metal,[side*.67,2.58,-2.98],[side*.67,2.58,1.20],.052);
  }
  for(let j=0;j<5;j++)box(g,m.metal,0,1.06+j*.31,-3.41,.58,.049,.063);
  vehicleWheels(g,m,1.01,2.62,-2.63,.47);
  for(const x of [-1.01,1.01])wheel(g,x,.47,-1.65,.47,.27,m.rubber,m.metal);
  return batchStatic(g);
}
function tug(m){
  const g=new THREE.Group();
  box(g,m.wire,0,.54,0,2.08,.43,3.85);
  box(g,m.mustard,0,.86,-.05,2.02,.57,3.66);
  box(g,m.ivory,0,1.18,1.09,2.02,.25,1.24);
  box(g,m.glass,-.35,1.54,-.64,1.09,.80,1.24);
  box(g,m.ivory,-.35,1.99,-.65,1.24,.16,1.41);
  for(const x of [-.85,.14])box(g,m.ivory,x,1.56,-.08,.09,.86,.08);
  for(const x of [-.73,.73])box(g,m.lamp,x,.91,1.82,.33,.17,.055);
  for(const x of [-.68,.68])beam(g,m.metal,[x,.72,1.89],[0,.57,4.70],.08);
  vehicleWheels(g,m,.96,1.03,-1.21,.46);
  return batchStatic(g);
}
function beltLoader(m){
  const g=new THREE.Group();
  box(g,m.mustard,0,.65,-.25,1.8,.55,5.30);
  box(g,m.dark,-.5,1.14,.05,.58,.46,.66);
  const lo=V(0,.92,-3.76),hi=V(0,3.00,3.94),dir=hi.clone().sub(lo);
  const belt=new THREE.Group();belt.position.copy(lo).lerp(hi,.5);belt.rotation.x=-Math.atan2(dir.y,dir.z);g.add(belt);
  box(belt,m.rubber,0,0,0,1.01,.13,dir.length());
  for(const x of [-.61,.61]){
    box(belt,m.ivory,x,-.02,0,.14,.31,dir.length()+.2);
    beam(g,m.metal,[x,.86,-1.01],[x,2.51,2.58],.081);
    beam(g,m.metal,[x,.86,2.09],[x,1.66,-.92],.081);
    beam(belt,m.mustard,[x,.85,.73],[x,.85,dir.length()*.50],.042);
    for(const z of [.80,dir.length()*.49])beam(belt,m.mustard,[x,.06,z],[x,.86,z],.041);
  }
  vehicleWheels(g,m,.83,1.49,-1.63,.349);
  return batchStatic(g);
}
function luggageTrain(m){
  const g=new THREE.Group();
  box(g,m.mustard,0,.70,1.23,1.50,.67,2.57);
  box(g,m.dark,0,1.10,1.43,1.19,.37,.90);
  box(g,m.ivory,0,1.92,1.35,1.55,.13,1.65);
  for(const x of [-.66,.66])for(const z of [.72,2.0])beam(g,m.metal,[x,1,z],[x,1.88,z],.039);
  vehicleWheels(g,m,.67,2.00,.45,.34);
  for(let k=0;k<2;k++){
    const z=-2.17-k*3.55;
    box(g,m.wire,0,.65,z,1.86,.23,2.77);
    box(g,m.ivory,0,1.66,z-1.29,1.85,1.82,.11);
    box(g,m.ivory,0,2.51,z,2.02,.13,2.86);
    for(const x of [-.85,.85]){
      beam(g,m.metal,[x,.71,z+1.29],[x,2.48,z+1.29],.054);
      for(const dz of [-.82,.82])wheel(g,x,.29,z+dz,.29,.21,m.rubber,m.metal);
    }
    for(let n=0;n<6;n++)box(g,m.bags[(n+k)%m.bags.length],(n%2-.5)*.72,1.03+Math.floor(n/4)*.54,z+(Math.floor(n/2)%2-.5)*.86,.61,.51,.79);
    beam(g,m.wire,[0,.59,z+1.33],[0,.56,z+2.32],.075);
  }
  return batchStatic(g);
}
function curvePath(segments){
  const path=new THREE.CurvePath();
  for(const pts of segments){
    const p=pts.map(([x,z])=>V(x,0,z));
    path.add(p.length===2?new THREE.LineCurve3(...p):new THREE.CubicBezierCurve3(...p));
  }
  return path;
}
const east=curvePath([[[167,-64],[177.49,-64],[186,-55.49],[186,-45]],[[186,-45],[186,-34.51],[177.49,-26],[167,-26]]]);
const west=curvePath([[[-179,-26],[-188,-26]],[[-188,-26],[-198.49,-26],[-207,-34.51],[-207,-45]],[[-207,-45],[-207,-55.49],[-198.49,-64],[-188,-64]],[[-188,-64],[-184,-64]]]);
function routes(x){
  const incoming=curvePath([[[167,-26],[x+14,-26]],[[x+14,-26],[x+6.27,-26],[x,-19.73],[x,-12]],[[x,-12],[x,9]]]);
  const pushing=curvePath([[[x,9],[x,-13]],[[x,-13],[x,-20.18],[x+5.82,-26],[x+13,-26]]]);
  return {incoming,pushing};
}
function hermite(u,duration,a,b,v0,v1){
  return a+(b-a)*u*u*(3-2*u)+duration*(v0*u*(1-u)*(1-u)+v1*(u-1)*u*u);
}
function along(path,progress,pos,reverse=false){
  const u=clamp(progress);
  const p=path.getPoint(u), d=path.getTangent(u);
  pos.copy(p);
  return Math.atan2(d.x,d.z)+(reverse?Math.PI:0);
}
function flightState(f,time,night,gate){
  const {root,gear,spoilers,lights}=f.plane,x=gateX[f.i],p=root.position;
  const t=(time+10+f.i*80)%240;
  const state=f.state;
  let heading=Math.PI/2, pitch=0, phase='', airborne=false,spoil=0,gearOut=1;
  if(t<15){
    const runwayX=hermite(t/15,15,-476,-151,21.3,22.25),remain=-151-runwayX;
    p.set(runwayX,.061*remain*(1-Math.exp(-remain/19)),-64);
    pitch=-.025-.052*smooth(8,14.5,t);
    phase=t<12?'Final approach':'Landing flare';airborne=true;
  } else if(t<37){
    p.set(hermite((t-15)/22,22,-151,167,22.25,5.05),0,-64);
    pitch=-.077*(1-smooth(15,18,t));
    spoil=smooth(15.1,16.35,t);phase='Landing rollout';
  } else if(t<49){
    heading=along(east,(t-37)/12,p);
    spoil=1-smooth(37.4,43,t);phase='Vacating runway';
  } else if(t<80){
    const u=(t-49)/31,d=f.routes.incoming.getLength();
    heading=along(f.routes.incoming,hermite(u,31,0,d,5.05,0)/d,p);
    phase='Taxi to gate';
  } else if(t<164){
    p.set(x,0,9);heading=0;
    phase=t<88?'Docking':t<117?'Baggage and fuel':t<154?'Boarding':'Preparing for pushback';
  } else if(t<179){
    heading=along(f.routes.pushing,smooth(164,179,t),p,true);
    phase='Pushing back';
  } else if(t<186){
    p.set(x+13,0,-26);heading=-Math.PI/2;phase='Tug disconnect';
  } else if(t<206){
    p.set(THREE.MathUtils.lerp(x+13,-179,smooth(186,203,t)),0,-26);heading=-Math.PI/2;
    phase=t<202.5?'Taxi to runway':'Holding short';
  } else if(t<216){
    const u=(t-206)/10,d=west.getLength();
    heading=along(west,hermite(u,10,0,d,0,5.1)/d,p);phase='Lining up';
  } else {
    const runwayX=t<=231?hermite((t-216)/15,15,-184,114,5.1,35):114+35*(t-231)+.18*(t-231)*(t-231);
    const d=Math.max(0,runwayX-61);p.set(runwayX,.128*d*(1-Math.exp(-d/72)),-64);
    pitch=-.125*smooth(227,232,t);gearOut=1-smooth(234,238,t);airborne=d>0;
    phase=airborne?'Climbing out':t>=227?'Rotating':'Takeoff roll';
  }
  root.rotation.set(pitch,heading,0,'YXZ');root.visible=Math.abs(p.x)<406;
  const rangeVisibility=1-smooth(275,404,Math.abs(p.x));
  gear.visible=gearOut>.01;gear.position.y=(1-gearOut)*1.72;gear.scale.y=.40+.60*gearOut;
  for(const s of spoilers)s.pivot.quaternion.setFromAxisAngle(s.axis,spoil*.94);
  const seconds=time+f.i*.43,flash=seconds%1.36;
  for(const l of lights){
    const {sprite,kind}=l;let brightness=1;
    if(kind==='strobe')brightness=(flash<.065||(flash>.18 && flash<.245))&& (t<79||t>157)?1:0;
    if(kind==='beacon')brightness=(seconds%1.12)<.145 &&(t<86||t>156)?1:0;
    if(kind==='landing')brightness=t<39||t>210?1:0;
    const strength=(kind==='nav'?.13+night*.75:.35+night*.65)*brightness*rangeVisibility;
    sprite.visible=strength>.01;sprite.material.opacity=strength;
    const size=(kind==='nav'?1.05:kind==='landing'?2.5:1.7)*(.75+night*.45);
    sprite.scale.setScalar(size);
  }
  f.plane.skin.emissiveIntensity=.04+night*1.35;
  f.plane.hatch.rotation.z=-1.81*smooth(86.1,93.3,t)*(1-smooth(149,155.5,t));
  state.heading=heading;state.phase=phase;state.progress=t/240;state.airborne=airborne;state.visible=root.visible;
  gate.bridge=smooth(81.8,89.1,t)*(1-smooth(154,162,t));
  gate.boarding=smooth(91,95,t)*(1-smooth(150,153,t));
  gate.service=smooth(86,93,t)*(1-smooth(145,151,t));
  gate.flight=state;
  return t;
}
function makeService(m,x,scene){
  const fuel=fuelTruck(m),loader=beltLoader(m),train=luggageTrain(m),tractor=tug(m);
  scene.add(fuel,loader,train,tractor);
  const fuelPath=curvePath([[[x-21,29.1],[x-11,29.1],[x-8.6,24],[x-8.6,17]],[[x-8.6,17],[x-8.6,7.6]]]);
  const loadPath=curvePath([[[x-22,24],[x-15,24],[x-14,17.7],[x-6.0,17.7]]]);
  const trainPath=curvePath([[[x-24,30.8],[x-17.6,30.8],[x-14.2,27],[x-14.2,22]],[[x-14.2,22],[x-14.2,13.9]]]);
  const bags=[];
  for(let j=0;j<4;j++){
    const bag=new THREE.Group();loader.add(bag);
    box(bag,m.bags[j],0,.19,0,.47,.36,.69);
    box(bag,m.wire,0,.378,0,.29,.04,.073);
    bags.push(batchStatic(bag));
  }
  const hpoints=[[x-9.3,1.02,5.21],[x-9.83,.22,4],[x-9.54,.13,3.49],[x-8.64,.18,3.34],[x-7.62,1.26,4.88],[x-7.23,3.08,7.0]];
  const hose=mesh(scene,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hpoints.map(a=>V(...a))),22,.086,7,false),m.rubber);
  return {fuel,loader,train,tractor,bags,paths:[fuelPath,loadPath,trainPath],hose};
}
function truckAt(o,path,u){
  o.position.copy(path.getPoint(clamp(u)));const d=path.getTangent(clamp(u));o.rotation.y=Math.atan2(d.x,d.z);
}
function serviceState(f,t,time){
  const s=f.service,x=gateX[f.i];
  const fuelAt=smooth(83,96,t)*(1-smooth(129,143,t));
  const loadAt=smooth(85,96.5,t)*(1-smooth(146,155,t));
  const trainAt=smooth(86,98,t)*(1-smooth(143,153,t));
  truckAt(s.fuel,s.paths[0],fuelAt);truckAt(s.loader,s.paths[1],loadAt);truckAt(s.train,s.paths[2],trainAt);
  s.hose.visible=fuelAt>.998;
  s.bags.forEach((b,j)=>{
    const u=(time*.22+j/4)%1;
    b.visible=loadAt>.998 && trainAt>.98;
    b.position.set(.05*(j%2),.995+2.08*u,-3.76+7.70*u);
    b.rotation.x=-.263;
  });
  // While attached, the tug follows the nose wheel throughout the curved push.
  const tow=smooth(153,163,t)*(1-smooth(179.1,185,t));
  const heading=f.state.heading,truck=s.tractor;
  let targetX=x, targetZ=24.55, yaw=0;
  if(t>=164&&t<=185){
    const p=t<179?f.state.position:V(x+13,0,-26);
    const aircraftYaw=t<179?heading:-Math.PI/2;
    targetX=p.x+15.55*Math.sin(aircraftYaw);targetZ=p.z+15.55*Math.cos(aircraftYaw);yaw=aircraftYaw;
  }
  const homeX=x+15.3, homeZ=27.85;
  // Drive clear of the taxi lane along the east side of the stand.
  if(t>=179.1&&t<194){
    const u=smooth(179.1,193.5,t);
    if(!s.returnPath)s.returnPath=curvePath([[[x-2.55,-26],[x-8,-26],[x-9,-19],[x-6,-13]],[[x-6,-13],[x+7,-1],[x-1,homeZ],[homeX,homeZ]]]);
    truckAt(truck,s.returnPath,u);truck.rotation.y+=Math.PI;
  }else{
    truck.position.set(THREE.MathUtils.lerp(homeX,targetX,tow),0,THREE.MathUtils.lerp(homeZ,targetZ,tow));
    // Tow bar extends forward on the vehicle and meets the aircraft nose wheel.
    truck.rotation.y=THREE.MathUtils.lerp(-Math.PI*.5,yaw-Math.PI,tow);
  }
}

// A contour-sided aluminum unit load device, with a fabric door under webbing.
function loadDevice(m,serial){
  const g=new THREE.Group(), contour=[[-.60,.10],[.80,.10],[1.00,.42],[1.00,1.38],[-1.00,1.38],[-1.00,.57]];
  const faces=[-.83,.83].map(z=>contour.map(([x,y])=>[x,y,z]));
  for(const face of faces)pocket(g,face,m.tanker);
  for(let i=0;i<contour.length;i++){
    const j=(i+1)%contour.length;
    pocket(g,[faces[0][i],faces[0][j],faces[1][j],faces[1][i]],m.container);
    for(const face of faces)beam(g,m.metal,face[i],face[j],.044,5);
    beam(g,m.metal,faces[0][i],faces[1][i],.042,5);
  }
  box(g,m.wire,0,.08,0,1.88,.13,1.83);
  for(const side of [-1,1]){
    box(g,m.container,0,.83,side*.848,1.43,.96,.025);
    for(const x of [-.51,0,.51])box(g,m.dark,x,.83,side*.873,.040,.93,.027);
    for(const h of [.52,.99])box(g,m.dark,0,h,side*.875,1.41,.038,.026);
  }
  mesh(g,new THREE.PlaneGeometry(1.02,.26),serial,.19,1.16,.897);
  return batchStatic(g);
}
function freightApron(scene,m){
  const stand=new THREE.Group();stand.position.set(-211,0,7.5);stand.rotation.y=.115;scene.add(stand);
  const plane=flightModel({airline:'Orion Freight',plate:'N804OF',freight:true,ink:'#24394c',tail:'#bd6736',accent:'#e6a24e',edge:'#fae5bb'},3,m);
  plane.hatch.rotation.z=2.10;stand.add(plane.root);
  batchStatic(plane.root);
  const still=new THREE.Group(),platform=new THREE.Group(),struts=[];
  stand.add(still,platform);
  const center=6.32,z=8.10,hi=3.09,lo=.97;
  // The outer deck lifts the ULD, then its powered rollers feed the fixed bridge.
  function deck(parent,x,y,width){
    box(parent,m.mustard,x,y-.13,z,width,.25,2.84);
    box(parent,m.wire,x,y+.005,z,width-.08,.08,2.66);
    for(let k=0;k<width;k+=.29){
      const roller=cylinder(parent,m.metal,x-width/2+.14+k,y+.069,z,.053,.053,2.47,7);
      roller.rotation.x=Math.PI/2;
    }
  }
  deck(still,2.78,hi,2.76);deck(platform,center,0,4.32);deck(still,10.87,lo,4.68);
  for(const width of [1,2])for(const side of [-1,1]){
    const xx=width===1?2.20:3.91;
    beam(still,m.wire,[xx,.65,z+side*1.18],[xx,hi-.20,z+side*1.18],.105);
  }
  box(still,m.orange,5.01,.49,z,7.0,.46,2.61);box(still,m.dark,8.38,.80,z-1.58,1.44,.74,.86);
  for(const x of [2.74,7.72,9.22,12.2])for(const side of [-1,1]){
    const axle=cylinder(still,m.rubber,x,.40,z+side*1.16,.397,.397,.29,12);axle.rotation.x=Math.PI/2;
  }
  for(const side of [-1,1]){
    for(const sign of [-1,1]){
      const strut=box(stand,sign===1?m.orange:m.metal,center,0,z+side*(sign===1?.99:1.10),3.75,.11,.12);
      struts.push({strut,sign});
    }
    const zs=z+side*1.35;
    for(const x of [1.59,2.72,3.88])beam(still,m.mustard,[x,hi,zs],[x,hi+.88,zs],.041);
    beam(still,m.mustard,[1.56,hi+.88,zs],[3.93,hi+.88,zs],.042);
    for(const x of [center-1.85,center+1.83])beam(platform,m.mustard,[x,.0,zs],[x,.73,zs],.043);
    beam(platform,m.mustard,[center-1.86,.73,zs],[center+1.85,.73,zs],.045);
  }
  const decal=material('#fff',.63,.15,{map:canvasTexture(256,64,c=>{
    c.fillStyle='#e9e5d6';c.fillRect(0,0,256,64);c.fillStyle='#293b40';c.font='bold 25px monospace';c.fillText('AKE  0846 OF',9,30);
    c.fillRect(10,38,190,2);c.font='10px monospace';c.fillText('AIR CARGO   /   MAX GROSS 1588 KG',9,55);
  })});
  const pallet=loadDevice(m,decal);stand.add(pallet);
  for(const [x,zz] of [[12.15,13.57],[15.40,13.57],[12.15,17.14],[15.4,17.14]]){
    const crate=loadDevice(m,decal);crate.position.set(x,.58,zz);still.add(crate);
    box(still,m.wire,x,.47,zz,2.53,.20,2.21);
    for(const ax of [-.89,.89])for(const az of [-.84,.84])wheel(still,x+ax,.23,zz+az,.23,.17,m.rubber,m.metal);
  }
  batchStatic(still);batchStatic(platform);
  return time=>{
    const t=(time+8)%29, lift=smooth(6.4,12.5,t)*(1-smooth(21,26,t));
    const y=THREE.MathUtils.lerp(lo,hi,lift);platform.position.y=y;
    const height=y-.68;
    for(const {strut,sign} of struts){strut.position.y=.51+height*.5;strut.rotation.z=sign*Math.asin(height/3.75)}
    const x=t<13?THREE.MathUtils.lerp(12.33,center,smooth(.2,6.1,t)):THREE.MathUtils.lerp(center,.28,smooth(13,20.7,t));
    pallet.position.set(x,y+.13,z);pallet.visible=t<20.5;
  };
}

export function buildAviation(ctx) {
  const {scene}=ctx;
  const halo=canvasTexture(64,64,(c,w,h)=>{
    const g=c.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.07,'rgba(255,255,255,.95)');g.addColorStop(.19,'rgba(255,255,255,.49)');g.addColorStop(.44,'rgba(255,255,255,.105)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,w,h);
  });
  const m={
    metal:material('#a3abae',.32,.69),wire:material('#767e80',.47,.46),
    dark:material('#263638',.61,.24,{side:THREE.DoubleSide}),fan:material('#6b8189',.34,.66,{side:THREE.DoubleSide}),
    rubber:material('#25282a',.92,.035),belly:material('#a8b1b4',.38,.42,{side:THREE.DoubleSide}),
    wing:material('#cad0d0',.38,.36,{side:THREE.DoubleSide}),glass:material('#304c56',.20,.54),
    container:material('#b0bbc0',.49,.54,{side:THREE.DoubleSide}),
    door:material('#e9edeb',.33,.16,{side:THREE.DoubleSide}),
    tanker:material('#dce3e0',.31,.39),ivory:material('#e2e5da',.53,.13),
    mustard:material('#d1aa48',.48,.15),orange:material('#cc7745',.48,.15),lamp:material('#fff0c2',.25,.05,{emissive:0xf0bf73,emissiveIntensity:.5}),
    bags:['#614748','#526873','#a36c44','#3e4049'].map(c=>material(c,.81,.08)),halo
  };
  const freight=freightApron(scene,m);
  const fleet=identities.map((livery,i)=>{
    const plane=flightModel(livery,i,m);scene.add(plane.root);
    return {i,plane,routes:routes(gateX[i]),service:makeService(m,gateX[i],scene),
      state:{id:livery.id,airline:livery.airline,gate:i+1,position:plane.root.position,heading:0,phase:'',progress:0,airborne:false}};
  });
  // Fade the far approach and climb into the darkness surrounding the model.
  const aircraftMaterials=new Set();
  fleet.forEach(f=>f.plane.root.traverse(o=>{ if(o.isMesh)aircraftMaterials.add(o.material) }));
  for(const mat of aircraftMaterials){
    mat.onBeforeCompile=shader=>{
      shader.vertexShader='varying float airportWorldX;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n airportWorldX=(modelMatrix*vec4(transformed,1.0)).x;');
      shader.fragmentShader='varying float airportWorldX;\n'+shader.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\n float farFade=smoothstep(275.0,404.0,abs(airportWorldX)); if(farFade>0.0 && fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))))<farFade) discard;');
    };
  }
  const flights=fleet.map(f=>f.state),focus=V(0,0,0);
  return function update(time,world){
    freight(time);
    world.flights=flights;world.gates ||= [{},{},{}];
    let best=-Infinity,subject=flights[0];
    for(const f of fleet){
      const t=flightState(f,time,world.night||0,world.gates[f.i]);
      serviceState(f,t,time);
      const p=f.state.position;
      const inFrame=p.x>-241 && p.x<244;
      const priority=inFrame?(t>222?10:t<36?8:t<79?5:t>=164 && t<206?4:2):-3;
      if(priority>best){best=priority;subject=f.state}
    }
    world.focusFlight=subject;world.focus=focus.copy(subject.position);
  };
}
