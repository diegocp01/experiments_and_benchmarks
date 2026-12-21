import * as T from 'three';
import {height} from '../math.js';
import {Batch,merged,yaw,rng} from './material.js';
import {walk} from './walk.js';
import {air,output} from './air.js';

// The Fort Point arch lands against a steep, partly excavated bluff. Low
// wing walls follow the same grade as the end of the viaduct. Every return
// is outside the live roadway and buried into the survey terrain below.
function approach(batch){
  const limestone=0x988c7b,sill=0xaa9d87,iron=0x534e47;
  for(const sign of [-1,1]){
    for(const station of [1623,1720]){
      const x=13.44*sign,top=station===1720?(sign===1?11.6:15.8):7.32;
      batch.box(x,top*.5,-station,8.94,top,13.29,0x736b5e);
      batch.box(x,top-.38,-station,9.31,.87,13.57,limestone);
      batch.box(x,top+.11,-station,9.05,.28,13.48,sill);
      batch.box(x,top+.61,-station,7.26,.82,12.13,0x968d80);
      for(let e of [-1,1]){
        batch.box(x+sign*3.27,top+.9,-station+5.73*e,.66,1.2,.66,0x8a7e6e);
        batch.box(x+sign*3.27,top+1.54,-station+5.73*e,.81,.154,.81,sill);
      }
    }
    const n=24,start=1768,end=1912,pitch=(end-start)/n;
    const edge=(s)=>17.7+1.1*Math.cos(.019*(s-1809));
    const line=(s)=>height(s)-.57-Math.max(0,1784.-s)*.76;
    const bottom=(s)=>line(s)-(sign<0?11.2:9.68)-Math.max(0,1792.-s)*.263;
    const face=(s,t)=>{
      const r=edge(s),y=line(s);
      const [x,v]=[
        [13.39,bottom(s)],[13.39,y-.24],[13.65,y-.24],[13.68,y-.326],
        [r-1.32,y-.15],[r-1.32,y],[r+.44,y],[r+.44,y-.34],
        [r+.235,y-.34],[r+.235,y-.61],[r+.12,y-.61],[r+.12,y-2.82],
        [r-.026,y-2.86],[r-.026,bottom(s)],[13.39,bottom(s)]
      ][t];
      return [sign*x,v,-s];
    };
    // A continuous profile avoids stairs at the transition from the
    // angled return to the upper cap, where the grade changes quickly.
    const finishes=[0x69604e,0x5b5348,0x605746,0x8a8170,0x756751,sill,sill,
      0x564f43,0x897960,0x594c3d,limestone,0x655746,0x71695f,0x695e53];
    for(let j=0;j<finishes.length;j++){
      const v=[],ix=[];
      for(let s=start;s<=end;s+=2){
        const k=v.length/3;
        v.push(...face(s,j),...face(s,j+1));
        if(k)ix.push(k-2,k-1,k,k,k-1,k+1);
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(v,3));
      g.setIndex(ix);
      g.computeVertexNormals();
      batch.add(g,0,0,0,1,1,1,finishes[j]);
    }
    // Drain and the handrail on the maintenance ledge, outboard of the
    // red sidewalk balustrade. There are no changes to the deck mesh.
    const at=(s,y)=>[sign*(edge(s)-.28),line(s)+y,-s];
    for(let s=1784;s<end;s+=2){
      batch.box(...at(s,.531),.091,1.129,.09,iron);
      batch.box(...at(s,.07),.217,.179,.214,0x6a5c4c);
      for(const y of [.52,1.078])batch.beam(...at(s,y),...at(s+2,y),.064,.068,0x6b6053);
      if(s%8===0)batch.box(sign*14.11,line(s)-.257,-s,.52,.057,.65,0x45413b);
    }
    batch.box(...at(end,.531),.091,1.129,.09,iron);
    batch.beam(...at(1784,1.078),sign*13.43,line(1784)+1.078,-1784,.081,.086,iron);
    batch.box(sign*13.47,line(1784)+.431,-1784,.11,1.39,.121,iron);
    for(let i=0;i<n;i++){
      const a=start+i*pitch;
      const y=line(a)-.53,xx=sign*edge(a),h=y-bottom(a);
      batch.box(xx,.5*(bottom(a)+y),-a,.62,h,.58,0x867962);
      batch.box(xx,y-.62,-a,.92,1.04,.82,0x9b8a70);
      batch.box(xx+sign*.317,y-1.55,-a,.26,.19,.23,iron);
      if(i===0){
        // The abutment nose is stepped back into the exposed bank.
        for(let k=0;k<5;k++){
          const h=line(a)-2.43*k;
          batch.box(sign*(14.36+.44*k),h-4.6,-a+k*.97,6.23-1.01*k,9.3,2.28,0x806e5f);
        }
        batch.box(sign*(edge(a)+13.37)*.5,line(a)-7.13,-a,edge(a)-13.37,13.97,.58,0x807160);
      }
    }
    batch.box(sign*(edge(end)+13.37)*.5,line(end)-6.21,-end,edge(end)-13.37,11.89,.38,0x726352);
  }
}

