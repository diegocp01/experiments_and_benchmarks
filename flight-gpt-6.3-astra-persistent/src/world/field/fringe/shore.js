// The +Z approach is the longest visible section of the revetment. The same
// cross-section follows the shoreline in both directions around the field.
import * as T from 'three';
import {rng,sunDir,shaderEnd} from '../../../util.js';
import {boundary} from '../../airfieldLayout.js';
import {aerial} from '../../terrain.js';
import {origin,ShapeBatch,surfaceMaterial,METAL} from '../../airport/geometry.js';

const V=`
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 world,n;
varying vec2 tex;
void main(){
  n=normal;world=position;tex=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
  #include <logdepthbuf_vertex>
}`;
const light=`
uniform vec3 lightDir;
uniform float time;
${aerial}
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1013,.1439,.15617));
  q+=dot(q,q.yzx+18.19);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
  vec2 f=fract(p),b=floor(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(b),hash(b+vec2(1.,0.)),f.x),
    mix(hash(b+vec2(0.,1.)),hash(b+1.),f.x),f.y);
}
vec3 litRock(vec3 p,vec3 n,vec3 c,float occlusion){
  float wet=1.-smoothstep(-3.37,-2.64,p.y);
  vec3 eye=normalize(cameraPosition-p);
  float sun=max(0.,dot(n,lightDir));
  float hot=pow(max(0.,dot(n,normalize(lightDir+eye))),32.);
  vec3 ambient=vec3(.243,.269,.325)*(.92+n.y*.29);
  vec3 direct=vec3(1.23,.778,.527);
  c*=mix(1.,.48,wet);
  c*=(ambient+sun*direct)*occlusion;
  c+=direct*(.031+wet*.17)*hot;
  return aerial(c,p);
}
`;
const F=`
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 world,n;
varying vec2 tex;
${light}
void main(){
  #include <logdepthbuf_fragment>
  float dist=distance(cameraPosition,world);
  float albedo=noise(tex*.93);
  float mottle=noise(tex*3.45);
  float grit=hash(floor(tex*17.4));
  float near=1.-smoothstep(53.,214.,dist);
  vec3 N=normalize(n);
  vec3 c=vec3(.198,.175,.148);
  float shade=.79;
  if(tex.y<.01){
    // Mortared blocks and stained concrete cap above the stones.
    float seam=abs(fract(tex.x/4.267)-.5)*4.267;
    float joint=1.-smoothstep(.009,.039+.39*min(.34,fwidth(tex.x)),seam);
    float streak=noise(vec2(tex.x*5.,tex.y*.45));
    shade=.99-.17*joint;
    c=vec3(.38,.344,.302)*(.79+.14*albedo+.19*streak);
    c*=.71+.29*smoothstep(-.64,-.17,world.y);
  }else{
    // Coarser, irregular facets carry the lower face into the distance.
    vec2 cell=tex*vec2(1.33,1.44)+vec2(albedo,mottle)*.61;
    float block=hash(floor(cell));
    vec2 edge=abs(fract(cell)-.5);
    float line=smoothstep(.31,.5,max(edge.x,edge.y));
    shade=.59+.34*block-.25*line;
    shade*=.58+.42*smoothstep(48.,188.,dist);
    c=mix(vec3(.107,.119,.134),vec3(.303,.248,.207),block);
    N=normalize(N+vec3(albedo-.5,block-.5,mottle-.5)*.68);
  }
  c*=.61+.39*albedo+.35*mottle+.28*near*(grit-.5);
  gl_FragColor=vec4(litRock(world,N,c,shade),1.);
  ${shaderEnd}
}`;
const wash=`
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 world,n;
varying vec2 tex;
${light}
void main(){
  #include <logdepthbuf_fragment>
  float dist=distance(cameraPosition,world);
  vec2 q=tex+time*vec2(.19,.07);
  float chop=noise(q*2.81)*.54+noise(q*.63)*.46;
  float fray=noise(q*8.96+vec2(0.,time*.16));
  float surge=noise(vec2(tex.x*.173+time*.134,time*.19));
  float wall=tex.y+chop*.85+.129*sin(time*2.41+tex.x*1.04)-surge*.94;
  float lace=1.-smoothstep(.02,.97,abs(wall-1.31+fray*.23));
  float white=smoothstep(.42,.82,chop*.69+fray*.43+surge*.25);
  float mask=1.-smoothstep(.87,2.92,wall);
  float alpha=mask*(.27+lace*.42)*(.22+.91*surge)*(1.-smoothstep(420.,1140.,dist));
  if(alpha<.012)discard;
  vec3 c=mix(vec3(.019,.043,.041),vec3(.888,.819,.718),white*lace*.76);
  gl_FragColor=vec4(aerial(c,world),alpha);
  ${shaderEnd}
}`;
const stoneVertex=`
#include <common>
#include <logdepthbuf_pars_vertex>
uniform float reach;
attribute vec4 site;
attribute vec4 shape;
varying vec3 world;
varying vec3 soft;
varying vec2 shade;
void main(){
  float t=shape.z+position.y*shape.w*.34;
  vec3 p=position;
  float chip=fract(sin(dot(p,vec3(71.18,271.91,318.31))+shape.w)*5634.62);
  p*=.83+.33*chip;
  p*=vec3(shape.x,1.,shape.y);
  mat2 turn=mat2(cos(t),sin(t),-sin(t),cos(t));
  p.xz=turn*p.xz;
  soft=position;
  soft.xz=turn*(soft.xz/shape.xy);
  float scale=1.-smoothstep(reach*.62,reach,length(site.xyz-cameraPosition));
  p.y+=.27*(chip-.5);
  world=site.xyz+p*site.w*scale;
  shade=vec2(shape.w,.69+.42*p.y);
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  #include <logdepthbuf_vertex>
}`;
const stoneFragment=`
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 world;
varying vec3 soft;
varying vec2 shade;
uniform sampler2D grain;
uniform sampler2D chips;
${light}
void main(){
  #include <logdepthbuf_fragment>
  vec3 face=normalize(cross(dFdx(world),dFdy(world)));
  vec2 stone=world.xy+world.z*vec2(-.854,.629);
  vec3 pits=texture2D(grain,stone*.53).rgb;
  vec3 vein=texture2D(chips,stone*.171).rgb;
  vec3 drift=(pits*2.-1.)-vec3(0.,0.,1.);
  vec3 n=normalize(mix(face,normalize(soft),.55)+drift*.54);
  float u=shade.x;
  vec3 c=mix(vec3(.131,.139,.154),vec3(.354,.318,.271),u);
  float grit=noise(stone*6.34+world.z*2.25);
  float stain=smoothstep(.31,.54,vein.r*.87+grit*.22);
  c*=(.21+.40*grit+vein*1.12+.25*stain)*(.63+.7*pits.g);
  gl_FragColor=vec4(litRock(world,n,c,clamp(shade.y,.12,1.)),1.);
  ${shaderEnd}
}`;

