// All tracks are measured in the same metric frame as the floor beams.
// The leading ship crosses the main channel during the opening shot.
import * as T from 'three';
import {Batch,merged,painted,rng,yaw} from './material.js';
import {air,output} from './air.js';
import {voyages} from './voyages.js';
import {reflectionProfile} from './reflection.js';

const sphere=new T.SphereGeometry(1,12,8);
function triangles(points){
  const g=new T.BufferGeometry;
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.computeVertexNormals();
  return g;
}
function planking(b,rows,pigments){
  for(let j=0;j<pigments.length;j++){
    const data=[];
    for(let i=1;i<rows.length;i++){
      const a=rows[i-1],c=rows[i];
      const points=(row,k,side)=>[row[0],row[k*2+1],row[k*2+2]*side];
      for(const s of [-1,1]){
        const p=points(a,j,s),q=points(c,j,s),r=points(c,j+1,s),t=points(a,j+1,s);
        data.push(...p,...q,...r,...r,...t,...p);
      }
    }
    b.add(triangles(data),0,0,0,1,1,1,pigments[j]);
  }
}
function cargo(detail=true){
  const b=new Batch(),rand=rng(728);
  const ivory=0xdbdcd5,gray=0x797978,orange=0xd95d2d,navy=0x1d354a,salt=0xb1b4ae;
  const contour=[[-122,10.7,10.4,6.5],[-111,16.2,10.5,.3],[-90,18.85,10.7,0],[-71,19.25,10.7,0],[55,19.25,10.7,0],[82,18.2,10.7,1.7],[99,15.6,10.7,4.6],[110,11.2,12.7,6.9],[120,4.4,13.2,3.2],[123,.05,13.6,.03]];
  planking(b,contour.map(([x,w,h,t])=>[x,-7,Math.max(0,w-t-2),1.6,Math.max(.01,w-t),h-.7,w,h,w+.09,h,0]),[0x973e2d,navy,0xb9b6a9,0x594f46]);
  b.box(-121.94,4.7,0,.38,10.4,20.7,navy);
  b.box(-121.97,.22,0,.45,2.9,20.5,0x973e2d);
  b.add(sphere,115,-2.12,0,11,3.1,3.3,0x8c3321);
  const colors=[0x873b2a,0xa83e27,0xb18541,0x265062,0x354b65,0x8d4939,0x7b3731,0x384a48,0x637c80,0x46626a,0xac7a49,0xc3bbb0,0xa13824];
  for(let i=0;i<16;i++){
    const x=-107+i*13.05;
    if(i===2||i===3)continue;
    const wide=i===0||i>14?5:i===1||i>13?6:7;
    const max=i===0||i>14?4:i<8?7:6;
    for(let j=-wide;j<wide;j++){
      const z=(j+.5)*2.49;
      const height=Math.max(1,Math.floor(max-rand()*2)-(Math.abs(z)>15.5?1:0));
      // Only outer containers and visible top tiers need individual faces.
      const near=Math.min(j+wide,wide-1-j,i,15-i)<1;
      for(let k=detail&&near?0:height-1;k<height;k++){
        const y=11.18+k*2.65;
        const c=colors[Math.floor(rand()*colors.length)];
        b.box(x,y+1.29,z,12.16,2.59,2.43,c);
        if(k===0&&detail&&near){
          b.box(x,y-.3,z,12.5,.32,2.57,gray);
        }
        if(k===height-1&&k>0&&(!near||!detail))b.box(x,11.17+k*1.325,z,12.14,k*2.65,2.43,0x594d42);
      }
    }
    if(detail)for(const s of [-1,1]){
      if(s===1)b.box(x+6.45,12.8,0,.33,4.12,wide*5,0x766455);
      b.box(x,10.96,s*(wide*2.49+.21),12.87,.24,.32,salt);
      b.box(x+6.42,15.52,s*(wide*2.49+.18),.56,9.4,.28,0x746d59);
    }
  }
  if(detail){
    // Forecastle safety rail, raised mooring bitts and exposed windlass.
    for(const side of [-1,1]){
      for(let i=1;i<contour.length;i++){
        const [x,w,h]=contour[i-1],[X,W,H]=contour[i];
        for(const dh of [.55,1.1])b.beam(x,h+dh,w*side,X,H+dh,W*side,.1,.1,salt);
        const count=Math.ceil((X-x)/4.8);
        for(let k=0;k<count;k++){
          const v=k/count;
          b.box(x+(X-x)*v,h+.57+(H-h)*v,(w+(W-w)*v)*side,.078,1.16,.082,salt);
        }
      }
      for(const x of [102,108,114]){
        b.beam(x,12.65,side*5.3,x,14.02,side*5.3,.59,.59,gray,7);
        b.box(x,14.04,side*5.3,1.31,.27,.86,gray);
      }
      b.beam(114.5,13.54,side*1.6,114.5,13.54,side*3.98,1.31,1.31,0x535755,9);
      for(const x of [-99,-69,-37,-5,27,59,88]){
        b.box(x,10.94,side*18.7,.94,.47,.42,0x5f5b4e);
      }
    }
  }
  // Every pilothouse deck is cantilevered beyond the one below it.
  b.box(-75,18.7,0,18.3,16.1,33.6,ivory);
  b.box(-74,28.9,0,16.7,8.8,29,ivory);
  b.box(-71.1,33.9,0,12,2.3,36.9,ivory);
  b.box(-70,35.79,0,9.58,1.99,37.3,0x25404a);
  b.box(-70,37.02,0,10.5,.53,38.1,ivory);
  b.box(-81.2,32.5,5,7.9,11.65,7.9,navy);
  b.box(-81.2,35.1,5,8,3.1,8,0xb75e27);
  b.box(-81.2,38.17,5,8.05,1.7,8.05,0x222729);
  for(let k=-1;k<=1;k++)b.beam(-81.7+k*2.1,37.5,5,-81.7+k*2.1,39.34,5,1.4,1.4,0x242929,8);
  for(const s of [-1,1]){
    b.add(sphere,-74.8,23.4,s*17.33,4.18,1.2,1.35,orange);
    b.box(-74.8,24.2,s*17.33,5.7,.55,2,ivory);
    b.add(sphere,-70.7,38.65,s*10.4,1.32,1.32,1.32,ivory);
    b.beam(-70.7,36.79,s*10.4,-70.7,38.6,s*10.4,.58,.58,ivory);
    b.beam(-108,10.7,s*14.93,-108,17.7,s*14.93,.3,.3,ivory);
    b.beam(103,12.6,s*7.3,103,17.8,s*7.3,.34,.34,ivory);
    b.add(sphere,110,7.1,s*9.39,1.2,.84,.46,0x222627);
    for(let i=0;i<5;i++){
      const z=s*(i<3?16.83:14.54),y=18.05+i*2.78;
      b.box(-74.8,y,z,15.87,.8,.19,0x344250);
      b.box(-74.6,y-1.11,z,16.6,.24,1.42,ivory);
      if(detail)for(let j=0;j<7;j++)b.box(-81.7+j*2.24,y,z,.78,.92,.29,ivory);
    }
    for(let j=0;j<18;j++){
      const z=-17.7+j*2.05;
      if(detail)b.box(-65.18,35.73,z,.28,2.11,.19,ivory);
    }
    b.beam(-71,37,0,-71,45.8,s*1.6,.31,.31,ivory);
    b.beam(-72,36.5,s*4.8,-71,44.5,0,.22,.22,ivory);
    b.beam(-71,43.4,0,-71,43.4,s*5,.23,.23,ivory);
  }
  b.beam(-71,41.9,0,-71,49,0,.32,.32,ivory);
  b.beam(110,13,0,110,26.21,0,.47,.47,salt);
  b.beam(110,22,-3.5,110,22,3.5,.22,.22,salt);
  b.beam(110,26.21,0,110,27.1,0,.38,.38,0xffc97b);
  b.box(-74.87,28.6,0,17.12,1.2,29.12,0x344754);
  return b;
}
function yacht(color,trim=0x324c5d){
  const b=new Batch();
  planking(b,[[-6.4,0,1.35,1.26,1.42,1.26,0],[-4.4,-.56,1.46,1.1,1.76,1.1,0],[.8,-.76,1.4,1.04,1.78,1.04,0],[4.36,-.13,.77,1.3,1.08,1.3,0],[6.6,.74,.04,1.48,.12,1.48,0]],[0xd9d6c9,0xb6a88f]);
  b.box(-.26,1.47,0,4.6,.84,2.21,0xe5e4da);
  b.box(-.33,1.67,0,4.64,.223,2.24,trim);
  b.beam(.69,.79,0,.69,16.8,0,.14,.14,trim);
  b.beam(-5.4,2.9,0,.67,2.66,0,.118,.118,0x837a69);
  b.beam(6.3,1.48,0,.7,15.4,0,.029,.029,saltTone);
  function sail(base,tip,head,warp,hue){
    const p=[];
    for(let i=0;i<5;i++){
      const a=i/5,d=(i+1)/5;
      const u=lerp3(base,tip,a),v=lerp3(base,tip,d);
      u[2]+=Math.sin(a*Math.PI)*warp;v[2]+=Math.sin(d*Math.PI)*warp;
      p.push(...u,...v,...head);
    }
    b.add(triangles(p),0,0,0,1,1,1,hue);
  }
  sail([.52,2.73,0],[-5.3,2.91,-.84],[.54,16.65,0],.89,color);
  sail([6.2,1.73,0],[.83,2.34,.17],[.92,15.35,0],1.07,0xf6eee1);
  return b;
}
const saltTone=0xa69a84;
function lerp3(a,b,t){return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];}
function ferry(){
  const b=new Batch();
  for(const s of [-1,1]){
    const a=new Batch();
    planking(a,[[-20,-.8,1.5,2.6,1.75,2.6,0],[15.5,-1.2,1.8,2.6,1.85,2.6,0],[20.6,.5,.13,2.8,.58,2.8,0]],[0xa2251a,0xecd7c8]);
    b.add(a.geo(),0,0,s*3.3,1,1,1,0x174568);
    b.box(-5,3.31,s*4.89,25.87,.78,.4,0xb04426);
    b.beam(-7.2,8.5,s*2.5,-8.7,10.6,s*2.5,.8,.79,0x345667);
  }
  b.box(-.2,2.98,0,38.3,1.28,10.7,0xf6f1e8);
  b.box(-1.9,4.91,0,31.2,2.97,9.88,0xebe9e0);
  b.box(-1.9,5.31,0,31.28,1.34,9.92,0x243848);
  b.box(-1.3,6.59,0,30,.35,10.21,0xe8e2d9);
  b.box(1.4,7.76,0,18.5,2.23,9.5,0xf7f5ee);
  b.box(1.4,7.96,0,18.69,1.21,9.62,0x203847);
  b.box(7.8,9.84,0,6.8,1.81,7.94,0x183548);
  b.box(7.8,10.89,0,7.53,.46,8.25,0xf5f4ee);
  b.beam(4.7,10,0,4.7,15.8,0,.23,.23,0xd5cec0);
  b.add(sphere,4.7,13.8,0,.5,.5,.5,0xe6dbc8);
  for(let i=0;i<10;i++)b.box(-15.8+i*3.12,5.31,0,.2,1.39,10.05,0xfaf6ec);
  return b;
}
function runabout(){
  const b=new Batch();
  planking(b,[[-4.9,-.5,1.29,1.56,1.43,1.56,0],[2.5,-.6,1.34,1.67,1.54,1.67,0],[5.8,1.11,.04,1.86,.11,1.86,0]],[0xe0e5dd,0xa89374]);
  b.box(-.1,1.98,0,4.49,1.02,2.48,0xe8e8dc);
  b.box(1.08,2.77,0,2.46,.75,2.12,0x363f42);
  b.box(.89,3.23,0,3.9,.27,2.61,0xf8f5de);
  b.box(-5.2,.81,0,.65,1.4,.87,0x484444);
  return b;
}
function movingBatch(scene,shared){
  // One draw for all ferries, sailboats and motor launches. All six rigid
  // degrees of freedom are reconstructed in the vertex shader from track
  // and heading so scrubbing backwards yields the same vessel poses.
  const vessels=voyages();
  for(const vessel of vessels){
    const model=vessel.type==='sail'?yacht(vessel.tint):vessel.type==='ferry'?ferry():runabout();
    vessel.g=model.geo();
  }
  const all=new Batch(),motion=[],signals=[];
  for(const {g,x,z,angle,speed,scale} of vessels){
    const dirX=Math.cos(angle),dirZ=Math.sin(angle);
    all.add(g,0,0,0,scale,scale,scale,0xffffff,yaw(-angle));
    // Batch.add sets a uniform tint. Restore the individual painted finishes.
    const c=g.attributes.color.array;
    for(let i=0;i<c.length;i++)all.rgb[all.rgb.length-c.length+i]=c[i];
    for(let k=0;k<g.attributes.position.count;k++){
      motion.push(x,z,speed*dirX,speed*dirZ);
      signals.push(dirX,dirZ,scale);
    }
    g.dispose();
  }
  const geometry=all.geo();
  geometry.setAttribute('route',new T.Float32BufferAttribute(motion,4));
  geometry.setAttribute('axes',new T.Float32BufferAttribute(signals,3));
  const mat=painted(shared);
  mat.vertexShader='uniform float hour; attribute vec4 route; attribute vec3 axes;\n'+mat.vertexShader.replace(
    'world=(modelMatrix*vec4(position,1.)).xyz;',`
      float t=min(hour,164.)+12.*(1.-exp(-max(0.,hour-164.)/12.));
      float phase=dot(route.xy,vec2(.017,.035));
      float roll=sin(hour*1.69+phase)*.046;
      float pitch=sin(hour*1.19+phase)*.018;
      vec2 offset=route.xy+t*route.zw;
      vec2 bend=(pitch*axes.xy+roll*vec2(axes.y,-axes.x));
      vec2 rel=position.xz-position.y*bend;
      float h=position.y+dot(position.xz,bend)+.225*sin(phase+hour*1.483);
      world=vec3(offset+rel,h).xzy;
    `);
  const mesh=new T.Mesh(geometry,mat);
  mesh.name='Ferries, sailboats and sport fishing launches';
  mesh.frustumCulled=false;scene.add(mesh);
  wakes(scene,shared,vessels);
}

