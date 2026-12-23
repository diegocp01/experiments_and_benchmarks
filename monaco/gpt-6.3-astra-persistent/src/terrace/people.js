import * as T from 'three';
import {assetURL} from '../assets.js';
import {tailorHands,portraitVaryings,fingersAndSkin,linen} from './portrait.js';
import {V,clamp,tau} from './kit.js';

const quat=()=>new T.Quaternion();
export const axis=(x=0,y=0,z=0)=>quat().setFromEuler(new T.Euler(x,y,z,'YXZ'));

// Keep the paths explicit so the single-file build can include them, too.
const wardrobe={
  track0:['assets/terrace/track0.bin','assets/terrace/track0.webp'],
  track1:['assets/terrace/track1.bin','assets/terrace/track1.webp'],
  driver0:['assets/terrace/driver0.bin','assets/terrace/driver0.webp','assets/terrace/driver0-n.webp'],
  driver1:['assets/terrace/driver1.bin','assets/terrace/driver1.webp','assets/terrace/driver1-n.webp'],
  driver2:['assets/terrace/driver2.bin','assets/terrace/driver2.webp','assets/terrace/driver2-n.webp'],
  luc:['assets/terrace/luc.bin','assets/terrace/luc.webp','assets/terrace/luc-n.webp'],
  sara:['assets/terrace/sara.bin','assets/terrace/sara.webp','assets/terrace/sara-n.webp'],
  paul:['assets/terrace/paul.bin','assets/terrace/paul.webp','assets/terrace/paul-n.webp'],
  marc:['assets/terrace/marc.bin','assets/terrace/marc.webp'],
  ana:['assets/terrace/ana.bin','assets/terrace/ana.webp'],
  ava:['assets/terrace/ava.bin','assets/terrace/ava.webp'],
  leon:['assets/terrace/leon.bin','assets/terrace/leon.webp'],
  oliver:['assets/terrace/oliver.bin','assets/terrace/oliver.webp']
};

async function unpack(path) {
  const r=await fetch(assetURL(path));
  if(!r.ok)throw new Error('Missing terrace actor '+path);
  const data=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const first=new DataView(data).getUint32(0,true);
  const info=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,first)));let ptr=4+first;
  const geo=new T.BufferGeometry(),n=info.vertices;
  function read(type,count){
    let a;
    if(ptr%type.BYTES_PER_ELEMENT)a=new type(data.slice(ptr,ptr+count*type.BYTES_PER_ELEMENT));
    else a=new type(data,ptr,count);
    ptr+=count*type.BYTES_PER_ELEMENT;return a;
  }
  const p=read(Int16Array,n*3),positions=new Float32Array(n*3);
  for(let i=0;i<p.length;i++)positions[i]=p[i]/30000+(i%3===1?1:0);
  const add=(key,buffer,size,normalized=false)=>geo.setAttribute(key,new T.BufferAttribute(buffer,size,normalized));
  add('position',positions,3);add('normal',read(Int8Array,3*n),3,true);add('uv',read(Uint16Array,2*n),2,true);
  add('skinIndex',read(Uint8Array,n*4),4);add('skinWeight',read(Uint8Array,n*4),4,true);
  add('cavity',read(Uint8Array,n),1,true);add('fabricID',read(Uint8Array,n),1);
  const stream=new T.InterleavedBuffer(read(Int8Array,n*9),9);
  ['closing','talking','smiling'].forEach((key,i)=>geo.setAttribute(key,new T.InterleavedBufferAttribute(stream,3,3*i,true)));
  const levels=info.levels.map(count=>new T.BufferAttribute(read(Uint16Array,count),1));geo.setIndex(levels[0]);
  if(ptr!==data.byteLength)throw Error('Invalid actor data '+path);
  return {geo,info,levels};
}