function clusterGeometry(cap){
  const g=new T.InstancedBufferGeometry(),ico=new T.IcosahedronGeometry(1);
  g.setAttribute('position',ico.attributes.position);
  for(const key of ['site','shape']){
    const a=new T.InstancedBufferAttribute(new Float32Array(cap*4),4);
    g.setAttribute(key,a.setUsage(T.DynamicDrawUsage));
  }
  g.instanceCount=0;return g;
}

// Convert the traced boundary into a continuous ribbon. Mitered corners keep
// the waterline closed even where utility roads turn sharply toward the bay.
function ribbon(parent,uniforms){
  const vectors=boundary.map(([x,z],j)=>{
    const [xx,zz]=boundary[(j+1)%boundary.length],d=Math.hypot(xx-x,zz-z);
    return [(z-zz)/d,(xx-x)/d,d];
  });
  const joins=vectors.map(([x,y],j)=>{
    const [a,b]=vectors[(j+vectors.length-1)%vectors.length];
    const k=Math.max(.63,1+x*a+y*b);
    return [(x+a)/k,(y+b)/k];
  });
  const sections=[
    [[-.52,-.051,-1.39],[.207,-.047,-.69],[.417,-.241,-.36],[.458,-.66,0]],
    [[.448,-.61,.012],[2.62,-1.98,2.51],[5.33,-3.87,5.79]],
    [[3.62,-3.449,-.94],[8.63,-3.471,4.07]]
  ];
  const rev=new ShapeBatch(),sea=new ShapeBatch(),clusters=[];
  const random=rng(258178);
  let distance=0;
  for(let j=0;j<boundary.length;j++){
    if(j>38&&j<50)continue; // The western edge meets land.
    const [x,z]=boundary[j],next=(j+1)%boundary.length;
    const [nx,nz,d]=vectors[j],right=joins[j],left=joins[next];
    const at=(s,o,y)=>{
      const t=s/d;
      return [x+nz*s+o*(right[0]*(1-t)+left[0]*t),y,z-nx*s+o*(right[1]*(1-t)+left[1]*t)];
    };
    const segments=Math.ceil(d/32);
    for(let q=0;q<segments;q++){
      const start=d*q/segments,end=d*(q+1)/segments;
      for(const profile of sections){
        const b=profile===sections[2]?sea:rev;
        for(let i=1;i<profile.length;i++){
          const [off,y,v]=profile[i-1],[off2,y2,v2]=profile[i];
          b.quad(at(start,off2,y2),at(end,off2,y2),at(end,off,y),at(start,off,y),0xffffff,0,
            [distance+start,v2,end-start,v-v2]);
        }
      }
      const seed=Math.floor(random()*1e7);
      const center=new T.Vector3(...at((start+end)/2,2.52,-1.97));
      clusters.push({center,start,end,at,seed});
    }
    distance+=d;
  }
  function make(data,frag,name,translucent=false){
    const geo=data.geometry();geo.deleteAttribute('coating');
    const surf=new T.Mesh(geo,new T.ShaderMaterial({uniforms,vertexShader:V,fragmentShader:frag,
      transparent:translucent,depthWrite:!translucent,side:T.FrontSide}));
    surf.name=name;parent.add(surf);return surf;
  }
  return {clusters,wall:make(rev,F,'Concrete cap and sloped revetment'),wash:make(sea,wash,'Broken waterline',true)};
}