function wakes(scene,shared,vessels){
  const data=[],tracks=[],motion=[],faces=[];
  for(const v of vessels){
    const dx=Math.cos(v.angle),dz=Math.sin(v.angle);
    const motor=v.speed>5;
    const length=(v.speed>9?229:motor?99:35)*v.scale;
    const join=(v.speed>9?12:motor?4:5)*v.scale;
    const w=(v.speed>9?4.1:motor?1.9:1.28)*v.scale;
    const start=data.length/3;
    for(let j=0;j<=24;j++){
      const f=j/24;
      for(let s=-1;s<=1;s+=2){
        const width=(f*length*.29+w*1.22)*s;
        const x=-length*f-join;
        data.push(x*dx-width*dz,.37,x*dz+width*dx);
        tracks.push(f,s,motor?1:.28);
        motion.push(v.x,v.z,v.speed*dx,v.speed*dz);
      }
      const a=start+j*2;
      if(j!==24)faces.push(a,a+2,a+1,a+1,a+2,a+3);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(data,3));
  g.setAttribute('track',new T.Float32BufferAttribute(tracks,3));
  g.setAttribute('motion',new T.Float32BufferAttribute(motion,4));
  g.setIndex(faces);
  const mat=new T.ShaderMaterial({uniforms:shared,side:T.DoubleSide,depthWrite:false,transparent:true,forceSinglePass:true,
    vertexShader:`
      uniform float hour;
      attribute vec3 track;
      attribute vec4 motion;
      varying vec3 trail;
      varying vec3 world;
      void main(){
        float t=min(hour,164.)+12.*(1.-exp(-max(0.,hour-164.)/12.));
        vec2 offset=motion.xy+t*motion.zw;
        trail=track;
        world=position+vec3(offset.x,0.,offset.y);
        world.y+=.18*sin(.192*dot(world.xz,vec2(-.984,.178))-1.409*hour+.49);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:air+`
      varying vec3 trail;
      varying vec3 world;
      void main(){
        vec3 foam=texture2D(front,world.xz*.0124+hour*.00072).rgb;
        float s=abs(trail.y);
        float bow=1.-smoothstep(.035,.17,abs(s-.758+foam.g*.1));
        float prop=1.-smoothstep(.024,.63+foam.r*.29,s);
        float alpha=sat(max(bow*.764,prop)*trail.z*(1.-smoothstep(.016,1.,trail.x))*(.56+foam.g));
        gl_FragColor=vec4(haze(vec3(.762,.761,.716),world),alpha*.78);
        ${output}
      }`
  });
  const mesh=new T.Mesh(g,mat);
  mesh.name='Kelvin wakes and propeller wash';
  mesh.frustumCulled=false;
  scene.add(mesh);
}
export function shipping(scene,shared){
  const mat=painted(shared,{ship:true});
  const letters=document.createElement('canvas');
  letters.width=1536;letters.height=256;
  const ink=letters.getContext('2d');
  ink.textAlign='center';ink.textBaseline='middle';
  ink.fillStyle='#fff';
  // Four independent carriers share the upper half of the stencil atlas.
  // Mirror each stencil in local X on the opposite side of the ship.
  for(const [i,name] of ['DINARA','GOLDFIN','KAIWAY','ARKMOOR'].entries()){
    const x=i*384+192;
    ink.font=(i%2?'italic 900 ':'900 ')+'77px Arial, sans-serif';
    ink.fillText(name,x,65,338);
    if(i===1||i===2)ink.fillRect(x-149,104,301,5);
    if(i===0)ink.fillRect(x-151,19,306,4);
  }
  ink.translate(0,128);
  ink.font='900 104px Arial, sans-serif';
  ink.fillText('GATEWAY PACIFIC',768,72,1440);
  for(let i=0;i<2;i++){
    ink.fillRect(112+1254*i,22,46,8);
    ink.fillRect(97+1254*i,41,76,8);
    ink.fillRect(78+1254*i,60,112,8);
    ink.fillRect(97+1254*i,79,76,8);
    ink.fillRect(112+1254*i,98,46,8);
  }
  mat.uniforms={...shared,freightMark:{value:new T.CanvasTexture(letters)}};
  const hero=merged(scene,'Inbound freighter • Cape Mendocino',cargo(true),mat);
  shared.freightProfile={value:reflectionProfile(hero.geometry)};
  const offing=merged(scene,'Pacific approach vessel',cargo(false),mat);
  offing.scale.setScalar(1.13);
  movingBatch(scene,shared);
  const loc={x:90,z:-693,dx:-1,length:246};
  return state=>{
    const t=state.time,travel=Math.min(t,370)+130*(1-Math.exp(-Math.max(t-370,0)/130));
    loc.x=90-6.85*travel;
    hero.position.set(loc.x,.08*Math.sin(.612*t),loc.z);
    hero.rotation.set(.0041*Math.sin(.32*t),Math.PI,.0024*Math.cos(.371*t),'YXZ');
    offing.position.set(2870-travel*2.8,.17*Math.sin(.44*t),-980-.23*travel);
    offing.rotation.set(.006*Math.sin(.52*t),Math.PI-.09,0);
    return loc;
  };
}
