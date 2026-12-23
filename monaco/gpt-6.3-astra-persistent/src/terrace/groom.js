// Guide curves seeded on the character's scalp follow a swept flow field.
// Differently tapered ribbons break the contour of the base mesh and carry
// small rim highlights as the head moves past the window.
import * as T from 'three';
import {V,seeded,smooth,tau} from './kit.js';
import {sunDir} from '../world/lighting.js';

const {sin,cos,abs}=Math;

function surface(actor,id,rng) {
  const geo=actor.mesh.geometry,ix=geo.index.array,{position,fabricID,normal}=geo.attributes;
  const points=Array.from({length:position.count},(_,i)=>V().fromBufferAttribute(position,i));
  let sum=0;
  const list=[],areas=[];
  const a=V(),b=V();
  for(let i=0;i<ix.length;i+=3){
    const x=ix[i],y=ix[i+1],z=ix[i+2];
    if(fabricID.getX(x)!==id||points[x].y<actor.rest.Head.y-.05)continue;
    const size=a.subVectors(points[y],points[x]).cross(b.subVectors(points[z],points[x])).length();
    if(size<.0000005)continue;
    list.push(x,y,z);areas.push(sum+=size);
  }
  return ()=>{
    let lo=0,hi=areas.length-1,target=sum*rng();
    while(hi>lo){const m=(lo+hi)>>1;if(areas[m]<target)lo=m+1;else hi=m}
    const i=lo*3,x=list[i],y=list[i+1],z=list[i+2];
    const u=Math.sqrt(rng()),w=u*rng(),v=u-w;
    const pos=points[x].clone().multiplyScalar(1-u).addScaledVector(points[y],w).addScaledVector(points[z],v);
    const n=V().fromBufferAttribute(normal,x).multiplyScalar(1-u).addScaledVector(a.fromBufferAttribute(normal,y),w).addScaledVector(b.fromBufferAttribute(normal,z),v).normalize();
    return [pos,n];
  };
}

function keratin(clock) {
const mat=new T.MeshStandardMaterial({roughness:.797,vertexColors:true,side:T.DoubleSide});
mat.customProgramCacheKey=()=>'salon-keratin-2';
mat.onBeforeCompile=shader=>{
  shader.uniforms.airTime=clock;
  shader.uniforms.sunKey={value:sunDir};
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`
    #include <common>
    varying vec2 vStrand;
    uniform float airTime;
  `).replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vStrand=uv;
    float gust=sin(airTime*2.33+47.*position.x+21.*position.z);
    float flutter=.49*sin(airTime*4.79+21.*position.x+39.*position.y);
    float tip=smoothstep(.068,.219,position.y)*uv.y*uv.y;
    transformed+=vec3(.0019*(gust+flutter),.0017*gust,-.0024*flutter)*tip;
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`
    #include <common>
    varying vec2 vStrand;
    uniform vec3 sunKey;
  `).replace('#include <opaque_fragment>',`
    float wave=6.28318*(4.19*vStrand.x+.086*vStrand.y);
    float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
    float striation=1.+.64*sin(wave)*(1.-smoothstep(.05,.39,fwidth(vStrand.x)));
    vec3 strand=dFdx(vViewPosition)*dFdy(vStrand.x)-dFdy(vViewPosition)*dFdx(vStrand.x);
    strand*=inversesqrt(max(1.e-21,dot(strand,strand)));
    vec3 key=mat3(viewMatrix)*sunKey;
    vec3 halfLight=normalize(key+normalize(vViewPosition));
    float spin=dot(strand,halfLight);
    float sheen=pow(max(.0,1.-spin*spin),27.)*(.17+.83*max(.0,dot(key,normal)));
    outgoingLight=(totalDiffuse*.84+totalSpecular*.31)*striation;
    outgoingLight+=edge*vStrand.y*diffuseColor.rgb*vec3(.52,.49,.43);
    outgoingLight+=sheen*vec3(.033,.027,.022)*(.49+.51*striation);
    #include <opaque_fragment>
  `);
};
return mat;
}

function hairColor(key) {
  switch(key){
    case 'luc':return 0x433024;
    case 'sara':return 0x80513b;
    case 'ana':return 0xb98450;
    default: return 0x231b17;
  }
}