function stones(cluster){
  const {start,end,at}=cluster,r=rng(cluster.seed),data=[];
  for(let row=0;row<7;row++){
    for(let s=start+r()*.47;s<end;s+=.493+r()*.395){
      const across=.61+row*.711+(r()-.5)*.36;
      const size=.234+r()*.329;
      const height=-.653-(across-.46)*.66-.027+(r()-.53)*.24;
      data.push(...at(s,across,height),size,.78+r()*.72,.72+r()*.68,r()*6.28,r());
    }
  }
  return cluster.blocks=new Float32Array(data);
}

function deckHardware(parent){
  const b=new ShapeBatch(),f=origin;
  // Short access lane along the crest between the chevrons and revetment.
  b.box(f,-141,-.082,98.21,681,.056,7.83,0x625e54);
  for(const k of [-1,1])b.box(f,-141,-.048,98.21+k*3.4,680,.012,.118,0xd6d1ba);
  for(let x=-478;x<195;x+=7.51)b.box(f,x,-.045,98.21,2.68,.014,.105,0xd5c694);
  for(const x of [0,-228.6]){
    b.box(f,x,-.252,104.52,3.33,.4,3.82,0x918b7f);
    for(const d of [-1,1]){
      b.box(f,x+d*1.41,.015,104.39,.31,.125,3.96,0xdebf78);
      for(let i=0;i<3;i++)b.box(f,x+d*1.41,.084,103.21+i*1.14,.32,.021,.51,0x402f23);
      b.box(f,x+d*1.82,.067,104.95,.27,.233,1.93,0xa39883,METAL);
    }
  }
  for(const [start,end] of [[-486,-298],[-161,-69],[66,199]]){
    const length=end-start,n=Math.round(length/4.04);
    for(let i=0;i<=n;i++){
      const x=start+length*i/n;
      b.box(f,x,.457,103.94,.071,1.095,.084,0x726d62,METAL);
      b.box(f,x,.927,103.94,.077,.117,.09,0xc9b58e,METAL);
    }
    for(const y of [.31,.62,.914])b.box(f,(start+end)/2,y,103.94,length,.04,.04,0x8a8779,METAL);
    for(let x=start+9;x<end;x+=45.7){
      b.box(f,x,.38,104,.69,.467,.069,0xd1cdb6);
      b.box(f,x,.475,104.04,.649,.175,.017,0xab3825);
      for(let i=0;i<3;i++)b.box(f,x,.22+i*.048,104.04,.5-i*.07,.016,.015,0x231d1b);
    }
  }
  return b.build(parent,surfaceMaterial(),'Approach deck access and guardrails');
}

