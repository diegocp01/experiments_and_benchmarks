// Low infrastructure on the grass, kept clear of the four paved strips.
import * as T from 'three';
import {Frame,ShapeBatch,surfaceMaterial,METAL,HANGAR,LAMP} from '../../airport/geometry.js';

const metal=0xa19885,cream=0xe3decd,red=0xc84a2f,dark=0x494642,amber=0xe7a044;
function plinth(b,f,x,z,w,d){
  b.box(f,x,-.045,z,w,.086,d,0x9c9589);
}
function beacon(b,f,x,y,z){
  b.box(f,x,y,z,.19,.17,.19,dark,METAL);
  b.box(f,x,y+.151,z,.14,.163,.14,0xff1b0b,14);
}
function shelter(b,f){
  plinth(b,f,0,0,5.4,4.7);
  b.box(f,0,1.126,0,4.14,2.24,3.36,cream,HANGAR);
  for(let j=0;j<2;j++){
    const h=.598+1.13*j;
    for(let i=0;i<4;i++){
      const x=(i-1.5)*1.04,z=(i-1.5)*.84;
      if((i+j)%2===0){
        b.box(f,x,h,1.692,1.041,1.132,.043,red,HANGAR);
        b.box(f,2.082,h,z,.045,1.132,.844,red,HANGAR);
      }else{
        b.box(f,x,h,-1.692,1.041,1.132,.043,red,HANGAR);
        b.box(f,-2.082,h,z,.044,1.132,.844,red,HANGAR);
      }
    }
  }
  b.box(f,0,2.325,0,4.47,.187,3.74,0xe8e3d8,METAL);
  b.box(f,-.745,1.048,1.724,.943,2.02,.128,0xa9a598,METAL);
  b.box(f,-.479,.961,1.807,.135,.055,.078,dark,METAL);
  b.box(f,1.139,1.369,1.719,.52,.65,.12,0x928e83);
  for(let i=0;i<6;i++)b.box(f,1.139,1.13+i*.094,1.789,.44,.036,.033,dark);
  b.box(f,.4,1.08,-1.97,.88,1.03,.51,metal,METAL);
  beacon(b,f,.767,2.501,0);
}

function localizer(b,f){
  // Dipoles and the horizontal cable tray face the approaching aircraft.
  plinth(b,f,0,0,42.1,2.24);
  const span=38.46;
  for(let i=0;i<16;i++){
    const x=(i/15-.5)*span;
    const mast=f.sub(x,0,0);
    b.box(mast,0,1.045,0,.128,2.08,.134,i%3===0?red:cream,METAL);
    b.box(mast,0,.161,0,.409,.321,.414,metal,METAL);
    b.box(mast,0,1.994,.13,.089,.092,1.822,cream,METAL);
    for(let j=0;j<4;j++)b.box(mast,0,2.061,.912-j*.457,.876+j*.142,.077,.055,cream,METAL);
    b.box(mast,0,1.866,.405,.216,.292,.338,amber,METAL);
    if(i%3===0)b.beam(mast,[0,.05,-.93],[0,1.48,-.053],.071,.065,metal,METAL);
    if(i===0 || i===15)beacon(b,mast,0,2.197,0);
  }
  b.box(f,0,.868,0,span+.47,.212,.284,0xd4c6a8,METAL);
  b.box(f,0,1.017,0,span+.51,.063,.311,dark,METAL);
}

function glideslope(b,f,side){
  plinth(b,f,0,0,6.42,5.32);
  for(let j=0;j<7;j++){
    const y=j*1.96,col=j%2?cream:red;
    for(const [x,z] of [[-.43,.29],[.43,.29],[0,-.47]]){
      b.box(f,x,y+.98,z,.086,1.98,.086,col,METAL);
    }
    for(const [x,z,u,w] of [[-.43,.29,.43,.29],[-.43,.29,0,-.47],[.43,.29,0,-.47]]){
      b.beam(f,[x,y,z],[u,y+1.96,w],.048,.049,col,METAL);
      b.beam(f,[x,y+1.96,z],[u,y+1.96,w],.056,.058,col,METAL);
    }
  }
  for(const h of [4.225,8.45,12.675]){
    b.box(f,0,h,.394,2.48,.139,.187,dark,METAL);
    b.box(f,0,h,.579,2.52,.577,.241,cream,METAL);
    b.box(f,0,h-.337,.61,2.53,.041,.284,0x834331,METAL);
    for(const x of [-1.13,.42])b.box(f,x,h,.707,.041,.578,.039,0x898780);
  }
  beacon(b,f,0,13.82,0);
  shelter(b,f.sub(7.4*side,0,-1.54));
  b.box(f,3.63*side,.137,.17,6.97,.131,.167,dark,METAL);
  b.box(f,-1.09,.66,-1.137,.62,1.302,.513,0x9a998f,METAL);
}

