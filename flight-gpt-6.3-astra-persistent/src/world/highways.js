import * as T from 'three';
import {lagoonBridges} from './bridges.js';
import {waterfront} from './waterfront.js';
import {crossing} from './crossing.js';
import {sunDir,rng,smooth,mix,shaderEnd} from '../util.js';
import {aerial} from './terrain.js';
import {ShapeBatch,Frame,origin,LAMP,METAL,axis,surfaceMaterial} from './airport/geometry.js';

// Centrelines traced in the same projected frame as the NAIP ortho. The hill
// south of SFO, Coyote Point and the end of the bridge constrain the curves.
const bayshore=[
 [9770,-9840],[7110,-7540],[5690,-6340],[5130,-5930],[4680,-5730],[4280,-5680],[3630,-5790],[2860,-6010],
 [2420,-6100],[1850,-6060],[1280,-5850],[860,-5610],[190,-5220],[-645,-4400],[-1320,-3740],[-1580,-3452],
 [-1741,-3133],[-1810,-2770],[-1940,-2020],[-2050,-1543],[-2170,-1170],[-2370,-90],[-2469,464],[-2460,762],
 [-2347,1185],[-2208,1870],[-2020,2390],[-1750,2970],[-1637,3340],[-1651,3550],[-1713,3800],[-1894,4300],
 [-2054,4600],[-2211,5000],[-2409,5550],[-2555,5950],[-2705,6300],[-2874,6790],[-3107,7284],
 [-3241,7557],[-3391,7873],[-3624,8389],[-4003,9174],[-4388,9968],[-4778,10800],[-5390,12600],[-6030,14450]
];
const ca92=[
 [-8160,4910],[-7350,5410],[-6305,5820],[-5640,5876],[-4990,6250],[-4300,6804],[-4167,6860],[-4055,6939],
 [-3911,7143],[-3784,7362],[-3656,7558],[-3464,7845],[-3233,8115],[-3021,8318],[-2834,8452],[-2577,8606],
 [-2300,8750],[-2040,8866],[-1690,9021],[-1420,9120],[-1100,9208],[-630,9327],[-300,9401],
 [8,9472],[940,9699],[1425,9818],[2070,9972],[2200,10013],[2340,10065],
 [2480,10131],[2580,10203],[2770,10367],[4850,12135],[6680,13708],[8570,15316],[10190,16590]
];
const eastBound=x=>.5-.5*Math.cos(Math.PI*Math.min(1,Math.max(0,x)));
function deck(x){
  // 135 feet of vertical clearance under the 750-foot main span. A rounded
  // crest with a long grade, followed by the lower parallel concrete trestles.
  let q=x<1360?(x+280)/1640:1-(x-1360)/1640;
  const base=x<1360?.75:4.29;
  return base+(42.66-base)*eastBound(q);
}
function roads(nodes,is92,heightAt){
  const curve=new T.CatmullRomCurve3(nodes.map(([x,z])=>new T.Vector3(x,0,z)),false,'centripetal');
  curve.arcLengthDivisions=2048;curve.updateArcLengths();
  const length=curve.getLength(),parts=Math.ceil(length/9.6);
  const points=curve.getSpacedPoints(parts);
  const base=points.map(p=>Math.max(-1.93,heightAt(p.x,p.z)));
  for(let i=0;i<=parts;i++){
    const p=points[i];
    let y=.38;
    for(let j=-5;j<=5;j++)y+=(6-Math.abs(j))*base[Math.min(parts,Math.max(0,i+j))]/36;
    if(is92){
      y+=6.66*smooth(-3860,-3400,p.x)*(1-smooth(-3100,-2740,p.x));
      y+=3.82*smooth(-1230,-998,p.x)*(1-smooth(-937,-756,p.x));
      y=mix(y,deck(p.x),smooth(-340,-170,p.x)*(1-smooth(8680,9440,p.x)));
    }
    p.y=y;
  }
  return {points,length,is92,width:is92?14.23:21.75};
}