function textile(map,bump,driver) {
  const mat=new T.MeshStandardMaterial({
    map,normalMap:bump||null,normalScale:new T.Vector2(.56,.56),
    roughness:.72,metalness:0,alphaTest:.32,side:T.DoubleSide,alphaToCoverage:true
  });
  mat.shadowSide=T.DoubleSide;
  const portrait=driver.trim.value>.5;
  mat.customProgramCacheKey=()=>portrait?'salon-portrait-5':bump?'salon-close-3':'salon-party-3';
  mat.onBeforeCompile=shader=>{
    if(portrait)portraitVaryings(shader);
    shader.uniforms.features=driver.features;
    shader.uniforms.wind=driver.wind;
    shader.uniforms.trim=driver.trim;
    shader.uniforms.dye=driver.dye;
    shader.uniforms.eyeAt=driver.eye;
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`
      #include <common>
      attribute float cavity;
      attribute float fabricID;
      attribute vec3 closing;
      attribute vec3 talking;
      attribute vec3 smiling;
      uniform vec3 features;
      uniform float wind;
      uniform vec3 eyeAt;
      varying vec2 vSurface;
      varying vec3 vLocal;
    `).replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vSurface=vec2(cavity,fabricID);vLocal=position;
      transformed+=closing*features.x+talking*features.y+smiling*features.z;
      if(fabricID==0.){
        float smile=smoothstep(.001,.0084,features.z);
        float lip=(1.-smoothstep(.016,.031,abs(position.x)))*(1.-smoothstep(.002,.010,abs(position.y-eyeAt.y+.069)));
        transformed.y+=.0043*smile*lip*smoothstep(.011,.019,position.z-eyeAt.z);
      }else if(fabricID==7.){
        float top=1.-smoothstep(.001,.029,length(talking));
        transformed.y-=.0013+.0024*top;
        transformed.z+=.0013+.00081*top;
      }else if(fabricID==1.){
        float drape=sin(position.x*27.+position.y*11.+wind*1.25)*sin(position.z*24.+wind);
        transformed+=normal*.0027*drape*(.4+.6*smoothstep(.88,1.52,position.y));
      }else if(fabricID==2.){
        transformed.x+=.0017*sin(36.*position.y+2.7*wind+11.*position.x);
      }
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`
      #include <common>
      varying vec2 vSurface;
      varying vec3 vLocal;
      uniform float trim;
      uniform vec4 dye;
      uniform vec3 eyeAt;
      float poreNoise(vec3 at) {
        vec3 point=fract(floor(at)*vec3(.1031,.1027,.0981));
        point+=dot(point,point.yzx+33.33);
        return fract((point.x+point.y)*point.z);
      }
      float fibre(float x){return (1.-smoothstep(.38,2.,fwidth(x)))*sin(x*6.28318);}
    `).replace('#include <alphatest_fragment>',`
      if(vSurface.y==5.){
        if(vLocal.y<eyeAt.y-.0037)discard;
        diffuseColor.a*=.459;
      }else if(vSurface.y==6.)diffuseColor.a*=.631;
      else if(vSurface.y==2.&&trim>.5){
        float temple=smoothstep(.039,.056,abs(vLocal.x))*smoothstep(-.079,-.055,vLocal.z-eyeAt.z);
        float side=temple*(1.-smoothstep(-.007,.014,vLocal.y-eyeAt.y));
        ${portrait?`
          float edge=abs(vLocal.x)+.71*vLocal.z-.33*vLocal.y;
          float wisps=threadNoise(vec2(edge*683.,vLocal.y*82.));
          float tufts=threadNoise(vec2(edge*177.,vLocal.y*42.));
          float taper=smoothstep(-.081,-.024,vLocal.y-eyeAt.y+
                       .036*(wisps-.5)+.031*(tufts-.5))*(1.-side);
          diffuseColor.a*=taper*mix(.768,1.,smoothstep(-.033,.017,vLocal.y-eyeAt.y));
          diffuseColor.rgb*=1.+.479*(wisps-.5)+.349*(tufts-.5);
        `:''}
      }
      #include <alphatest_fragment>
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float id=floor(vSurface.y+.5);
      float tactileHeight=0.;
      if(id==0.){
        roughnessFactor=.57;
        float pore=fibre(vLocal.x*548.+.28*fibre(vLocal.y*407.))*fibre(vLocal.z*478.+vLocal.y*616.);
        float grain=poreNoise(1700.*vLocal)-.5;
        float speck=poreNoise(710.*vLocal);
        float detail=1.-smoothstep(.0004,.0027,length(fwidth(vLocal)));
        diffuseColor.rgb*=1.+.022*pore+.13*grain*detail;
        diffuseColor.rgb*=1.-.084*smoothstep(.947,.986,speck)*detail;
        vec3 fromEye=vec3(abs(vLocal.x),vLocal.yz)-eyeAt;
        float eyelid=length(fromEye*vec3(34.,64.,39.));
        diffuseColor.rgb*=mix(vec3(.72,.556,.51),vec3(1.),smoothstep(.36,1.027,eyelid));
        ${portrait?fingersAndSkin:''}
      }else if(id==1.){
        vec2 thd=vec2(vLocal.x+vLocal.z*.34,vLocal.y-.23*vLocal.z)*913.;
        float weave=fibre(thd.x)*.75+fibre(thd.y)*.82;
        diffuseColor.rgb*=1.+.057*weave;
        ${portrait?linen:''}
        if(dye.w>0.){
          float v=dot(diffuseColor.rgb,vec3(.26,.62,.12));
          diffuseColor.rgb=mix(diffuseColor.rgb,dye.rgb*(.51+.82*v),dye.w);
        }
        roughnessFactor=.85;
      }else if(id==2.){
        roughnessFactor=.82;
        diffuseColor.rgb*=mix(vec3(1.),vec3(.568,.721,.89),trim);
      }
      else if(id==4.)roughnessFactor=.235;
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      ${portrait?`
        // Build the relief gradient after posing, so material ridges align
        // with real garment folds even around a flexing shoulder.
        vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
        vec3 ux=cross(dy,normal),uy=cross(normal,dx);
        float jacobian=dot(dx,ux);
        vec3 grad=(ux*dFdx(tactileHeight)+uy*dFdy(tactileHeight))*
          sign(jacobian)/max(1.e-12,abs(jacobian));
        normal=normalize(normal-grad*min(1.,.41*inversesqrt(1.e-11+dot(grad,grad))));
      `:''}
    `).replace('#include <opaque_fragment>',`
      float occ=clamp(vSurface.x,.07,1.);
      if(id==0.){
        float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
        outgoingLight=mix(outgoingLight, diffuseColor.rgb*vec3(.58,.29,.22),.079);
        outgoingLight+=(.05+.22*edge)*diffuseColor.rgb*vec3(.80,.56,.36);
      }
      outgoingLight*=.18+.82*occ;
      if(id==2.){
        outgoingLight=(.79*totalDiffuse+.24*totalSpecular)*(.21+.79*occ);
      }else if(id==4.){
        vec2 irisXY=vec2(abs(vLocal.x),vLocal.y)-eyeAt.xy;
        float limbus=length(irisXY)/.0061;
        float ring=smoothstep(.52,.79,limbus)*(1.-smoothstep(.82,.996,limbus));
        vec3 hue=mix(vec3(.028,.019,.011),vec3(.14,.073,.035),ring);
        vec3 white=vec3(.422,.419,.397);
        vec3 pigment=mix(hue,white,smoothstep(.89,1.064,limbus));
        vec3 reflected=reflect(-normalize(vViewPosition),normal);
        float catchlight=pow(max(0.,dot(reflected,normalize(vec3(.46,.517,.79)))),87.);
        outgoingLight=mix(outgoingLight,pigment*(.27+.514*occ),.71)+vec3(.79,.77,.69)*catchlight;
      }else if(id==5.||id==6.){
        outgoingLight+=vec3(.033,.016,.009)*(.71+.41*occ);
      }else if(id==7.){
        outgoingLight=max(outgoingLight*vec3(1.37,.99,.61),diffuseColor.rgb*vec3(.62,.476,.391));
      }
      #include <opaque_fragment>
    `);
  };
  return mat;
}