function sensor(b,f){
  plinth(b,f,0,0,2.71,2.03);
  b.box(f,0,.95,0,.089,1.91,.098,cream,METAL);
  b.box(f,0,1.91,0,1.22,.093,.127,metal,METAL);
  for(const side of [-1,1]){
    const sensor=f.sub(side*.52,1.894,0,-side*.59);
    b.box(sensor,0,-.155,.037,.163,.248,.406,cream,METAL);
    b.box(sensor,0,-.166,.239,.123,.149,.084,dark);
  }
  b.box(f,.72,.56,-.21,.48,1.056,.434,0xb4b0a3,METAL);
  b.box(f,.72,.8,.018,.32,.184,.031,dark,METAL);
  b.box(f,.72,.58,.025,.122,.034,.031,amber,LAMP);
}

function windsockMast(b,f){
  plinth(b,f,0,0,2.63,2.63);
  b.cylinder(f,0,.25,0,.288,.54,metal,METAL,7);
  b.cylinder(f,0,3.006,0,.068,5.98,cream,METAL,8,.043);
  for(let j=0;j<3;j++)b.cylinder(f,0,1.34+j*1.93,0,.075,.91,red,METAL,8);
  b.box(f,0,5.67,0,.29,.27,.28,metal,METAL);
  beacon(b,f,0,6.045,0);
  // Ground circle is broken into flat, weathered panels.
  for(let i=0;i<36;i++){
    const ring=f.sub(0,0,0,i*Math.PI/18);
    b.deck(ring,0,-.049,5.78,.94,.321,cream);
  }
}

