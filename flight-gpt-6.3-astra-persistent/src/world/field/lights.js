import * as T from 'three';
import {shaderEnd} from '../../util.js';
import {origin,ShapeBatch,surfaceMaterial,METAL} from '../airport/geometry.js';
import {breakaway} from './fringe/trestle.js';
import {thresholds,centerOffset,tdOffset,papiX,papiStation} from './layout.js';

// Build light heads separately from their luminous solid angle. The optics
// look different at a shallow grazing angle and on the back of a fixture.
const WHITE=[1,.857,.665],RED=[1,.018,.006],GREEN=[.07,1,.43],AMBER=[1,.509,.081],BLUE=[.103,.427,1];
const vertex=`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 power;
attribute vec4 direction;
uniform float t;
uniform float screen;
varying vec3 emit;
// Approximate an optical cut-off and the much weaker spill beyond it.
// Angles are in radians. Keep the two lobes independent at each runway end.
float lobe(float a,float lower,float upper,float feather){
  float edge=max(lower-a,a-upper);
  return (1.-smoothstep(-feather*.46,feather,edge));
}
void main(){
  vec3 ray=cameraPosition-position;
  float d=max(.5,length(ray));
  vec3 eye=ray/d;
  float axial=dot(eye.xz,direction.xy);
  float type=direction.z;
  float phase=direction.w;
  float flux=power.a;
  vec3 tint=power.rgb;
  float lateral=dot(eye.xz,vec2(direction.y,-direction.x));
  float elevation=atan(ray.y,max(.01,length(ray.xz)));
  float yaw=atan(lateral,max(.0001,abs(axial)));
  float front=smoothstep(.3,.9,axial);
  float fade=exp(-d*.000172);
  float zoom=projectionMatrix[1].y;
  float px=.5*screen*zoom/d;
  float sampling=clamp(screen/916.,.85,2.3);
  float beam=.0;
  float floorLight=.002;
  if(type>0.5 && type<1.5){
    // Sequenced flashers run from the outboard end toward the threshold.
    float flash=fract(2.*t-phase);
    float on=1.-smoothstep(.012,.072,flash);
    flux=(.024+8.42*on)*flux;
    beam=front*lobe(yaw,-.146,.146,.058)*lobe(elevation,.006,.175,.052);
    tint=vec3(.805,.88,1.);
  }else if(type>1.5 && type<2.5){
    // A PAPI head changes from red to white across a narrow vertical cut.
    float glide=atan(ray.y,max(1.,dot(ray.xz,direction.xy)));
    tint=mix(vec3(1.,.009,.001),vec3(1.,.897,.78),smoothstep(phase-.00042,phase+.00042,glide));
    beam=front*lobe(yaw,-.181,.181,.05)*lobe(glide,.018,.124,.044);
    flux*=1.38;
  }else if(type>2.5 && type<3.5){
    // Bidirectional runway centre lights.
    beam=lobe(yaw,-.0873,.0873,.041)*lobe(elevation,.0035,.157,.074);
    // The reciprocal lens shows the end warning in the opposite direction.
    if(axial<0.)tint=phase>0.?vec3(1.,.018,.006):vec3(1.,.857,.665);
    fade*=1.-.84*smoothstep(590.,2950.,d);
    flux*=.72;
  }else if(type>3.5 && type<4.5){
    // Approach light bars illuminate the glide path above the sea.
    beam=front*lobe(yaw,-.146,.146,.087)*lobe(elevation,.008,.157,.057);
    flux*=.79;
  }else if(type>4.5 && type<5.5){
    // Recessed green taxi lights and blue omnidirectional edge fixtures.
    beam=lobe(elevation,-.008,.37,.29);
    fade*=1.-.82*smoothstep(204.,1190.,d);
    flux*=.67;
  }else if(type>5.5 && type<6.5){
    // L-850B touchdown bars, toed toward the centreline. Their main vertical
    // lobe spans 2 to 9 degrees. A rolling aircraft mostly sees the housings.
    beam=front*lobe(-phase*yaw,-.0175,.157,.046)*lobe(elevation,.035,.157,.044);
    fade*=1.-.67*smoothstep(950.,2930.,d);
    flux*=.689;
  }else if(type>6.5){
    beam=front*lobe(yaw,-.116,.116,.064)*lobe(elevation,.004,.143,.066);
    flux*=.88;
  }else{
    beam=lobe(-phase*yaw,-.071,.145,.063)*lobe(elevation,.005,.133,.062);
    floorLight=.031;
    // Amber last 2,000 feet at either end, red before displaced thresholds.
    if(axial<0.)tint=abs(phase)>1.5?vec3(1.,.509,.081):vec3(1.,.857,.665);
  }
  // Integrate a finite emitter into a small point spread function. A
  // subpixel lens supplies less total energy, so distant rows do not add
  // into a saturated white strip. Wide and zoomed views keep the same color.
  float remote=smoothstep(1510.,6050.,d);
  if(type>.5&&type<4.5&&abs(type-3.)>.5){
    // The inner bar's sharp beam has a dim wider shoulder. Even when
    // well left of the centreline a pilot can pick out the runway pair.
    beam+=remote*.135*front*(1.-smoothstep(.195,.26,abs(yaw)))*
      lobe(elevation,.012,.124,.038)*(1.-beam);
    flux*=1.+1.371*remote;
  }
  float angular=px/sampling;
  float apparent=.044+.78*(1.-exp(-.45*angular));
  float size=clamp(6.81*sampling+px*.29,5.8,55.);
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
  gl_PointSize=size;
  emit=tint*(flux*fade*apparent*mix(floorLight,1.,beam));
  if(max(max(emit.r,emit.g),emit.b)<.0011)gl_Position=vec4(0.,0.,2.,1.);
  #include <logdepthbuf_vertex>
}`;
const fragment=`
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 emit;
void main(){
  #include <logdepthbuf_fragment>
  vec2 u=gl_PointCoord-.5;
  float d=dot(u,u);
  float gauss=exp(-d*67.31)+.041*exp(-d*15.88);
  gl_FragColor=vec4(emit*gauss,1.);
  ${shaderEnd}
}`;