const carVerts=`
#include <common>
#include <logdepthbuf_pars_vertex>
uniform highp sampler2D road;
uniform float count;
uniform float clock;
uniform float lengthMetres;
uniform vec3 lightDir;
attribute vec4 vehicle;
attribute vec3 paint;
attribute vec4 coating;
varying vec3 vWorld;
varying vec3 color;
vec3 route(int i){return texelFetch(road,ivec2(clamp(i,0,int(count)),0),0).rgb;}
void main(){
  float point=fract((vehicle.x+vehicle.y*clock)/lengthMetres)*count;
  int k=int(floor(point));
  vec3 a=route(k),b=route(k+1);
  vec3 forward=normalize(b-a)*sign(vehicle.y);
  vec3 side=normalize(cross(vec3(0.,1.,0.),forward));
  vec3 top=cross(forward,side);
  mat3 basis=mat3(side,top,forward);
  vec3 origin=mix(a,b,fract(point))-side*vehicle.z;
  vWorld=origin+basis*(position*vec3(1.,1.,vehicle.w));
  vec3 n=basis*normal;
  vec3 eye=normalize(cameraPosition-vWorld);
  float sun=max(dot(n,lightDir),0.);
  vec3 tint=mix(coating.rgb,paint,step(.5,coating.a));
  color=tint*(vec3(.313,.339,.45)+sun*vec3(1.3,.715,.327));
  color+=pow(max(dot(n,normalize(eye+lightDir)),0.),29.)*vec3(.398,.307,.188);
  if(coating.a>1.5)color+=coating.rgb*2.9;
  gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
  #include <logdepthbuf_vertex>
}`;
const carFrag=`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 lightDir;
varying vec3 vWorld;
varying vec3 color;
${aerial}
void main(){
  #include <logdepthbuf_fragment>
  gl_FragColor=vec4(aerial(color,vWorld),1.);
  ${shaderEnd}
}`;