function windCones(parent,positions,material){
  const n=12,m=16,total=n*m*positions.length;
  const geo=new T.BufferGeometry(),index=[];
  const p=new T.BufferAttribute(new Float32Array(total*3),3).setUsage(T.DynamicDrawUsage);
  const normal=new T.BufferAttribute(new Float32Array(total*3),3).setUsage(T.DynamicDrawUsage);
  const color=new T.BufferAttribute(new Float32Array(total*4),4);
  const uv=new T.BufferAttribute(new Float32Array(total*2),2);
  const cloth=new T.Color(0xf35512),seam=new T.Color(0xffb355);
  for(let k=0;k<positions.length;k++)for(let j=0;j<m;j++)for(let i=0;i<n;i++){
    const a=k*n*m+j*n+i,b=k*n*m+j*n+(i+1)%n;
    const shade=j===0||j===m-1?seam:cloth;
    color.setXYZW(a,shade.r*1.22,shade.g*1.6,shade.b,.01);
    uv.setXY(a,i/n,j/m);
    if(j)index.push(a-n,b-n,a,b-n,b,a);
  }
  geo.setIndex(index);geo.setAttribute('position',p);geo.setAttribute('normal',normal);
  geo.setAttribute('coating',color);geo.setAttribute('uv',uv);
  const mesh=new T.Mesh(geo,material);mesh.frustumCulled=false;
  mesh.name='Surface wind indicators';parent.add(mesh);
  const sphere=new T.Sphere(new T.Vector3(),4.42);
  function update(s,camera,frustum,zoom){
    const t=s.t,wind=s.wind;
    const speed=Math.hypot(wind.x,wind.z);
    const yaw=Math.atan2(wind.x,wind.z);
    let visible=0;
    for(let k=0;k<positions.length;k++){
      const [x,z]=positions[k];
      sphere.center.set(x,5.32,z);
      if(!frustum.intersectsSphere(sphere)||sphere.center.distanceToSquared(camera.position)>(1130*zoom)**2)continue;
      const a=yaw+.129*Math.sin(t*1.262+k*.734);
      const co=Math.cos(a),si=Math.sin(a);
      let y=5.532,along=.292;
      for(let j=0;j<m;j++){
        const f=j/(m-1),wave=Math.sin(t*6.31-f*7.3+k*2);
        const theta=(1.03-Math.min(.87,.135*speed))*f**1.24+wave*.083*f;
        const drop=Math.sin(theta),advance=Math.cos(theta);
        if(j){y-=drop*3.71/(m-1);along+=advance*3.71/(m-1)}
        const cross=.143*f*f*wave,r=.462-.293*f;
        for(let i=0;i<n;i++){
          const phi=2*i*Math.PI/n;
          const u=Math.cos(phi),v=Math.sin(phi);
          const radial=r*(1+f*.047*Math.sin(3*phi+t*7.27-4*f));
          const side=cross+u*radial,station=along+v*radial*drop;
          const idx=visible*n*m+j*n+i;
          p.setXYZ(idx,x+side*co+station*si,y+v*radial*advance,z-side*si+station*co);
          normal.setXYZ(idx,u*co+si*v*drop,v*advance,-u*si+co*v*drop);
        }
      }
      visible++;
    }
    mesh.visible=visible>0;
    geo.setDrawRange(0,visible*(m-1)*n*6);
    if(visible)p.needsUpdate=normal.needsUpdate=true;
  }
  return update;
}
export function instruments(parent,cover,signs,shade){
  const mat=surfaceMaterial(),b=new ShapeBatch();
  const socks=[],sensors=[],beacons=[],obstacles=[];
  function obstacle(kind,x,z,w,d,h){
    obstacles.push({kind,x,z,w,d,h,heading:0});
    cover.trim(x,z,w+1.05,d+1.05);
    function face(w,h,y=0,dx=0){
      shade.quad([x+dx-w/2,y,z],[x+dx+w/2,y,z],[x+dx+w/2,y+h,z],[x+dx-w/2,y+h,z]);
    }
    if(kind==='localizer'){
      for(let i=0;i<16;i++)face(.128,2.1,0,(i/15-.5)*38.46);
      face(38.97,.302,.823);
    }else if(kind==='glide-slope'){
      for(const dx of [-.43,.43])face(.101,13.73,0,dx);
      for(const h of [4.225,8.45,12.675])face(2.57,.63,h-.31);
    }else if(kind==='shelter'){
      face(w,2.41);
      shade.quad([x-w/2,0,z-d/2],[x-w/2,0,z+d/2],[x-w/2,2.37,z+d/2],[x-w/2,2.37,z-d/2]);
    }else{
      face(.138,h);
      if(kind==='sensor')face(1.4,.23,1.71);
    }
  }
  function clear(x,z,margin){
    return cover.valid(x,z,margin) && signs.every(p=>Math.hypot(p.x-x,p.z-z)>margin+3);
  }
  for(const [x,z] of [[0,-3869],[-228.6,-3715]]){
    const cabinX=x===0?x-48:x+46;
    localizer(b,new Frame(x,0,z));
    shelter(b,new Frame(cabinX,0,z-1));
    beacons.push({x,z});
    obstacle('localizer',x,z,40,2.34,2.51);
    obstacle('shelter',cabinX,z-1,4.5,4,2.74);
  }
  for(const [x,z,sign] of [[105.32,-303.4,1],[-333.23,-328.8,-1]]){
    if(!clear(x,z,11))continue;
    glideslope(b,new Frame(x,0,z),sign);beacons.push({x,z});
    obstacle('glide-slope',x,z,3.23,2.76,14.1);
    obstacle('shelter',x+7.4*sign,z-1.54,4.5,4,2.74);
  }
  for(const [x,z] of [[102,-526],[-335,-558],[-112,-1152],[97,-3104],[-62,-2941]]){
    if(!clear(x,z,7))continue;
    windsockMast(b,new Frame(x,0,z));socks.push([x,z]);
    obstacle('windsock',x,z,.65,.65,6.25);
  }
  for(const x of [69,-298]){
    for(const z of [-389,-1180,-1627,-2525,-3170]){
      if(!clear(x,z,3))continue;
      sensor(b,new Frame(x,0,z));sensors.push([x,z]);
      obstacle('sensor',x,z,2.03,.93,2.14);
    }
  }
  const hardware=b.build(parent,mat,'Localizer arrays, glide slope aerials and visibility sensors');
  const cones=new T.Group();parent.add(cones);cones.name='Airport wind cones';
  const animate=windCones(cones,socks,mat);
  function update(s,camera,frustum,zoom){
    const dz=camera.position.z;
    hardware.visible=dz<Math.max(2600,1910*zoom);
    if(!hardware.visible){cones.visible=false;return}
    mat.uniforms.time.value=s.t;
    cones.visible=dz<1250*zoom;
    if(cones.visible)animate(s,camera,frustum,zoom);
  }
  return {update,socks:socks.length,sensors:sensors.length,beacons,obstacles};
}
