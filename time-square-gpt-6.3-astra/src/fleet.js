import * as T from 'three';
import {carBounds,TAXI_OFFSET} from './vehicle-bounds.js';
import {batch,painted} from './platforms.js';
import saloon from './assets/sedan.bin';
import utility from './assets/suv.bin';

// Full-size vehicles. The jump tolerance lives in game.js and never scales
// or flattens a car. Shared close and distance meshes are made by qa/fleet.js.
function unpack(bytes) {
  let at=bytes.byteOffset;
  const read=()=>{
    const [n,m]=new Uint32Array(bytes.buffer,at,2);at+=8;
    const raw=new Int16Array(bytes.buffer,at,n*5);
    const xyz=new Float32Array(n*3),norm=new Int8Array(n*3),part=new Uint8Array(n);
    for(let i=0;i<n;i++){
      xyz[3*i]=raw[5*i]*.0001;xyz[3*i+1]=raw[5*i+1]*.0001;xyz[3*i+2]=raw[5*i+2]*.0001;
      norm[3*i]=raw[5*i+3];norm[3*i+1]=raw[5*i+3]>>8;norm[3*i+2]=raw[5*i+4];
      part[i]=raw[5*i+4]>>8;
    }
    at+=n*10;
    const opaque=[],glass=[],ids=new Uint16Array(bytes.buffer,at,m);
    for(let i=0;i<m;i+=3){
      const a=part[ids[i]];
      (a===1||a===9||a===10?glass:opaque).push(ids[i],ids[i+1],ids[i+2]);
    }
    at=(at+2*m+3)&~3;
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(xyz,3));
    geometry.setAttribute('normal',new T.BufferAttribute(norm,3,true));
    geometry.setAttribute('part',new T.BufferAttribute(part,1));
    geometry.setIndex(opaque.concat(glass));
    geometry.addGroup(0,opaque.length,0);
    if(glass.length)geometry.addGroup(opaque.length,glass.length,1);
    return geometry;
  };
  return [[read(),read()],[read(),read()]];
}
function decoration(){
  return painted(1536,1024,(c,w,h)=>{
    c.fillStyle='#101114';c.beginPath();c.arc(504,197,134,0,7);c.fill();
    c.font='1000 145px Arial';c.fillText('NYC',32,247,317);
    c.fillStyle='#ffb300';c.font='1000 207px Arial';c.fillText('T',441,270);
    c.fillStyle='#18171a';c.font='bold 31px Arial';
    c.fillText('METERED FARE',882,161);c.fillText('TAXI  •  NYC',882,202);
    c.fillRect(880,219,235,4);c.font='bold 20px Arial';c.fillText('TLC LICENSED',882,253);
    for(let n=0;n<40;n++){
      const x=n%5*304,y=418+Math.floor(n/5)*75;
      c.fillStyle=n%3?'#ffbf48':'#fffdf2';c.fillRect(x,y,302,73);
      c.fillStyle='#192a49';c.fillRect(x,y,302,11);c.fillRect(x,y+67,302,5);
      c.textAlign='center';c.fillStyle='#fff';c.font='bold 11px Arial';c.fillText('N E W  Y O R K',x+151,y+10);
      c.fillStyle='#101827';c.font='bold 55px monospace';
      c.fillText(String((n*7)%9+1)+String.fromCharCode(65+(n*11)%26)+' • '+(123+17*n),x+151,y+59);
    }
  });
}
const vertexShader=`
attribute float part;
varying vec3 p,N,V;
varying float id;
void main(){
  p=position;
  V=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
  N=normalize(mat3(modelMatrix)*normal);
  id=part;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragmentShader=`
