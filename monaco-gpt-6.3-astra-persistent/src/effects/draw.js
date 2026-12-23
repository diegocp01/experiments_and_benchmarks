import * as T from 'three';
import {sunDir} from '../world/lighting.js';
import {sat} from './surface.js';

const {min,max,sin,cos}=Math;

// A single indexed quad per streak or billow. All expanding and rotating
// frames use the active Three camera, including the in-car mirrors.
function sheet(root,name,capacity,attributes,vertexShader,fragmentShader,options={}){
  const geometry=new T.InstancedBufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));
  geometry.setIndex([0,1,2,2,1,3]);
  const stride=attributes.length*4;
  const stream=new T.InstancedInterleavedBuffer(new Float32Array(stride*capacity),stride).setUsage(T.DynamicDrawUsage);
  attributes.forEach((name,i)=>geometry.setAttribute(name,new T.InterleavedBufferAttribute(stream,4,4*i)));
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,transparent:true,
    depthWrite:false,side:T.DoubleSide,forceSinglePass:true,...options});
  const mesh=new T.Mesh(geometry,material);
  mesh.name=name;mesh.frustumCulled=false;mesh.visible=false;root.add(mesh);
  function commit(count){
    geometry.instanceCount=count;mesh.visible=count>0;
    if(count){
      stream.clearUpdateRanges();
      stream.addUpdateRange(0,count*stride);stream.needsUpdate=true;
    }
  }
  return {mesh,data:stream.array,commit,stride};
}

const sparksVertex=/*glsl*/`
  attribute vec4 location;
  attribute vec4 travel;
  attribute vec4 incandescent;
  varying vec2 ray;
  varying vec4 energy;
  void main(){
    vec4 a=viewMatrix*vec4(location.xyz,1.);
    vec3 drift=mat3(viewMatrix)*travel.xyz;
    vec3 axis=drift*travel.w;
    vec2 proj=axis.xy-axis.z*a.xy/min(-.10,a.z);
    float mag=length(proj);
    vec2 forward=mag<.00001?vec2(1.,0.):proj/mag;
    vec2 normal=vec2(-forward.y,forward.x);
    float width=location.w+min(.091,max(.0,-a.z)*.00142);
    float along=(.5-.5*position.x);
    a.xyz-=axis*along;
    a.xy+=width*(forward*position.x*1.7+normal*position.y*2.75);
    ray=position.xy;
    energy=incandescent;
    energy.y*=1.-smoothstep(49.,109.,-a.z);
    energy.y*=smoothstep(.08,.32,-a.z);
    gl_Position=projectionMatrix*a;
  }
`;
const sparksFragment=/*glsl*/`
  varying vec2 ray;
  varying vec4 energy;
  void main(){
    float x=ray.x,y=ray.y;
    float tail=.12+.88*smoothstep(-1.,.8,x);
    float radius=y*y/(.28+tail)+.84*pow(abs(x),8.);
    float hot=exp2(-radius*35.);
    float penumbra=exp2(-radius*5.9);
    float fade=(1.-smoothstep(.76,1.,abs(x)))*tail;
    vec3 amber=vec3(4.6,.61,.058);
    vec3 center=mix(amber,vec3(14.1,7.36,2.16),energy.x);
    vec3 light=(hot*center+penumbra*amber*.54)*energy.y*energy.z;
    gl_FragColor=vec4(light,fade);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const smokeVertex=/*glsl*/`
  attribute vec4 location;
  attribute vec4 plume;
  attribute vec4 mixData;
  varying vec2 q;
  varying vec4 gas;
  varying vec4 lighting;
  varying vec2 plane;
  void main(){
    vec4 p=viewMatrix*vec4(location.xyz,1.);
    // Project a short ellipsoid along the advecting wake. Adjacent
    // emissions then connect in profile as well as through the rear view.
    vec3 wake=mat3(viewMatrix)*vec3(sin(mixData.w),0.,cos(mixData.w));
    vec2 projection=wake.xy-wake.z*p.xy/min(-.10,p.z);
    float stretch=length(projection);
    vec2 axis=stretch<.001?vec2(1.,0.):projection/stretch;
    vec2 normalDir=vec2(-axis.y,axis.x);
    vec2 spread=position.x*axis*(location.w+min(1.05,stretch)*mixData.y)
               +position.y*normalDir*location.w;
    p.xy+=spread;
    q=position.xy;
    gas=plume;
    gas.y*=smoothstep(.08,.59,-p.z)*(1.-smoothstep(76.,161.,-p.z));
    plane=vec2(location.y+dot(viewMatrix[1].xy,spread)-mixData.x,location.w);
    vec3 sun=mat3(viewMatrix)*normalize(vec3(${sunDir.toArray().join(',')}));
    lighting=vec4(dot(axis,sun.xy),dot(normalDir,sun.xy),mixData.z,float(plume.w<-.5));
    gl_Position=projectionMatrix*p;
  }
