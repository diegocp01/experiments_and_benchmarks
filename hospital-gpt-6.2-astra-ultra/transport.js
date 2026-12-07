import * as THREE from './vendor/three.module.js';

const TAU = Math.PI * 2;
const V = (x,y,z) => new THREE.Vector3(x,y,z);
const cube = new THREE.BoxGeometry(1,1,1);
const sphere = new THREE.SphereGeometry(1,20,12);
const smooth = x => (x = THREE.MathUtils.clamp(x,0,1), x*x*(3-2*x));
const coat = (color,metalness=.18,roughness=.38,more={}) => new THREE.MeshStandardMaterial({color,metalness,roughness,...more});
const paint = coat(0xe0e4df,.38,.29);
const red = coat(0xc12320,.38,.30);
const orange = coat(0xf15625,.31,.28);
const black = coat(0x202832,.34,.34);
const rubber = coat(0x11151b,.04,.81);
const alloy = coat(0x969fa1,.79,.26);
const steel = coat(0x424c53,.75,.35);
const glass = coat(0x102a36,.55,.15,{side:THREE.DoubleSide});
const glassHigh = coat(0x2c4753,.53,.13,{side:THREE.DoubleSide});
const bladeMat = coat(0x262d35,.44,.41,{side:THREE.DoubleSide});
const lamp = (c,power=1) => coat(c,.13,.29,{emissive:c,emissiveIntensity:power});
const warmLamp = lamp(0xffe5bb,3.0);
const amber = lamp(0xff871f,1.5);
const brake = lamp(0xe12d20,1.1);
function group(parent){ const g=new THREE.Group(); parent.add(g); return g; }
function mesh(g,geo,m,x=0,y=0,z=0){
  const o=new THREE.Mesh(geo,m); o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;g.add(o);return o;
}
function box(g,x,y,z,w,h,d,m){ const o=mesh(g,cube,m,x,y,z);o.scale.set(w,h,d);return o; }
function ell(g,x,y,z,w,h,d,m){ const o=mesh(g,sphere,m,x,y,z);o.scale.set(w,h,d);return o; }
function rod(g,a,b,r,m,r2=r,n=10){
  const p=V(...a),q=V(...b),dir=q.clone().sub(p),o=mesh(g,new THREE.CylinderGeometry(r2,r,dir.length(),n),m);
  o.position.copy(p.add(q).multiplyScalar(.5)); o.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize());return o;
}
function poly(g,coords,m){
  const geom=new THREE.BufferGeometry();const arr=[];
  for(let i=1;i<coords.length-1;i++)arr.push(...coords[0],...coords[i],...coords[i+1]);
  geom.setAttribute('position',new THREE.Float32BufferAttribute(arr,3)); geom.computeVertexNormals();
  return mesh(g,geom,m);
}
// Loft rounded cross-sections for body panels and fairings. Each ring is [x, bottom, top, halfWidth].
function loft(g,sections,m,corner=.08,openBack=false){
  const points=[], idx=[];const n=20;
  for (const [x,b,t,w] of sections){
    const r=Math.min(corner,w*.6,(t-b)*.4);
    for(let i=0;i<n;i++){
      const q=Math.floor(i/5),a=(q+i%5/4)*Math.PI/2;
      const z=(q===0||q===3?1:-1)*(w-r)+Math.cos(a)*r;
      const y=(b+t)*.5+(q<2?1:-1)*((t-b)/2-r)+Math.sin(a)*r;
      points.push(x,y,z);
    }
  }
  for(let j=0;j<sections.length-1;j++)for(let i=0;i<n;i++){
    const a=j*n+i,b=j*n+(i+1)%n,c=a+n,d=b+n;idx.push(a,c,b,b,c,d);
  }
  // Perimeter viewed from +x goes clockwise (from positive z towards positive y).
  for(let i=1;i<n-1;i++){if(!openBack)idx.push(0,i,i+1);const base=(sections.length-1)*n;idx.push(base,base+i+1,base+i);}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  // Side faces have outward winding when the loft progresses along +x.
  geo.setIndex(idx);geo.computeVertexNormals();return mesh(g,geo,m);
}
function decal(g,label,x,y,z,w,h,rotation,color='#28343a',weight='bold'){
  const c=document.createElement('canvas');c.width=1024;c.height=192;
  const ctx=c.getContext('2d');ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font=weight+' 122px Helvetica, Arial, sans-serif';ctx.save();ctx.translate(512,99);
  const tw=ctx.measureText(label).width;ctx.scale(940/Math.max(1,tw),1);ctx.fillText(label,0,0);ctx.restore();
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const mat=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:true,polygonOffset:true,polygonOffsetFactor:-2});
  const o=mesh(g,new THREE.PlaneGeometry(w,h),mat,x,y,z);o.rotation.y=rotation;o.castShadow=false;return o;
}
// Combine rigid pieces in local coordinates. Doors, lamps and rotors retain separate transforms.
function bake(g){
  g.updateMatrixWorld(true);const inv=g.matrixWorld.clone().invert(), batches=new Map(),remove=[];
  for(const o of [...g.children]){
    if(!o.isMesh||o.material.transparent||o.material.isSpriteMaterial)continue;
    const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
    geo.applyMatrix4(inv.clone().multiply(o.matrixWorld));
    const m=o.material,b=batches.get(m)||{p:[],n:[],uv:[]};
    for(const [key,attr] of [['p','position'],['n','normal'],['uv','uv']]){
      const a=geo.getAttribute(attr);
      if(a)for(const v of a.array)b[key].push(v);
      else if(key==='uv')for(let i=0;i<geo.getAttribute('position').count;i++)b.uv.push(0,0);
    }
    batches.set(m,b);remove.push(o);geo.dispose();
  }
  for(const o of remove)g.remove(o);
  for(const [m,b] of batches){
    let geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));
    geo.setAttribute('normal',new THREE.Float32BufferAttribute(b.n,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(b.uv,2));mesh(g,geo,m);
  }
}

