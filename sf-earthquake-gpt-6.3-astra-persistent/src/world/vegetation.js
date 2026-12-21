import * as T from 'three';
import {air,output,texture,binary} from './air.js';
import cover from '../../public/world/cover.bin';
import canopy from '../../public/world/canopy.webp';

// A weathered slab. Each instance gets its own fracture tilt and dimensions
// along the local terrain normal. The bottom is buried under that triangle.
function outcrop(){
  const pos=[],index=[];
  const lower=[[-.57,-.72],[.27,-.99],[.94,-.29],[.71,.54],[-.24,.92],[-.96,.38]],
    upper=[[-.48,-.55],[.49,-.69],[.73,-.11],[.54,.28],[-.21,.71],[-.83,.28]];
  lower.forEach((p,i)=>pos.push(...p,[-.88,-.84,-.63,-.26,-.44,-.78][i]));
  upper.forEach((p,i)=>pos.push(...p,[.35,.63,.41,.39,.74,.68][i]));
  for(let i=0;i<6;i++){
    let j=(i+1)%6;
    index.push(i,j,j+6,i,j+6,i+6);
  }
  for(let i=1;i<5;i++)index.push(0,i+1,i,6,i+6,i+7);
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setIndex(index);
  return g;
}
function plants(){
  const g=new T.InstancedBufferGeometry();
  const v=[],uv=[],ix=[];
  for(let k=0;k<2;k++){
    for(let j=0;j<2;j++)for(let i=0;i<2;i++){
      const r=i-.5;
      v.push(k?.018*j:r,j,k?r:-.081*j);
      uv.push(i,j);
    }
    let i=k*4;
    ix.push(i,i+1,i+3,i,i+3,i+2);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(ix);
  return g;
}
function greenMaterial(shared,leaves){
  return new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{...shared,leaves:{value:leaves}},
    vertexShader:`
      attribute vec4 origin;
      attribute vec4 detail;
      attribute vec4 orientation;
      varying vec3 world;
      varying vec3 shade;
      varying vec2 planePosition;
      varying vec2 leafUv;
      varying vec2 aux;
      uniform float hour;
      void main(){
        vec3 p=origin.xyz;
        float r=origin.w;
        float type=detail.x;
        float random=detail.y;
        float seed=detail.z;
        float evergreen=detail.w;
        float d=length(cameraPosition-p);
        float wide=.64+random*.53;
        float tall=1.;
        float cell=4.+floor(random*3.98);
        float wind=sin(p.x*.094+p.z*.181+hour*2.5)+.74*cos(hour*4.06+p.z*.23);
        float tree=step(2.5,type);
        if(type<2.5){
          wide=1.15+seed*.57;
          tall=.58+.43*random;
          if(type<1.5)cell=evergreen<.22?0.:1.+floor(seed*2.99);
          else cell=1.+floor(random*2.99);
        }
        vec3 local=position*vec3(wide,tall,wide);
        float s=sin(6.283*seed),c=cos(6.283*seed);
        local.xz=mat2(c,s,-s,c)*local.xz;
        local.y-=.176-.046*tree;
        local.x-=.068*uv.y+.024*(1.12-.57*tree)*wind*uv.y*uv.y;
        // Tall trees keep plumb trunks. Low brush follows the lee side of
        // the slope and projects a little over a ledge.
        local.xz+=orientation.xz*.226*(1.-tree)*uv.y;
        world=p+local*r;
        planePosition=uv;
        float tile=clamp(floor(cell),0.,7.);
        leafUv=(vec2(mod(tile,4.),floor(tile*.25))+vec2(uv.x,1.-uv.y))*vec2(.25,.5);
        shade=vec3(orientation.w,evergreen,tree);
        aux=vec2(seed,d/max(1.,r));
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:air+`
      uniform sampler2D leaves;
      varying vec3 world;
      varying vec3 shade;
      varying vec2 planePosition;
      varying vec2 leafUv;
      varying vec2 aux;
      void main(){
        vec4 m=texture2D(leaves,leafUv);
        float far=smoothstep(46.,126.,aux.y);
        if(m.a<mix(.48,.28,far))discard;
        float sprig=shade.y;
        float tree=shade.z;
        vec3 dry=mix(vec3(.184,.097,.026),vec3(.041,.063,.021),sprig);
        vec3 pigment=mix(dry,vec3(.029,.052,.029),tree);
        pigment*=.68+aux.x*.47;
        vec3 wood=vec3(.042,.034,.021);
        vec3 tint=mix(wood,pigment,smoothstep(.18,.53,m.b));
        float canopy=planePosition.y;
        float light=shade.x*(.31+.94*canopy)*(.34+.61*m.g);
        float glow=sat(dot(normalize(world-cameraPosition),sunVector));
        light+=pow(glow,2.)*.46*shade.x;
        vec3 diffuse=vec3(.42,.475,.54)+light*vec3(1.86,1.15,.61);
        float occlusion=(.42+m.r)*(.38+.79*canopy);
        vec3 color=tint*diffuse*occlusion;
        gl_FragColor=vec4(haze(color,world),1.);
        ${output}
      }`
  });
}

export function vegetation(scene,shared,waiting,ground,grade){
  const rock=new T.ShaderMaterial({
    uniforms:ground.uniforms,vertexShader:ground.vertexShader,
    fragmentShader:ground.fragmentShader,defines:{STRATA:1}
  });
  const plantsMat=greenMaterial(shared,texture(canopy,waiting,false,2));
  let level=2,driving=false;
  const stands=[];
  waiting.push(binary(cover).then(buffer=>{
    const words=new DataView(buffer);
    let offset=0;
    function uint(){const n=words.getUint32(offset,true);offset+=4;return n}
    const groups=uint();
    for(let part=0;part<groups;part++){
      const kind=uint(),sector=uint(),count=uint();
      const g=kind?plants():outcrop();
      const src=new Int16Array(buffer,offset,count*6);offset+=count*12;
      const origins=new Float32Array(count*4),details=new Float32Array(count*4),normals=new Float32Array(count*4);
      const box=new T.Box3(),p=new T.Vector3();
      let seed=7685467;
      const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      for(let i=0;i<count;i++){
        const k=i*6,u=i*4;
        const x=src[k]*.1,z=src[k+2]*.1,y=src[k+1]*.05+grade(x,z);
        origins[u]=x;origins[u+1]=y;origins[u+2]=z;origins[u+3]=src[k+3]*.001;
        const a=(src[k+4]&255)/127-1,b=((src[k+4]>>8)&255)/127-1,c=1-Math.abs(a)-Math.abs(b);
        const div=1/Math.sqrt(a*a+c*c+b*b);
        normals[u]=a*div;normals[u+1]=c*div;normals[u+2]=b*div;normals[u+3]=(src[k+5]&255)/255;
        details[u]=kind;details[u+1]=rnd();details[u+2]=rnd();details[u+3]=((src[k+5]>>8)&255)/255;
        box.expandByPoint(p.set(x,y,z));
      }
      g.setAttribute('origin',new T.InstancedBufferAttribute(origins,4));
      g.setAttribute('detail',new T.InstancedBufferAttribute(details,4));
      g.setAttribute('orientation',new T.InstancedBufferAttribute(normals,4));
      g.instanceCount=count;
      box.expandByScalar(24);
      g.boundingBox=box;
      g.boundingSphere=box.getBoundingSphere(new T.Sphere());
      const m=new T.Mesh(g,kind?plantsMat:rock);
      m.name=['Marin','Presidio','Waldo Grade','Presidio Parkway','Battery East'][sector]+' • '+['coastal rock','scrub','chaparral','wind-pruned woods'][kind];
      m.matrixAutoUpdate=false;
      m.onBeforeRender=(r,s,camera)=>{
        let d=box.distanceToPoint(camera.position);
        const mirror=camera.userData?.mirror;
        let limit=sector>1?[474,359,553,1200][kind]:[691,392,820,2920][kind];
        let fraction=Math.max(0,Math.min(1,(limit*1.45-d)/(limit*.81)));
        if(mirror)fraction*=kind===3?.26:.084;
        else if(level<2)fraction*=[.43,.725][level];
        // Rotating inside the cabin should not grow or remove bushes.
        if(driving&&!mirror)fraction*=[.72,.79,.76,.83][kind];
        g.instanceCount=Math.ceil(count*fraction);
      };
      scene.add(m);
      stands.push({box,m,kind,sector});
    }
  }));
  return state=>{
    level=state.quality??2;
    driving=state.view==='driver'||state.view==='chase'||state.view==='hood';
    for(const {box,m,kind,sector} of stands){
      const d=state.camera?box.distanceToPoint(state.camera.position):0;
      m.visible=d<(sector>1?[699,534,806,1770][kind]:[1050,586,1250,4300][kind]);
    }
  };
}
