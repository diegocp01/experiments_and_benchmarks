import {ruptureAt,sinkingDepth} from './lava.js';
import {STILL,REVEAL} from './game.js';
import * as T from 'three';
import {batch, painted, panel} from './platforms.js';

const TAU=Math.PI*2;
const steel=0x88929e,bright=0xd8e1e4,rubber=0x18181c,gold=0xffb719;
const sides=[-1,1];

// Project pieces of one vendor photograph onto the actual window recess,
// refrigerator, backlit header, permit board and paper price list.
function graphics(cart,image){
  const map=new T.Texture(image);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=6;map.needsUpdate=true;
  const xyz=[],uv=[],indices=[],rgb=[];
  function face(x,y,z,w,h,sx,sy,sw,sh,angle=0,power=1){
    const r=Math.cos(angle)*w*.5,k=-Math.sin(angle)*w*.5;
    const i=xyz.length/3;
    xyz.push(x-r,y-h*.5,z-k, x+r,y-h*.5,z+k, x+r,y+h*.5,z+k,x-r,y+h*.5,z-k);
    const u=sx/1536,v=1-sy/1024,U=(sx+sw)/1536,V=1-(sy+sh)/1024;
    uv.push(u,V,U,V,U,v,u,v);
    for(let j=0;j<4;j++)rgb.push(power,power,power);
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  face(0,.722,.454,2.04,.594,7,625,1520,397);
  face(0,1.858,.472,2.126,.212,7,6,1521,151,0,1.28);
  face(-.394,1.39,.212,1.25,.651,21,193,929,394);
  face(.425,1.39,.279,.365,.651,970,192,243,394);
  face(.824,1.39,.333,.379,.651,1247,193,260,392);
  // End panels are visible as you pass and turn to look back at the stand.
  for(const s of sides){
    const a=s*Math.PI/2;
    face(1.023*s,.727,0,.881,.549,s>0?41:1199,636,s>0?421:311,191,a,.82);
    face(1.024*s,1.4,.001,.833,.624,s>0?1236:263,187,s>0?279:608,409,a,.87);
    face(1.072*s,1.856,0,.941,.21,s>0?12:1210,6,s>0?350:312,148,a);
  }
  face(-.57,.733,-.456,.785,.496,691,638,246,184,Math.PI,.77);
  face(.405,.733,-.456,1.082,.496,40,637,413,185,Math.PI,.77);
  face(0,1.852,-.483,2.116,.212,7,6,1521,151,Math.PI,.93);
  face(0,1.363,-.386,1.972,.608,34,197,1174,392,Math.PI,.78);
  // Price card clipped to the left-hand glass upright.
  face(-.856,1.346,.495,.311,.302,475,635,202,192,-.088,1.14);
  const geo=new T.BufferGeometry();
  for(const [attr,data,n] of [['position',xyz,3],['uv',uv,2],['color',rgb,3]])
    geo.setAttribute(attr,new T.Float32BufferAttribute(data,n));
  geo.setIndex(indices);
  const labels=new T.Mesh(geo,new T.MeshBasicMaterial({map,vertexColors:true}));
  cart.add(labels);
  const glass=new T.Mesh(new T.PlaneGeometry(2.027,.648),new T.MeshStandardMaterial({
    color:0x9ab6cc,transparent:true,opacity:.135,depthWrite:false,roughness:.104,
    metalness:.65,envMapIntensity:1.65
  }));
  glass.position.set(0,1.392,.439);cart.add(glass);
}

// Stitched vinyl panels droop between radial ribs. A scalloped loose edge
// catches light below the canopy. One mesh holds both colours and piping.
function canopy(){
  const xyz=[],rgb=[],uv=[],indices=[];
  const navy=new T.Color(0x0742b9),lemon=new T.Color(0xffbd0c),piping=new T.Color(0xffecbf);
  const segments=10,cuts=7;
  const profile=[[.009,.478],[.224,.429],[.471,.337],[.698,.216],[.869,.1],
    [.991,.013],[1,.003],[1.001,-.015],[1.007,-.134],[1.005,-.151]];
  for(let s=0;s<segments;s++){
    const color=s%2?navy:lemon;
    const start=xyz.length/3;
    for(let j=0;j<profile.length;j++){
      const [r,y]=profile[j];
      for(let k=0;k<=cuts;k++){
        const f=k/cuts,a=(s+f)*TAU/segments;
        const arc=Math.sin(f*Math.PI);
        const radius=r*(1-.031*arc);
        const height=y+(j>=7?-.077:.026)*arc*r;
        xyz.push(radius*Math.sin(a),height,radius*Math.cos(a));
        const c=j===6||j===9?piping:color;
        const value=(j>=7?.77:1)*(.81+arc*.29)*(k===0?.71:1);
        rgb.push(c.r*value,c.g*value,c.b*value);
        uv.push(f,j/(profile.length-1));
        if(j&&k){
          const i=start+j*(cuts+1)+k;
          indices.push(i-cuts-2,i-cuts-1,i,i-cuts-2,i,i-1);
        }
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.computeVertexNormals();
  return new T.Mesh(geo,new T.MeshStandardMaterial({
    roughness:.45,metalness:.02,vertexColors:true,side:T.DoubleSide,envMapIntensity:.39
  }));
}

function stand(image){
  const root=new T.Group(),chrome=new T.Group();
  root.name='Broadway hot dogs';root.add(chrome);
  const {box,cylinder,globe,commit}=batch(chrome);
  // Chassis, insulated storage and rounded steel counter.
  box(0,.383,0,2.045,.103,.881,rubber);
  box(0,.716,0,2.03,.626,.896,steel);
  box(0,1.045,0,2.12,.067,1.028,bright);
  box(0,1.088,.483,2.08,.028,.095,steel);
  box(0,1.853,0,2.131,.245,.937,steel);
  box(0,1.991,0,2.213,.056,1.002,bright);
  box(0,1.962,.49,2.14,.016,.016,0xffb342,true);
  box(0,1.728,0,2.159,.045,.994,bright);
  box(0,1.715,.379,1.997,.016,.048,0xffecad,true);
  for(const x of [-1.008,.234,.623,1.008]){
    for(const z of [-.424,.442]){
      box(x,1.392,z,.037,.669,.042,steel);
      box(x-.013,1.392,z+.021,.007,.665,.006,bright);
    }
  }
  for(const h of [.433,.701,1.016,1.742,1.971]){
    box(0,h,.462,2.075,.021,.02,steel);
    for(const s of sides)box(s*1.026,h,0,.021,.022,.906,steel);
  }
  // Stove top, cooler shelving and lamp housings.
  for(const x of [-.711,-.133,.357]){
    cylinder(x,1.675,.355,.017,.066,rubber);
    cylinder(x,1.634,.355,.047,.061,steel,false,0,0,.089);
    cylinder(x,1.598,.355,.076,.009,0xffebb5,true);
  }
  for(const y of [1.257,1.488])box(.817,y,.39,.358,.018,.108,bright);
  box(-.862,1.346,.465,.341,.328,.029,bright,false,0,0,-.088);
  for(const x of [-.974,-.762])box(x,1.506,.503,.039,.04,.018,0x39383c);
  for(const x of [-.257,-.168,-.079]){
    const col=x===-.168?0xe7b106:0xb81513;
    cylinder(x,1.149,.474,.031,.111,col);
    cylinder(x,1.218,.474,.008,.037,col,false,0,0,.025);
  }
  // Shutter rails, wheel rims and the vendor's tow handle.
  for(const s of sides){
    box(1.057*s,1.048,-.312,.047,.119,.168,rubber);
    for(const x of [-.71,.71]){
      const z=s*.403;
      cylinder(x,.224,z,.215,.101,rubber,false,Math.PI/2);
      cylinder(x,.224,s*.461,.144,.026,steel,false,Math.PI/2);
      cylinder(x,.224,s*.48,.112,.023,0x33373e,false,Math.PI/2);
      cylinder(x,.224,s*.506,.041,.049,bright,false,Math.PI/2);
      for(let k=0;k<4;k++)box(x,.224,s*.499,.254,.012,.014,steel,false,k*Math.PI/4);
    }
    cylinder(.02,.246,s*.34,.037,1.53,steel,false,0,Math.PI/2);
    for(const x of [-.972,-.64,-.308,.024,.356,.688,.976]){
      box(x,.418,s*.469,.027,.027,.025,bright);
      box(x,1.743,s*.488,.023,.021,.024,bright);
    }
    cylinder(-1.137,.911,s*.338,.019,.267,steel,false,0,Math.PI/2);
    box(s*.983,1.369,-.388,.052,.678,.051,steel);
  }
  cylinder(-1.275,.912,0,.024,.734,rubber,false,Math.PI/2);
  cylinder(-.34,2.065,-.26,.087,.122,steel);
  cylinder(-.34,2.148,-.26,.105,.034,0x232833);
  // Two overlapping blue-and-gold market umbrellas, staggered in height.
  const cover=canopy();
  for(const [x,z,y,r,yaw] of [[-.598,-.067,2.429,.799,-.16],[.63,-.095,2.727,.825,.124]]){
    const fabric=cover.clone();
    fabric.scale.setScalar(r);fabric.position.set(x,y,z);fabric.rotation.y=yaw;
    root.add(fabric);
    cylinder(x,(1.996+y+.47*r)*.5,z,.02,y+.47*r-1.996,steel);
    cylinder(x,y+.484*r,z,.033,.132,bright);
    globe(x,y+.56*r,z,.035,gold);
    cylinder(x,y+.168*r,z,.064,.111,rubber);
    for(let i=0;i<10;i++){
      const a=i*TAU/10+yaw,dx=r*.447*Math.sin(a),dz=r*.447*Math.cos(a);
      box(x+dx,y+.21*r,z+dz,.012,.012,.934*r,steel,false,0,.378,a);
    }
  }
  commit();
  const frame=chrome.children[0];
  frame.material=new T.MeshStandardMaterial({vertexColors:true,metalness:.63,roughness:.265,envMapIntensity:1.42});
  graphics(root,image);
  return root;
}

// Soft steam curls drift off the cooker and pass between the awnings.
function vapour(){
  const mist=painted(128,128,c=>{
    c.translate(64,64);
    for(let j=0;j<13;j++){
      const x=Math.sin(j*5.33)*21,y=Math.cos(j*2.7)*26;
      const f=c.createRadialGradient(x,y,0,x,y,38-j);
      f.addColorStop(0,'#fff8ed57');f.addColorStop(1,'#fff8ed00');
      c.fillStyle=f;c.fillRect(-64,-64,128,128);
    }
  });
  const sprites=[];
  for(let j=0;j<7;j++){
    const cloud=new T.Sprite(new T.SpriteMaterial({map:mist,color:0xfff4d8,transparent:true,depthWrite:false}));
    sprites.push(cloud);
  }
  return sprites;
}

export function kiosks(scene,images){
  const template=stand(images[6]);
  const shade=painted(128,128,c=>{
    const f=c.createRadialGradient(64,64,9,64,64,64);
    f.addColorStop(0,'#070309e3');f.addColorStop(.65,'#07030999');f.addColorStop(1,'#07030900');
    c.fillStyle=f;c.fillRect(0,0,128,128);
  });
  const stalls=[[10.25,-31.6,-.6],[-10.23,11.38,2.63]].map(([x,z,yaw])=>{
    const cart=template.clone(true);
    cart.position.set(x,0,z);cart.rotation.y=yaw;scene.add(cart);
    const shadow=panel(shade,3.468,1.963,x,.016,z,scene);
    shadow.rotation.set(-Math.PI/2,yaw,0,'YXZ');
    const steam=vapour();cart.add(...steam);
    const onset=STILL+ruptureAt(x,z)*REVEAL;
    return {x,z,yaw,cart,shadow,steam,onset};
  });
  return (t,g)=>{
    for(const {x,z,yaw,cart,shadow,steam,onset} of stalls){
      const phase=Math.max(0,t-onset),sign=Math.sign(x);
      const pitch=T.MathUtils.smoothstep(phase,0,.858);
      const sink=sinkingDepth(phase,1.7)/3.012;
      cart.visible=Math.abs(g.z-z)<66&&sink<.975;
      shadow.visible=cart.visible&&phase===0;
      if(!cart.visible)continue;
      cart.position.set(x-sign*.361*pitch,-3.012*sink,z-.223*pitch);
      cart.rotation.set(-.58*pitch,yaw+sign*.34*pitch,.87*sign*pitch,'YXZ');
      for(let j=0;j<steam.length;j++){
        const p=steam[j],f=(t*.573+j/steam.length)%1;
        p.position.set(-.341-f*.53+.136*f*Math.sin(t*2.2+j),2.151+1.423*f,-.257+.146*Math.sin(j*3.29+t*.71));
        const r=.118+.781*f;
        p.scale.set(r*.88,r*1.309,1);
        p.material.rotation=j*.43+t*.146;
        p.material.opacity=.235*Math.sin(Math.PI*f)*(1-pitch);
      }
    }
  };
}