function wheel(parent,x,z,side){
  const g=group(parent);g.position.set(x,.42,z);x=0;z=0;
  const y=0;rod(g,[x,y,z-.135],[x,y,z+.135],.414,rubber,.414,30);
  const face=z+side*.146;
  rod(g,[x,y,face-side*.015],[x,y,face],.273,alloy,.273,25);
  rod(g,[x,y,face],[x,y,face+side*.022],.135,steel,.135,18);
  for(let i=0;i<7;i++){
    const a=TAU*i/7,xx=x+.2*Math.cos(a),yy=y+.2*Math.sin(a);
    ell(g,xx,yy,face+side*.006,.04,.027,.009,rubber);
  }
  bake(g);return g;
}
function arch(g,x,z){
  const a=[];for(let i=0;i<=16;i++){let t=i*Math.PI/16;a.push([x+.462*Math.cos(t),.42+.462*Math.sin(t),z]);}
  for(let i=1;i<a.length;i++)rod(g,a[i-1],a[i],.043,black,.043,6);
}
function windowShape(g,ps,m=glass){
  const face=coat(m.color,m.metalness,m.roughness,{side:THREE.DoubleSide});
  poly(g,ps,face);for(let i=0;i<ps.length;i++)rod(g,ps[i],ps[(i+1)%ps.length],.022,black,.022,6);
}
function roadGlow(g,color,x,z,w,d,kind='pool'){
  const c=document.createElement('canvas');c.width=256;c.height=256;
  const ctx=c.getContext('2d');
  if(kind==='pool'){
    const grad=ctx.createRadialGradient(128,128,2,128,128,125);
    grad.addColorStop(0,'rgba(255,255,255,.9)');grad.addColorStop(.26,'rgba(255,255,255,.46)');
    grad.addColorStop(.70,'rgba(255,255,255,.10)');grad.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=grad;ctx.fillRect(0,0,256,256);
  }else{
    let seed=876;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
    for(let i=0;i<470;i++){
      const y=rand()*256,s=Math.sin(Math.PI*y/256),wid=.5+rand()*(5+22*s),cx=128+(rand()+rand()-1)*52*s;
      ctx.fillStyle='rgba(255,255,255,'+(rand()*.35*s)+')';ctx.fillRect(cx-wid,y,2*wid,.7+rand()*2);
    }
  }
  const map=new THREE.CanvasTexture(c);
  const mat=new THREE.MeshBasicMaterial({map,color,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
  // Lamp footprints stop at the sawn edge of the elevated driveway.
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 projectedWorld;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nprojectedWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader='varying vec3 projectedWorld;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>','#include <alphatest_fragment>\nif(projectedWorld.y<10. && (projectedWorld.x< -15.36 || projectedWorld.x>15.0 || projectedWorld.z>10.49 || projectedWorld.z< -5.40)) discard;');
  };
  const p=mesh(g,new THREE.PlaneGeometry(w,d),mat,x,.017,z);p.rotation.x=-Math.PI/2;p.castShadow=p.receiveShadow=false;p.renderOrder=3;
  return p;
}
let softMap;
function glareMap(){
  if(softMap)return softMap;
  const haloCanvas=document.createElement('canvas');haloCanvas.width=haloCanvas.height=96;
  const hc=haloCanvas.getContext('2d'),haloGradient=hc.createRadialGradient(48,48,0,48,48,48);
  haloGradient.addColorStop(0,'rgba(255,255,255,1)');haloGradient.addColorStop(.09,'rgba(255,255,255,.73)');
  haloGradient.addColorStop(.25,'rgba(255,255,255,.27)');haloGradient.addColorStop(.62,'rgba(255,255,255,.049)');haloGradient.addColorStop(1,'rgba(255,255,255,0)');
  hc.fillStyle=haloGradient;hc.fillRect(0,0,96,96);
  softMap=new THREE.CanvasTexture(haloCanvas);return softMap;
}
function ambulance(parent,id,hero){
  const g=group(parent);g.name='Emergency ambulance '+id;g.userData.dynamic=true;
  const body=group(g),lights=group(g),wheels=[];
  const R=lamp(0xf31522),B=lamp(0x1372ff),sides=[-1,1];
  box(body,-.03,.51,0,5.05,.29,1.49,black);
  // Patient compartment with reinforced lower step, rounded aluminum corner extrusions and streaks of reflective trim.
  loft(body,[[-2.73,.78,2.36,.982],[-2.65,.73,2.43,1.01],[.50,.73,2.43,1.01],[.56,.79,2.37,.984]],paint,.09,true);
  box(body,-1.09,2.427,0,3.10,.035,1.79,paint);
  loft(body,[[.44,.70,2.01,.86],[.75,.58,2.10,.90],[1.38,.59,2.08,.90],[1.94,.62,1.34,.87],[2.60,.56,1.21,.85],[2.69,.62,1.12,.79]],paint,.10);
  const wind=[[1.397,2.066,-.79],[1.957,1.347,-.797],[1.957,1.347,.797],[1.397,2.066,.79]];windowShape(body,wind,glassHigh);
  rod(body,[1.9,1.42,-.74],[1.86,1.47,-.16],.012,rubber);
  rod(body,[1.9,1.42,.03],[1.86,1.47,.63],.012,rubber);
  box(body,2.37,1.204,0,.49,.08,1.56,paint);
  for(const side of sides){
    const zz=side*1.011;
    box(body,-1.098,1.24,zz,3.13,.19,.014,red);
    box(body,-1.098,1.095,zz,3.13,.045,.015,orange);
    box(body,-1.10,.754,zz,3.13,.061,.046,alloy);
    for(const x of [-2.56,-1.5,-.64,.38])box(body,x,.918,zz,.014,.25,.017,steel);
    box(body,-2.62,1.57,zz,.034,1.48,.022,alloy);box(body,.451,1.56,zz,.03,1.48,.022,alloy);
    // Recessed latches and reflective kick plates on exterior equipment lockers.
    for(const xx of [-2.24,-.85,-.18])box(body,xx,.938,side*1.025,.106,.027,.023,steel);
    for(const xx of [-2.43,-.77])box(body,xx,.655,side*.958,.46,.135,.073,alloy);
    const zCab=side*.907;
    windowShape(body,[[.692,1.98,zCab],[1.335,1.98,zCab],[1.815,1.368,zCab],[.693,1.354,zCab]]);
    box(body,.643,1.242,zCab,.018,1.39,.017,black);box(body,.81,1.23,zCab,.16,.047,.035,black);
    box(body,.34,1.71,zz,.105,.041,.023,black);
    rod(body,[1.62,1.48,side*.89],[1.59,1.44,side*1.11],.029,black);
    box(body,1.59,1.50,side*1.14,.11,.18,.105,black);
    box(body,.98,.542,side*.954,.90,.071,.181,black);
    for(const xx of [-2.4,-.35,.34]){box(body,xx,2.179,zz,.235,.127,.052,black);box(lights,xx,2.18,side*1.049,.177,.089,.042,xx===-.35?B:R);}
    for(const xx of [-2.51,-.05,.36])box(body,xx,.80,side*1.029,.09,.042,.023,amber);
    wheels.push(wheel(g,-1.69,side*.894,side),wheel(g,1.63,side*.837,side));
    arch(body,-1.69,side*1.015);arch(body,1.63,side*.934);
    decal(body,'AMBULANCE',-1.28,1.80,side*1.022,2.15,.27,side===1?0:Math.PI,'#26343a');
    decal(body,'EMERGENCY MEDICAL SERVICE',-1.28,1.565,side*1.023,1.89,.085,side===1?0:Math.PI,'#6b7275');
    decal(body,id,.99,1.106,side*.916,.4,.21,side===1?0:Math.PI,'#a52a24');
  }
  // Grille slats, bumper ends, low beams and marker lenses.
  box(body,2.685,.77,0,.095,.24,1.57,black);
  for(let i=0;i<5;i++)box(body,2.703,.86+i*.045,0,.045,.013,.96,alloy);
  box(body,2.707,.569,0,.15,.13,1.85,alloy);
  for(const side of sides){
    box(body,2.654,1.048,side*.651,.094,.177,.353,black);
    box(body,2.710,1.059,side*.644,.022,.090,.22,warmLamp);
    box(body,2.710,1.059,side*.799,.022,.102,.044,amber);
  }
  box(body,-2.746,.556,0,.18,.103,1.97,steel);
  box(body,1.058,2.12,0,.22,.075,1.29,black);
  box(lights,1.056,2.184,.43,.196,.090,.39,R);box(lights,1.056,2.184,-.43,.196,.090,.39,B);
  for(let i=-1;i<=1;i++)box(body,1.056,2.18,i*.098,.183,.070,.058,alloy);
  const doors=[];
  for(const side of sides){
    const d=group(g);d.position.set(-2.746,.77,side*.91);
    const dz=-side*.442;
    box(d,-.023,.801,dz,.064,1.59,.861,paint);
    box(d,-.070,.985,dz,.037,.420,.637,black);
    box(d,-.090,.99,dz,.018,.35,.566,glassHigh);
    box(d,.016,.64,dz,.022,1.18,.76,coat(0xa7b4b2));
    box(d,.029,.99,dz,.018,.33,.56,glassHigh);
    box(d,.056,.52,-side*.64,.058,.26,.030,steel);
    box(d,-.063,.46,dz,.041,.18,.86,red);
    box(d,-.066,.324,dz,.03,.04,.86,orange);
    box(d,-.079,.69,-side*.75,.06,.19,.041,black);
    for(const yy of [.18,1.28])box(d,-.056,yy,-side*.031,.063,.15,.083,alloy);
    bake(d);doors.push(d);
    box(body,-2.755,1.06,side*.947,.048,.23,.082,brake);
    box(lights,-2.755,2.18,side*.856,.05,.12,.21,side===1?R:B);
  }
  const lining=coat(0xb9c8c3,.12,.61),upholstery=coat(0x5b8685,.03,.61);
  box(body,-2.22,.80,0,1.02,.075,1.90,black);
  box(body,-2.22,2.30,0,1.02,.092,1.90,lining);
  box(body,-1.71,1.53,0,.064,1.56,1.93,lining);
  for(const s of sides){
    box(body,-2.22,1.54,s*.949,1.03,1.56,.068,lining);
    box(body,-2.25,.856,s*.31,.94,.018,.035,alloy);
    box(body,-2.64,2.24,s*.49,.125,.025,.29,warmLamp);
  }
  box(body,-2.02,1.30,-.71,.52,.86,.39,paint);
  for(const yy of [1.03,1.24,1.45])box(body,-2.294,yy,-.71,.024,.019,.34,alloy);
  box(body,-2.03,1.03,.65,.60,.28,.41,upholstery);
  box(body,-1.775,1.34,.65,.10,.44,.41,upholstery);
  bake(body);bake(lights);
  const contact=roadGlow(g,0x030709,0,0,5.75,2.34);
  contact.material.blending=THREE.NormalBlending;contact.material.opacity=.52;contact.renderOrder=1;
  const sprites=[0xff273a,0x3482ff].map((c,i)=>{
    const sm=new THREE.SpriteMaterial({map:glareMap(),color:new THREE.Color(c).multiplyScalar(2.8),blending:THREE.AdditiveBlending,depthWrite:false});
    for(const [x,y,z] of [[1.056,2.235,i?-.43:.43],[i?-.35:-2.4,2.195,-1.075]]){
      const sp=new THREE.Sprite(sm);sp.position.set(x,y,z);sp.scale.setScalar(i?1.12:1.03);g.add(sp);
    }
    return sm;
  });
  const reflectR=roadGlow(g,0xe21226,-1.70,-1.02,3.9,3.1);
  const reflectB=roadGlow(g,0x164eff,.40,-1.02,3.5,3.1);
  const streakR=roadGlow(g,0xff2232,-1.7,-1.46,2.6,3.0,'streak');
  const streakB=roadGlow(g,0x387eff,.7,1.42,2.3,2.8,'streak');
  for(const side of sides)roadGlow(g,0xf4dab5,3.34,side*.61,2.7,1.02).material.opacity=hero?.125:.085;
  let bounceR=null,bounceB=null;
  if(hero){
    bounceR=new THREE.PointLight(0xff1022,4,6,2);bounceB=new THREE.PointLight(0x155aff,4,6,2);
    bounceR.position.set(-1.94,2.18,.96);bounceB.position.set(.6,2.23,-.83);g.add(bounceR,bounceB);
  }
  return {g,doors,wheels,update(t){
    const u=(t*1.125+(hero?0:.44))%1;
    const burst=p=>.045+Math.min(1,Math.exp(-(((p-.10)/.105)**2))+.60*Math.exp(-(((p-.33)/.082)**2)));
    const r=burst(u),b=burst((u+.5)%1);sprites[0].opacity=.045+r*.89;sprites[1].opacity=.049+b*.93;
    R.emissiveIntensity=.22+5.5*r;B.emissiveIntensity=.24+5.7*b;
    reflectR.material.opacity=.038+.41*r;reflectB.material.opacity=.035+.40*b;
    streakR.material.opacity=.045+.68*r;streakB.material.opacity=.038+.58*b;
    if(bounceR){bounceR.intensity=1+24*r;bounceB.intensity=1+25*b;}
  }};
}