`;
const smokeFragment=/*glsl*/`
  uniform sampler2D noiseMap;
  varying vec2 q;
  varying vec4 gas;
  varying vec4 lighting;
  varying vec2 plane;
  void main(){
    float t=gas.x,spin=gas.z;
    vec2 offset=vec2(.281,1.121)*spin;
    float cs=cos(spin+.23*t),sn=sin(spin+.23*t);
    vec2 p=mat2(cs,-sn,sn,cs)*q;
    vec4 flow=texture2D(noiseMap,p*.0068+offset+vec2(0.,-.0032*t));
    vec2 warp=p+(flow.gb-.5)*.34;
    vec4 swirl=texture2D(noiseMap,warp*.0124+offset-vec2(.0036*t,.0042*t));
    warp+=(swirl.gb-.5)*.093;
    vec4 roll=texture2D(noiseMap,warp*.026+offset+vec2(.005*t,.0022*t));
    vec4 eddy=texture2D(noiseMap,warp*.079+offset-vec2(.011*t,.004*t));
    float noise=.35*flow.a+.286*swirl.r+.226*roll.a+.138*eddy.r;
    float shape=dot(warp,warp)-1.11*(noise-.5);
    float volume=1.-smoothstep(.021,.876,shape);
    volume*=1.-smoothstep(.746,1.,dot(q,q));
    float density=volume*clamp(.34+noise*1.24,0.,1.4);
    float h=plane.x/plane.y+.47*(noise-.5);
    density*=smoothstep(-.16,.49,h);
    float silver=dot(q,lighting.xy)*.26+.17*(flow.a-.5)+.1*(roll.a-.5);
    vec3 tint=mix(vec3(.704,.746,.797),vec3(.233,.235,.238),max(0.,gas.w));
    tint=mix(tint,vec3(.496,.407,.315),lighting.w);
    tint*=mix(.263,1.,lighting.z)*(.762+silver+.31*smoothstep(.19,1.,h));
    float alpha=1.-exp2(-density*gas.y*1.45);
    gl_FragColor=vec4(tint,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const shadowVertex=/*glsl*/`
  attribute vec4 location;
  attribute vec4 shade;
  varying vec2 coord;
  varying float opacity;
  void main(){
    vec2 o=position.xy*location.w;
    vec3 p=location.xyz+vec3(o.x,dot(o,shade.yz),o.y);
    coord=position.xy;opacity=shade.x;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`;
const shadowFragment=/*glsl*/`
  varying vec2 coord;
  varying float opacity;
  void main(){
    float d=dot(coord,coord);
    gl_FragColor=vec4(.001,.001,.002,opacity*max(0.,exp2(-d*3.4)-.091));
  }
`;

// Swept carbon sheet with a curved upper skin, dark underside, narrow
// edge laminates and an uneven fracture across the inboard end.
function flake(){
  const g=new T.BufferGeometry(),positions=[],colors=[],uv=[];
  const outline=[[-.48,-.51],[.48,-.409],[.468,.361],[.378,.512],
    [-.355,.481],[-.432,.314],[-.39,.235],[-.49,.153],[-.432,.081],
    [-.513,.049],[-.464,-.031],[-.522,-.117],[-.418,-.289]];
  const center=[0,0];
  function vertex(p,side,color){
    positions.push(p[0],.43*side-.34*p[1]*p[1],p[1]);
    colors.push(color,color,color);uv.push(...p);
  }
  for(let i=0;i<outline.length;i++){
    const a=outline[i],b=outline[(i+1)%outline.length];
    vertex(a,1,.94);vertex(center,1,1.03);vertex(b,1,.97);
    vertex(b,-1,.21);vertex(center,-1,.12);vertex(a,-1,.18);
    const rim=i>4?.65:.19;
    vertex(a,1,rim);vertex(b,1,rim);vertex(a,-1,.093);
    vertex(a,-1,.093);vertex(b,1,rim);vertex(b,-1,.12);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  return g;
}

function pieces(root,body){
  const material=new T.MeshStandardMaterial({roughness:.42,metalness:.19,
    vertexColors:true,side:T.DoubleSide,flatShading:true});
  const mesh=new T.InstancedMesh(flake(),material,body.fragments.capacity+body.grains.capacity);
  mesh.name='Loose wing elements, carbon flakes and rubber';mesh.frustumCulled=false;
  mesh.visible=false;mesh.receiveShadow=true;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  root.add(mesh);
  const shadow=sheet(root,'Fragment contact shadows',body.fragments.capacity,['location','shade'],shadowVertex,shadowFragment);
  shadow.mesh.renderOrder=-3;
  const scale=new T.Vector3(),point=new T.Vector3(),m=new T.Matrix4();
  function update(eye,t,dt,range){
    let n=0,ns=0;
    for(const pool of [body.fragments,body.grains]){
      for(let i=0;i<pool.count;i++){
        const p=pool.items[i];
        if(far(p,eye,range*min(137,14+655*p.lever)))continue;
        const fade=min(1,2.3*(p.end-t));
        if(fade<=0)continue;
        point.set(p.x+p.vx*dt,p.y+p.vy*dt,p.z+p.vz*dt);
        scale.set(p.sx,p.sy,p.sz).multiplyScalar(fade);
        mesh.setMatrixAt(n,m.compose(point,p.q,scale));mesh.setColorAt(n,p.color);n++;
        if(p.rubber||p.lever<.019)continue;
        const altitude=max(0,point.y-p.ground);
        const dim=.52/(1+altitude*4.2);
        const j=ns*shadow.stride,a=shadow.data;
        const ray=altitude/max(.1,sunDir.y);
        a[j]=point.x-sunDir.x*ray;a[j+1]=p.ground+.004;a[j+2]=point.z-sunDir.z*ray;
        a[j+3]=(p.lever*1.38+altitude*.184)*fade;
        a[j+4]=dim;a[j+5]=p.dx||0;a[j+6]=p.dz||0;
        ns++;
      }
    }
    shadow.commit(ns);
    mesh.visible=n>0;mesh.count=n;
    if(n){
      mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,n*16);mesh.instanceMatrix.needsUpdate=true;
      mesh.instanceColor.clearUpdateRanges();mesh.instanceColor.addUpdateRange(0,n*3);mesh.instanceColor.needsUpdate=true;
    }
    return n;
  }
  return update;
}

function far(p,eye,range){
  const dx=p.x-eye.x,dy=p.y-eye.y,dz=p.z-eye.z;
  return dx*dx+dy*dy+dz*dz>range*range;
}

export function display(root,body,noise){
  const sparks=sheet(root,'Titanium spray',body.sparks.capacity,
    ['location','travel','incandescent'],sparksVertex,sparksFragment,{blending:T.AdditiveBlending});
  const smoke=sheet(root,'Tire smoke and street dust',body.smoke.capacity,
    ['location','plume','mixData'],smokeVertex,smokeFragment,{uniforms:{noiseMap:{value:noise}}});
  const fragments=pieces(root,body);
  sparks.mesh.renderOrder=2;smoke.mesh.renderOrder=4;
  const visible={sparks:0,smoke:0,fragments:0};
  function update(eye,t,dt,range,vx,vz){
    let n=0;
    for(let i=0;i<body.sparks.count;i++){
      const p=body.sparks.items[i];
      if(far(p,eye,109*range))continue;
      const age=t-p.born,l=sat(age/p.life);
      const heat=1-l*l;
      const j=n*sparks.stride,a=sparks.data;
      a[j]=p.x+p.vx*dt;a[j+1]=p.y+p.vy*dt;a[j+2]=p.z+p.vz*dt;
      a[j+3]=p.width;
      a[j+4]=p.vx-vx;a[j+5]=p.vy;a[j+6]=p.vz-vz;
      a[j+7]=min(age+.001,.0039+.0031*p.energy);
      a[j+8]=heat*heat;
      a[j+9]=p.energy*heat;
      a[j+10]=.82+.27*sin(270*t+p.phase)+.13*cos(113*t+p.phase);
      n++;
    }
    visible.sparks=n;sparks.commit(n);n=0;
    for(let i=0;i<body.smoke.count;i++){
      const p=body.smoke.items[i];
      if(far(p,eye,151*range))continue;
      const age=max(0,t-p.born),l=sat(age/p.life);
      const j=n*smoke.stride,a=smoke.data;
      a[j]=p.x+p.vx*dt;a[j+1]=p.y+p.vy*dt;a[j+2]=p.z+p.vz*dt;
      a[j+3]=p.size+p.growth*age**.74;
      a[j+4]=age;a[j+5]=p.density*(1-l)**1.36*(1.22-.43*l);
      a[j+6]=p.phase;a[j+7]=p.kind==='flat'?1:p.kind==='dust'?-1:0;
      a[j+8]=p.ground;a[j+9]=p.stretch;
      a[j+10]=p.tunnel?0:1;a[j+11]=p.yaw;
      n++;
    }
    visible.smoke=n;smoke.commit(n);
    visible.fragments=fragments(eye,t,dt,range);
  }
  return {update,visible};
}
