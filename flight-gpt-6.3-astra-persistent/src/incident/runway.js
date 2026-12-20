import {viewDepth} from '../render/depth.js';
import * as T from 'three';
import {rng,smooth,sunDir,shaderEnd} from '../util.js';

const volumeVertex=`
attribute vec4 shape;
attribute vec4 parcel;
varying vec3 vWorld;
flat varying vec4 body;
flat varying vec4 size;
void main(){
  body=parcel;size=shape;
  vWorld=parcel.xyz+position*shape.xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
}`;
const volumeFragment=`
uniform highp sampler3D noiseTex;
uniform sampler2D terrainDepth;
uniform vec2 dims;
uniform float logFar;
${viewDepth}
uniform vec3 sun;
uniform vec3 wind;
varying vec3 vWorld;
flat varying vec4 body;
flat varying vec4 size;

float noise3(vec3 p){return textureLod(noiseTex,p,0.).r;}
float jitter(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
  vec2 uv=gl_FragCoord.xy*dims;
  vec3 ray=normalize(vWorld-cameraPosition);
  vec3 q=(cameraPosition-body.xyz)/size.xyz;
  vec3 d=ray/size.xyz;
  float a=dot(d,d), b=dot(q,d), c=dot(q,q)-1.;
  float det=b*b-a*c;
  if(det<=.0)discard;
  float entry=max(0.,(-b-sqrt(det))/a);
  float end=(-b+sqrt(det))/a;
  float stop=(metres(texture2D(terrainDepth,uv).r))/max(.01,-(mat3(viewMatrix)*ray).z);
  end=min(end,stop);
  if(end<=entry)discard;
  bool gravel=body.w<0.;
  float t=abs(body.w);
  float s=(end-entry)/13.;
  float optical=0.,lightness=0.;
  vec3 flow=wind*.46*t+vec3(.3*t,.65*t+.21*t*t,-.14*t);
  float offset=jitter(gl_FragCoord.xy);
  vec3 localLight=normalize(sun/size.xyz);
  for(int k=0;k<13;k++){
    float dist=entry+s*(float(k)+offset);
    vec3 p=q+d*dist;
    vec3 w=body.xyz+p*size.xyz;
    // Sampling coordinates advect in world space and expand inside the
    // eddy. Adjacent parcels share a continuous velocity field.
    vec3 j=(w-flow)*vec3(.274,.369,.188)-p*.089;
    float large=noise3(j);
    float curl=noise3(j*2.69+.214*large+vec3(t*.368,-t*.261,.0));
    float fine=noise3(j*5.49+curl*.223);
    float billow=large*.457+curl*.322+fine*.221;
    float profile=1.-dot(p,p);
    float mass=max(0.,profile-.35+(billow-.5)*2.88)*smoothstep(.0,.43,profile);
    // Drag against the ground slows the lower, cooler edge of each puff.
    float floorLight=smoothstep(.0,.685,w.y);
    if(!gravel)mass*=smoothstep(-.024,.106,w.y);
    float energy=mass*s;
    optical+=energy;
    lightness+=energy*clamp(.369+.229*floorLight+.35*dot(p,localLight)+.187*p.y+.69*(.49-billow),.06,1.);
  }
  if(optical<=.0001)discard;
  float alpha=1.-exp(-optical*size.w);
  float forward=pow(max(0.,dot(ray,sun)),3.);
  vec3 shade=gravel?vec3(.093,.069,.06):vec3(.068,.076,.096);
  vec3 bright=gravel?vec3(.66,.408,.195):vec3(.963,.797,.665);
  vec3 col=mix(shade,bright,lightness/optical);
  col+=forward*vec3(.32,.157,.048);
  gl_FragColor=vec4(alpha*col,alpha);
}`;