function trail(b){
  const gravel=0x9d8e76,post=0x564633,rail=0x7d6146,coping=0xb6a48b;
  const path=walk.map(([x,y,z],i)=>{
    const a=walk[Math.max(0,i-1)],c=walk[Math.min(walk.length-1,i+1)];
    const dx=c[0]-a[0],dz=c[2]-a[2],length=Math.hypot(dx,dz);
    const base=y+.35;
    const point=(side,rise)=>[x+dz*side/length,base+rise,z-dx*side/length];
    return {point,q:yaw(Math.atan2(-dz,dx))};
  });
  const random=rng(78313);
  const ribbon=[[-1.9,-3.88],[-1.9,-.05],[-1.78,.096],[-1.68,.096],[-1.68,0],
    [1.68,0],[1.68,.096],[1.87,.096],[1.88,-.05],[2.,-4.31]];
  const colors=[0x756651,0x99866e,coping,0x82705e,gravel,0x756651,coping,0x927d66,0x786954];
  for(let j=0;j<ribbon.length-1;j++){
    const vertices=[],indices=[];
    for(let i=0;i<path.length;i++){
      const {point}=path[i];
      vertices.push(...point(...ribbon[j]),...point(...ribbon[j+1]));
      if(i>0){
        const k=i*2;
        indices.push(k-2,k-1,k,k,k-1,k+1);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setIndex(indices);
    g.computeVertexNormals();
    b.add(g,0,0,0,1,1,1,colors[j]);
  }
  path.forEach(({point,q},i)=>{
    const edge=i<4||i>path.length-3;
    if(edge)return;
    const x=1.66;
    b.box(...point(x,.37),.126,1.52,.142,post,q);
    b.box(...point(x,1.11),.15,.062,.169,0xa28b6b,q);
    if(i>4){
      for(const y of [.53,1.024])b.beam(...point(x,y),...path[i-1].point(x,y),.103,.091,rail);
    }
    if(i%7===0)b.box(...point(-1.71,.015),.27,.07,.29,0x594b3c,q);
    if(i===17||i===38||i===42||i===61){
      b.box(...point(-1.18,.49),2.28,.183,.49,0x91704e,q);
      for(const u of [-.72,.72]){
        const p=point(-1.16,.23);
        p[0]+=u*2*(.5-q.y*q.y);p[2]-=u*2*q.y*q.w;
        b.box(...p,.24,.43,.48,post,q);
      }
    }
    if(i>13&&random()<.22)b.box(...point(1.21,.009),.11,.024,.28,0x817056,q);
  });
}

// The NPS fort tour locates the flag opposite the old barbette light. The
// pole and halyard stay rigid while the cloth follows wind from the Pacific.
function colors(scene,b,shared){
  const x=-29.22,y=34.37,z=-1643.61;
  b.beam(x,19.46,z,x,y+.22,z,.14,.14,0xafa393,8);
  b.box(x,20.46,z,.41,1.18,.41,0x69605a);
  b.beam(x-.18,20.52,z,x-.05,y,z,.021,.021,0xc0b59e);
  b.add(new T.SphereGeometry(.163,7,5),x,y+.32,z,1,1,1,0xc1985c);
  const cloth=new T.PlaneGeometry(1,1,26,9);
  const mat=new T.ShaderMaterial({
    uniforms:shared,side:T.DoubleSide,
    vertexShader:`
      uniform float hour;
      varying vec2 st;
      varying vec3 world;
      void main(){
        st=vec2(uv.x,1.-uv.y);
        float u=st.x,t=hour*5.8;
        float a=t-11.67*u+st.y*1.41+.72*sin(t*.35);
        float turn=.45*sin(a)+.086*sin(a*2.38-.91*t);
        float gust=.38*sin(t*.19)+.119*sin(t*.45);
        vec3 offset=vec3(-4.52*u+.11*u*cos(a),-2.39*st.y-.32*u+.038*u*sin(a)-.17*u*cos(t*.42),
          1.39*u+turn*(.03+u)+u*gust);
        world=modelMatrix[3].xyz+offset;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:air+`
      varying vec2 st;
      varying vec3 world;
      void main(){
        vec3 n=normalize(cross(dFdx(world),dFdy(world)));
        vec3 white=vec3(.78,.735,.643);
        float band=st.y*6.5,edge=fwidth(band)*.52+.002;
        float stripe=1.-smoothstep(.25-edge,.25+edge,abs(fract(band+.25)-.5));
        stripe=mix(stripe,.5,smoothstep(.42,1.,edge));
        vec3 fabric=mix(white,vec3(.477,.026,.034),stripe);
        if(st.x<.4&&st.y<7./13.){
          vec2 q=st*vec2(15.,16.7143);
          float row=floor(q.y);
          float corner=.5*mod(row,2.);
          float star=1.-smoothstep(.155,.298,distance(fract(q+vec2(corner,0.)),vec2(.5)));
          star*=step(corner,q.x)*step(q.x,6.-corner);
          star=mix(star,.135,smoothstep(.37,.96,fwidth(q.x)));
          fabric=mix(vec3(.021,.034,.085),white,star);
        }
        vec3 lit=fabric*(vec3(.482,.558,.642)+vec3(1.48,.97,.528)*abs(dot(n,sunVector)));
        gl_FragColor=vec4(haze(lit,world),1.);
        ${output}
      }`
  });
  cloth.boundingSphere=new T.Sphere(new T.Vector3(),7.1);
  const flag=new T.Mesh(cloth,mat);
  flag.name='Fort Point • national colors';
  flag.position.set(x-.05,y,z);
  scene.add(flag);
  return flag;
}

export function southern(scene,mat,shared){
  const walls=new Batch(),walkway=new Batch();
  approach(walls);
  trail(walkway);
  const flag=colors(scene,walls,shared);
  const main=merged(scene,'Fort Point • stepped abutments and retaining walls',walls,mat);
  const upper=merged(scene,'Presidio • Battery East trail and overlook',walkway,mat);
  return ({camera})=>{
    if(!camera)return;
    const d=camera.position.distanceTo(main.geometry.boundingSphere.center);
    flag.visible=d<1630;
    main.visible=d<1410;
    upper.visible=d<811;
  };
}
