import {physicalMap} from '../../render/textures.js';
import * as T from 'three';
import {canvasMap,sunDir} from '../../util.js';
import {scattering} from '../../render/atmosphere.js';
import {aerial} from '../terrain.js';
import {thresholds,centerOffset,shoulder,runwayLeads} from './layout.js';
import {fieldWear,holdMap,wearWidth,wearLength} from './wear.js';
import {coverUV} from './fringe/turf.js';

// Angular airport stencils. Pairs share the same 18.3 m cap height as the
// suffix; the gap is measured on the ground, independent of viewing angle.
function numerals(){
  const outlines={
    '2':[[[0,3],[0,1],[1,0],[5,0],[6,1],[6,6],[1.5,13.5],[1.5,16.5],[6,16.5],[6,18],[0,18],[0,13],[4.5,5.5],[4.5,1.5],[1.5,1.5],[1.5,3]]],
    '8':[[[1,0],[5,0],[6,1],[6,7.8],[4.8,9],[6,10.2],[6,17],[5,18],[1,18],[0,17],[0,10.2],[1.2,9],[0,7.8],[0,1]],
          [[1.5,1.5],[4.5,1.5],[4.5,7.5],[3.75,8.25],[2.25,8.25],[1.5,7.5]],
          [[1.5,10.5],[2.25,9.75],[3.75,9.75],[4.5,10.5],[4.5,16.5],[1.5,16.5]]],
    '1':[[[1,2],[3,0],[4.5,0],[4.5,18],[3,18],[3,2.2],[1,4.2]]],
    '0':[[[1,0],[5,0],[6,1],[6,17],[5,18],[1,18],[0,17],[0,1]],[[1.5,1.5],[4.5,1.5],[4.5,16.5],[1.5,16.5]]],
    '9':[[[0,3],[2,0],[5,0],[6,1],[6,17],[5,18],[1,18],[0,17],[0,14],[1.5,14],[1.5,16.5],[4.5,16.5],[4.5,10],[1,10],[0,9]],
         [[1.5,3.2],[2.5,1.5],[4.5,1.5],[4.5,8.5],[1.5,8.5]]],
    R:[[[0,0],[5,0],[6,1],[6,9],[5,10],[3.8,10],[6.2,18],[4.5,18],[2,10],[1.5,10],[1.5,18],[0,18]],
       [[1.5,1.5],[4.5,1.5],[4.5,8.5],[1.5,8.5]]],
    L:[[[0,0],[1.5,0],[1.5,16.5],[6,16.5],[6,18],[0,18]]]
  };
  const t=canvasMap(2048,1024,c=>{
    c.fillStyle='black';c.fillRect(0,0,2048,1024);
    c.fillStyle='white';
    ['28','10','1','19','R','L'].forEach((word,i)=>{
      const cx=(i%4+.5)*512,cy=(Math.floor(i/4)+.5)*512;
      [...word].forEach((glyph,k)=>{
        c.beginPath();
        const x0=cx+(word.length===1?0:(k-.5)*11.2)*22.5-3*22.5;
        for(const path of outlines[glyph]){
          path.forEach(([x,y],j)=>c[j?'lineTo':'moveTo'](x0+x*22.5,cy+(y-9)*22.5));
          c.closePath();
        }
        c.fill('evenodd');
      });
    });
  });
  t.flipY=false;t.colorSpace=T.NoColorSpace;t.anisotropy=16;
  return t;
}