const loader=new T.TextureLoader();
export async function loadGuest(key) {
  const [file,skin,relief]=wardrobe[key];
  const [{geo,info,levels},map,nmap]=await Promise.all([unpack(file),loader.loadAsync(assetURL(skin)),relief?loader.loadAsync(assetURL(relief)):null]);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return instantiate(key,{geo,info,levels,map,nmap});
}

// Reuse immutable attribute arrays and atlases, keeping index selection,
// skeletons and facial pose uniforms private to each animated person.
export function duplicate(source,dye,weight=.78) {
  const geo=new T.BufferGeometry();
  for(const [k,a] of Object.entries(source.mesh.geometry.attributes))geo.setAttribute(k,a);
  geo.setIndex(source.data.levels[0]);
  return instantiate(source.key,{...source.data,geo},dye,weight);
}
function instantiate(key,data,dye,weight=0){
  const {geo,info,levels,map,nmap}=data;
  const color=new T.Color(dye??0xffffff);
  const u={features:{value:V(0,0,0)},wind:{value:0},trim:{value:key==='luc'?1:0},
    dye:{value:new T.Vector4(color.r,color.g,color.b,weight)},eye:{value:V(...info.heads[info.bones.indexOf('LeftEye')])}};
  const material=textile(map,nmap,u);
  const mesh=new T.SkinnedMesh(geo,material);
  mesh.name='Guest · '+key;mesh.castShadow=mesh.receiveShadow=true;
  const rest={},bones={},parent={},nodes=info.bones.map((name,i)=>{
    const node=new T.Bone();node.name=name;rest[name]=V(...info.heads[i]);bones[name]=node;
    parent[name]=info.parents[i]===-1?null:info.bones[info.parents[i]];
    return node;
  });
  if(key==='luc')tailorHands(geo,rest,info);
  for(const name of info.bones){
    const node=bones[name],par=parent[name];node.position.copy(rest[name]);
    if(par){node.position.sub(rest[par]);bones[par].add(node)}else mesh.add(node);
  }
  mesh.updateMatrixWorld(true);mesh.bind(new T.Skeleton(nodes));
  mesh.boundingSphere=new T.Sphere(V(0,1,0),1.21);
  const root=new T.Group();root.name=key;root.add(mesh);
  const worldQ={},p={};
  for(const name of info.bones){worldQ[name]=quat();p[name]=V()}
  function setQ(name,orientation,absolute=false,base){
    const node=bones[name],par=parent[name],q=worldQ[name];
    if(!par){
      node.position.copy(base||rest[name]);node.quaternion.copy(orientation);p[name].copy(node.position);q.copy(orientation);
      return;
    }
    const pa=worldQ[par];
    if(absolute){q.copy(orientation);node.quaternion.copy(pa).invert().multiply(q)}
    else {node.quaternion.copy(orientation);q.copy(pa).multiply(orientation)}
    p[name].copy(node.position).applyQuaternion(pa).add(p[par]);
  }
  function expressions(t,blink,talk,smile){
    u.features.value.set(blink*info.ranges[0],talk*info.ranges[1],smile*info.ranges[2]);u.wind.value=t;
  }
  const level=l=>{if(geo.index!==levels[l])geo.setIndex(levels[l])};
  return {root,key,mesh,data,bones,rest,parent,info,setQ,p,worldQ,expressions,level};
}