const heliSections=[
  // longitudinal station, center height, vertical radius, beam radius
  [-2.30,1.43,.27,.36],[-2.10,1.41,.52,.65],[-1.82,1.36,.72,.81],[-1.38,1.35,.80,.905],
  [-.80,1.35,.84,.933],[-.20,1.34,.85,.938],[.45,1.32,.835,.897],[.82,1.27,.80,.851],
  [1.19,1.18,.72,.78],[1.55,1.08,.58,.665],[1.86,.996,.42,.51],[2.1,.96,.255,.308],[2.24,.94,.055,.07]
];
function fuselagePoint(x,angle,offset=0){
  let i=0;while(i<heliSections.length-2&&heliSections[i+1][0]<x)i++;
  const a=heliSections[i],b=heliSections[i+1],u=THREE.MathUtils.clamp((x-a[0])/(b[0]-a[0]),0,1);
  const k=j=>THREE.MathUtils.lerp(a[j],b[j],u);
  return [x,k(1)+(k(2)+offset)*Math.cos(angle),(k(3)+offset)*Math.sin(angle)];
}
function surface(g,fn,m,nu,nv){
  const ps=[],idx=[];
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++)ps.push(...fn(i/nu,j/nv));
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,b=a+1,c=a+nu+1,d=c+1;idx.push(a,c,b,b,c,d);}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));
  geo.setIndex(idx);geo.computeVertexNormals();return mesh(g,geo,m);
}
function cabinWindow(g,xBottom1,xBottom2,xTop1,xTop2,top,bottom,side,m){
  const fn=(u,v)=>fuselagePoint(THREE.MathUtils.lerp(THREE.MathUtils.lerp(xTop1,xTop2,u),THREE.MathUtils.lerp(xBottom1,xBottom2,u),v),side*THREE.MathUtils.lerp(top,bottom,v),.025);
  surface(g,fn,m,12,7);
  for(const [axis,fixed,n] of [[0,0,7],[0,1,7],[1,0,12],[1,1,12]]){
    const f=k=>axis===0?fn(fixed,k/n):fn(k/n,fixed);
    for(let k=1;k<=n;k++)rod(g,f(k-1),f(k),.0145,black,.0145,5);
  }
}
function profile(g,xy,z,t,m){
  const path=new THREE.Shape();for(let i=0;i<xy.length;i++)i?path.lineTo(...xy[i]):path.moveTo(...xy[i]);path.closePath();
  return mesh(g,new THREE.ExtrudeGeometry(path,{depth:t,bevelEnabled:false,curveSegments:2}),m,0,0,z);
}
function blade(g,r,tip,angle,m){
  const h=group(g);h.rotation.y=angle;
  const p=[[.20,0,-.055],[.72,.004,-.075],[r-.48,-.016,-.076],[r,-.061,.052],[r-.035,-.058,.14],[r-.55,-.007,.112],[.72,.017,.124],[.20,0,.042]];
  poly(h,p,m);
  poly(h,[[r-.30,-.029,-.011],[r-.23,-.034,.006],[r-.28,-.035,.127],[r-.35,-.025,.124]],tip);
  rod(h,[.10,0,0],[.77,.005,.018],.026,steel,.043);
  return h;
}
function makeHelicopter(parent){
  const craft=group(parent);craft.userData.dynamic=true;craft.name='Twin-engine medical helicopter';
  const rigid=group(craft);
  const aeroWhite=coat(0xe0dfd4,.39,.26,{side:THREE.DoubleSide});
  const aeroRed=coat(0xd93222,.42,.26,{side:THREE.DoubleSide});
  const ocher=coat(0xdcac59,.42,.30,{side:THREE.DoubleSide});
  // Unequal elliptical stations give the glazed nose, straight cabin, and tapered aft fairing different silhouettes.
  surface(rigid,(u,v)=>fuselagePoint(-2.30+4.54*u,TAU*v),aeroWhite,55,36);
  for(const s of [-1,1]){
    surface(rigid,(u,v)=>{
      const x=-2.27+4.48*u,theta=1.96+.14*Math.sin(4.2*u)-.20*u;
      return fuselagePoint(x,s*(theta+v*.37),.013);
    },aeroRed,50,4);
    surface(rigid,(u,v)=>{
      const x=-2.23+4.38*u;
      return fuselagePoint(x,s*(2.38+.14*Math.sin(4.2*u)-.2*u+v*.055),.014);
    },ocher,48,2);
    // Individually framed curved windows for cockpit and sliding medical cabin doors.
    cabinWindow(rigid,.92,1.96,.60,1.99,.021,1.57,s,glassHigh);
    cabinWindow(rigid,.03,.865,.065,.55,.52,1.63,s,glass);
    cabinWindow(rigid,-1.05,-.055,-1.04,-.03,.64,1.68,s,glass);
    cabinWindow(rigid,-1.64,-1.15,-1.55,-1.135,.78,1.64,s,glassHigh);
    const seam=(x,t1,t2)=>{for(let i=1;i<9;i++)rod(rigid,fuselagePoint(x,s*(t1+(t2-t1)*(i-1)/8),.016),fuselagePoint(x,s*(t1+(t2-t1)*i/8),.016),.007,steel,.007,4);};
    for(const x of [-1.12,-.015,.92])seam(x,1.65,2.37);
    for(const x of [-.13,.13]){const a=fuselagePoint(x,1.80*s,.029);box(rigid,...a,.123,.028,.038,steel);}
    rod(rigid,[-1.28,.96,s*.87],[-.07,.96,s*.92],.014,steel);
    // Access step below sliding door, twin skid struts and the curved forward toe.
    const skid=[[-1.98,.13,.97],[-1.56,.085,1.00],[1.38,.085,1.00],[1.65,.16,.99],[1.83,.32,.97]];
    for(let j=1;j<skid.length;j++)rod(rigid,[skid[j-1][0],skid[j-1][1],s*skid[j-1][2]],[skid[j][0],skid[j][1],s*skid[j][2]],.062,steel,.059);
    for(const x of [-1.11,.85]){
      rod(rigid,[x,.78,s*.59],[x-.11,.20,s*.94],.060,steel);
      rod(rigid,[x-.11,.20,s*.94],[x-.09,.105,s*1.00],.064,steel);
    }
    rod(rigid,[-1.11,.478,s*.80],[-1.11,.445,s*1.07],.026,alloy);
    rod(rigid,[-.11,.47,s*.84],[-.11,.445,s*1.07],.026,alloy);
    rod(rigid,[-1.11,.445,s*1.07],[-.11,.445,s*1.07],.033,alloy);
    // Exhaust tubes, intake mesh, nacelle cowls.
    ell(rigid,-.77,2.071,s*.398,1.16,.414,.365,aeroRed);
    ell(rigid,.13,2.165,s*.395,.17,.219,.251,steel);
    ell(rigid,.23,2.165,s*.395,.087,.178,.212,black);
    for(let j=0;j<5;j++)rod(rigid,[.307,2.074+j*.041,s*.28],[.307,2.074+j*.041,s*.51],.010,steel);
    rod(rigid,[-1.58,2.12,s*.43],[-2.02,2.21,s*.48],.18,steel,.149,24);
    rod(rigid,[-2.02,2.21,s*.48],[-2.032,2.213,s*.481],.122,rubber,.122,20);
    const lampPos=[-.98,1.18,s*.965];ell(rigid,...lampPos,.072,.035,.035,s===1?lamp(0xf52d2b,2):lamp(0x2fbf8b,2));
  }
  // Slender rising tail boom, with tapered rings and a swept stabilizer.
  const rings=[[-6.13,2.02,.092,.095],[-5.78,1.997,.13,.14],[-4.7,1.87,.18,.20],[-3.66,1.72,.242,.282],[-2.76,1.58,.34,.405],[-2.10,1.45,.42,.50]];
  surface(rigid,(u,v)=>{
    const f=u*(rings.length-1),i=Math.min(rings.length-2,Math.floor(f)),k=f-i;
    const [x,y,ry,rz]=rings[i].map((n,j)=>THREE.MathUtils.lerp(n,rings[i+1][j],k));
    return[x,y+ry*Math.cos(v*TAU),rz*Math.sin(v*TAU)];
  },aeroRed,25,20);
  for(const side of [-1,1]){
    // Flight identifier along the flatter part of the boom.
    decal(rigid,'N · 07',-3.6,1.73,side*.283,.65,.115,side===1?0:Math.PI,'#fcf1df');
  }
  profile(rigid,[[-6.08,1.92],[-5.78,1.97],[-5.50,3.09],[-5.94,3.14],[-6.28,2.62]],-.063,.126,aeroRed);
  profile(rigid,[[-5.58,2.82],[-5.52,3.08],[-5.94,3.14],[-6.04,2.97]],-.071,.141,aeroWhite);
  profile(rigid,[[-5.82,2.01],[-6.11,1.98],[-6.14,1.30],[-5.93,1.36]],-.053,.106,aeroRed);
  for(const s of [-1,1]){
    poly(rigid,[[-4.24,1.91,0],[-4.60,1.96,s*1.13],[-4.93,1.96,s*1.13],[-4.82,1.91,0]],aeroWhite);
    profile(rigid,[[-4.96,1.87],[-4.63,1.87],[-4.70,2.15],[-4.91,2.21]],s*1.12,.031,aeroRed);
  }
  // Flight sensors, working light and radio antenna.
  ell(rigid,1.46,.62,.19,.213,.2,.184,steel);
  ell(rigid,1.63,.60,.21,.057,.078,.079,warmLamp);
  rod(rigid,[-1.38,2.39,0],[-1.59,2.77,0],.014,black,.005);
  rod(rigid,[.66,.62,0],[.72,.33,0],.013,black,.004);
  box(rigid,.16,2.083,-.22,.12,.06,.08,black);
  rod(rigid,[-.29,2.13,0],[-.29,2.70,0],.074,steel,.060,16);
  for(const s of [-1,1])rod(rigid,[-.29+s*.18,2.40,0],[-.29+s*.29,2.70,.09*s],.019,alloy);
  const rotor=group(craft);rotor.position.set(-.29,2.72,0);
  const tip=coat(0xbfaa7c,.26,.41,{side:THREE.DoubleSide});
  for(let i=0;i<4;i++)blade(rotor,4.05,tip,TAU*i/4,bladeMat);
  ell(rigid,-.29,2.73,0,.188,.066,.188,steel);
  const tail=group(craft);tail.position.set(-5.94,2.27,.154);tail.rotation.x=Math.PI/2;
  for(let i=0;i<3;i++){
    const b=group(tail);b.rotation.y=i*TAU/3;
    poly(b,[[.05,0,-.02],[.62,0,-.058],[.60,0,.05],[.08,0,.025]],bladeMat);
    poly(b,[[.50,.003,-.046],[.55,.003,-.052],[.54,.003,.045],[.49,.003,.04]],aeroWhite);
  }
  rod(rigid,[-5.94,2.27,.094],[-5.94,2.27,.222],.064,alloy,.054,14);
  // Real rotors can expose sharply in a still while the blade motion softens into translucent arcs.
  const smear=group(rotor);
  const blurMat=new THREE.MeshBasicMaterial({color:0x82929c,opacity:.07,transparent:true,side:THREE.DoubleSide,depthWrite:false});
  for(let i=0;i<4;i++){
    const arc=mesh(smear,new THREE.RingGeometry(.74,4.03,28,1,.25+i*Math.PI/2,.217),blurMat);arc.rotation.x=-Math.PI/2;arc.position.y=-.028;arc.castShadow=false;
  }
  const anti=lamp(0xff3026,1);ell(rigid,-5.79,3.137,0,.05,.035,.045,anti);
  bake(rigid);
  return {craft,rotor,tail,anti};
}