export function shoreline(parent){
  const uniforms={time:{value:0},lightDir:{value:sunDir},reach:{value:231},
    grain:{value:null},chips:{value:null}};
  function surface(u){
    uniforms.grain.value=u.stoneNorm.value;
    uniforms.chips.value=u.coarse.value;
  }
  const {clusters,wall,wash}=ribbon(parent,uniforms);
  const hardware=deckHardware(parent);
  const geo=clusterGeometry(3360),{site,shape}=geo.attributes;
  const boulders=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms,vertexShader:stoneVertex,fragmentShader:stoneFragment
  }));
  boulders.name='Weathered armour stone';boulders.frustumCulled=false;parent.add(boulders);
  const sphere=new T.Sphere(new T.Vector3(),20);
  const active=[],resident=[];
  function update(s,camera,frustum,zoom){
    uniforms.time.value=s.t;
    const origin=camera.position;
    const reach=uniforms.reach.value=Math.min(434,231*zoom);
    hardware.visible=Math.hypot(origin.x+135,origin.z-106)<Math.max(1340,970*zoom);
    wall.visible=origin.z<5210*zoom;
    wash.visible=origin.z<1550;
    active.length=0;
    if(origin.y<reach+20&&origin.z<reach+140)for(const group of clusters){
      const d=group.center.distanceTo(origin);
      if(d>reach+20)continue;
      sphere.center.copy(group.center);
      if(!frustum.intersectsSphere(sphere))continue;
      group.range=d;active.push(group);
    }
    let limit=active.length,total=0;
    if(limit>9)active.sort((a,b)=>a.range-b.range);
    let changed=false;
    for(let i=0;i<limit;i++){
      const group=active[i];
      const data=group.blocks||stones(group);
      if(total+data.length/8>site.count){
        uniforms.reach.value=Math.max(96,group.range-19);
        limit=i;break;
      }
      total+=data.length/8;
      if(resident[i]!==group)changed=true;
      resident[i]=group;
    }
    changed=changed||resident.length!==limit;
    resident.length=limit;
    boulders.visible=limit>0;
    if(!changed)return;
    let n=0;
    for(const group of resident){
      const data=group.blocks;
      for(let i=0;i<data.length;i+=8){
        site.setXYZW(n,data[i],data[i+1],data[i+2],data[i+3]);
        shape.setXYZW(n,data[i+4],data[i+5],data[i+6],data[i+7]);
        n++;
      }
    }
    boulders.visible=n>0;geo.instanceCount=n;
    if(n)site.needsUpdate=shape.needsUpdate=true;
  }
  return {update,surface,clusters:clusters.length};
}