function align(from,up,to,side){
  function basis(a,b){
    const x=a.clone().normalize(),z=V().crossVectors(x,b).normalize(),y=V().crossVectors(z,x);
    return new T.Matrix4().makeBasis(x,y,z);
  }
  return quat().setFromRotationMatrix(basis(to,side).multiply(basis(from,up).transpose())).normalize();
}
function delta(p,a,b){return p[b].clone().sub(p[a])}

export function trunk(g,{lean=.058,yaw=0,bend=0,turn=0,tilt=.23,roll=0,gaze=0,look=0,sway=0,lift=0,step=0,breath=0}={}){
  const {setQ,rest}=g;
  const pos=rest.Hips.clone().add(V(sway,lift,step));
  setQ('Hips',axis(.025*lean,.11*yaw,-.7*sway),false,pos);
  setQ('Spine',axis(lean*.48,yaw*.33,bend*.63));
  setQ('Spine1',axis(lean*.32,yaw*.37,bend*.32));
  setQ('Spine2',axis(lean*.20-breath,yaw*.19,bend*.05));
  setQ('Neck',axis(tilt*.26,turn*.28,roll*.38));
  setQ('Head',axis(tilt*.74,turn*.72,roll*.62));
  for(const [side,d] of [['Right',-1],['Left',1]]){
    setQ(side+'Eye',axis(look,gaze-.023*d,0));
    setQ(side+'Shoulder',axis(-breath,d*.012,d*(breath-.011)));
  }
}

