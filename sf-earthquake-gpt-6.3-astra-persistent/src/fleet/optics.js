import * as T from 'three';
import { proportions } from './shell.js';
import { headPosition,turnPosition } from './front.js';
import { tailLens } from './rear.js';
import { indicator,lightbar,barPower,brakeSwitch } from './lamps.js';
import { movement,runBlend,phaseOf,ankleMotion } from './gait.js';
import { VEHICLE_SPECS,coachwork } from './specs.js';
import {lampHealth} from './crush.js';
import {clamp,smooth} from './form.js';

// One terrain-following decal per vehicle. The four corner heights bend the
// footprint over a changing grade, so its long pools of light stay on the
// road as the chassis pitches. It is suppressed over missing sections.
function batch(group,capacity,names,geometry,vertexShader,fragmentShader,blend,order){
  const g=new T.InstancedBufferGeometry();
  g.setIndex(geometry.index);g.setAttribute('position',geometry.getAttribute('position'));
  g.setAttribute('uv',geometry.getAttribute('uv'));
  const attrs=names.map(name=>{
    const a=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4);
    a.setUsage(T.DynamicDrawUsage);g.setAttribute(name,a);return a;
  });
  const mat=new T.ShaderMaterial({
    vertexShader,fragmentShader,depthWrite:false,transparent:true,blending:blend,
    toneMapped:false,side:T.DoubleSide,forceSinglePass:true
  });
  const mesh=new T.Mesh(g,mat);
  mesh.frustumCulled=false;mesh.renderOrder=order;mesh.name='Fleet optics '+names[0];group.add(mesh);
  return {attrs,mesh,commit(n){
    g.instanceCount=n;mesh.visible=n>0;
    if(n>0)for(const a of attrs){a.clearUpdateRanges();a.addUpdateRange(0,n*4);a.needsUpdate=true}
  },dispose(){mesh.removeFromParent();g.dispose();mat.dispose()}};
}