export function groom(actor,clock={value:0}) {
  const key=actor.key,hero=key==='luc';
  const rings=hero?8:4, guides=hero?1280:key==='ana'?390:230;
  const rng=seeded(191+key.charCodeAt(1)*123);
  const sample=surface(actor,2,rng);
  const origin=actor.rest.Head,eye=actor.rest.RightEye,center=V(0,eye.y+.011,eye.z-.089);
  const pos=[],norm=[],col=[],uv=[],index=[];
  const tone=new T.Color(hairColor(key));
  function vertex(p,n,u,v,light) {
    pos.push(p.x-origin.x,p.y-origin.y,p.z-origin.z);norm.push(n.x,n.y,n.z);
    uv.push(u,v);col.push(light*tone.r,light*tone.g,light*tone.b);
  }
  const part=(key==='ana'?.019:.009);
  for(let i=0;i<guides;i++){
    const [p,n]=sample();
    const r=p.clone().sub(center),rad=V(r.x*1.46,r.y,r.z).normalize();
    const temple=hero&&((p.z>.026&&p.y<1.676)||(p.z>.051&&p.y<1.707)||(p.z>.092&&p.y<1.735));
    if(temple||n.dot(rad)<-.11||rad.lengthSq()<.01||r.y<(hero?-.074:-.105)){if(i>0&&rng()<.76)i--;continue}
    const front=smooth(.02,.08,r.z),crown=smooth(.004,.081,r.y);
    const spread=hero?.05*(1-crown):.07;
    const flow=V(.89*crown*front+.18*sin(35*r.x),r.z*8-.76*(1-crown),-.176-r.y*8-.31*(1-crown));
    if(hero){
      flow.y+=.34*sin(84*r.y+47*r.z)+.143*cos(58*r.z);
      flow.x+=.36*cos(20*r.y+27*r.z)-.26*crown;
      flow.z+=.186*sin(49*r.y);
    }
    if(key==='ana')flow.set((r.x>part?1:-1)*crown,-1,.09*r.z);
    if(key==='sara')flow.set(-r.x*4,-.1-r.y*6,-1.4);
    if(key==='paul')flow.set(-.6+rng(),-.7+rng()*1.5,rng()-.5);
    flow.addScaledVector(rad,-rad.dot(flow)).normalize();
    const side=V().crossVectors(rad,flow).normalize();
    const taper=hero?smooth(1.642,1.709,p.y):1;
    const length=(hero?.009+.019*taper+.039*crown:.017)*(1-spread+rng()*.44);
    const lift=(hero?.0035+.0136*crown:.0026)*(1.19-.53*rng());
    const roll=(rng()-.5)*1.47;
    const twist=(rng()-.52)*(hero?.0095:.016);
    const phase=hero?1.19*Math.round(39*r.x)+1.997*Math.round(32*r.z)+rng()*1.53:rng()*tau;
    for(let j=0;j<(hero?3:2);j++){
      const start=p.clone().addScaledVector(side,(rng()-.5)*.006).addScaledVector(rad,-.0027);
      const value=(.383+rng()**2*.847)*(.67+crown*.33);
      const width=(j===0?.0017:.00017+.00038*rng())*(hero?.29+.71*taper:.77);
      const first=pos.length/3;
      const len=length*(.81+.23*rng()),h=lift*(.85+.25*rng());
      for(let k=0;k<=rings;k++){
        const t=k/rings,u=t*len;
        const wave=sin(t*(hero?5.62:4.7)+phase);
        const curl=hero?(.0013+.0047*crown)*sin(t*7.4+phase):0;
        const pt=start.clone().addScaledVector(flow,u)
          .addScaledVector(rad,(h+.0007*wave)*sin(2.37*t)-u*u*3.39+(.0029+curl)*t)
          .addScaledVector(side,(t*twist+(.0023+.0036*crown)*wave)*t*(.19+.81*taper));
        const out=rad.clone().addScaledVector(flow,u*8).addScaledVector(side,roll*.5).normalize();
        const span=side.clone().addScaledVector(rad,roll+.45*wave).normalize();
        const w=width*(1.-t**1.7)+.000045;
        const q=pt.clone().addScaledVector(span,-w),s=pt.clone().addScaledVector(span,w);
        vertex(q,out,0,t,value*(.51+.6*t));vertex(s,out,1,t,value*(.83+.25*t));
        if(k<rings){const m=first+k*2;index.push(m,m+2,m+1,m+1,m+2,m+3)}
      }
    }
  }
  if(hero) {
    const sampleFace=surface(actor,0,rng);
    tone.set(0x4c2f20);
    for(let i=0;i<37500;i++){
      const [p,n]=sampleFace(),x=abs(p.x),y=p.y,z=p.z;
      const face=y>1.578&&y<1.693&&z>.060&&z<.171;
      const limit=1.621+smooth(.019,.068,x)*.052+.027*smooth(.102,.057,z);
      if(!face||n.y>.44||y>limit-.006*rng())continue;
      if(z>.142&&x<.029&&y>1.607)continue;
      const width=.000091+.000114*rng(),light=.41+.51*rng();
      const length=.0016+.0028*rng(),dir=V((rng()-.5)*.28,-.7,-.28).addScaledVector(n,.97).normalize();
      const side=V().crossVectors(dir,n).normalize();
      const m=pos.length/3;
      vertex(p.clone().addScaledVector(side,width),n,0,0,light);
      vertex(p.clone().addScaledVector(side,-width),n,1,0,light);
      vertex(p.clone().addScaledVector(dir,length),n,.5,1,light);
      index.push(m,m+1,m+2);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(index);
  const tuft=new T.Mesh(geo,keratin(clock));
  tuft.name='Hair wisps · '+key;tuft.receiveShadow=true;
  actor.bones.Head.add(tuft);return tuft;
}