/** Analytic two-link IK in actor coordinates. Both joints share the bend
 * plane, which keeps the skin at elbows and knees from corkscrewing. */
export function reach(g,side,target,pole,arm=true){
  const {setQ,p,rest}=g;
  const shoulder=side+(arm?'Arm':'UpLeg'),elbow=side+(arm?'ForeArm':'Leg'),hand=side+(arm?'Hand':'Foot');
  setQ(shoulder,axis());
  const base=p[shoulder],a=delta(rest,shoulder,elbow),b=delta(rest,elbow,hand);
  const l1=a.length(),l2=b.length(),dir=target.clone().sub(base);
  const d=clamp(dir.length(),Math.abs(l1-l2)+.001,l1+l2-.00025);dir.normalize();
  const corner=(l1*l1+d*d-l2*l2)/(2*d);
  const up=pole.clone().addScaledVector(dir,-pole.dot(dir)).normalize();
  const next=dir.clone().multiplyScalar(corner).addScaledVector(up,Math.sqrt(Math.max(0,l1*l1-corner*corner)));
  const end=dir.clone().multiplyScalar(d).sub(next);
  setQ(shoulder,align(a,b,next,end),true);
  setQ(elbow,align(b,a,end,next),true);
  setQ(hand,axis());return p[hand];
}

export function legs(g,step=0,walk=0,phase=0){
  const {rest,setQ}=g;
  for(const [side,d] of [['Right',-1],['Left',1]]){
    const f=side+'Foot', q=side+'ToeBase',p=phase+(d===1?Math.PI:0);
    const up=Math.max(0,-Math.sin(p))*walk;
    const t=rest[f].clone();
    t.x*=.67;t.z+=step*d+Math.cos(p)*walk*.253;
    t.y+=.104*up;
    reach(g,side,t,V(.13*d,0,1),false);
    setQ(f,axis(.17*up-.08*walk*Math.cos(p),.042*d,0),true);
    setQ(q,axis(-.046*up));
  }
}
export function handBasis(g,side,fingers,towardIndex){
  const {rest}=g;const h=side+'Hand';
  return align(delta(rest,h,h+'Middle1'),delta(rest,h+'Pinky1',h+'Index1'),fingers,towardIndex);
}
export function hand(g,side,dir,index,curl=.32) {
  const h=side+'Hand',d=side==='Right'?-1:1;
  const target=handBasis(g,side,dir,index);
  g.setQ(h,target,true);
  const cross=delta(g.rest,h+'Pinky1',h+'Index1').normalize();
  for(const finger of ['Index','Middle','Ring','Pinky','Thumb']){
    const amount=curl*(finger==='Index'?.77:finger==='Thumb'?.25:finger==='Pinky'?1.21:1);
    for(let i=1;i<=3;i++)g.setQ(h+finger+i,quat().setFromAxisAngle(cross,-d*amount*(i===1?.72:i===2?1:.48)));
  }
}
export function restArm(g,side,swing=0,pose=0) {
  const d=side==='Right'?-1:1;
  const root=g.p.Hips, height=g.info.height;
  const target=V(d*(.211+.021*pose)+root.x,root.y-height*(.032-.024*Math.abs(swing)),root.z+.106+.025*pose+swing*.28);
  reach(g,side,target,V(.53*d,0,-1));
  hand(g,side,V(-d*.071,-1,swing*.39-.05),V(.03,0,1),.28+.12*pose);
}

export function fingerAim(g,side,finger,points) {
  const prefix=side+'Hand'+finger;
  for(let i=1;i<=3;i++){
    const k=prefix+i, a=i<3?k:prefix+2,b=i<3?prefix+(i+1):prefix+3;
    const parent=g.worldQ[g.parent[k]];
    g.setQ(k,axis());
    const from=delta(g.rest,a,b).normalize().applyQuaternion(parent),to=points[i-1].clone().sub(g.p[k]).normalize();
    const adjust=quat().setFromUnitVectors(from,to).multiply(parent);
    g.setQ(k,adjust,true);
  }
}