// Approach bridges connect the light bars to the seawall. All dimensions
// here are in metres, including the 100 ft intervals between ALSF-2 bars.
function approach(b,head,inset,f,full,spans,power,threshold){
  const metal=0x65635c,mast=0xe5d7b9,amber=0xd78835;
  // Record ranges in the batch, keeping the intact installation in one draw.
  function section(z,hx,hz,top){
    const start=b.p.length,lit=power.length;
    return ()=>spans.push({x:f.x,z,hx,hz,top,start,end:b.p.length,lit,off:power.length});
  }
  function bar(x,z,width){
    const wet=z>106;
    let depth=wet?4.22:.09;
    b.box(f,x,.268,z,width,.129,.2,metal,METAL);
    const count=Math.max(1,Math.round(width/3.4));
    for(let i=0;i<count;i++){
      const cx=x+width*((i+.5)/count-.5);
      b.box(f,cx,(.26-depth)*.5,z,.159,.26+depth,.192,mast,METAL);
      if(wet){
        b.box(f,cx,-1.53,z,.383,.227,.363,amber,METAL);
        if(i+1<count)b.beam(f,[cx,-2.74,z],[cx+width/count,.267,z],.096,.09,metal,METAL);
      }
    }
  }
  function lamp(x,z,col,phase=0,power=2.65){
    if(z<=.01)return inset(f,x,z,col,power,4);
    const height=phase?.87:.57;
    b.box(f,x,.436,z,.093,.235,.124,0x564e48,METAL);
    b.box(f,x,height,z,.244,.216,.251,0xd78a39,METAL);
    head(f,x,height,z+.134,col,power,phase?1:4,phase);
  }
  const last=24;
  for(let i=1;i<=last;i++){
    if(!full&&i%2===1)continue;
    const z=i*30.48-threshold;
    const long=i===10,half=i===5;
    const sides=full&&i<10;
    const steady=full||i<=10;
    const width=long?30.48:(sides?23.5:steady?5.45:2.5);
    // The first bars occupy the paved displaced-threshold area. Recess them
    // in the asphalt, leaving no elevated obstruction on usable pavement.
    const finish=z>.01?section(z,width*.5,.15,i>(full?9:10)?.983:.683):null;
    if(finish)bar(0,z,width);
    if(steady){
      for(let j=-2;j<=2;j++)lamp(j*1.22,z,WHITE,0,full?2.5:1.87);
      for(const sign of [-1,1]){
        if(sides)for(let k=0;k<3;k++)lamp(sign*(9.13+k*1.07),z,RED,0,3.6);
        if(long||half)for(let k=3;k<=(long?12:6);k++)lamp(sign*k*1.22,z,WHITE,0,2.08);
      }
    }
    if(i>(full?9:10)){
      b.box(f,0,.562,z,.063,.624,.075,0x564e48,METAL);
      lamp(0,z,[1,1,1],.041+(last-i)*(full?.0458:.0497),2.7);
    }
    finish?.();
  }
  // Narrow grated maintenance deck over water, side conduits and timber piles.
  const end=30.48*last-threshold;
  for(let z=106;z<end;z+=15.24){
    const span=Math.min(15.24,end-z);
    const finish=section(z+span*.5,.781,span*.5,-.241);
    b.box(f,0,-.451,z+span*.5,1.55,.196,span,0x928671,METAL);
    for(const side of [-1,1]){
      b.box(f,.65*side,-.55,z+span*.5,.14,.26,span,metal,METAL);
      b.box(f,.65*side,-2.25,z,.28,3.61,.28,0x756954,METAL);
      b.box(f,.686*side,-.28,z+span*.5,.096,.077,span,amber,METAL);
    }
    finish();
  }
}
// Eleven and twelve are local surface codes in this non-instanced batch.
// A shared fan carries metric coordinates for the recesses, lens and bolts.
// At normal flying distances the entire fitting is smaller than a pixel.
const FACE=11,PRISM=12;
const metal=[.273,.276,.264],up=[0,1,0];
function lightMaterial(){
  const m=surfaceMaterial();
  m.fragmentShader=m.fragmentShader.replace('float occl=',`
    if(kind==11){
      spec=.105;
      if(dist<55.){
        float r=length(uv);
        float aa=min(.017,.55*fwidth(r))+.00031;
        float sector=atan(uv.y,uv.x)*1.273239545;
        float bolt=length(vec2((fract(sector+.5)-.5)*.09,r-.114));
        float joint=min(abs(r-.094),abs(r-.128));
        float rim=smoothstep(.002-aa,.002+aa,joint);
        float recess=1.-smoothstep(.009-aa,.009+aa,bolt);
        float head=1.-smoothstep(.005-aa,.005+aa,bolt);
        float inset=1.-smoothstep(.082-aa,.082+aa,r);
        paint*=.87+.14*rim-.77*recess+.51*head-.38*inset;
        paint*=.93+.079*hash(floor(uv*505.));
        spec+=.142*head+.03*rim;
      }
    }else if(kind==12){
      paint*=.43+.55*smoothstep(.0,.012,uv.y);
      spec=.43;
    }
    float occl=`);
  return m;
}
function lensCan(b,f,x,z,lens){
  const steps=10;
  b.ring(f,-.006,.007,.162,.14,0x939391,METAL,steps,x,x,z,z);
  const j=b.p.length/3;
  b.vertex(f.p(x,.007,z),up,metal,FACE,0,0);
  for(let i=0;i<steps;i++){
    const a=i*2*Math.PI/steps,u=.14*Math.sin(a),v=.14*Math.cos(a);
    b.vertex(f.p(x+u,.007,z+v),up,metal,FACE,u,v);
    b.i.push(j,j+1+i,j+1+(i+1)%steps);
  }
  b.deck(f,x,.017,z,.112,.064,0x605e58,METAL);
  for(const sign of [-1,1]){
    const a=[x-.065,.007,z+sign*.047],e=[x-.056,.017,z+sign*.032];
    b.face(f,a,[x+.065,a[1],a[2]],[x+.056,e[1],e[2]],e,lens,PRISM);
    b.face(f,[x+sign*.068,.007,z-.047],[x+sign*.068,.007,z+.047],
      [x+sign*.056,.017,z+.032],[x+sign*.056,.017,z-.032],0x514f49,METAL);
  }
}
// Keep one opaque batch for the entire airport. Clip only its index buffer so
// that damaged approach spans retain their vertex offsets and stay detached
// on a camera switch. Optical heads have their own angular visibility test.
function hardwareTiles(g){
  const cells=new Map(),edge=174;
  const p=g.attributes.position.array,index=g.index.setUsage(T.DynamicDrawUsage);
  const triangles=index.array;
  for(let j=0;j<triangles.length;j+=3){
    const u=triangles[j]*3;
    const x=Math.floor(p[u]/edge),z=Math.floor(p[u+2]/edge),key=128*z+x;
    let cell=cells.get(key);
    if(!cell){
      const center=new T.Vector3((x+.5)*edge,0,(z+.5)*edge);
      // Include the full 100-ft crossbar at a cell boundary.
      cell={sphere:new T.Sphere(center,edge*.708+35),tall:false,visible:false,tri:[]};
      cells.set(key,cell);
    }
    if(p[u+1]>.38||p[u+2]>0)cell.tall=true;
    cell.tri.push(triangles[j],triangles[j+1],triangles[j+2]);
  }
  const tiles=[...cells.values()];
  for(const tile of tiles)tile.tri=new triangles.constructor(tile.tri);
  const frustum=new T.Frustum(),pv=new T.Matrix4();
  let dirty=true;
  return (camera,height)=>{
    frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),
      camera.coordinateSystem,camera.reversedDepth);
    // Beyond this distance the complete can projects below a fifth of a
    // pixel. The larger bridge members and PAPI heads stay in the draw.
    const reach=height*camera.projectionMatrix.elements[5]*.82;
    for(const tile of tiles){
      const s=tile.sphere;
      const show=frustum.intersectsSphere(s)&&
        (tile.tall||s.center.distanceToSquared(camera.position)<(s.radius+reach)**2);
      if(show!==tile.visible){
        tile.visible=show;dirty=true;
      }
    }
    if(!dirty)return;
    dirty=false;
    let n=0;
    for(const tile of tiles)if(tile.visible){
      triangles.set(tile.tri,n);n+=tile.tri.length;
    }
    g.setDrawRange(0,n);
    if(n){
      index.clearUpdateRanges();
      index.addUpdateRange(0,n);index.needsUpdate=true;
    }
  };
}
export function fieldLights(root,runways,paths,isIntersection=()=>false){
  const b=new ShapeBatch(),p=[],power=[],direction=[],spans=[];
  function head(f,x,y,z,col,intensity,type=0,phase=0,sign=1){
    p.push(...f.p(x,y,z));power.push(...col,intensity);
    direction.push(f.s*sign,f.c*sign,type,phase);
  }
  function inset(f,x,z,col,k,type=3,phase=0,sign=1){
    // A low chamfered top and directional lens sit in a recessed light can.
    lensCan(b,f,x,z,col===RED?0x923932:col===GREEN?0x22715a:0xb0aea0);
    head(f,x,.018,z+.042*sign,col,k,type,phase,sign);
  }
  for(const {frame:f,id,len} of runways){
    const displaced=thresholds[id];
    if(id<=1)approach(b,head,inset,f,id===0,spans,power,displaced);
    for(const sign of [-1,1]){
      for(let n=0;n<len-30;n+=60.96){
        const crossing=id<=1?Math.abs(Math.abs(n-1607.86)-114.31)<34.1:Math.abs(Math.abs(f.x+n+114.3)-114.3)<34.1;
        const x=sign*31.14;
        const tint=n<displaced?RED:len-n<609.6?AMBER:WHITE;
        if(crossing)inset(f,x,-n,tint,.92);
        else{
          b.box(f,x,.093,-n,.079,.202,.074,0xcc8d43,METAL);
          b.box(f,x,.237,-n,.168,.142,.156,0xc7bbac,METAL);
          head(f,x,.279,-n,tint,2.17,0,sign*(n<609.6?2:1));
        }
      }
      function edge(key){
        const z=key===1?-displaced+.06:-len+.06;
        for(let k=0;k<12;k++){
          const x=sign*(4.+k*2.41);
          inset(f,x,z,GREEN,2.01,7,0,key);
          if(key===1)inset(f,x,-.41,RED,1.8,7,0,-key);
          else head(f,x,.018,z-.042*key,RED,1.8,7,0,-key);
        }
      }
      edge(1);edge(-1);
      if(id===0||id===2){
        for(let n=1;n<=30;n++){
          for(let k=0;k<3;k++){
            const x=sign*tdOffset(k);
            const z=id===0?-displaced-n*30.48:-len+n*30.48;
            inset(f,x,z,WHITE,1.56,6,id===0?sign:-sign,id===0?1:-1);
          }
        }
      }
    }
    if(id<2){
      for(let n=0;n<4;n++){
        const x=papiX(n),z=-papiStation[id];
        b.box(f,x,.269,z,.14,.538,.168,0xa3a3a3,METAL);
        b.box(f,x,.649,z,.918,.366,.792,0xd6d1cb,METAL);
        b.box(f,x,.658,z+.411,.815,.239,.047,0x161b1d);
        head(f,x,.66,z+.447,WHITE,9,2,((id?2.85:3)+(.5-n/3))*Math.PI/180);
      }
    }
    for(let n=15.24,i=1;n<len-1;n+=15.24,i++){
      const reciprocal=n<304.8||n<914.4&&i%2===0;
      inset(f,centerOffset,-n,(len-n<304.8||len-n<914.4&&i%2===0)?RED:WHITE,1.67,3,+reciprocal);
    }
  }
  for(const {points,w} of paths){
    let next=15.24;
    for(let j=1;j<points.length;j++){
      const [ax,az]=points[j-1],dx=points[j][0]-ax,dz=points[j][1]-az;
      const len=Math.hypot(dx,dz);
      while(next<len){
        const x=ax+dx*next/len,z=az+dz*next/len;
        if(Math.min(Math.abs(x),Math.abs(x+228.6),Math.abs(z+1493.55),Math.abs(z+1722.17))>43){
          b.deck(origin,x,-.0205,z,.238,.238,0x4b504f,METAL);
          head(origin,x,-.014,z,GREEN,.93,5);
          if(j%2===1)for(const s of [-1,1]){
            const q=x+s*dz/len*(w-2.19),r=z-s*dx/len*(w-2.19);
            if(isIntersection(q,r))continue;
            b.box(origin,q,.042,r,.067,.205,.067,0xedb255,METAL);
            b.box(origin,q,.177,r,.09,.078,.09,0x143989,METAL);
            head(origin,q,.22,r,BLUE,1.24,5);
          }
        }
        next+=30.48;
      }
      next-=len;
    }
  }
  const hardware=b.build(root,lightMaterial(),'Approach bridges, piles and runway lighting');
  const cull=hardwareTiles(hardware.geometry);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('power',new T.Float32BufferAttribute(power,4));g.setAttribute('direction',new T.Float32BufferAttribute(direction,4));
  const u={t:{value:0},screen:{value:960}};
  const lights=new T.Points(g,new T.ShaderMaterial({uniforms:u,vertexShader:vertex,fragmentShader:fragment,
    transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
  lights.name='ALSF-2 · MALSR · PAPI';root.add(lights);
  lights.onBeforeRender=renderer=>{u.screen.value=renderer.getRenderTarget()?.height||renderer.domElement.height};
  const bridge=breakaway(spans,hardware,lights);
  return {lights,hardware,bridge,papiStation,update(s,camera){
    u.t.value=s.t;
    bridge.update(s);
    hardware.visible=camera.position.z<2710||camera.projectionMatrix.elements[5]>4.72;
    if(hardware.visible)cull(camera,u.screen.value);
  }};
}