const vary=`
varying vec3 vGround;
varying vec4 vStation;
`;
const fragment=`
${vary}
${scattering}
${aerial}
uniform sampler2D aggregate,stoneNorm,coarse,traffic,stencil,wear,holdT,junctions;
uniform vec4 vehicle,threshold,runwayLength;
uniform vec4 undercarriage;
uniform vec4 truck[3];
uniform vec3 ghost;
float jitter(vec2 p){
  vec3 q=fract(p.xyx*vec3(.10091,.09731,.10391));q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
}
float strip(float x,float width,float blur){
  float h=max(.0001,blur*.528);
  // Filter both edges separately at fine-to-subpixel line transitions.
  return smoothstep(-h,h,width-abs(x))-smoothstep(-h,h,-width-abs(x));
}
float rectG(vec2 p,vec2 halfSize,vec2 a){
  return strip(p.x,halfSize.x,a.x)*strip(p.y,halfSize.y,a.y);
}
float interval(float x,float period){return mod(x+.5*period,period)-.5*period;}
float digit(vec2 p,float n){
  vec2 cell=vec2(mod(n,4.),floor(n/4.));
  return texture2D(stencil,(cell+.5+clamp(p/23.12,vec2(-.482),vec2(.482)))/vec2(4.,2.)).r;
}
float arrow(float lateral,float d,vec2 aa){
  // Project both 45-foot legs from an apex. The tail, when present, is
  // detached from the head by a short unpainted band.
  float coverage=strip(abs(lateral)-d/3.,.242,aa.x+.333*aa.y);
  return coverage*strip(d-6.858,6.858,aa.y);
}
vec2 runwayPaint(vec2 p,float ln,float id){
  float s=p.y;
  float displacement=threshold[int(id+.5)];
  bool rev=s>(ln+displacement)*.5;
  float x=rev?-p.x:p.x;
  float z=rev?ln-s:s-displacement;
  float a=abs(x);
  vec2 aa=min(vec2(18.,52.),fwidth(p));
  // Precision-runway threshold bars, designation, suffix, aiming blocks.
  // Sixteen 5.75-foot bars, with a double-width space over the centre.
  float bars=strip(interval(a-2.6289,3.5052),.8763,aa.x)*strip(a-14.8971,14.021,aa.x);
  float paint=bars*strip(z-28.96,22.86,aa.y);
  float num=digit(vec2(x,102.03-z),floor(id*.5)*2.+(rev?1.:0.));
  float lr=digit(vec2(x,74.25-z),4.+mod(id+(rev?1.:0.),2.));
  paint=max(paint,max(num*strip(z-102.03,10.57,aa.y),lr*strip(z-74.25,10.57,aa.y)));
  paint=max(paint,rectG(vec2(a-15.5448,z-327.66),vec2(4.572,22.86),aa));
  float lane=strip(a-11.8872,.9144,aa.x);
  float stripe=strip(z-163.83,11.43,aa.y);
  float pair=strip(abs(z-544.83)-76.2,11.43,aa.y);
  float singleBar=strip(abs(z-849.63)-76.2,11.43,aa.y);
  float set2=max(lane,strip(a-15.24,.9144,aa.x));
  float set3=max(set2,strip(a-18.5928,.9144,aa.x));
  float mid=strip(interval(z-140.21,60.96),18.29,aa.y)*smoothstep(116.,122.,z);
  float crossing=0.;
  if(id<1.5)crossing=strip(abs(s-1607.86)-114.31,31.,aa.y);
  float edge=strip(a-29.99,.457,aa.x);
  paint=max(paint,max(singleBar*lane,max(pair*set2,stripe*set3)));
  paint=max(paint,mid*strip(x,.4572,aa.x));
  if(!rev){
    float heads=arrow(interval(x-7.62,15.24),-z-1.524,aa)*strip(x,29.26,aa.x);
    float d=interval(-z-30.48-21.2,60.96)+21.2;
    float shaft=strip(x,.4572,aa.x)*strip(d-27.432,12.192,aa.y);
    float center=max(arrow(x,d,aa),shaft)*step(z,-24.38);
    paint=max(paint,max(heads,center));
    paint=max(paint,strip(z-1.524,1.524,aa.y)*strip(a,30.48,aa.x));
  }
  paint=max(paint,edge*(1.-crossing))*step(0.,min(s,ln-s));
  // Yellow chevrons identify the blast pads beyond both pavement ends.
  float end=min(s,ln-s);
  float yellow=strip(interval(end+a*.78+8.,30.48),1.05,max(aa.x,aa.y));
  yellow*=strip(a,29.,aa.x)*step(end,-2.5);
  yellow=max(yellow,strip(end+.457,.457,aa.y)*strip(a,30.48,aa.x));
  return vec2(paint,yellow);
}
vec3 pavement(vec3 w,vec4 station,out vec2 nr,out float smoothness){
  vec2 p=station.xy;
  float ln=station.z,idx=station.w;
  bool lead=idx<-1.5;
  if(lead){
    idx=-2.-idx;
    ln=runwayLength[int(idx+.5)];
  }
  float markBlur=fwidth(station.z);
  float dist=length(w-cameraPosition);
  vec2 fp=fwidth(p),wp=fwidth(w.xz);
  vec2 nm=texture2D(stoneNorm,w.xz*.356).rg-.5;
  vec3 rock=texture2D(aggregate,w.xz*.356).rgb;
  float grit=rock.g*8.58;
  // Three scales of aggregate. Rotate the wider blend and let the binder
  // vary along the direction of paving to avoid a repeating square tile.
  float patches=texture2D(coarse,w.xz*.0402).g*2.63;
  float repave=texture2D(coarse,mat2(.819,.574,-.574,.819)*w.xz*.0131).b*2.47;
  float stain=texture2D(coarse,w.xz*vec2(.293,.0067)).g*2.63;
  vec2 grain=texture2D(coarse,mat2(.89,-.455,.455,.89)*w.xz*.1373).rg*vec2(2.493,2.61)-1.;
  float dust=texture2D(coarse,w.xz*vec2(.052,.0027)).g*2.63-1.;
  float d=1.-smoothstep(48.,194.,dist);
  // Fine cut grooves run across the runway. Fade *before* the Nyquist
  // frequency instead of crawling on approach.
  float cut=interval(p.y,.0381);
  float grooves=strip(cut,.0032,fp.y)*(1.-smoothstep(.007,.036,fp.y));
  grooves*=idx<-.5?.06:1.-strip(abs(-w.z-1607.86)-114.31,31.,wp.y);
  float pave=idx>-.5?p.x:w.x;
  float pavingZ=idx>-.5?p.y:-w.z;
  float laneID=floor((pave+1.128)/4.572);
  float laneJitter=jitter(vec2(laneID,idx<-.5?-1.:idx));
  float shift=mix(0.,54.687,laneJitter);
  float tar=jitter(vec2(laneID,floor((pavingZ+shift)/86.234)));
  float longitudinal=interval(pave+1.128+.021*grain.x+.038*dust,4.572);
  float joint=strip(longitudinal,.009+.018*laneJitter,fp.x);
  float jointFade=strip(longitudinal,.118,fp.x);
  float transverse=strip(interval(pavingZ+shift+.027*grain.y,86.234),.014,fp.y);
  float line=clamp(max(transverse*.77,joint)+grooves*.63,0.,1.);
  float detail=(.19+.42*patches+.39*repave)*(.61+.39*stain)*(.93+.079*tar);
  detail*=1.+.28*dust+.32*grain.y+.036*(laneJitter-.5);
  detail*=mix(1.,.52+.48*grit,d)*(1.-line*.524-.089*jointFade);
  detail=clamp(detail,.21,2.55);
  nr=nm*(.725+.574*d)+vec2(.046*grain.x*jointFade,-.127*grooves*sign(cut));
  vec2 paint=vec2(0.);
  float rubber=0.,recent=0.,repair=0.,lamp=0.;
  vec3 asphalt=vec3(.166,.165,.16);
  if(idx>-.5){
    vec2 brokenEdge=p+vec2(.021,.041)*(grain+.18*nm)*d;
    paint=runwayPaint(brokenEdge,ln,idx);
    if(lead){
      // Keep a narrow charcoal contrast border around yellow taxi leads.
      // White runway markings stay continuous across the intersection.
      float edge=(1.-paint.x)*(1.-smoothstep(.34,.86,markBlur));
      paint.y=max(paint.y,edge*strip(station.z,.096,markBlur));
      asphalt*=1.-edge*.67*strip(station.z,.187,markBlur);
    }
    bool farEnd=p.y>(ln+threshold[int(idx+.5)])*.5;
    vec2 st=farEnd?vec2(-p.x,ln-p.y):p-vec2(0.,threshold[int(idx+.5)]);
    float xShift=idx<.5?0.:.93*(stain-1.)+.36*(repave-1.);
    vec2 road=vec2(st.x+xShift,st.y);
    float t=texture2D(traffic,vec2(.5+road.x/64.,max(0.,road.y)/1809.)).r;
    float travel=(farEnd?.71:1.)*(idx>1.5?.58:1.);
    rubber=(1.-t)*travel*1.39;
    vec2 field=vec2((idx==1.||idx==3.?-1.:1.)*road.x,road.y);
    vec2 trace=texture2D(wear,field/vec2(${wearWidth},${wearLength}.0)+vec2(.5,0.)).rg;
    recent=trace.r*travel;
    repair=trace.g*(1.-smoothstep(1150.,1515.,road.y));
    asphalt*=1.-.493*repair;
    float shoulder=smoothstep(30.45-.5*fp.x,30.5+.5*fp.x,abs(p.x));
    asphalt=mix(asphalt,vec3(.274,.267,.252)*(1.+.27*grain.y),shoulder);
    asphalt*=1.-.472*step(min(p.y,ln-p.y),.01);
    float inset=length(vec2(p.x-${centerOffset},interval(p.y,15.24)));
    if(idx<.5||abs(idx-2.)<.5){
      float td=idx<.5?p.y-threshold.x:ln-p.y;
      float x=abs(p.x)-12.4968;
      if(td>29.&&td<916.&&abs(x)<1.94)inset=min(inset,length(vec2(interval(x,1.524),interval(td,30.48))));
    }
    float resolution=max(fp.x,fp.y);
    lamp=strip(inset,.185,resolution)*(1.-smoothstep(.16,.86,resolution));
    float seal=strip(inset-.242,.031,resolution)*(1.-smoothstep(.12,.39,resolution));
    asphalt*=1.-.327*seal;
  }else{
    // Taxi paving and discolored concrete near exits.
    asphalt=vec3(.248,.235,.221)*(.9+.17*jitter(floor(w.xz/7.62)));
    vec2 jointD=abs(fract(w.xz/7.62+.5)-.5)*7.62;
    asphalt*=1.-.47*max(strip(jointD.x,.017,wp.x),strip(jointD.y,.017,wp.y));
    float e=idx>-.9?-12.:abs(p.x)-ln+2.44;
    vec2 pos=w.xz;
    float outside=1.-smoothstep(.531,.898,texture2D(junctions,${coverUV}).r);
    paint.y=max(strip(p.x,.096,fp.x),outside*strip(abs(e)-.21,.085,fp.x));
    asphalt*=1.-.67*strip(p.x,.187,fp.x);
    // Green shoulders are most prominent on the curved taxiways by the bay.
    float margin=smoothstep(.15,.45,e)*(1.-smoothstep(395.,1073.,-w.z));
    asphalt=mix(asphalt,vec3(.072,.196,.134),outside*margin*.79);
    float id=1.-step(-114.3,w.x);
    float lateral=w.x+228.6*id;
    float column=id*2.+step(0.,lateral),row=floor(-w.z*.25);
    vec2 hold=texture2D(holdT,(vec2(column,row)+.5)/vec2(4.,1024.)).rg*255.;
    if(hold.x>.5){
      // Pattern A has two solid lines on the approaching taxiway side and
      // two dashed lines facing the active runway. Keep a dash on the axis.
      float x=abs(lateral)-(64.+.1*hold.x);
      float y=-w.z-4.*row-(hold.y-128.);
      float low=1.-smoothstep(.47,1.9,max(wp.x,wp.y));
      float here=strip(y,28.,wp.y)*low;
      float box=strip(x,1.278,wp.x)*here;
      float dash=strip(interval(y,1.8288),.4572,wp.y);
      float pair=strip(abs(x-.6096)-.3048,.1524,wp.x);
      pair=max(pair,dash*strip(abs(x+.6096)-.3048,.1524,wp.x));
      float warning=strip(x-15.24,13.71,wp.x)*strip(interval(x-3.,4.57),.9144,wp.x);
      float enhanced=strip(abs(p.x)-.483,.089,fp.x)*warning*here;
      paint.y=max(enhanced,mix(paint.y,pair,box));
      asphalt*=1.-.839*box;
    }
  }
  // Chipped aggregate and rubber interrupt reflective paint without turning
  // the distant designation into a field of changing subpixel holes.
  float erosion=.31*(grit-1.)+.51*grain.x+.22*(patches-1.)+.29*dust;
  float chip=clamp(.946+erosion*.55,.33,1.);
  chip*=1.-.59*smoothstep(.24,.54,-erosion)*d;
  vec3 paintColor=mix(vec3(.954,.925,.834),vec3(.986,.568,.038),paint.y);
  float painted=max(paint.x,paint.y)*chip;
  asphalt=mix(asphalt,paintColor,painted);
  vec3 skin=asphalt*detail;
  float aged=clamp(rubber*(1.31-.31*stain+.19*grain.x),0.,.86);
  float fresh=clamp(recent*(1.204-.19*grain.y),0.,.94);
  skin=mix(skin,vec3(.034,.035,.041)*detail,aged);
  skin=mix(skin,vec3(.009,.01,.012)*detail,fresh);
  skin=mix(skin,vec3(.026,.025,.024),lamp);
  float coat=aged+fresh*(1.-aged);
  smoothness=clamp(.215+.247*coat+.109*painted+.121*repair+.064*(1.-grit)-.12*grain.x,.094,.58);
  smoothness*=1.-.26*grooves;
  nr*=1.-.318*painted;
  return skin*mix(.77,1.07,sunCoverage(w));
}
float grounding(vec3 pos){
  vec2 delta=pos.xz-vehicle.xy;
  vec2 local=mat2(vehicle.z,-vehicle.w,vehicle.w,vehicle.z)*delta;
  vec2 occlusion=local/vec2(3.12,14.3);
  float ground=.39*exp(-dot(occlusion,occlusion));
  vec2 wing=vec2(local.x/12.7,(local.y-abs(local.x)*.49+1.53)/2.98);
  ground+=.244*exp(-dot(wing,wing));
  vec2 pods=(vec2(abs(local.x),local.y)-vec2(5.9,-3.79))/vec2(1.72,3.46);
  ground+=.366*exp(-dot(pods,pods));
  for(int i=0;i<3;i++){
    vec3 c=truck[i].xyz;
    vec2 delta=mat2(vehicle.z,-vehicle.w,vehicle.w,vehicle.z)*(pos.xz-c.xz);
    if(i==2)delta=mat2(undercarriage.z,-undercarriage.w,undercarriage.w,undercarriage.z)*delta;
    float air=max(0.,c.y-pos.y);
    vec2 separation=delta/(vec2(.82,.71)+.64*air);
    float r2=dot(separation,separation);
    float size=i==2?.66:1.;
    vec2 tread=vec2(abs(delta.x),delta.y)-vec2(i==2?.21:.337,.0);
    tread/=vec2(.216,.284+truck[i].w*.055)*size;
    float contact=.37*exp(-dot(tread,tread))*exp(-air*9.);
    // The tire material supplies the darkest part of the contact patch.
    // This wider, softer sky occlusion remains while the axle is airborne.
    ground+=undercarriage.y*(contact+(.307*exp(-r2*1.18)+.127*exp(-r2*.121))*exp(-air*2.42));
  }
  return clamp(1.-ground*undercarriage.x,.067,1.);
}
`;