const roadVert=/* glsl */`
attribute vec4 axle;
attribute vec4 deck;
attribute vec4 light;
attribute vec4 size;
attribute vec4 slope;
varying vec2 p;
varying vec4 f;
varying vec4 dims;
void main(){
  vec2 local=position.xy*size.xy*vec2(2.13,1.82);
  vec2 xz=axle.xy+mat2(axle.z,-axle.w,axle.w,axle.z)*local;
  float y=deck.x+dot(local,deck.yz)+.013;
  y+=local.x*local.y*slope.x;
  float a=clamp(-local.y/size.y,0.,1.);
  float b=clamp(local.y/size.y,0.,1.);
  y+=slope.y*a+slope.z*b;
  vec3 world=vec3(xz.x,y,xz.y);
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  p=local;f=light;dims=size;
}
`;
const roadFrag=/* glsl */`
${ankleMotion}
varying vec2 p;
varying vec4 f;
varying vec4 dims;
float sq(float t){return t*t;}
void main(){
  if(dims.z<0.){
    float shadow=.227*exp(-sq(p.x/.278)-sq(p.y/.354));
    for(int leg=0;leg<2;leg++){
      vec3 path=footPath(fract(dims.w+.5*float(leg)),f.y,f.z);
      vec2 delta=p-vec2(leg==0?-.084:.084,path.y-.058);
      float h=path.x-.091;
      float print=exp(-sq(delta.x/(.074+h))-sq(delta.y/(.158+h)));
      shadow+=.694*print*(1.-smoothstep(.0,.214,h));
    }
    gl_FragColor=vec4(.029,.021,.018,clamp(shadow*f.x,.0,.913));
    return;
  }
  vec2 norm=abs(p)/dims.xy;
  vec2 tyres=(abs(p)-dims.zw)/vec2(.23,.39);
  float spots=1.-smoothstep(.11,1.21,length(tyres));
  float body=max(0.,1.-smoothstep(.69,1.72,length(norm*vec2(.88,1.08))));
  float tight=(1.-smoothstep(.68,1.17,norm.x))*(1.-smoothstep(.67,1.17,norm.y));
  float shade=clamp(.36*body+.41*tight+.399*spots,0.,.937)*f.x;
  float fire=exp(-sq((abs(p.x)-dims.x*.68)/.479)-sq((p.y-dims.y-.323)/.835))*f.y;
  float beams=exp(-sq((abs(p.x)-dims.x*.65)/.778)-sq((p.y+dims.y+.259)/1.23))*f.z;
  vec3 light=vec3(.956,.081,.033)*fire+vec3(.938,.712,.486)*beams;
  float a=max(shade,max(fire,beams));
  if(abs(f.w)>2.12){
    float flash=(abs(f.w)-3.)*f.x;
    vec3 strobe=f.w>0.?vec3(.018,.135,1.):vec3(1.,.029,.017);
    float edge=exp(-sq((p.x-sign(f.w)*dims.x)/.964)-sq(p.y/1.591));
    float grille=exp(-sq((p.x-sign(f.w)*.248)/.613)-sq((abs(p.y)-dims.y)/.679));
    light+=strobe*flash*(.126*edge+.223*grille);
    a=max(a,flash*.188*max(edge,grille));
  }else if(abs(f.w)>.5&&(abs(f.w)>1.5||f.w*p.x>.0)){
    float amber=exp(-sq((abs(p.x)-dims.x*.837)/.379)-sq((abs(p.y)-dims.y-.218)/.614));
    light+=vec3(.118,.041,.001)*amber*f.x;
    a=max(a,amber*f.x*.094);
  }
  gl_FragColor=vec4((vec3(.014,.012,.019)*shade+light)/max(a,.004),a);
}`;
const flareVert=/* glsl */`
attribute vec4 centre;
attribute vec4 radiant;
attribute vec4 aim;
varying vec2 q;
varying vec4 flux;
void main(){
  vec4 clip=viewMatrix*vec4(centre.xyz,1.);
  float range=max(0.,-clip.z);
  float direct=dot(normalize(cameraPosition-centre.xyz),aim.xyz);
  float facing=aim.w<-.5?1.:smoothstep(-.06,.53,direct);
  // A bright subpixel LED still scatters across several pixels in the
  // lens. Keep a screen-space floor as its physical lens shrinks away.
  float rear=max(aim.w,0.);
  float radius=centre.w*mix(1.,1.72+.283*rear,smoothstep(26.,128.,range));
  radius=max(radius,range*(.0102+.0041*rear)/projectionMatrix[1][1]);
  clip.xy+=position.xy*radius*vec2(1.62,.936);
  clip.z+=min(.132+rear*.064,range*.004);
  gl_Position=projectionMatrix*clip;
  q=position.xy;flux=vec4(radiant.rgb,radiant.a*facing);
  flux.a*=1.-smoothstep(172.+rear*77.,595.+rear*135.,range);
}
`;
const flareFrag=/* glsl */`
varying vec2 q;
varying vec4 flux;
void main(){
  float k=dot(q,q);
  float halo=exp(-k*5.97)*.205+exp(-k*38.)*.268+exp(-k*149.)*.69;
  float streak=exp(-q.y*q.y*515.-q.x*q.x*5.4)*.195;
  gl_FragColor=vec4(flux.rgb,flux.a*(halo+streak));
}
`;

