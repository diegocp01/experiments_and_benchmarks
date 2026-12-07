import * as THREE from 'three';
import {landsideRoute} from './ground.js';
import {box,cylinder,beam,mesh,material,canvasTexture,batchStatic,seeded} from './kit.js';

export function buildAirside({scene,renderer}) {
  const still=new THREE.Group();scene.add(still);
  const rand=seeded(673889), trunk=material('#635a46',.89),steel=material('#697271',.44,.59),aluminum=material('#b6bfbb',.46,.52),asphalt=material('#383f3f',.69);
  const fixtures=[],floods=[];
  const lamp=material('#f5e4b8',.36,.2,{emissive:0xffdea3,emissiveIntensity:1.0});
  const poolTex=canvasTexture(96,96,(c,w,h)=>{
    const g=c.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,w*.5);
    g.addColorStop(0,'rgba(255,251,235,.92)');g.addColorStop(.2,'rgba(255,244,219,.65)');g.addColorStop(.68,'rgba(247,234,212,.14)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,w,h);
  });
  const contactMat=new THREE.MeshBasicMaterial({map:poolTex,color:'#181d19',transparent:true,opacity:.42,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  const pg=new THREE.PlaneGeometry(1,1);pg.rotateX(-Math.PI/2);
  function contact(x,z,w,d){const o=mesh(still,pg,contactMat,x,.035,z);o.scale.set(w,1,d);o.castShadow=false;o.receiveShadow=false;}
  const poolMat=new THREE.MeshBasicMaterial({map:poolTex,color:'#ffce8b',transparent:true,opacity:.2,blending:THREE.AdditiveBlending,depthWrite:false});
  const bluePool=poolMat.clone();bluePool.color.set('#5898e1');
  function glowPool(x,z,w,d,mat=poolMat){const o=mesh(still,pg,mat,x,.048,z);o.scale.set(w,1,d);o.castShadow=false;o.receiveShadow=false;}
  function fixture(x,y,z,color,size=1,strength=1) {fixtures.push({x,y,z,color:new THREE.Color(color),size,strength});}
  // Raised edge lights, inset taxiway center lights and threshold/end bars.
  for(let x=-231;x<=231;x+=9.65)for(let s of [-1,1]){
    const z=-64+s*14.45;fixture(x,.36,z,Math.abs(x)>177?'#ffc04c':'#fff3d2',.9);
    cylinder(still,steel,x,.135,z,.15,.25,.27,6);glowPool(x,z,1.25,2.3);
  }
  for(let x=-222;x<228;x+=8)fixture(x,.08,-64,'#fff2d9',.55,.88);
  for(let x=-232;x<=231;x+=12)for(const s of [-1,1]){
    const z=-26+s*9.05;
    if((x>162&&x<214||x<-184||x>89&&x<139)&&s<0)continue;
    fixture(x,.33,z,'#468dff',.94,1.2);glowPool(x,z,2.5,2.5,bluePool);
  }
  for(let x=-225;x<230;x+=9)fixture(x,.13,-26,'#62ddaa',.52,1);
  for(const s of [-1,1])for(let j=-5;j<=5;j++){fixture(s*234,.19,-64+j*2.5,s<0?'#67ffc3':'#ff6749',.9); }
  for(const [x,s] of [[186,1],[-207,-1]]){
    for(let i=0;i<=10;i++){const a=Math.PI*i/10;
      fixture(x-s*19+s*19*Math.sin(a),.1,-45-19*Math.cos(a),'#5ddc9e',.52);}
  }
  for(const x of [-185,163])for(let j=0;j<4;j++){
    box(still,aluminum,x+1.9*j,.34,-84.3,1.12,.68,.8);fixture(x+1.9*j,.67,-84.75,j<2?'#ff7251':'#fff6db',.85);
  }
  // Double-headed apron floodlight masts, with broad baked pools for grazing surface reflections.
  for(const [x,z,d] of [[-117,23,-1],[-52,28,-1],[17,28,-1],[77,27,-1],[-193,14,-1],[134,2,-1],[-135,77,1],[143,80,1],[212,79,1]]){
    const h=z>65?7.8:13.4;
    cylinder(still,steel,x,h/2,z,.1,.27,h,12);cylinder(still,asphalt,x,.28,z,.53,.62,.55,12);
    beam(still,steel,[x-1.42,h,z+.25*d],[x+1.42,h,z+.25*d],.11);
    for(const side of [-1,1]){
      const xx=x+side*1.04;
      const head=box(still,asphalt,xx,h,z+.45*d,1.12,.54,.8);head.rotation.x=.26*d;
      const light=box(still,lamp,xx,h-.12,z+.83*d,1,.3,.09);light.rotation.x=.26*d;
      fixture(xx,h-.12,z+.87*d,'#ffdea4',1.0,1);
    }
    glowPool(x,z+d*6,15,19);contact(x,z,2.5,2);
    if([-52,17,77].includes(x)) {
      const flood=new THREE.PointLight(0xffdbab,1,55,2);flood.position.set(x,h-1.1,z-1.1);scene.add(flood);floods.push(flood);
    }
  }
  // Trees are modeled from branching trunks and thousands of perforated leaf sprays.
  const leaves=canvasTexture(128,128,(c,w,h)=>{
    const r=seeded(707);
    for(let i=0;i<430;i++){
      const a=r()*Math.PI*2,radius=Math.sqrt(r())*.47;
      const x=w*(.5+Math.cos(a)*radius),y=h*(.50+Math.sin(a)*radius);
      c.beginPath();c.ellipse(x,y,1.6+r()*3,1+r()*1.7,r()*Math.PI,0,Math.PI*2);
      const v=158+Math.floor(r()*92);c.fillStyle='rgb('+v+','+Math.min(255,v+5)+','+(v-17)+')';c.fill();
    }
  });
  const leafMat=material('#82915c',.89,.025,{map:leaves,alphaTest:.41,side:THREE.DoubleSide,vertexColors:false});
  const cards=[],leafGeo=new THREE.PlaneGeometry(1,1),dummy=new THREE.Object3D();
  function tree(x,z,h){
    const rot=rand()*Math.PI*2,wide=h*(.27+rand()*.08);
    contact(x,z,wide*2.6,wide*2.2);
    cylinder(still,trunk,x,h*.25,z,h*.023,h*.043,h*.50,8);
    for(let i=0;i<8;i++){
      const a=rot+i*2.399,rr=i===0?0:wide*(.43+.48*rand());
      const cx=x+Math.cos(a)*rr,cz=z+Math.sin(a)*rr,cy=h*(i===0?.84:.59+rand()*.24);
      beam(still,trunk,[x,h*(.30+rand()*.10),z],[cx,cy,cz],h*.022);
      for(let k=0;k<11;k++){
        const ar=rand()*6.283,off=Math.sqrt(rand())*wide*.51;
        const s=wide*(.72+rand()*.62),y=cy+(rand()-.45)*wide*.79;
        cards.push([cx+Math.cos(ar)*off,y,cz+Math.sin(ar)*off,s,s*(.87+rand()*.2),rand()*6.28,(rand()-.5)*1.9,rand(),y/h]);
      }
    }
  }
  for(const [x,z,n,spread] of [[-182,93,12,43],[-231,0,6,9],[-138,85,5,5],[232,49,9,6],[210,93,8,15],[112,74,8,15],[125,65,6,9],[95,45,4,5],[-242,-93,7,6],[230,-94,6,9],[-187,-96,5,10]]){
    for(let j=0;j<n;j++)tree(x+(rand()-.5)*spread*2,z+(rand()-.5)*5.5,3.6+rand()*4.4);
  }
  const im=new THREE.InstancedMesh(leafGeo,leafMat,cards.length);
  cards.forEach(([x,y,z,w,h,ry,rx,u,f],i)=>{
    dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,u*.7,'YXZ');dummy.scale.set(w,h,1);dummy.updateMatrix();im.setMatrixAt(i,dummy.matrix);
    im.setColorAt(i,new THREE.Color().setHSL(.192+u*.032,.19+u*.19,.42+u*.17+(f-.6)*.2));
  });
  im.castShadow=true;im.receiveShadow=true;scene.add(im);
  // Two airport buses loop along the landside approach road.
  const buses=[];
  for(let b=0;b<2;b++){
    const o=new THREE.Group(),paint=material(b?'#ac9e80':'#a0b1ac',.42,.44),glass=material('#263f46',.2,.62);
    box(o,asphalt,0,.56,0,2.3,.48,7.6);box(o,paint,0,1.45,0,2.5,1.68,8);
    box(o,glass,0,2.12,0,2.54,1.06,7.89);box(o,aluminum,0,2.74,0,2.62,.19,8.1);
    box(o,steel,0,2.94,-1,1.4,.28,2.2);
    for(let z=-3;z<4;z+=1.25)box(o,paint,0,2.15,z,2.6,1.09,.15);
    for(let s of [-1,1])for(let f of [-1,1]){
      const wheel=cylinder(o,asphalt,s*1.2,.58,f*2.6,.54,.54,.22,14);wheel.rotation.z=Math.PI/2;
      box(o,lamp,s*.83,1.16,4.02,.42,.21,.07);
    }
    batchStatic(o);scene.add(o);buses.push(o);
  }
  const loop=landsideRoute();
  batchStatic(still);
  const pos=[],col=[],size=[],power=[];
  for(const f of fixtures){pos.push(f.x,f.y,f.z);col.push(f.color.r,f.color.g,f.color.b);size.push(f.size);power.push(f.strength);}
  const geo=new THREE.BufferGeometry();
  for(const [key,data,n] of [['position',pos,3],['tint',col,3],['diameter',size,1],['power',power,1]])geo.setAttribute(key,new THREE.Float32BufferAttribute(data,n));
  const lights=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{night:{value:.3},heightPx:{value:900},dpr:{value:1}},
    vertexShader:`attribute vec3 tint;attribute float diameter,power;varying vec3 vTint;varying float vPower;uniform float heightPx,night,dpr;
    void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(diameter*heightPx*projectionMatrix[1][1]/max(1.,-mv.z)*1.50,8.0*dpr,55.*dpr);vTint=tint;vPower=power;}`,
    fragmentShader:`varying vec3 vTint;varying float vPower;uniform float night;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float core=exp(-r*r*36.);float halo=exp(-r*r*5.9);float s=(core+halo*.19)*(.29+1.64*night)*vPower;gl_FragColor=vec4(mix(vTint,vec3(1.),core*.29)*(1.4+1.8*night),min(1.,s));
#include <colorspace_fragment>
}`
  });
  const points=new THREE.Points(geo,lights);points.renderOrder=4;scene.add(points);
  return (t,world)=>{
    lights.uniforms.night.value=world.night;lights.uniforms.heightPx.value=renderer.domElement.height;lights.uniforms.dpr.value=renderer.getPixelRatio();
    floods.forEach(o=>o.intensity=60+world.night*305);lamp.emissiveIntensity=.8+4.2*world.night;poolMat.opacity=.035+world.night*.46;bluePool.opacity=.035+world.night*.25;
    buses.forEach((o,i)=>{const f=(t*.009+i*.48)%1;loop.getPointAt(f,o.position);const dir=loop.getTangentAt(f);o.rotation.y=Math.atan2(dir.x,dir.z);});
  };
}