function vehicles(parent,route,clock,rand){
  const {points,length,is92}=route;
  const n=points.length,packed=new Float32Array(n*4);
  for(let i=0;i<n;i++)points[i].toArray(packed,i*4);
  const road=new T.DataTexture(packed,n,1,T.RGBAFormat,T.FloatType);
  road.minFilter=road.magFilter=T.NearestFilter;road.needsUpdate=true;
  const uniforms={road:{value:road},clock,count:{value:n-1},lengthMetres:{value:length},lightDir:{value:sunDir}};
  const material=new T.ShaderMaterial({uniforms,vertexShader:carVerts,fragmentShader:carFrag,side:T.DoubleSide});
  const batches=[[],[]];
  for(let dir of [-1,1])for(let lane=0;lane<(is92?3:5);lane++){
    const flow=dir*((is92?29.7:28.2)-lane*1.83-rand()*2.6);
    const gap=(is92?68:52)+rand()*18;
    const cars=Math.floor(length/gap),start=rand()*gap;
    for(let i=0;i<cars;i++){
      const offset=2.52+lane*3.72;
      const heavy=lane>0&&rand()<.074;
      batches[+heavy].push([(start+i*gap+(rand()-.5)*gap*.69+length)%length,flow,offset,.86+.27*rand()]);
    }
  }
  const palette=[0xeeeee9,0x171a1e,0x959ba2,0xece7db,0x48494c,0xa1a1a5,0xeceff2,0x292b31,0x344854,0xd5d6d5,0x5f2021,0x231b28,0xa79c8d,0x8f743f];
  const lampBatches=[[],[]];
  for(let truck=0;truck<2;truck++){
    const shape=new ShapeBatch(),f=origin;
    // From the lowest achievable line of sight the road itself hides all
    // underbodies. Use connected glass and paint surfaces, leaving the lamp
    // apertures to the independent, distance-filtered point lights below.
    if(truck){
      shape.box(f,0,1.66,3.93,2.45,2.7,2.22,0xb9bac1,1);
      shape.quad([-1.12,1.77,5.05],[1.12,1.77,5.05],[1.12,2.744,5.05],[-1.12,2.744,5.05],0x26292c);
      shape.box(f,0,2.365,-1.438,2.585,3.19,8.46,0xf0ece2);
      shape.deck(f,0,.51,.073,2.23,10.23,0x111119);
    }else{
      const band=(w,y,z,d)=>[[-w,y,z+d],[w,y,z+d],[w,y,z-d],[-w,y,z-d]];
      const floor=band(.915,.192,0,2.25),belt=band(.95,.916,0,2.41),
        glass=band(.885,.935,-.251,1.73),roof=band(.75,1.52,-.227,1.009);
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        shape.quad(floor[i],floor[j],belt[j],belt[i],0x4a4d55,1);
        shape.quad(belt[i],belt[j],glass[j],glass[i],0x4a4d55,1);
        shape.quad(glass[i],glass[j],roof[j],roof[i],0x262b32);
      }
      shape.quad(...roof,0x4a4d55,1);
    }
    const source=shape.geometry(),geo=new T.InstancedBufferGeometry();
    for(const a of ['position','normal','coating'])geo.setAttribute(a,source.attributes[a]);
    geo.setIndex(source.index);
    const cars=batches[truck],rgb=new Float32Array(3*cars.length);
    for(let i=0;i<cars.length;i++){
      new T.Color(palette[Math.floor(rand()*palette.length)]).toArray(rgb,3*i);
      for(let j=0;j<2;j++)lampBatches[j].push(...cars[i]);
    }
    geo.setAttribute('vehicle',new T.InstancedBufferAttribute(new Float32Array(cars.flat()),4));
    geo.setAttribute('paint',new T.InstancedBufferAttribute(rgb,3));
    geo.instanceCount=cars.length;
    const mesh=new T.Mesh(geo,material);mesh.frustumCulled=false;
    mesh.name=(is92?'CA 92':'US 101')+' · '+cars.length+(truck?' lorries':' cars');parent.add(mesh);
  }
  const sz=lampBatches[0].length/4;
  const lamps=new T.BufferGeometry();
  lamps.setAttribute('vehicle',new T.Float32BufferAttribute([...lampBatches[0],...lampBatches[1]],4));
  const position=new Float32Array(sz*6);
  for(let i=0;i<sz*2;i++)position[i*3]=i<sz?1:-1;
  lamps.setAttribute('position',new T.Float32BufferAttribute(position,3));
  const glow=new T.ShaderMaterial({
    uniforms,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:carVerts.slice(0,carVerts.indexOf('  vWorld=origin'))+`
      vWorld=origin+top*.813+forward*position.x*2.69;
      vec3 delta=cameraPosition-vWorld;
      float d=length(delta);
      float front=dot(delta/d,forward)*position.x;
      float energy=(.28+smoothstep(-.061,.816,front))*exp(-d*.000331);
      color=energy*(position.x>0.?vec3(1.31,.914,.571):vec3(.931,.041,.005));
      gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
      gl_PointSize=clamp(1.13+projectionMatrix[1][1]*714./max(100.,d),1.,5.);
      #include <logdepthbuf_vertex>
    }`,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec3 color;
      void main(){
        #include <logdepthbuf_fragment>
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(color,exp(-r*r*14.));
        ${shaderEnd}
      }`
  });
  const sparks=new T.Points(lamps,glow);sparks.frustumCulled=false;sparks.name='Traffic lights and reflectors';parent.add(sparks);
  return sz;
}

// Rasterize the low sun projection in a swath following CA 92. The water
// shader applies the shadow to the direct light before adding scattered sky,
// and uses the unprojected piers to disturb its surface. This keeps the
// shadow edges from sitting rigidly on top of the waves and wakes.
function bridgeMap(sky){
  const layer=document.createElement('canvas');
  layer.width=4096;layer.height=640;
  const c=layer.getContext('2d',{alpha:false});
  function at(x,z){
    return [(x+256)/2.34375,z-9470-x*.245-Math.max(0,x-2420)*.602+448];
  }
  c.fillStyle='#000';c.fillRect(0,0,4096,640);
  c.globalCompositeOperation='lighter';
  function footprint(stream,col){
    c.fillStyle=col;c.strokeStyle=col;c.lineWidth=.79;c.beginPath();
    stream.forEach(([x,y,z],i)=>c[i?'lineTo':'moveTo'](...at(x,z)));
    c.closePath();c.fill();c.stroke();
  }
  function pier([x,y,z],r){
    const [u,v]=at(x,z);
    c.save();c.translate(u,v);c.rotate(-.16);c.scale(.48,1.22);
    const f=c.createRadialGradient(0,0,0,0,0,r*6);
    f.addColorStop(0,'#0021ff');f.addColorStop(.29,'#00a396');f.addColorStop(.63,'#003a13');f.addColorStop(1,'#000000');
    c.fillStyle=f;c.fillRect(-r*6,-r*6,r*12,r*12);c.restore();
  }
  const tex=new T.CanvasTexture(layer);
  tex.flipY=false;tex.anisotropy=4;sky.u.bridgeMap={value:tex};
  return {footprint,pier};
}
function roadway(parent,route,mat,sky){
  const b=new ShapeBatch(),{points,width,is92,length}=route;
  const shadow=is92?bridgeMap(sky):null;
  const asphalt=is92?0x74706d:0x444448;
  const spacing=length/(points.length-1);
  let post=0,lastX=-9000;
  const l=points.length;
  function point(i,x,y){
    const a=points[Math.max(i-1,0)],c=points[Math.min(i+1,l-1)];
    const p=points[i],d=Math.hypot(c.z-a.z,c.x-a.x);
    return [p.x+x*(c.z-a.z)/d,p.y+y,p.z-x*(c.x-a.x)/d];
  }
  const projection=p=>[p[0]+(p[1]+3.5)*(-sunDir.x/sunDir.y),-3.462,p[2]-(p[1]+3.5)*(sunDir.z/sunDir.y)];
  for(let i=1;i<l;i++){
    const a=points[i-1],v=points[i];
    const span=is92&&v.x>0&&v.x<8900;
    const over=is92&&((v.x>-3750&&v.x<-2840)||(v.x>-1180&&v.x<-870));
    const top=(x0,x1,y,col)=>b.quad(point(i,x0,y),point(i,x1,y),point(i-1,x1,y),point(i-1,x0,y),col);
    top(-width,width,0,asphalt);
    // A median divider and long concrete parapets.
    top(-.49,.49,.08,0xada99e);
    for(const d of [-1,1]){
      const x=width*d;
      top(x-.27,x+.27,.035,0xaca59a);
      if(is92&&v.x>-4120){
        if(i%2===0&&a.x<3240){
          for(const a of [4.34,8.06])top(a*d-.096,a*d+.096,.051,0xe4e1d7);
        }
        top(d*11.92-.098,d*11.92+.098,.042,0xd7d5cb);
        top(d*.97-.117,d*.97+.117,.042,0xcfac6d);
      }
      if(span||over){
        const edge=span&&v.x<2900?-3.76:-1.57;
        b.quad(point(i-1,x,edge),point(i,x,edge),point(i,x,.6),point(i-1,x,.6),0x7f837f);
        b.quad(point(i-1,x-d*1.88,edge),point(i,x-d*1.88,edge),point(i,x-d*1.88,-.71),point(i-1,x-d*1.88,-.71),0x535e63,METAL);
        top(x-.137,x+.137,.67,0xb4af9e);
      }
    }
    if(over&&i%4===0){
      const girder=axis(a.x,a.z,v.x,v.z);
      b.box(girder,0,v.y-1.49,0,26.7,1.36,3.16,0x8f8c81);
      for(const j of [-1,1])b.box(girder,j*8.33,v.y-5.62,0,3.02,8.52,2.89,0x90918d);
    }
    // The western abutment stays high enough for the road to cast a
    // long diagonal shadow into the water before the first pair of piers.
    if(!span&&is92&&v.x<=0&&v.x>-210){
      const ramp=[point(i,-width,0),point(i,width,0),point(i-1,width,0),point(i-1,-width,0)];
      shadow.footprint(ramp.map(projection),'#ff0000');
    }
    if(!span)continue;
    const under=[point(i,-width,0),point(i,width,0),point(i-1,width,0),point(i-1,-width,0)];
    shadow.footprint(under.map(projection),'#ff0000');
    shadow.footprint(under,'#005a00');
    const f=axis(a.x,a.z,v.x,v.z),high=v.x<2840;
    if(post<=0){
      post=high?80:76;
      b.box(f,0,v.y+4.95,0,.21,9.91,.21,0x656562,METAL);
      b.box(f,0,v.y+9.84,0,5.26,.18,.25,0x6c6b66,METAL);
      for(let d of [-1,1])b.box(f,d*2.57,v.y+9.62,0,.88,.25,.31,0xe0b884,LAMP);
    }
    post-=spacing;
    const interval=high?(v.x>1175&&v.x<1640?108:85):30;
    if(v.x-lastX<interval&&!(v.x>=1248&&lastX<1248))continue;
    if(v.x>=1257&&v.x<1471)continue;
    lastX=v.x;
    b.box(f,0,v.y-(high?4.28:2.02),0,width*1.76,1.25,high?3.91:1.38,0x97988e);
    const columns=high?2:4;
    for(let j=0;j<columns;j++){
      const x=(j-(columns-1)*.5)*(high?13.35:6.12);
      const cap=v.y-(high?3.8:1.7);
      b.box(f,x,(cap-4)/2,0,high?3.8:1.7,cap+4,high?3.66:1.48,0x81837f);
      if(high)b.box(f,x,-2.47,0,6.55,2.26,7.16,0x5d615d);
      let u=f.p(x,-3.465,0),w=projection(f.p(x,cap,0)),dd=high?1.95:.9;
      shadow.footprint([[u[0],u[1],u[2]-dd],[w[0],u[1],w[2]-dd],[w[0],u[1],w[2]+dd],[u[0],u[1],u[2]+dd]],'#ed0000');
      shadow.pier(u,dd*1.53);
    }
  }
  if(is92)crossing(parent,b,shadow,projection);
  b.build(parent,mat,is92?'San Mateo–Hayward Bridge and CA 92':'Bayshore Freeway');
}
export function highways(scene,surface,sky){
  const root=new T.Group();root.name='State routes';scene.add(root);
  const clock={value:0};
  const highway={root,vehicles:0,update(s,dt,view,camera){clock.value=s.t}};
  highway.ready=surface.ready.then(()=>{
    const mat=surfaceMaterial();mat.side=T.DoubleSide;
    const rand=rng(513);
    lagoonBridges(root,mat,surface.heightAt);
    waterfront(root,mat,surface.heightAt);
    for(const [decks,bridge] of [[ca92,true],[bayshore,false]]){
      const route=roads(decks,bridge,surface.heightAt);
      roadway(root,route,mat,sky);
      highway.vehicles+=vehicles(root,route,clock,rand);
    }
  });
  return highway;
}