const chart={
 sedan:[.654,.777,2.309,.635,.735,2.321],
 suv:[.687,.892,2.402,.68,.767,2.371],
 van:[.875,.906,2.729,.672,.743,2.759,2.419,2.841],
 pickup:[.941,.816,2.729,.681,.926,2.777],
 bus:[1.038,.836,6.153,.972,.818,6.142],
 truck:[1.018,.824,4.286,.987,.812,4.284],
 bike:[0,.826,.902,0,.864,.979]
};
const lensPositions=new Map();
function lens(a){
  const {kind}=a;
  const style=coachwork(a),key=kind+'-'+style;
  if(lensPositions.has(key))return lensPositions.get(key);
  if(kind==='truck'||kind==='bus'||kind==='bike'){
    const angles=kind==='truck'?[[1.103,.858,4.298],[1.112,.881,-4.325]]:kind==='bus'?
      [[1.038,.88,6.146],[1.14,.759,-6.159]]:[[.146,.748,.865],[.211,.911,-.808]];
    const lamps={body:chart[kind],angles};
    lensPositions.set(key,lamps);
    return lamps;
  }
  const p=proportions(VEHICLE_SPECS[kind],kind,style);
  const rear=p.face(1,style===2?.812:.737,style===2?.763:style===3?.762:.816,.052);
  const front=headPosition(p);
  const third=kind==='suv'?[0,p.roof(0,1)[1]-.062,p.bt+.221]:p.windshield(1,0,.824,.022);
  const body=kind==='van'?chart.van:[...(kind==='pickup'?chart.pickup:[...rear,...front]),third[1],third[2]];
  const turnBack=p.van||p.pickup?p.face(1,.946,p.pickup?.615:.561,.061):tailLens(p,1)(.842,.174,.062);
  const flashBack=p.van?[.752,p.H-.186,p.L+.017]:p.windshield(1,.761,.813,.044);
  const flashFront=p.face(-1,.228,p.van?.517:.596,.091);
  const out={body,angles:[turnBack,turnPosition(p)],flash:[flashBack,flashFront]};
  lensPositions.set(key,out);return out;
}
const rot=new T.Matrix4(),euler=new T.Euler(0,0,0,'YXZ'),spot=new T.Vector3();
const sample={};
export function optics(group){
  const maxCount=768;
  const road=batch(group,maxCount,['axle','deck','light','size','slope'],new T.PlaneGeometry(2,2,2,4),roadVert,roadFrag,T.NormalBlending,1);
  road.mesh.material.polygonOffset=true;
  road.mesh.material.polygonOffsetFactor=-.61;
  road.mesh.material.polygonOffsetUnits=-.85;
  const flares=batch(group,maxCount*4,['centre','radiant','aim'],new T.PlaneGeometry(2,2),flareVert,flareFrag,T.AdditiveBlending,4);
  const [axle,deck,light,size,slope]=road.attrs;
  const [centre,radiant,aim]=flares.attrs;
  let nr=0,nf=0;
  function addVehicle(a,span,camera,show=true){
    const {x,y,z,yaw=0,pitch=0,roll=0,kind}=a;
    if(a.offstage||a.wet||!chart[kind])return;
    const eye=camera.position;
    const dx=x-eye.x,dy=y-eye.y,dz=z-eye.z,ds=dx*dx+dy*dy+dz*dz;
    if(ds>730*730)return;
    const {w,l,h,track,base}=VEHICLE_SPECS[kind];
    const bike=kind==='bike',c=Math.cos(yaw),s=Math.sin(yaw);
    const brake=brakeSwitch(a),distance=Math.sqrt(ds);
    const turn=indicator(a,currentTime);
    const bar=lightbar(a,currentTime),power=barPower(bar),flashSide=Math.sign(bar);
    if(bike&&Math.abs(roll)>.96&&nr<maxCount&&distance<128){
      rot.makeRotationFromEuler(euler.set(pitch,yaw,roll));
      const center=spot.set(0,.785,.047).applyMatrix4(rot);
      const X=x+center.x,Z=z+center.z;
      const ground=span?.sample(X,-Z,sample);
      const rise=y+center.y-(ground?.y||0);
      if((!ground||ground.ok)&&rise<.674&&rise>-.136){
        const r=ground?.roll||0,p=ground?.pitch||0;
        axle.setXYZW(nr,X,Z,c,s);
        deck.setXYZW(nr,ground?.y||0,r*c+p*s,r*s-p*c,0);
        size.setXYZW(nr,.716,.727,.249,.146);
        light.setXYZW(nr,1-smooth(.487,.674,rise),0,0,0);
        slope.setXYZW(nr,0,0,0,0);nr++;
        if(nr<maxCount&&distance<45&&Math.abs(Math.sin(roll))>.961){
          const corner=spot.set(-.252*Math.sign(roll),1.498,-.146).applyMatrix4(rot);
          const helmet=span?.sample(x+corner.x,-(z+corner.z),sample);
          const clearance=y+corner.y-(helmet?.y||0);
          if((!helmet||helmet.ok)&&clearance<.293&&clearance>-.035){
            axle.setXYZW(nr,x+corner.x,z+corner.z,c,s);
            deck.setXYZW(nr,helmet?.y||0,r*c+p*s,r*s-p*c,0);
            size.setXYZW(nr,.164,.169,.059,.047);
            light.setXYZW(nr,.79*(1-smooth(.046,.293,clearance)),0,0,0);
            slope.setXYZW(nr,0,0,0,0);nr++;
          }
        }
      }
    }
    if((a.contact??4)>0&&ds<320*320&&Math.abs(roll)<.93&&Math.abs(pitch)<.93&&nr<maxCount){
      const g=span?.sample(x,-z,sample);
      if(!g||g.ok&&Math.abs(g.y-y)<.55){
        const H=g?.y??y;
        const r=g?.roll??roll,p=g?.pitch??pitch;
        const trans=r*c+p*s,long=r*s-p*c;
        const half=l*.5;
        let a0=0,a1=0,twist=0;
        let intact=true;
        if(span&&ds<113*113){
          span.sample(x-half*s,-z+half*c,sample);
          a0=sample.y-(H-half*long);
          intact=sample.ok&&Math.abs(a0)<.37;
          span.sample(x+half*s,-z-half*c,sample);
          a1=sample.y-(H+half*long);
          intact=intact&&sample.ok&&Math.abs(a1)<.37;
          if(intact&&Math.abs(r)>.017){
            span.sample(x+w*c*.5+half*s,-z+w*s*.5-half*c,sample);
            twist=(sample.y-(H+half*long+a1+.5*w*trans))/(half*w*.5);
            if(!sample.ok||Math.abs(twist)>.097)twist=0;
          }
        }
        if(intact){
          const intensity=clamp((320-distance)/180);
          axle.setXYZW(nr,x,z,c,s);
          deck.setXYZW(nr,H,trans,long,0);
          size.setXYZW(nr,bike?.324:w*.5,half,track/2,base/2);
          light.setXYZW(nr,intensity,brake*.129*intensity,.048*intensity,power?flashSide*(3+power):turn);
          slope.setXYZW(nr,twist,a0,a1,0);nr++;
        }
      }
    }
    if(!show||nf+7>maxCount*4)return;
    const {body:lamp,angles,flash}=lens(a);
    const rear=dx*s+dz*c<0;
    rot.makeRotationFromEuler(euler.set(pitch,yaw,roll));
    const e=rot.elements;
    function emit(x0,y0,z0,width,r,g,b,k,d){
      const depth=l*.5-Math.abs(z0);
      const inset=(z0<0?a.crushF||0:a.crushB||0)*(1-smooth(.039,.971,depth));
      spot.set(x0,y0,z0-Math.sign(z0)*inset).applyMatrix4(rot);
      centre.setXYZW(nf,x+spot.x,y+spot.y,z+spot.z,width);
      radiant.setXYZW(nf,r,g,b,k*lampHealth(a,x0,y0,z0));
      aim.setXYZW(nf,e[8]*d,e[9]*d,e[10]*d,d===0?-1:d>0?brake:0);nf++;
    }
    const gain=1-(a.damage||0)*.42;
    if(rear){
      const boost=1+smooth(24,174,distance)*1.184;
      const k=gain*(.036+.581*brake*boost);
      for(let d=bike?0:-1;d<=1;d+=2)emit(lamp[0]*d,lamp[1],lamp[2]+.014,.572,1,.029,.008,k,1);
      if(brake>.07&&lamp[6]){
        emit(0,lamp[6],lamp[7],.486,1,.035,.007,.478*brake*gain*boost,1);
      }
    }else{
      const player=a.id===0;
      for(let d=bike?0:-1;d<=1;d+=2)emit(lamp[3]*d,lamp[4],-lamp[5]-.047,.691,1,player?.807:.93,player?.482:.771,(player?.36:.265)*gain,-1);
    }
    if(turn){
      const [x0,y0,z0]=angles[rear?0:1];
      for(const d of [-1,1]){
        if(turn!==2&&turn!==d)continue;
        emit(d*x0,y0,z0,.434,1,.254,.007,.657*(1+smooth(15,122,distance))*(rear?1:1.34),rear?1:-1);
      }
    }
    if(power&&flash){
      const d=flashSide;
      const r=d<0?1:.014,g=d<0?.041:.187,b=d<0?.017:1;
      emit(.319*d,h+.111,kind==='van'?-.803:.069,1.19,r,g,b,power*1.407,0);
      const [x0,y0,z0]=flash[rear?0:1];
      emit(x0*d,y0,z0,.733,r,g,b,power*1.022,rear?1:-1);
    }
  }
  let currentTime=0;
  return {update(state){
    nr=nf=0;
    currentTime=state.time;
    const {traffic,player,span,camera,view}=state;
    if(player&&view!=='driver'&&view!=='hood')addVehicle(player,span,camera);
    for(const a of traffic)addVehicle(a,span,camera);
    for(const p of state.pedestrians||[]){
      if(p.hidden||p.wet||p.dropping||p.offstage||nr>=maxCount)continue;
      if(p.departed&&currentTime-p.departed<2.1)continue;
      const distance=spot.set(p.x,p.y,p.z).distanceTo(camera.position);
      if(distance>84)continue;
      const c=Math.cos(p.yaw||0),s=Math.sin(p.yaw||0);
      axle.setXYZW(nr,p.x,p.z,c,s);
      deck.setXYZW(nr,p.y,Math.tan(p.roll||0),-Math.tan(p.pitch||0),0);
      size.setXYZW(nr,.32,.417,-1,phaseOf(p,currentTime));
      light.setXYZW(nr,1-smooth(42,84,distance),runBlend(p),movement(p),0);
      slope.setXYZW(nr,0,0,0,0);nr++;
    }
    road.commit(nr);flares.commit(nf);
  },dispose(){road.dispose();flares.dispose()}};
}
