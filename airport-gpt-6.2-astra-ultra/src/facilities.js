import * as THREE from 'three';
import {box,cylinder,beam,mesh,material,canvasTexture,batchStatic,seeded} from './kit.js';

export function buildFacilities({scene}) {
  const solid=new THREE.Group(), radar=new THREE.Group();scene.add(solid,radar);
  const steel=material('#56656a',.4,.65),bright=material('#bbc4bf',.37,.55),chalk=material('#d0cabb',.76),dark=material('#344247',.49,.47);
  const white=material('#deded1',.45,.36),copper=material('#a76741',.51,.45),roof=material('#82918e',.52,.58),bitumen=material('#646a67',.83);
  const glass=material('#254953',.17,.65,{envMapIntensity:1.5}),glassBlue=material('#536d73',.21,.67),beacon=material('#f56455',.28,0,{emissive:0xff2921,emissiveIntensity:2.7});
  const strip=material('#fff0c7',.28,.1,{emissive:'#ffd49c',emissiveIntensity:.7});
  const runwaySign=material('#d9b046',.72,.08),rand=seeded(349);
  function block(m,x,y,z,w,h,d){return box(solid,m,x,y,z,w,h,d);}
  function stick(m,a,b,r=.15){return beam(solid,m,a,b,r);}
  function sign(txt,x,y,z,width,height,bg,fg,rot=0) {
    const map=canvasTexture(512,96,(c,w,h)=>{
      if(bg){c.fillStyle=bg;c.fillRect(0,0,w,h);}c.fillStyle=fg;c.font='600 68px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(txt,w/2,h*.52,w*.93);
    });
    const o=mesh(solid,new THREE.PlaneGeometry(width,height),new THREE.MeshStandardMaterial({map,transparent:!bg,alphaTest:.2,roughness:.74}),x,y,z);o.rotation.y=rot;return o;
  }
  function pipeRing(x,y,z,r,t,m,n=40) {
    const o=mesh(solid,new THREE.TorusGeometry(r,t,6,n),m,x,y,z);o.rotation.x=Math.PI/2;return o;
  }
  function rooftop(x,y,z) {
    block(dark,x,y+.5,z,4.3,1,2.9);block(bright,x,y+1,z,4.15,.16,2.8);
    for(let i=0;i<7;i++)block(steel,x-1.6+i*.53,y+.55,z+1.47,.23,.65,.08);
    cylinder(solid,dark,x,y+1.14,z,1,1,.15,24);for(let i=0;i<5;i++){const a=i*Math.PI/5;block(steel,x,y+1.24,z,1.85,.06,.11).rotation.y=a;}
  }
  // Terminal operations building and a freestanding fluted control tower.
  const tx=117,tz=27;
  block(chalk,tx,2.7,tz+3,26,5.4,18);block(dark,tx,4.0,tz+12.13,23,1.8,.18);
  for(let i=-10;i<=10;i+=2)block(bright,tx+i,4.0,tz+12.3,.13,2.1,.28);
  block(roof,tx,5.6,tz+3,27.5,.55,19);rooftop(tx-8,5.9,tz+4);rooftop(tx+8,5.9,tz+4);
  cylinder(solid,chalk,tx,18,tz,3.55,4.65,26,12);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    stick(white,[tx+4.64*Math.cos(a),5.5,tz+4.64*Math.sin(a)],[tx+3.52*Math.cos(a),30.7,tz+3.52*Math.sin(a)],.18);
  }
  block(glass,tx,17.6,tz+3.99,1.38,24,.52);
  for(let y=7;y<30;y+=2.6)block(bright,tx,y,tz+4.29,1.42,.18,.15);
  cylinder(solid,dark,tx,31,tz,6.35,3.62,3.6,12);
  cylinder(solid,bright,tx,33,tz,6.55,6.4,.59,12);
  cylinder(solid,glass,tx,34.5,tz,6.32,6.25,2.6,12);
  cylinder(solid,white,tx,35.9,tz,7.8,6.6,.75,12);
  // The cab is glazed around a furnished, illuminated interior.
  const cabGlow=material('#dfc8a1',.57,.15,{emissive:0xffbf7d,emissiveIntensity:.22});
  const cabWindow=material('#72939a',.095,.46,{transparent:true,opacity:.47,side:THREE.DoubleSide,depthWrite:false,envMapIntensity:1.7});
  const consoleScreen=material('#416874',.33,.2,{emissive:0x71c4c7,emissiveIntensity:1.4});
  cylinder(solid,cabGlow,tx,36.31,tz,7.38,7.22,.37,12);
  cylinder(solid,cabGlow,tx,39.57,tz,8.18,8.13,.18,12);
  cylinder(solid,chalk,tx,37.86,tz,1.37,1.49,3.28,12);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,b=(i+1)*Math.PI/6,mid=(a+b)*.5;
    const vertices=[],at=(ang,r,y)=>[tx+r*Math.sin(ang),y,tz+r*Math.cos(ang)];
    vertices.push(...at(a,7.34,36.42),...at(b,7.34,36.42),...at(b,8.32,39.61),...at(a,8.32,39.61));
    const pane=new THREE.BufferGeometry();pane.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));pane.setIndex([0,1,2,0,2,3]);pane.computeVertexNormals();
    const glazing=mesh(solid,pane,cabWindow);glazing.castShadow=false;
    stick(cabGlow,at(a,6.8,39.38),at(b,6.8,39.38),.075);
    const xx=tx+5.8*Math.sin(mid),zz=tz+5.8*Math.cos(mid);
    block(dark,xx,36.93,zz,2.58,.89,1.17).rotation.y=mid;
    const screen=block(consoleScreen,xx,37.61,zz,.93,.53,.1);screen.rotation.y=mid;screen.rotation.x=.17;
    if(i%3!==0){const x2=tx+4.8*Math.sin(mid),z2=tz+4.8*Math.cos(mid);
      block(steel,x2,36.98,z2,.59,.73,.49).rotation.y=mid;
      cylinder(solid,i%3?dark:copper,x2,37.41,z2,.19,.28,.75,9);
      const head=mesh(solid,new THREE.SphereGeometry(.20,9,7),chalk,x2,37.94,z2);}
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6, s=Math.sin(a),c=Math.cos(a);
    stick(dark,[tx+7.33*s,36.2,tz+7.33*c],[tx+8.38*s,39.82,tz+8.38*c],.16);
    stick(steel,[tx+7.67*s,35.8,tz+7.67*c],[tx+7.67*s,36.75,tz+7.67*c],.07);
    const b=a+Math.PI/6;
    stick(steel,[tx+7.67*s,36.75,tz+7.67*c],[tx+7.67*Math.sin(b),36.75,tz+7.67*Math.cos(b)],.07);
  }
  cylinder(solid,strip,tx,39.84,tz,8.46,8.47,.13,12);
  cylinder(solid,dark,tx,40.21,tz,8.95,8.95,.67,12);
  cylinder(solid,white,tx,40.85,tz,6.98,8.95,.68,12);
  cylinder(solid,dark,tx,41.55,tz,3.55,3.7,.95,16);
  for(const [dx,dz,h] of [[0,0,5.2],[2.5,-2,3],[-3.4,.2,3.7],[-2.1,3,2.2],[3.1,2,2.4]]){
    cylinder(solid,steel,tx+dx,41.5+h/2,tz+dz,.07,.1,h,6);
    if(h>5)cylinder(solid,beacon,tx+dx,41.5+h,tz+dz,.19,.22,.3,8);
  }
  for(let i=0;i<11;i++){
    const y=6.5+i*2.05,r=4.58-i*.09;
    block(glass,tx+r-.13,y,tz,.31,1.43,.98);
    block(steel,tx+r+.04,y+.76,tz,.1,.17,1.24);
    if(i%3===1)block(cabGlow,tx+r+.04,y,tz,.1,.99,.49);
  }
  for(const dx of [-.83,.83])stick(copper,[tx+dx,6,tz+4.3],[tx+dx,30.9,tz+3.63],.085);
  sign('AIR TRAFFIC CONTROL',tx,2.2,tz+12.04,15,.82,'#344347','#ede5cb');
  // Two clear-span maintenance sheds. Each roof is a continuous curved barrel, with raised seams.
  function hangar(x,z,width,depth,num,open) {
    const h=7.1,rise=3.2;block(bitumen,x,.16,z,width+.9,.32,depth+1);
    block(chalk,x-width/2,h/2,z,.6,h,depth);block(chalk,x+width/2,h/2,z,.6,h,depth);
    block(dark,x,h/2,z+depth/2,width,h,.65);
    for(let side of [-1,1])for(let zz=z-depth/2+.7;zz<z+depth/2;zz+=1.8)block(steel,x+side*(width/2+.34),h/2,zz,.13,h-.35,.12);
    const p=[],ind=[];
    for(let i=0;i<=28;i++){
      const u=i/28,xx=x+(u-.5)*(width+1.4),yy=h+rise*Math.sin(u*Math.PI);
      p.push(xx,yy,z-depth/2-.65,xx,yy,z+depth/2+.65);
      if(i<28){const j=i*2;ind.push(j,j+1,j+2,j+1,j+3,j+2);}
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setIndex(ind);geo.computeVertexNormals();
    mesh(solid,geo,roof);
    for(let zz=z-depth/2-.55;zz<=z+depth/2+.65;zz+=2.8){
      for(let i=0;i<9;i++){
        const point=k=>[x+(k/9-.5)*(width+1.45),h+rise*Math.sin(k*Math.PI/9)+.09,zz];
        stick(bright,point(i),point(i+1),.074);
      }
    }
    for(let i=0;i<24;i++){
      const u=(i+.5)/24,hh=rise*Math.sin(u*Math.PI);block(white,x+(u-.5)*width,h+hh/2,z-depth/2,width/24+.04,Math.max(hh,.1),.32);
    }
    const front=z-depth/2-.17;
    for(let i=0;i<8;i++){
      const xx=x-width/2+width/8*(i+.5);
      if(open&&i>=3&&i<=5)continue;
      block(bright,xx,3.45,front,width/8-.09,6.9,.28);block(glass,xx,4.7,front-.16,width/8-.25,1.0,.07);
      for(let y=1;y<6.7;y+=.75)block(steel,xx,y,front-.18,width/8-.18,.045,.05);
    }
    block(strip,x,6.93,front-.15,width-.7,.12,.2);
    sign('MRD   /   HANGAR 0'+num,x,5.4,z+depth/2+.35,width*.53,1.45,'#3d4b4b','#e5ddc6');
    for(let i=0;i<4;i++)block(copper,x-width/2+2+i*(width-4)/3,.66,front-1,.24,1.32,.24);
  }
  hangar(-210,41,36,28,1,false);hangar(-161,42,40,30,2,true);
  // A small maintenance jet, with cabin glazing, swept wings and twin fuselage-mounted turbines.
  const pj=new THREE.Group();solid.add(pj);pj.position.set(-162,0,21);pj.rotation.y=Math.PI+.19;
  const fus=mesh(pj,new THREE.SphereGeometry(1,28,16),white,0,1.8,0);fus.scale.set(1.03,1,7.7);
  for(const side of [-1,1]){
    const p=[.7*side,1.4,1.35, 7.1*side,1.68,-2.9, 7.2*side,1.72,-3.73, .7*side,1.4,-1.3];
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setIndex([0,1,2,0,2,3,2,1,0,3,2,0]);geo.computeVertexNormals();mesh(pj,geo,white);
    const pod=mesh(pj,new THREE.SphereGeometry(1,18,10),white,side*1.23,2.15,-4);pod.scale.set(.53,.53,1.75);
    const intake=cylinder(pj,dark,side*1.23,2.15,-2.65,.38,.35,.2,16);intake.rotation.x=Math.PI/2;
    for(let k=0;k<6;k++){const window=mesh(pj,new THREE.SphereGeometry(1,8,6),glass,.96*side,2,2.7-k*.78);window.scale.set(.09,.2,.26);}
    box(pj,dark,side*1.2,.42,-.65,.23,.75,.73);
  }
  const tail=mesh(pj,new THREE.SphereGeometry(1,16,12),copper,0,3.15,-5.9);tail.scale.set(.14,2.35,1.08);tail.rotation.x=-.32;
  const wind=mesh(pj,new THREE.SphereGeometry(1,16,9),glass,0,2.22,4.55);wind.scale.set(.88,.55,1.6);
  box(pj,dark,0,.45,4.2,.22,.68,.48);
  // Bunded aviation fuel storage yard with access ladders, inspection decks and pipe manifold.
  block(bitumen,171,.14,22,50,.28,34);
  for(const [x,z,r,h] of [[158,15,7,7.7],[178,15,7.2,8.1],[168,35,5.45,6.8]]){
    cylinder(solid,chalk,x,h/2+.35,z,r,r,h,48);cylinder(solid,white,x,h+.72,z,.85*r,r,.72,48);
    cylinder(solid,bright,x,h+1.16,z,.77,.88,.48,20);
    for(let i=0;i<4;i++)pipeRing(x,1.2+i*(h-1)/3,z,r+.02,.07,bright);
    for(let i=0;i<14;i++){const a=i*Math.PI/7;stick(bright,[x+r*.90*Math.cos(a),h+.8,z+r*.90*Math.sin(a)],[x+r*.90*Math.cos(a),h+1.6,z+r*.90*Math.sin(a)],.047);}
    pipeRing(x,h+1.62,z,r*.90,.05,steel);
    for(const dx of [-.42,.42])stick(steel,[x+dx,.6,z+r+.25],[x+dx,h+1.6,z+r+.25],.084);
    for(let y=.8;y<h+1.42;y+=.51)stick(steel,[x-.45,y,z+r+.25],[x+.45,y,z+r+.25],.055);
    stick(copper,[x,1.12,z+r+.35],[x,1.12,45],.23);
  }
  stick(steel,[151,1.1,45],[186,1.1,45],.3);
  for(const [x,z,w,d] of [[170,3,49,.42],[146,23,.42,39],[194,23,.42,39],[170,43,49,.42]])block(chalk,x,.58,z,w,1.1,d);
  // Open-lattice approach radar, with counterweight, reflector and feed.
  const rx=211,rz=28;
  block(chalk,rx,.48,rz,11,.96,10);
  for(let s of [-1,1])for(let t of [-1,1])stick(white,[rx+s*3.7,.9,rz+t*3.7],[rx+s*1.85,14,rz+t*1.85],.22);
  for(let i=0;i<4;i++){
    const y1=1+i*3.2,y2=y1+3.2,r1=3.7-i*.45,r2=r1-.45,m=i%2?white:copper;
    for(const s of [-1,1]){
      stick(m,[rx-r1,y1,rz+s*r1],[rx+r2,y2,rz+s*r2],.13);stick(m,[rx+r1,y1,rz+s*r1],[rx-r2,y2,rz+s*r2],.13);
      stick(m,[rx+s*r1,y1,rz-r1],[rx+s*r2,y2,rz+r2],.13);stick(m,[rx+s*r1,y1,rz+r1],[rx+s*r2,y2,rz-r2],.13);
    }
  }
  block(bright,rx,14.2,rz,6.6,.55,6.6);cylinder(solid,dark,rx,15.1,rz,1.05,1.4,1.4,20);
  radar.position.set(rx,16.3,rz);
  for(let i=0;i<17;i++){const x=(i-8)*.68; const z=.055*x*x;beam(radar,copper,[x,-.75,z],[x,2.35,z-.55],.12);}
  for(let y of [-.75,.25,1.27,2.35])for(let i=0;i<16;i++){
    const x=(i-8)*.68,x2=x+.68;beam(radar,white,[x,y,.055*x*x-(y+.75)*.18],[x2,y,.055*x2*x2-(y+.75)*.18],.092);
  }
  beam(radar,bright,[-4,0,.9],[0,.6,3.2],.13);beam(radar,bright,[4,0,.9],[0,.6,3.2],.13);box(radar,dark,0,.65,3.16,1.35,.64,.65);
  // Parking and utility equipment around landside service roads.
  const paint=['#798b8f','#c9c6b8','#515e65','#947363','#b0b1a9','#6f7776'].map(c=>material(c,.34,.4));
  function car(x,z,i) {
    const h=.62+rand()*.18,m=paint[i%paint.length],w=1.62+rand()*.2;
    block(dark,x,.39,z,w-.1,.43,3.8);block(m,x,.69,z,w,.60,4.15);
    block(glass,x,h+.51,z-.12,w-.22,.66,2.18);block(m,x,h+.87,z-.17,w-.29,.12,1.85);
    for(let a of [-1,1])for(let b of [-1,1]){const wh=cylinder(solid,dark,x+a*w*.49,.4,z+b*1.28,.36,.36,.19,12);wh.rotation.z=Math.PI/2;}
  }
  for(let i=0;i<22;i++)if(rand()>.35)car(143.6+i*3.5,69.2,i);
  for(let i=0;i<25;i++)if(rand()>.43)car(104.7+i*3.5,97.2,i+3);
  // Airfield rescue station and its marked vehicle bays at the far service loop.
  block(chalk,218,2.5,6,30,5,10.5);block(roof,218,5.19,6,30.8,.41,11.3);
  for(let j=0;j<4;j++){
    const x=206.8+j*6.2;block(steel,x,2.16,.67,5.53,4.24,.23);
    for(let k=0;k<7;k++)block(bright,x,.58+k*.54,.53,5.39,.073,.1);
    block(glass,x,3,.48,5.1,.64,.10);block(strip,x,4.24,.42,4.5,.1,.11);
  }
  sign('AIRFIELD RESCUE   /   04',218,3.79,11.27,18,1.0,'#354448','#e5ddc6');
  rooftop(224,5.42,6.3);rooftop(218,5.42,6.3);
  block(glassBlue,218,2.29,11.3,23,1.16,.12);
  for(let i=0;i<10;i++)block(bright,206.3+i*2.55,2.29,11.42,.16,1.39,.09);
  // Low utility buildings and communications cabinets at the maintenance end.
  for(const [x,z,w,d] of [[-219,61,20,6.5],[-194,62,15,5.9],[-183,30,5.4,9]]){
    block(chalk,x,1.9,z,w,3.8,d);block(roof,x,3.99,z,w+.6,.32,d+.55);
    block(glass,x,2.1,z+d*.5+.06,w*.72,.92,.12);block(steel,x+w*.39,1.2,z+d*.5+.09,1.4,2.4,.15);
    for(let j=0;j<3;j++)block(bright,x-w*.23+j*w*.18,2.1,z+d*.5+.14,.075,1.02,.1);
    rooftop(x-1.1,4.18,z);
  }
  // Localizer array and a compact weather station beyond the runway safety area.
  for(const [x,z] of [[-65,-94],[155,-94]]){
    block(bitumen,x,.09,z,15,.18,6);block(chalk,x+4.5,1.15,z,4.3,2.3,3);
    block(roof,x+4.5,2.39,z,4.8,.2,3.4);block(steel,x+4.45,1,z+1.55,1.04,2,.09);
    for(let j=0;j<5;j++){
      const xx=x-6+j*1.7;stick(white,[xx,.2,z],[xx,2.45,z],.075);stick(copper,[xx,1.9,z-.5],[xx,1.9,z+.5],.07);
    }
    stick(bright,[x-6,.97,z],[x+.8,.97,z],.11);
  }
  // Windsock with alternating cloth stripes.
  const wx=-131,wz=-91;cylinder(solid,bright,wx,3.3,wz,.095,.13,6.6,10);
  let last=[wx,6.5,wz];
  for(let i=0;i<6;i++){
    const next=[wx+.65*(i+1),6.5-.033*(i+1)**1.6,wz+.07*(i+1)],a=new THREE.Vector3(...last),b=new THREE.Vector3(...next),v=b.clone().sub(a),mid=a.add(b).multiplyScalar(.5);
    const o=cylinder(solid,i%2?white:copper,mid.x,mid.y,mid.z,.54-i*.064-.064,.54-i*.064,v.length(),14);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());last=next;
  }
  // Perimeter chain-link support posts and tension wires.
  for(const [x1,x2,z] of [[-243,243,-101],[-247,-131,93],[94,239,103]]){
    for(let x=x1;x<=x2;x+=5.2){stick(steel,[x,.12,z],[x,2.18,z],.073);stick(steel,[x,2.12,z],[x,2.42,z-.25],.042);}
    for(let y of [.4,1.15,2.08,2.42])stick(steel,[x1,y,z],[x2,y,z],.03);
  }
  for(const [x,z,txt] of [[-205,-44,'A1  |  09–27'],[186,-44,'A4  |  09–27'],[95,-37,'A3  →'],[-65,-36,'B  |  A2']]){
    block(dark,x,.6,z,4.8,1.2,.4);sign(txt,x,.69,z+.205,4.6,.8,'#3b3726','#f3bf47');
  }
  batchStatic(solid);batchStatic(radar);
  return (t,world)=>{radar.rotation.y=t*.64;cabGlow.emissiveIntensity=.19+world.night*2.4;cabWindow.opacity=.43-world.night*.10;strip.emissiveIntensity=.5+world.night*3.3;beacon.emissiveIntensity=1+Math.pow(Math.max(0,Math.cos(t*3.8)),12)*4;};
}
