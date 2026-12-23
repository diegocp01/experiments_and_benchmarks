import * as T from 'three';
import {project,rail,sat} from './surface.js';

const {min,max,abs,sin,cos}=Math;
const capacity=12288,stride=8;
const vertex=/*glsl*/`
  attribute vec4 tread;
  attribute float wall;
  uniform float clock;
  varying vec4 mark;
  varying float vertical;
  void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    mark=tread;
    mark.z*=1.-smoothstep(68.,161.,-p.z);
    mark.z*=1.-smoothstep(149.,211.,clock-tread.w);
    vertical=wall;
    gl_Position=projectionMatrix*p;
  }
`;
const fragment=/*glsl*/`
  uniform sampler2D noiseMap;
  varying vec4 mark;
  varying float vertical;
  void main(){
    // The long grooves are deposited in the rolling frame. The torn edges
    // and broken transfer from rough aggregate stay fixed on the surface.
    vec2 p=mark.xy;
    vec4 grit=texture2D(noiseMap,p*vec2(.148,.178));
    vec4 tear=texture2D(noiseMap,p*vec2(.035,.023));
    float q=p.x+.069*(tear.a-.5)+.033*(grit.r-.5);
    float fade=smoothstep(0.,.145,min(q,1.-q));
    vec4 band=texture2D(noiseMap,vec2(p.x*.246+tear.b*.0019,p.y*.00071));
    float striation=.42+.58*band.r+.31*band.a;
    float load=clamp(.42+.52*grit.a+.37*tear.r,0.,1.);
    float rubber=fade*load*striation;
    float scrape=smoothstep(.21,.53,band.g+grit.r*.12-.045);
    rubber*=mix(1.,scrape*(.88+.25*tear.a),vertical);
    vec3 charred=mix(vec3(.0042,.0043,.0051),vec3(.0056,.0059,.0063),vertical);
    gl_FragColor=vec4(charred,clamp(mark.z*rubber,0.,.87));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function edge(){return {l:{},r:{},t:-10,s:0,alpha:0};}

export function rubber(root,noise){
  const geometry=new T.BufferGeometry(),index=new Uint16Array(capacity*6);
  const stream=new T.InterleavedBuffer(new Float32Array(capacity*4*stride),stride).setUsage(T.DynamicDrawUsage);
  for(let n=0;n<capacity;n++){
    const v=n*4,j=n*6;
    index[j]=v;index[j+1]=v+1;index[j+2]=v+2;index[j+3]=v+1;index[j+4]=v+3;index[j+5]=v+2;
  }
  geometry.setIndex(new T.BufferAttribute(index,1));geometry.setDrawRange(0,0);
  for(const [name,size,start] of [['position',3,0],['tread',4,3],['wall',1,7]]){
    geometry.setAttribute(name,new T.InterleavedBufferAttribute(stream,size,start));
  }
  const uniforms={clock:{value:0},noiseMap:{value:noise}};
  const material=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    side:T.DoubleSide,forceSinglePass:true});
  const mesh=new T.Mesh(geometry,material);
  mesh.name='Rubber transfer · pavement and guardrails';
  mesh.frustumCulled=false;mesh.renderOrder=-5;mesh.visible=false;
  root.add(mesh);
  const previous=Array.from({length:22*4},edge),barriers=Array.from({length:22*2},edge);
  const work=edge(),slope={};
  let count=0,written=0,uploaded=0,roadCount=0,wallCount=0;
  function vertexAt(i,p,u,s,strength,t,wall){
    const a=stream.array;
    a[i]=p.x;a[i+1]=p.y;a[i+2]=p.z;
    a[i+3]=u;a[i+4]=s;a[i+5]=strength;a[i+6]=t;a[i+7]=wall;
  }
  function imprint(left,right,wall,t){
    const k=written%capacity*stride*4;
    vertexAt(k,left.l,0,left.s,left.alpha,t,wall);
    vertexAt(k+stride,left.r,1,left.s,left.alpha,t,wall);
    vertexAt(k+stride*2,right.l,0,right.s,right.alpha,t,wall);
    vertexAt(k+stride*3,right.r,1,right.s,right.alpha,t,wall);
    written++;
    count=min(written,capacity);
    if(wall)wallCount++;else roadCount++;
  }
  function surface(p,x,z,s){
    p.x=x;p.z=z;p.s=s;
    p.y=project(slope,s,x,z).ground+.013;
  }
  function wheel(c,i,w,r,pos,t,amount,dt){
    const id=c.id*4+i,prev=previous[id];
    const joined=t-prev.t<dt*1.6&&abs(pos.s-prev.s)<3.4;
    if(!joined&&amount<.009)return;
    const front=i<2,half=(front?.128:.158)*(.92+.08*sat(w.load/3000));
    const sa=sin(w.steer),ca=cos(w.steer);
    const x=-(r.ax*sa+r.az*ca)*half,z=(r.ax*ca-r.az*sa)*half;
    surface(work.l,pos.x-x,pos.z-z,pos.s);
    surface(work.r,pos.x+x,pos.z+z,pos.s);
    work.s=pos.s;work.t=t;work.alpha=amount;
    if(!joined){
      // Start under the trailing half of the contact patch, with a feather.
      const run=max(.064,min(.24,c.v*dt*.5));
      surface(prev.l,pos.x-x-run*r.ax,pos.z-z-run*r.az,pos.s-run);
      surface(prev.r,pos.x+x-run*r.ax,pos.z+z-run*r.az,pos.s-run);
      prev.s=pos.s-run;prev.alpha=.06*amount;
    }
    if(!joined||abs(pos.s-prev.s)>.022)imprint(prev,work,0,t);
    swap(prev,work);
    if(amount<.009)prev.t=-10;
  }
  function scuff(c,side,t,impact,dt,s=c.s){
    const i=c.id*2+(side>0?1:0),prev=barriers[i];
    const fwd=side*sin(c.yaw)>=0?1.7:-1.7;
    const mid=s+fwd*cos(c.yaw)-.8*side*sin(c.yaw);
    const load=sat(.38+impact*.088+c.v*.007);
    const h=.327+.021*sin(mid*1.97)+.022*sin(mid*3.48)+c.ride;
    const half=.079+.072*load;
    let from=prev.s;
    if(t-prev.t>dt*3.5||mid-from<0||mid-from>3.85){
      from=mid-.31-min(.77,c.v*.014);
      rail(prev.l,from,side,h-half*.66);rail(prev.r,from,side,h+half*.66);
      prev.alpha=.16*load;prev.s=from;
    }
    // Follow every rail chord, even in a long high-speed scrape.
    while(mid-from>.008){
      const to=min(mid,Math.floor(from+.00001)+1);
      work.alpha=load;work.t=t;work.s=to;
      rail(work.l,to,side,h-half);rail(work.r,to,side,h+half);
      imprint(prev,work,1,t);
      swap(prev,work);from=to;
    }
  }
  function swap(prev,work){
    const left=prev.l,right=prev.r;
    prev.l=work.l;prev.r=work.r;prev.t=work.t;prev.alpha=work.alpha;prev.s=work.s;
    work.l=left;work.r=right;
    return prev;
  }
  function update(time){
    uniforms.clock.value=time;
    mesh.visible=count>0;
    if(written===uploaded)return;
    const start=uploaded%capacity;
    const span=written-uploaded;
    const first=min(span,capacity-start);
    stream.clearUpdateRanges();
    const size=stride*4;
    stream.addUpdateRange(start*size,first*size);
    if(span>first)stream.addUpdateRange(0,min(capacity,span-first)*size);
    geometry.setDrawRange(0,count*6);
    stream.needsUpdate=true;
    uploaded=written;
  }
  function reset(){
    count=written=uploaded=roadCount=wallCount=0;
    mesh.visible=false;geometry.setDrawRange(0,0);
    for(const p of previous)p.t=-10;
    for(const p of barriers)p.t=-10;
  }
  // Track marks are much longer-lived than airborne fragments. Checkpoints
  // share the immutable prefix. Store only new quads in emission order, even
  // when a recording crosses the end of the circular GPU stream.
  function checkpoint(parent,time){
    const size=4*stride;
    const begin=max(0,written-capacity,parent?.written||0);
    const data=new Float32Array((written-begin)*size);
    const split=min(written-begin,capacity-begin%capacity);
    const src=(begin%capacity)*size;
    data.set(stream.array.subarray(src,src+split*size));
    if(split<written-begin)data.set(stream.array.subarray(0,(written-begin-split)*size),split*size);
    const edges=arr=>{
      const out=[];
      for(let i=0;i<arr.length;i++){
        const x=arr[i];
        if(x.t>time-.1)out.push([i,{...x,l:{...x.l},r:{...x.r}}]);
      }
      return out;
    };
    return {data,begin,written,roadCount,wallCount,parent,tires:edges(previous),walls:edges(barriers)};
  }
  function restore(snap){
    reset();
    const size=4*stride;
    written=snap.written;count=min(written,capacity);
    roadCount=snap.roadCount;wallCount=snap.wallCount;
    const first=written-count;
    for(let q=snap;q&&q.written>first;q=q.parent){
      const start=max(first,q.begin),offset=(start-q.begin)*size;
      const split=min(q.written-start,capacity-start%capacity);
      stream.array.set(q.data.subarray(offset,offset+split*size),(start%capacity)*size);
      if(start+split<q.written)stream.array.set(q.data.subarray(offset+split*size),0);
    }
    for(const [i,x] of snap.tires)previous[i]={...x,l:{...x.l},r:{...x.r}};
    for(const [i,x] of snap.walls)barriers[i]={...x,l:{...x.l},r:{...x.r}};
  }
  return {mesh,wheel,scuff,update,reset,previous,checkpoint,restore,
    get count(){return count},get tires(){return roadCount},get scuffs(){return wallCount}};
}