function material(u){
  const m=new T.MeshStandardMaterial({color:0xffffff,metalness:.021,roughness:.84,fog:false});
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,u);
    shader.vertexShader='attribute vec4 station;\n'+vary+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vGround=position;vStation=station;`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\n'+fragment)
      .replace('#include <map_fragment>',`
        vec2 grunge;float polish;
        diffuseColor.rgb=pavement(vGround,vStation,grunge,polish);`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=1.-polish;')
      .replace('#include <normal_fragment_maps>','normal=normalize(mat3(viewMatrix)*vec3(grunge.x,1.,grunge.y));')
      .replace('#include <opaque_fragment>',`
        outgoingLight=aerial(outgoingLight*grounding(vGround),vGround);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey=()=>'SFO ground';
  return m;
}

export function paving(root,sky,runways,paths,{holds,junctions}){
  const u={lightDir:{value:sunDir},time:{value:0},stencil:{value:numerals()},vehicle:{value:new T.Vector4()},
    threshold:{value:new T.Vector4(...thresholds)},wear:{value:fieldWear()},holdT:{value:holdMap(holds)},
    runwayLength:{value:new T.Vector4(...runways.map(r=>r.len))},junctions:{value:junctions},
    undercarriage:{value:new T.Vector4()},truck:{value:Array.from({length:3},()=>new T.Vector4(0,100,0,0))},
    ghost:{value:new T.Vector3()}};
  const loader=new T.TextureLoader();
  const channels={aggregate:'asphalt_track_diff_2k',stoneNorm:'asphalt_track_nor_gl_1k',coarse:'aerial_asphalt_01_diff_1k',traffic:'rubber',grass:'aerial_grass_rock_diff_1k'};
  const downloads=Object.entries(channels).map(async ([slot,asset])=>{
    const url='field/'+asset+'.jpg';
    const t=await (slot==='aggregate'||slot==='traffic'?physicalMap(loader,url):loader.loadAsync('./'+url));
    t.flipY=false;t.anisotropy=slot==='traffic'?16:8;
    if(slot!=='traffic')t.wrapS=t.wrapT=T.RepeatWrapping;
    u[slot]={value:t};
  });
  const ready=Promise.all([...downloads,sky.ready.then(()=>{u.shadowTex=sky.u.shadowTex})]);
  const pos=[],station=[],idx=[];
  function strip(f,points,w,y,key,length){
    let distance=0;
    for(let i=0;i<points.length;i++){
      const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
      const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
      if(i)distance+=Math.hypot(points[i][0]-a[0],points[i][1]-a[1]);
      const j=pos.length/3;
      for(const sign of [-1,1]){
        const x=points[i][0]-dz/len*sign*w,z=points[i][1]+dx/len*sign*w;
        pos.push(...(f?f.p(x,y,z):[x,y,z]));
        if(key<-1)station.push(x,-z,sign*w,key);
        else station.push(sign*w,key<0?distance:-z,key<0?w:length,key);
      }
      if(i)idx.push(j-2,j-1,j,j,j-1,j+1);
    }
  }
  for(const {frame,id,len,overrun} of runways)strip(frame,[[0,92],[0,-len-overrun]],shoulder,id>1?-.012:0,id,len);
  paths.forEach(({points,w},i)=>strip(null,points,w,-.054+i*.00061,-1));
  // Preserve both centre lines as taxi routes merge. The shared pavement
  // covers these ribbons wherever they cross an actual runway.
  paths.forEach(({points},i)=>strip(null,points,.756,-.03+i*.000173,-.75));
  for(const runway of runways){
    const {frame,id}=runway;
    for(const {points} of paths)for(const path of runwayLeads(runway,points)){
      strip(frame,path,.321,id>1?-.01:.002,-2-id);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('station',new T.Float32BufferAttribute(station,4));
  g.setIndex(idx);g.computeVertexNormals();
  const mesh=new T.Mesh(g,material(u));
  mesh.name='28R / 28L · intersecting runways and taxi pavement';mesh.receiveShadow=true;root.add(mesh);
  return {ready,u,update(s){
    u.time.value=s.t;
    const a=s.heading;
    u.vehicle.value.set(s.x,s.z,Math.cos(a),Math.sin(a));
    u.undercarriage.value.set(Math.exp(-.174*Math.max(0,s.y-3.2)),
      (s.gear||0)*(1-(s.collapse||0)),Math.cos(s.steer||0),Math.sin(s.steer||0));
    for(let i=0;i<3;i++){
      const wheel=s.wheels[i];
      if(wheel)u.truck.value[i].set(wheel.x,wheel.y,wheel.z,Math.min(1,wheel.load/(i===2?82000:248000)));
    }
  }};
}