function volumePass(sky){
  const limit=144;
  const group=new T.Scene(),copy=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const g=new T.InstancedBufferGeometry(),box=new T.BoxGeometry(2,2,2);
  g.setAttribute('position',box.getAttribute('position'));g.setIndex(box.index);
  const data=new T.InstancedBufferAttribute(new Float32Array(limit*4),4).setUsage(T.DynamicDrawUsage);
  const radii=data.clone();
  g.setAttribute('parcel',data);g.setAttribute('shape',radii);
  const u={wind:{value:new T.Vector3()},sun:{value:sunDir},dims:{value:new T.Vector2()},
    terrainDepth:{value:null},noiseTex:{value:null},logFar:{value:0}};
  const puffs=new T.Mesh(g,new T.ShaderMaterial({
    side:T.BackSide,transparent:true,depthTest:false,depthWrite:false,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    uniforms:u,vertexShader:volumeVertex,fragmentShader:volumeFragment
  }));
  puffs.frustumCulled=false;group.add(puffs);
  const scratch=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false});
  const input={value:null};
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{inputMap:input},depthWrite:false,depthTest:false,
    vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'uniform sampler2D inputMap;varying vec2 st;void main(){gl_FragColor=texture2D(inputMap,st);}'
  }));
  copy.add(quad);
  let n=0;
  function push(x,y,z,r,h,len,amount,t,gravel=false){
    if(n===limit||amount<.002)return;
    data.setXYZW(n,x,y,z,(gravel?-1:1)*Math.max(t,.0001));
    radii.setXYZW(n,r,h,len,amount);n++;
  }
  function tires(s){
    for(const [i,axle] of s.wheels.entries())for(const event of axle.touchLog){
      const age=s.t-event.t;
      if(age>2.63||event.slipSpeed<4.9)continue;
      for(let k=0;k<event.trace.length;k++){
        const m=event.trace[k],t=s.t-m.t;
        if(t<.001||t>2.2||m.heat<.02||m.t-event.t>.26)continue;
        const main=i!==2;
        const spread=1-Math.exp(-t*2.08);
        const overflow=1-Math.exp(-t*6.11);
        const scale=main?1:.65;
        const r=scale*(.213+1.129*spread+.46*t);
        const weight=main?1.084:.26;
        // Sample spacing is measured in seconds. The length of the smoke
        // envelope follows distance covered in one telemetry interval.
        const speed=Math.hypot(event.vx,event.vz);
        const length=.024*speed+1.196*r;
        const heat=weight*Math.pow(m.heat,.63)*smooth(.001,.029,t);
        const strength=heat*Math.exp(-1.32*t)*(1-smooth(1.13,2.2,t))/(.376+1.18*r);
        const lateral=i===0?-1:i===1?1:0;
        const angle=m.heading;
        for(const side of [-1,1]){
          // Separate contact sources behind the two actual treads. Drag
          // quickly transfers their forward momentum to the surrounding air.
          const phase=event.t*.87+i*2.346+side*1.031+k*3.483;
          const drift=.052*overflow*(1.+.093*Math.sin(phase));
          const offset=side*(main?.337:.21);
          const cross=(lateral*.444+side*.249+.159*Math.sin(phase*2.243))*spread;
          const x=m.x+offset*Math.cos(angle)+event.vx*drift+s.wind.x*t*.59+cross;
          const y=m.y+.068+scale*(.561*spread+.322*t+.223*Math.sin(phase)*overflow);
          const z=m.z+offset*Math.sin(angle)+event.vz*drift+s.wind.z*t*.46+.23*spread*Math.sin(phase+t*4.09);
          const height=(r*.941+.131)*(1.+.174*Math.cos(phase*1.41));
          push(x,y,z,r,height,length,strength,t);
        }
      }
    }
  }
  function skid(s){
    if(!s.impact||s.impactMode==='water')return;
    const elapsed=s.t-s.impact.t,soil=s.impactMode==='runoff'||(s.scrapes?.length&&!s.scrapes.some(p=>p.paved));
    const h=s.heading,ch=Math.cos(h),sh=Math.sin(h);
    const onset=soil?0:.12;
    if(elapsed<onset)return;
    const last=Math.floor((elapsed-onset)/.058);
    for(let j=last;j>=Math.max(0,last-39);j--){
      const t=elapsed-(j*.058+onset);
      if(t<0||t>2.32)continue;
      const speed=Math.min(s.impact.speed,s.groundSpeed+t*(soil?3.65:5.3));
      const load=(1-smooth(.16,2.32,t))*smooth(4,39,speed)*smooth(.001,.083,t);
      if(load<.003)continue;
      for(let side of [-1,1]){
        const offset=soil?side*3.8:side*5.91,k=soil?1.8:-4.16;
        const width=(soil?.621:.554)+(soil?1.37:1.87)*t;
        const x=s.x+ch*offset-sh*k-s.vx*t+s.wind.x*.51*t+Math.cos(1.17*j)*t*.67;
        const z=s.z+sh*offset+ch*k-s.vz*t+s.wind.z*.4*t+Math.sin(.97*j)*t;
        const intensity=load*(.71+.24*Math.sin(j*1.43+side));
        push(x,s.surfaceHeight+width*.51,z,width*1.33,width*.87,width+2.43,intensity/(.7+width*1.3),t,soil);
      }
    }
  }
  let warm=false;
  function render(renderer,base,source,cam,s,view){
    n=0;
    if(view==='chase'||view==='cinematic'){
      if(s.impactMode!=='water')tires(s);
      skid(s);
    }
    if(!n&&warm)return base;
    if(!warm&&view!=='chase')return base;
    const prewarm=!warm&&!n;
    if(prewarm)push(0,-30,0,.01,.01,.01,.01,.01);
    let target=base;
    if(base===source){
      scratch.setSize(source.width,source.height);
      input.value=base.texture;
      renderer.setRenderTarget(scratch);renderer.render(copy,camera);target=scratch;
    }
    g.instanceCount=n;data.needsUpdate=true;radii.needsUpdate=true;
    u.noiseTex.value=sky.u.furrows.value;u.logFar.value=Math.log2(cam.far+1);
    u.terrainDepth.value=source.depthTexture;u.dims.value.set(1/source.width,1/source.height);
    u.wind.value.set(s.wind.x,0,s.wind.z);
    const prior=renderer.autoClear;
    renderer.autoClear=false;
    renderer.setRenderTarget(target);renderer.render(group,cam);
    renderer.autoClear=prior;warm=true;
    if(prewarm)n=0;
    return target;
  }
  return {render,get count(){return n}};
}