export function buildTransport(scene){
  const main=ambulance(scene,'04',true),second=ambulance(scene,'12',false);
  second.g.position.set(12.72,3.455,-1.85);second.g.rotation.y=-Math.PI/2;
  const {craft,rotor,tail,anti}=makeHelicopter(scene);
  const poolAnchor=group(scene);poolAnchor.userData.dynamic=true;poolAnchor.position.y=14.024;
  const downwash=roadGlow(poolAnchor,0xffdfae,0,0,3.20,2.16);
  const spotlight=new THREE.SpotLight(0xffe7c9,17,11,.49,.78,2);
  craft.add(spotlight);spotlight.position.set(1.50,.62,.25);
  spotlight.target.position.set(2.54,-3.0,.27);craft.add(spotlight.target);
  // Thin cross-sections integrate the landing lamp through the damp air beneath the nose.
  const cone=group(craft),layers=[];
  const air=new THREE.MeshBasicMaterial({map:glareMap(),color:0xcde5ee,transparent:true,opacity:.036,
    depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide});
  const section=new THREE.PlaneGeometry(1,1);
  for(let i=0;i<20;i++){
    const q=mesh(cone,section,air);q.rotation.x=-Math.PI/2;q.castShadow=q.receiveShadow=false;layers.push(q);
  }
  const noseLamp=new THREE.Sprite(new THREE.SpriteMaterial({map:glareMap(),color:new THREE.Color(0xffeade).multiplyScalar(1.4),depthWrite:false,blending:THREE.AdditiveBlending}));
  noseLamp.position.set(1.52,.62,.275);noseLamp.scale.setScalar(.34);craft.add(noseLamp);
  const turnRadius=3.65, straight=4.0, arc=turnRadius*Math.PI/2;
  function update(t){
    t=((t%72)+72)%72;
    let travel=smooth((t-33)/14)*(1-smooth((t-51.5)/16.5));
    const dist=travel*(straight+arc+.12),a=Math.max(0,Math.min(Math.PI/2,(dist-straight)/turnRadius));
    const xx=dist<straight?-5-dist:-9-turnRadius*Math.sin(a);
    const zz=7.90-turnRadius*(1-Math.cos(a))-Math.max(0,dist-straight-arc);
    main.g.position.set(xx,3.455,zz);main.g.rotation.y=Math.PI-a;
    const opening=t<33?1-smooth((t-30)/2):smooth((t-68)/2);
    main.doors.forEach((d,i)=>d.rotation.y=(i===0?-1:1)*opening*1.47);
    for(const wheel of main.wheels)wheel.rotation.z=-dist/.414;
    main.update(t);second.update(t);

    // One continuous circuit: approach, flare, settle, stand, climb, orbit and realign.
    const takeoff=smooth((t-32)/12),landing=1-smooth(t/14);
    const u=smooth((t-38)/34);
    const track=Math.sin(Math.PI*u),lateral=2.8*track, distance=4.65*track*track;
    const rise=t<32?landing:takeoff;
    const drift=rise*(.025*Math.sin(TAU*t/4)+.033*Math.sin(TAU*t/9));
    craft.position.set(-2.59-distance+.07*rise*Math.sin(TAU*t/12),14.023+2.20*rise+.45*track+drift,-.10-lateral);
    // Heading stays near the helipad long axis while banking through a shallow approach arc.
    craft.rotation.set(.024*rise*Math.sin(TAU*t/18),-.39+.27*Math.sin(TAU*u),.015*rise+.028*Math.sin(TAU*u));
    const idle=THREE.MathUtils.clamp((t-14)/16,0,1);
    const turns=5*t-32*(idle-Math.sin(TAU*idle)/TAU);
    rotor.rotation.y=.22+TAU*turns;
    // Tail hub revolves around the physical lateral axis.
    tail.rotation.y=TAU*turns*2.25;
    anti.emissiveIntensity=.12+4*Math.exp(-((((t%1.6)-.14)/.07)**2));
    poolAnchor.position.x=craft.position.x+1.9;poolAnchor.position.z=craft.position.z+.85;
    const beamLength=craft.position.y-14.003+.615;
    for(let i=0;i<layers.length;i++){
      const d=(i+.5)/layers.length*beamLength,diam=.105+d*.53;
      layers[i].position.set(1.50+d*.27,.612-d,.275+d*.015);
      layers[i].scale.set(diam,diam,1);
    }
    air.opacity=.009+rise*.021;
    downwash.material.opacity=.11+rise*.23;
    spotlight.intensity=12+23*rise;
  }
  update(0);return update;
}