uniform samplerCube city;
uniform sampler2D decals;
uniform vec3 body;
uniform float heat,cab,suv,plate,brake;
varying float id;
varying vec3 p,N,V;
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
  vec3 n=normalize(N),v=normalize(V);
  int i=int(id+.5);
  vec3 base=vec3(.018,.02,.025),lit=vec3(0.);
  float gloss=.07,rough=3.,opacity=1.;
  if(i==0){
    base=body;
    gloss=.29;rough=.54;
    float edge=smoothstep(.42,.9,p.y-.13*suv);
    float ridge=pow(1.-abs(clamp((p.y-.98-.11*suv)*10.,-1.,1.)),2.);
    base*=.68+.12*edge+.24*ridge;
    base*=1.-suv*.33*smoothstep(.8,1.12,p.y)*smoothstep(2.23,2.47,-p.z);
    base*=1.-.18*abs(n.z);
    if(cab>.5&&abs(p.x)>.77){
      vec2 d=vec2(.40-sign(p.x)*p.z*.544,(p.y-.425-.098*suv)*1.94);
      if(d.x>.0&&d.x<.79&&d.y>0.&&d.y<1.){
        vec4 paint=texture2D(decals,vec2(d.x,.60+d.y*.40));
        base=mix(base,paint.rgb,paint.a);
      }
    }
    float grime=hash(floor(p.zy*614.)+p.xy*12.);
    base*=1.-(.12+.35*grime)*(1.-smoothstep(.16,.61,p.y));
  }else if(i==1){
    base=vec3(.009,.015,.024);
    gloss=.30;rough=.16;opacity=.80;
    if(suv>.5&&p.y>1.78)opacity=.98;
    if(p.z< -1.55)base+=vec3(.015,.008,.002)*(1.-smoothstep(.02,.08,abs(fract(p.y*23.)-.5)));
  }else if(i==2||i==3||i==4){
    base=i==2?vec3(.21,.22,.24):i==3?vec3(.13,.14,.16):vec3(.037,.04,.051);
    gloss=i==2?.79:.43;rough=i==2?.72:2.07;
  }else if(i==5){
    base=vec3(.013,.014,.018);rough=3.6;
    float r=length(p.zy);
    base*=.8+.33*smoothstep(.66,.98,sin(408.*r));
  }else if(i==6){
    vec2 uv=vec2(.5+p.x*sign(p.z)/.516,(p.y-(p.z>0.?mix(.3504,.4455,suv):mix(.7356,.8371,suv)))/mix(p.z>0.?.108:.0929,.108,suv));
    vec2 slot=vec2(mod(plate,5.)*304.,floor(plate/5.)*75.+418.);
    vec2 a=(slot+vec2(2.,72.)+vec2(298.,-70.)*clamp(uv,0.,1.))/vec2(1536.,1024.);
    base=texture2D(decals,vec2(a.x,1.-a.y)).rgb;lit=.31*base;gloss=.08;
  }else if(i==7){lit=vec3(5.,.095,.025)*(.22+brake);}
  else if(i==8){lit=vec3(4.,5.,6.);}
  else if(i==9||i==10){
    gloss=.27;rough=.6;opacity=i==9?.40:.15;
    lit=i==9?vec3(.39,.004,.005)*(.62+brake*1.6):vec3(.45,.63,.8);
  }else if(i==11){lit=vec3(1.,.34,.023);}
  else if(i==12){base=vec3(.13,.003,.005);}
  else if(i==13){base=vec3(.01,.011,.013)*(.9+.55*step(.35,sin(480.*p.y)));gloss=.21;}
  else if(i==14){base=vec3(.004,.004,.006);gloss=.007;}
  else if(i==15){base=vec3(.067,.057,.052);}
  if(i<2){
    // Beaded water breaks up the LED highlights on lacquer and tinted glass.
    vec2 st=(abs(N.x)>.72?p.zy:abs(N.z)>.73?p.xy:p.xz)*116.;
    float a=hash(floor(st));vec2 d=fract(st)-.5;
    float mask=(1.-smoothstep(.065,.24,length(d)))*step(.77,a)*(1.-smoothstep(.22,1.2,length(fwidth(st))));
    n=normalize(n+vec3(d.x,d.y,-d.x)*mask*1.76);
    lit+=max(.0,d.y*mask)*.4;
  }
  float fresnel=pow(1.-max(0.,dot(n,v)),4.);
  vec3 r=reflect(-v,n);
  vec3 reflected=textureLod(city,r,rough).rgb;
  float sky=smoothstep(-.32,.32,r.y);
  reflected=mix(reflected*vec3(.38,.34,.41)+vec3(.91,.095,.008)*heat,reflected,sky);
  vec3 irradiance=vec3(.32,.31,.35)+vec3(.8,.72,.63)*max(.0,dot(n,normalize(vec3(-.7,1.,.3))))
          +vec3(.27,.56,.89)*max(0.,dot(n,normalize(vec3(.7,.5,-1.))));
  irradiance+=vec3(.73,.17,.018)*heat*(1.-smoothstep(-.5,.58,n.y));
  vec3 c=base*irradiance+reflected*mix(gloss,.66,fresnel)+lit;
  // Grazing reflected strips pick out the shoulder line and the lower crease.
  if(i<2){
    float sideBar=pow(max(.0,1.-abs(r.y-.31)*2.75),5.);
    float lower=pow(max(.0,1.-abs(r.y+.37)*4.),3.);
    c+=mix(vec3(.28,.057,.032),vec3(.032,.18,.32),smoothstep(-.25,.25,r.x))*
          (sideBar+.45*lower)*(.49+.5*cos(r.z*4.+p.z*.6));
  }
  c+=vec3(1.1,.46,.33)*pow(max(.0,dot(r,normalize(vec3(-.73,.62,-.23)))),68.)*gloss;
  c+=vec3(.45,.79,1.4)*pow(max(.0,dot(r,normalize(vec3(.85,.36,-.47)))),85.)*gloss;
  if(i!=5&&i!=3&&i!=4&&i!=2)c*=smoothstep(-.01,.59,p.y)*.72+.28;
  c=mix(c,vec3(.085,.103,.17),smoothstep(20.,155.,length(V))*.59);
  gl_FragColor=vec4(c,opacity);
  #include <colorspace_fragment>
}`;

function medallion(){
  const roof=new T.Group(),{box,commit}=batch(roof);
  box(0,.038,0,.83,.075,.24,0x111417);
  box(0,.155,0,.765,.22,.206,0x171717);
  box(0,.266,0,.695,.016,.177,0xffe097,true);
  for(const s of [-1,1]){
    box(s*.33,.04,0,.08,.14,.26,0x282827);
    box(s*.387,.164,0,.013,.145,.165,0xffce57,true);
  }
  commit();
  const map=painted(512,128,c=>{
    c.fillStyle='#ffe298';c.fillRect(0,0,512,128);
    c.fillStyle='#191508';c.font='900 116px Arial';c.textAlign='center';c.fillText('TAXI',256,107);
    for(let i=0;i<3;i++)for(let j=0;j<4;j++)if((i+j)%2===0)for(let s of [0,1])c.fillRect(s*430+i*28,j*32,28,32);
  });
  const face=new T.Mesh(new T.PlaneGeometry(.732,.187),new T.MeshBasicMaterial({map,color:new T.Color(1.8,1.72,1.34)}));
  face.position.set(0,.161,.105);roof.add(face);
  const front=face.clone();front.rotation.y=Math.PI;front.position.z*=-1;roof.add(front);
  return roof;
}
export function fleet(environment,bus){
  const models=[unpack(saloon),unpack(utility)],roof=medallion(),decal=decoration();
  const heat={value:0},cars=[];
  const flare=painted(128,128,c=>{
    const f=c.createRadialGradient(64,64,0,64,64,64);
    for(const [x,y] of [[0,'#fff'],[.15,'#ffffff80'],[.46,'#ffffff26'],[1,'#fff0']])f.addColorStop(x,y);
    c.fillStyle=f;c.fillRect(0,0,128,128);
  });
  const lights=[0xff1606,0xbcdeff].map(color=>new T.SpriteMaterial({map:flare,color,transparent:true,opacity:.6,blending:T.AdditiveBlending,depthWrite:false}));
  function create(kind,w,d,seed=0,privateCar=false,moving=false){
    if(kind!=='cab')return bus(kind,w,d,seed);
    const jumpable=seed<100;
    const suv=jumpable||[104,110,113,116,119].includes(seed);
    const bodyColor=privateCar?[0x343b45,0x182139,0x363944,0x9b9d9e,0x1c1a23][seed%5]:[0xf59800,0xffa503,0xff9b01][seed%3];
    const root=new T.Group();
    const base=suv?1.85:1.47,offset=jumpable?TAXI_OFFSET:0;
    root.name='cab '+seed;
    root.userData={moving,base,...carBounds(suv,offset)};
    const brake={value:0};
    Object.assign(root.userData,{brake,axles:[],tails:[],track:suv?1.69:1.6,wheelbase:2.97});
    const uniforms={heat,brake,city:{value:environment},body:{value:new T.Color(bodyColor)},decals:{value:decal},
      suv:{value:+suv},plate:{value:seed%40},cab:{value:+!privateCar}};
    const shader={uniforms,vertexShader,fragmentShader};
    const surfaces=[new T.ShaderMaterial(shader),new T.ShaderMaterial({...shader,transparent:true,depthWrite:false})];
    const lod=models[+suv],pieces=[];
    function add(which,x,y,z,angle){
      const mesh=new T.Mesh(lod[0][which],surfaces);
      mesh.position.set(x,y-base,z+offset);mesh.rotation.order='YXZ';mesh.rotation.y=angle;
      root.add(mesh);pieces.push([mesh,which]);return mesh;
    }
    add(0,0,0,0,Math.PI);
    for(const a of [-1,1])for(const b of [-1,1]){
      const tire=add(1,a*(suv?(b>0?.85:.845):.8),suv?.39:.345,b*(suv?(b>0?1.5:1.47):1.49),a<0?Math.PI:0);
      tire.name='axle';
      tire.userData.radius=suv?.39:.345;
      tire.rotation.order='XYZ';
      root.userData.axles.push(tire);
      const lamp=new T.Sprite(lights[+(b<0)]);
      if(b>0)root.userData.tails.push(lamp);
      lamp.position.set(a*(suv?.721:.66),-base+(suv?.88:b>0?.897:.68),offset+(b<0?(suv?-2.38:-2.32):(suv?2.5:2.59)));
      lamp.scale.set(b<0?1.44:1.02,b<0?.89:.61,1);root.add(lamp);
    }
    if(!privateCar){
      const sign=roof.clone();
      sign.position.set(0,suv?-.073:-.042,offset+(suv?.18:.42));root.add(sign);
    }
    cars.push({root,pieces,lod});
    return root;
  }
  function update(g){
    heat.value=g.heat;
    for(const {root,pieces,lod} of cars){
      const distance=Math.hypot(root.position.z-g.z,root.position.x-g.x);
      root.visible &&= distance<110;
      if(!root.visible)continue;
      const level=lod[+(distance>17)];
      for(const [mesh,i] of pieces)mesh.geometry=level[i];
    }
  }
  return {create,update};
}