function rubber(scene){
  const limit=4096,geo=new T.BufferGeometry();
  const p=new T.BufferAttribute(new Float32Array(limit*3),3).setUsage(T.DynamicDrawUsage);
  const info=new T.BufferAttribute(new Float32Array(limit*3),3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',p);geo.setAttribute('mark',info);
  const m=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec3 mark;
      varying vec3 skid;
      void main(){
        skid=mark;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec3 skid;
      float grain(vec2 v){
        vec3 h=fract(v.xyx*vec3(.1031,.1030,.0973));
        h+=dot(h,h.yzx+31.32);
        return fract((h.x+h.y)*h.z);
      }
      void main(){
        #include <logdepthbuf_fragment>
        float u=skid.x;
        float limit=1.-smoothstep(.046,.29,fwidth(u));
        float rough=grain(floor(skid.xy*vec2(13.,17.)));
        float rasp=mix(.886,.728+.322*rough,limit);
        // Four grooves at the same lateral fractions as aircraft/wheels.js.
        float track=abs(u)*.788;
        float cut=min(abs(track-.16),abs(track-.482));
        float rib=1.-.68*limit*(1.-smoothstep(.024,.052,cut));
        float footprint=1.-smoothstep(.776,.981,abs(u)+.066*(rough-.5));
        float leading=smoothstep(.0,.18,skid.y-.146*u*u+.035*(rough-.5));
        float alpha=clamp(skid.z*rasp*footprint*rib*leading,0.,.916);
        if(alpha<.002)discard;
        gl_FragColor=vec4(.008,.008,.01,alpha);
        ${shaderEnd}
      }`
  });
  m.forceSinglePass=true;
  const surface=new T.Mesh(geo,m);
  surface.name='Spin-up transfer marks';surface.frustumCulled=false;surface.renderOrder=8;scene.add(surface);
  return {surface,update(s){
    let n=0;
    if(s.impactMode!=='water')for(const [index,w] of s.wheels.entries()){
      const main=index!==2;
      const width=main?.189:.102,track=main?.337:.21;
      for(const event of w.touchLog)for(const side of [-1,1]){
        if(Math.abs(event.z-s.z)>320||event.slipSpeed<6.2)continue;
        // Interpolate between thermal samples at their true ground positions.
        // Bridge the last <25 ms with the current axle, only while it is loaded.
        const last=event.trace.at(-1);
        const live=w.contact&&event===w.lastTouchPose&&last&&s.t-last.t>.0001&&s.t-event.t<.514;
        const count=event.trace.length+(live?1:0);
        for(let k=1;k<count&&n+6<=limit;k++){
          const a=event.trace[k-1],b=event.trace[k]||w;
          if(a.heat<.004&&(!b.heat||b.heat<.004))continue;
          for(const which of [0,1,2,1,3,2]){
            const mark=which>1?b:a;
            const u=which%2?1:-1;
            const heat=mark.heat??Math.min(1,Math.abs(w.slip)/63*Math.min(1,w.load/(main?149000:41000)));
            // A future steering input must never rotate an existing mark.
            const heading=main?(mark.heading??s.heading):Math.atan2(event.vx,-event.vz);
            const load=Math.min(1,mark.load/(main?237000:78000));
            const dist=side*track+u*width*(.86+.14*load);
            const travelled=Math.hypot(mark.x-event.x,mark.z-event.z);
            p.setXYZ(n,mark.x+Math.cos(heading)*dist,Math.max(.0009,mark.y+.0009),mark.z+Math.sin(heading)*dist);
            info.setXYZ(n,u,travelled,(main?1:.54)*smooth(.043,.736,Math.sqrt(heat)));
            n++;
          }
        }
      }
    }
    geo.setDrawRange(0,n);
    if(n){p.needsUpdate=info.needsUpdate=true}
    surface.visible=n>0;
  }};
}

function sparks(scene){
  const rand=rng(366);
  const particles=Array.from({length:485},()=>[rand(),rand(),rand(),rand(),rand(),rand()]);
  const g=new T.BufferGeometry();
  const p=new T.BufferAttribute(new Float32Array(particles.length*6),3).setUsage(T.DynamicDrawUsage);
  const col=p.clone();g.setAttribute('position',p);g.setAttribute('color',col);
  const lines=new T.LineSegments(g,new T.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false}));
  lines.frustumCulled=false;lines.name='Hot metal · pavement scrape';lines.renderOrder=11;scene.add(lines);
  return {lines,update(s){
    const active=s.impactMode==='collapse'&&s.groundSpeed>4.&&s.scrapes?.length>0;
    lines.visible=active;
    if(!active)return;
    const elapsed=s.t-s.impact.t,heat=smooth(4,55,s.groundSpeed);
    let n=0;
    for(const [r,a,j,f,b,m] of particles){
      const age=(elapsed+r*.87)%.87;
      if(age>=elapsed||age>f*.54+.071)continue;
      // The sole source of hot debris is loaded metal sliding on pavement.
      // In a one-sided collapse that contact is initially just one nacelle.
      const origin=s.scrapes[Math.min(s.scrapes.length-1,Math.floor(m*s.scrapes.length))];
      if(!origin?.paved)continue;
      const {x,y,z}=origin;
      const drift=(a-.5)*18,vy=.16+3.76*j*j;
      const slip=.28+.66*b;
      const vx=drift*Math.cos(s.heading)-s.vx*slip;
      const vz=drift*Math.sin(s.heading)-s.vz*slip;
      const brightness=heat*smooth(0,110000,origin.load)*(1.-smooth(.013,.129+.46*f,age))*(3.5+8.04*j);
      for(let i=0;i<2;i++){
        const t=Math.max(.0,age-i*.009);
        let height=vy*t-9.81*t*t*.5;
        if(height<0)height=Math.abs(height)*.169;
        p.setXYZ(n,x+t*vx,y+.031+height,z+t*vz);
        col.setXYZ(n,brightness*(i?.17:1),brightness*(i?.017:.14+.39*f),brightness*.034*b);n++;
      }
    }
    p.needsUpdate=col.needsUpdate=true;g.setDrawRange(0,n);
  }};
}
export function runwayEffects(scene,sky){
  const aerosol=volumePass(sky),traces=rubber(scene),metal=sparks(scene);
  return {aerosol,traces,metal,update(s){traces.update(s);metal.update(s)}};
}

