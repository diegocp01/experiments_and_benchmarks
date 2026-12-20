import * as T from 'three';
import {Frame,axis,origin,LAMP,METAL} from './airport/geometry.js';
import {aerial} from './terrain.js';
import {shaderEnd,sunDir,mix} from '../util.js';

// Long spans on the south side of the high bridge. The five western
// footings follow the orthophoto, the distant reaches are interpolated.
// Heights and crossarms are visual reconstructions.
export const towers=[
 [-3571,7844,47],[-3228,8164,51],[-2855,8443,51],[-2468,8682,45],
 [-2077,8903,47],[-1661,9109,49],[-1258,9254,52],[-837,9364,52],[-359,9474,52],
 [197,9607,60],[685,9726,84],[1280,9867,99],[1872,10002,94],[2464,10154,66],
 [2867,10476,57],[3271,10818,57],[3675,11163,57],[4079,11504,57],
 [4483,11845,57],[4887,12187,57],[5291,12528,57],[5695,12870,57],
 [6099,13212,57],[6503,13553,57],[6907,13896,57],[7311,14238,57],
 [7715,14579,57],[8119,14920,57],[8523,15263,53],[8927,15603,51]
];

// The steel sections and conductors are much smaller than a pixel in the
// passenger view. Integrate their projected width in screen space while
// keeping the endpoints, sag, depth and shadow in world coordinates.
function steelwork(parent){
  const positions=[],ends=[],attributes=[],indices=[];
  function add(a,b,w,reflectance){
    const start=positions.length/3;
    for(let i=0;i<4;i++){
      positions.push(...(i<2?a:b));ends.push(...(i<2?b:a));
      attributes.push(w,i===1||i===2?1:-1,reflectance);
    }
    indices.push(start,start+1,start+2,start+2,start+1,start+3);
  }
  function finish(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('to',new T.Float32BufferAttribute(ends,3));
    g.setAttribute('steel',new T.Float32BufferAttribute(attributes,3));
    g.setIndex(indices);
    const resolution={value:new T.Vector2()};
    const material=new T.ShaderMaterial({
      uniforms:{resolution,lightDir:{value:sunDir}},transparent:true,depthWrite:false,side:T.DoubleSide,
      vertexShader:`
        #include <common>
        #include <logdepthbuf_pars_vertex>
        uniform vec2 resolution;
        uniform vec3 lightDir;
        attribute vec3 to;
        attribute vec3 steel;
        varying vec3 tint;
        varying vec2 coverage;
        ${aerial}
        void main(){
          vec4 p=projectionMatrix*viewMatrix*vec4(position,1.);
          vec4 q=projectionMatrix*viewMatrix*vec4(to,1.);
          vec2 delta=(q.xy*p.w-p.xy*q.w)*resolution;
          vec2 up=normalize(vec2(-delta.y,delta.x)+vec2(.00001));
          float width=steel.x*projectionMatrix[1][1]*resolution.y/(2.*max(.1,p.w));
          float radius=width*.5+.62;
          p.xy+=up*steel.y*radius*2.*p.w/resolution;
          coverage=vec2(radius,steel.y*sign(dot(to-position,vec3(1.,.578,.674)))*radius);
          tint=aerial(vec3(.82,.792,.76)*steel.z,position);
          gl_Position=p;
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader:`
        #include <common>
        #include <logdepthbuf_pars_fragment>
        varying vec3 tint;
        varying vec2 coverage;
        void main(){
          #include <logdepthbuf_fragment>
          float h=coverage.x-.62;
          float v=abs(coverage.y);
          float area=max(0.,min(.5,h-v)-max(-.5,-h-v));
          gl_FragColor=vec4(tint,min(.948,area*.907));
          ${shaderEnd}
        }`
    });
    const object=new T.Mesh(g,material);
    object.onBeforeRender=r=>r.getDrawingBufferSize(resolution.value);
    object.name='Transbay line · galvanized lattice and hanging conductors';
    object.renderOrder=-7;parent.add(object);
  }
  return {add,finish};
}

export function crossing(parent,b,shadow,project){
  // Remnant of the old straight western approach, now a much lower pier.
  const f=axis(-42,9491,553,9639);
  const len=613.1;
  b.box(f,0,.346,0,9.87,.891,len,0x9c9688);
  for(let side of [-1,1])b.box(f,side*4.87,1.16,0,.189,.75,len,0x77736d);
  for(let z=-len/2+20;z<len/2;z+=17){
    b.box(f,0,-2.02,z,7.08,4.15,1.37,0x646669);
    shadow.pier(f.p(0,-3.5,z),1.84);
  }
  const flat=[[-5,0,-len/2],[5,0,-len/2],[5,0,len/2],[-5,0,len/2]].map(pt=>f.p(...pt));
  shadow.footprint(flat,'#004100');shadow.footprint(flat.map(project),'#bd0000');
  const lines=steelwork(parent),armTips=[];
  for(let i=0;i<towers.length;i++){
    const [x,z,height]=towers[i];
    const start=towers[Math.max(0,i-1)],end=towers[Math.min(towers.length-1,i+1)];
    const base=new Frame(x,-.35,z,Math.atan2(end[0]-start[0],end[1]-start[1]));
    const bay=i>=9&&i<28,focus=i>3&&i<18;
    const size=.093*height;
    if(bay){
      for(let a of [-1,1])for(let c of [-1,1]){
        const u=a*size,v=c*size;
        b.cylinder(base,u,-1.42,v,1.42,4.41,0x727477,0,6);
        b.box(base,u,.53,v,3.52,.746,3.52,0xb4ab9e);
        shadow.pier(base.p(u,-3,v),2.4);
      }
      b.box(base,0,.513,0,2*size+3.22,.462,2*size+3.22,0x8a8880);
    }else{
      for(let a of [-1,1])for(let c of [-1,1])b.box(base,a*size,.52,c*size,1.93,5.85,1.93,0x92928e);
    }
    const tips=[];
    function steel(start,end,w,albedo){
      const p=base.p(...start),q=base.p(...end);
      lines.add(p,q,w,albedo);
      if(bay&&w>=.39){
        const u=project(p),v=project(q);
        const off=(v,d)=>[v[0],v[1],v[2]+d];
        shadow.footprint([off(u,-.5),off(v,-.7),off(v,.7),off(u,.5)],'#330000');
      }
    }
    const segments=focus?12:7;
    let last;
    for(let j=0;j<=segments;j++){
      const t=j/segments;
      const w=size*(.166+.834*(1-Math.min(1,t*1.37))**1.21);
      const y=.74+t*height;
      const corners=[[-w,y,-w],[w,y,-w],[w,y,w],[-w,y,w]];
      for(let k=0;k<4;k++){
        const m=(k+1)%4;
        steel(corners[k],corners[m],.189,.094);
        if(j){
          steel(last[k],corners[k],.448-.112*t,.084);
          steel(last[k],corners[m],.176,.133);
          if(focus)steel(last[m],corners[k],.159,.146);
        }
      }
      last=corners;
    }
    for(let side of [-1,1])for(let arm=0;arm<3;arm++){
      const dx=side*(arm===1?10.05:8.67),y=height*(.708+.119*arm),d=side*.153*size;
      const p=[dx,y,0];
      for(let v of [-1,1]){
        steel([d,y,v*.19*size],p,.344,.102);
        steel([d,y-3.46,v*.19*size],p,.28,.126);
      }
      steel(p,[dx,y-1.73,0],.371,.036);
      tips.push(base.p(dx,y-1.73,0));
    }
    b.box(base,0,height+1.18,0,.596,.852,.596,0xb73917,LAMP);
    armTips.push(tips);
    if(i===0)continue;
    for(let k=0;k<tips.length;k++){
      const a=armTips[i-1][k],c=tips[k],span=Math.hypot(c[0]-a[0],c[2]-a[2]);
      let previous=a;
      for(let step=1;step<=18;step++){
        const u=step/18,sag=span*.137*u*(1.-u);
        const w=[mix(a[0],c[0],u),mix(a[1],c[1],u)-sag,mix(a[2],c[2],u)];
        lines.add(previous,w,.061,.042);previous=w;
      }
    }
  }
  lines.finish();
}
